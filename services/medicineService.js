// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MEDICINE SERVICE — Core business logic
// Schedule generation, missed-dose detection, adherence calculation
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const Medicine = require('../models/Medicine');
const MedicineSchedule = require('../models/MedicineSchedule');
const Notification = require('../models/Notification');
const Patient = require('../models/Patient');

/**
 * Generate schedule records from startDate to endDate for each timing.
 * Idempotent — uses upsert with compound unique index to prevent duplicates.
 */
async function generateSchedules(medicine) {
  const { _id, patient, timings, timingHours, startDate, endDate } = medicine;
  if (!timings || timings.length === 0) return 0;

  const start = new Date(startDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);

  const ops = [];
  const current = new Date(start);

  while (current <= end) {
    const dateOnly = new Date(current);
    dateOnly.setHours(0, 0, 0, 0);

    for (const timing of timings) {
      const scheduledTime = (timingHours && timingHours[timing]) || getDefaultTime(timing);
      ops.push({
        updateOne: {
          filter: {
            medicine: _id,
            scheduledDate: dateOnly,
            timingLabel: timing,
          },
          update: {
            $setOnInsert: {
              medicine: _id,
              patient,
              scheduledDate: dateOnly,
              scheduledTime,
              timingLabel: timing,
              status: 'pending',
              gracePeriodMinutes: 60,
            },
          },
          upsert: true,
        },
      });
    }
    current.setDate(current.getDate() + 1);
  }

  if (ops.length === 0) return 0;

  const result = await MedicineSchedule.bulkWrite(ops, { ordered: false });
  return result.upsertedCount || 0;
}

/**
 * Check for missed doses: any 'pending' dose whose scheduled time + grace period has passed.
 * Marks them as 'missed' and creates notifications.
 */
async function checkMissedDoses(io) {
  const now = new Date();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  // Find all pending schedules for today and past dates
  const pendingDoses = await MedicineSchedule.find({
    status: 'pending',
    scheduledDate: { $lte: today },
  }).populate('medicine', 'name strength dosage');

  let missedCount = 0;

  for (const dose of pendingDoses) {
    const doseDate = new Date(dose.scheduledDate);
    doseDate.setHours(0, 0, 0, 0);

    // Parse scheduled time
    const [hours, minutes] = dose.scheduledTime.split(':').map(Number);
    const doseDateTime = new Date(doseDate);
    doseDateTime.setHours(hours, minutes, 0, 0);

    // Add grace period
    const graceMs = (dose.gracePeriodMinutes || 60) * 60 * 1000;
    const deadline = new Date(doseDateTime.getTime() + graceMs);

    if (now > deadline) {
      // Mark as missed
      dose.status = 'missed';
      await dose.save();
      missedCount++;

      // Create notification for patient
      const medName = dose.medicine ? `${dose.medicine.name} ${dose.medicine.strength || ''}`.trim() : 'Medicine';
      const timingLabel = dose.timingLabel.charAt(0).toUpperCase() + dose.timingLabel.slice(1);

      try {
        await Notification.create({
          recipient: dose.patient,
          type: 'medicine_missed',
          title: '💊 Missed Dose',
          message: `You missed your ${timingLabel} dose of ${medName} at ${dose.scheduledTime}.`,
          data: { scheduleId: dose._id, medicineId: dose.medicine?._id },
        });

        // Also notify guardian if assigned
        const patientDoc = await Patient.findOne({ userId: dose.patient });
        if (patientDoc && patientDoc.guardian) {
          await Notification.create({
            recipient: patientDoc.guardian,
            type: 'medicine_missed',
            title: '💊 Patient Missed Dose',
            message: `Patient missed ${timingLabel} dose of ${medName} at ${dose.scheduledTime}.`,
            data: { scheduleId: dose._id, medicineId: dose.medicine?._id, patientId: dose.patient },
          });

          // Emit Socket.IO event to guardian
          if (io) {
            io.to(`user:${patientDoc.guardian.toString()}`).emit('medicineMissed', {
              scheduleId: dose._id,
              medicine: medName,
              timing: timingLabel,
              time: dose.scheduledTime,
            });
          }
        }

        // Emit to patient
        if (io) {
          io.to(`user:${dose.patient.toString()}`).emit('medicineMissed', {
            scheduleId: dose._id,
            medicine: medName,
            timing: timingLabel,
            time: dose.scheduledTime,
          });
        }
      } catch (notifErr) {
        console.error('[MedicineService] Notification error:', notifErr.message);
      }
    }
  }

  if (missedCount > 0) {
    console.log(`[MedicineService] Marked ${missedCount} dose(s) as missed`);
  }

  return missedCount;
}

/**
 * Get weekly adherence data for a patient.
 * Returns per-day breakdown and overall adherence percentage.
 */
async function getWeeklyAdherence(patientId, weekOffset = 0) {
  const now = new Date();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay() - (weekOffset * 7));
  startOfWeek.setHours(0, 0, 0, 0);

  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);
  endOfWeek.setHours(23, 59, 59, 999);

  const schedules = await MedicineSchedule.find({
    patient: patientId,
    scheduledDate: { $gte: startOfWeek, $lte: endOfWeek },
  }).populate('medicine', 'name strength');

  // Group by day
  const days = [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  for (let i = 0; i < 7; i++) {
    const day = new Date(startOfWeek);
    day.setDate(startOfWeek.getDate() + i);
    const dayStr = day.toISOString().split('T')[0];

    const daySchedules = schedules.filter(s => {
      const sd = new Date(s.scheduledDate);
      return sd.toISOString().split('T')[0] === dayStr;
    });

    const taken = daySchedules.filter(s => s.status === 'taken').length;
    const missed = daySchedules.filter(s => s.status === 'missed').length;
    const skipped = daySchedules.filter(s => s.status === 'skipped').length;
    const pending = daySchedules.filter(s => s.status === 'pending').length;
    const total = daySchedules.length;

    days.push({
      date: dayStr,
      dayName: dayNames[day.getDay()],
      taken,
      missed,
      skipped,
      pending,
      total,
      adherence: total > 0 ? Math.round((taken / total) * 100) : null,
    });
  }

  // Overall stats
  const totalDoses = schedules.length;
  const totalTaken = schedules.filter(s => s.status === 'taken').length;
  const totalMissed = schedules.filter(s => s.status === 'missed').length;
  const totalSkipped = schedules.filter(s => s.status === 'skipped').length;
  const totalPending = schedules.filter(s => s.status === 'pending').length;
  const overallAdherence = totalDoses > 0 ? Math.round((totalTaken / totalDoses) * 100) : 0;

  return {
    weekStart: startOfWeek.toISOString().split('T')[0],
    weekEnd: endOfWeek.toISOString().split('T')[0],
    days,
    summary: {
      total: totalDoses,
      taken: totalTaken,
      missed: totalMissed,
      skipped: totalSkipped,
      pending: totalPending,
      adherence: overallAdherence,
    },
  };
}

/**
 * Auto-complete medicines whose endDate has passed.
 */
async function autoCompleteMedicines() {
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const result = await Medicine.updateMany(
    { status: 'active', endDate: { $lt: now } },
    { $set: { status: 'completed' } }
  );

  if (result.modifiedCount > 0) {
    console.log(`[MedicineService] Auto-completed ${result.modifiedCount} medicine(s)`);
  }

  return result.modifiedCount;
}

/**
 * Cancel future pending schedules for a stopped medicine.
 */
async function cancelFutureSchedules(medicineId) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const result = await MedicineSchedule.updateMany(
    {
      medicine: medicineId,
      status: 'pending',
      scheduledDate: { $gte: today },
    },
    { $set: { status: 'skipped', notes: 'Medicine stopped by doctor' } }
  );

  return result.modifiedCount;
}

/**
 * Get today's schedule for a patient, grouped by timing.
 */
async function getTodaySchedule(patientId) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const schedules = await MedicineSchedule.find({
    patient: patientId,
    scheduledDate: today,
  })
    .populate('medicine', 'name strength dosage foodInstruction instructions')
    .populate('markedBy', 'fullName')
    .sort({ scheduledTime: 1 });

  // Group by timing
  const grouped = {
    morning: [],
    afternoon: [],
    night: [],
  };

  for (const schedule of schedules) {
    if (grouped[schedule.timingLabel]) {
      grouped[schedule.timingLabel].push(schedule);
    }
  }

  // Calculate summary
  const total = schedules.length;
  const taken = schedules.filter(s => s.status === 'taken').length;
  const missed = schedules.filter(s => s.status === 'missed').length;
  const pending = schedules.filter(s => s.status === 'pending').length;
  const skipped = schedules.filter(s => s.status === 'skipped').length;

  return {
    date: today.toISOString().split('T')[0],
    grouped,
    all: schedules,
    summary: { total, taken, missed, pending, skipped },
  };
}

// Helper
function getDefaultTime(timing) {
  const defaults = { morning: '08:00', afternoon: '14:00', night: '20:00' };
  return defaults[timing] || '08:00';
}

module.exports = {
  generateSchedules,
  checkMissedDoses,
  getWeeklyAdherence,
  autoCompleteMedicines,
  cancelFutureSchedules,
  getTodaySchedule,
};
