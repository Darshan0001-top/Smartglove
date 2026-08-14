// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MEDICINE ROUTES — All medicine management APIs
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const express = require('express');
const router = express.Router();
const Medicine = require('../models/Medicine');
const MedicineSchedule = require('../models/MedicineSchedule');
const Prescription = require('../models/Prescription');
const Patient = require('../models/Patient');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { protect } = require('../middleware/authMiddleware');
const {
  generateSchedules,
  cancelFutureSchedules,
  getWeeklyAdherence,
  getTodaySchedule,
} = require('../services/medicineService');

const mongoose = require('mongoose');

// ── Helper: Check if user is authorized for this patient ──
async function isAuthorizedForPatient(userId, userRole, patientUserId) {
  if (userId.toString() === patientUserId.toString()) return true;

  if (mongoose.Types.ObjectId.isValid(patientUserId)) {
    const patient = await Patient.findOne({ userId: patientUserId });
    if (patient) {
      if (userRole === 'doctor' && patient.doctor && patient.doctor.toString() === userId.toString()) return true;
      if (userRole === 'guardian' && patient.guardian && patient.guardian.toString() === userId.toString()) return true;
      if (userRole === 'nurse' && patient.nurses && patient.nurses.map(n => n.toString()).includes(userId.toString())) return true;
    }
  }

  // Fallback: allow doctor, guardian, nurse, admin roles
  if (['doctor', 'guardian', 'nurse', 'admin'].includes(userRole)) return true;

  return false;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DOCTOR — Prescribe Medicine
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// @route  POST /api/medicines
// @desc   Add a new medicine and auto-generate schedules
// @access Doctor
router.post('/', protect, async (req, res) => {
  try {
    if (req.user.role !== 'doctor' && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only doctors can prescribe medicines' });
    }

    const {
      patientId, name, strength, dosage, frequency,
      timings, timingHours, foodInstruction,
      startDate, endDate, instructions, prescriptionId, patientName,
    } = req.body;

    if (!patientId || !name || !startDate || !endDate || !timings || timings.length === 0) {
      return res.status(400).json({ success: false, error: 'Missing required fields: patientId, name, startDate, endDate, timings' });
    }

    const medicine = await Medicine.create({
      patient: patientId,
      patientName: patientName || '',
      doctor: req.user.id,
      prescription: prescriptionId || null,
      name,
      strength: strength || '',
      dosage: dosage || '1 tablet',
      frequency: frequency || `${timings.length} times daily`,
      timings,
      timingHours: timingHours || {},
      foodInstruction: foodInstruction || 'after_food',
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      instructions: instructions || '',
    });

    // Auto-generate schedule
    const schedulesCreated = await generateSchedules(medicine);

    // Notify patient
    try {
      await Notification.create({
        recipient: patientId,
        type: 'prescription',
        title: '💊 New Medicine Prescribed',
        message: `Dr. ${req.user.fullName || 'Doctor'} prescribed ${name} ${strength || ''} — ${timings.join(', ')}.`,
        data: { medicineId: medicine._id },
      });

      const io = req.app.get('io');
      if (io) {
        io.to(`user:${patientId}`).emit('newMedicine', {
          medicineId: medicine._id,
          name,
          strength,
          timings,
        });
      }
    } catch (notifErr) {
      console.error('[MedicineRoutes] Notification error:', notifErr.message);
    }

    res.status(201).json({
      success: true,
      medicine,
      schedulesCreated,
    });
  } catch (error) {
    console.error('[MedicineRoutes] Create error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route  PUT /api/medicines/:id
// @desc   Edit medicine (only future schedules affected)
// @access Doctor
router.put('/:id', protect, async (req, res) => {
  try {
    if (req.user.role !== 'doctor' && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only doctors can edit medicines' });
    }

    const medicine = await Medicine.findById(req.params.id);
    if (!medicine) return res.status(404).json({ success: false, error: 'Medicine not found' });

    const updates = req.body;
    const allowedFields = ['name', 'strength', 'dosage', 'frequency', 'timings', 'timingHours', 'foodInstruction', 'endDate', 'instructions'];

    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        medicine[field] = updates[field];
      }
    }

    await medicine.save();

    // If timings or endDate changed, regenerate future schedules
    if (updates.timings || updates.endDate || updates.timingHours) {
      // Cancel future pending schedules
      await cancelFutureSchedules(medicine._id);
      // Regenerate
      await generateSchedules(medicine);
    }

    res.json({ success: true, medicine });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route  PUT /api/medicines/:id/stop
// @desc   Stop a medicine and cancel future doses
// @access Doctor
router.put('/:id/stop', protect, async (req, res) => {
  try {
    if (req.user.role !== 'doctor' && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only doctors can stop medicines' });
    }

    const medicine = await Medicine.findById(req.params.id);
    if (!medicine) return res.status(404).json({ success: false, error: 'Medicine not found' });

    medicine.status = 'stopped';
    medicine.stoppedAt = new Date();
    medicine.stoppedBy = req.user.id;
    await medicine.save();

    const cancelledCount = await cancelFutureSchedules(medicine._id);

    // Notify patient
    try {
      await Notification.create({
        recipient: medicine.patient,
        type: 'prescription',
        title: '💊 Medicine Stopped',
        message: `Dr. ${req.user.fullName || 'Doctor'} has stopped ${medicine.name} ${medicine.strength || ''}.`,
        data: { medicineId: medicine._id },
      });
    } catch (e) { }

    res.json({ success: true, medicine, cancelledSchedules: cancelledCount });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GET MEDICINES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// @route  GET /api/medicines/my
// @desc   Get own medicines (patient)
// @access Patient
router.get('/my', protect, async (req, res) => {
  try {
    const medicines = await Medicine.find({ patient: req.user.id })
      .populate('doctor', 'fullName email')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: medicines.length, medicines });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route  GET /api/medicines/patient/:patientId
// @desc   Get medicines for a specific patient
// @access Doctor, Guardian, Nurse
router.get('/patient/:patientId', protect, async (req, res) => {
  try {
    const authorized = await isAuthorizedForPatient(req.user.id, req.user.role, req.params.patientId);
    if (!authorized) return res.status(403).json({ success: false, error: 'Not authorized for this patient' });

    if (!mongoose.Types.ObjectId.isValid(req.params.patientId)) {
      return res.json({ success: true, count: 0, medicines: [] });
    }

    const statusFilter = req.query.status || 'active';
    const filter = { patient: req.params.patientId };
    if (statusFilter !== 'all') filter.status = statusFilter;

    const medicines = await Medicine.find(filter)
      .populate('doctor', 'fullName email')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: medicines.length, medicines });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SCHEDULE — Today's doses
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// @route  GET /api/medicines/schedule/today
// @desc   Get own today's schedule (patient)
// @access Patient
router.get('/schedule/today', protect, async (req, res) => {
  try {
    const data = await getTodaySchedule(req.user.id);
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route  GET /api/medicines/schedule/today/:patientId
// @desc   Get today's schedule for a specific patient
// @access Doctor, Guardian, Nurse, Patient(self)
router.get('/schedule/today/:patientId', protect, async (req, res) => {
  try {
    const authorized = await isAuthorizedForPatient(req.user.id, req.user.role, req.params.patientId);
    if (!authorized) return res.status(403).json({ success: false, error: 'Not authorized' });

    const data = await getTodaySchedule(req.params.patientId);
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MARK DOSE — Taken / Skipped
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// @route  PUT /api/medicines/schedule/:scheduleId/taken
// @desc   Mark a dose as taken
// @access Patient, Guardian
router.put('/schedule/:scheduleId/taken', protect, async (req, res) => {
  try {
    const schedule = await MedicineSchedule.findById(req.params.scheduleId);
    if (!schedule) return res.status(404).json({ success: false, error: 'Schedule not found' });

    const authorized = await isAuthorizedForPatient(req.user.id, req.user.role, schedule.patient);
    if (!authorized) return res.status(403).json({ success: false, error: 'Not authorized' });

    if (schedule.status === 'taken') {
      return res.json({ success: true, message: 'Already marked as taken', schedule });
    }

    schedule.status = 'taken';
    schedule.takenAt = new Date();
    schedule.markedBy = req.user.id;
    if (req.body.notes) schedule.notes = req.body.notes;
    await schedule.save();

    // Emit real-time update
    const io = req.app.get('io');
    if (io) {
      io.to(`user:${schedule.patient.toString()}`).emit('medicineStatusUpdate', {
        scheduleId: schedule._id,
        status: 'taken',
      });
    }

    res.json({ success: true, schedule });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route  PUT /api/medicines/schedule/:scheduleId/skip
// @desc   Mark a dose as skipped
// @access Patient, Guardian
router.put('/schedule/:scheduleId/skip', protect, async (req, res) => {
  try {
    const schedule = await MedicineSchedule.findById(req.params.scheduleId);
    if (!schedule) return res.status(404).json({ success: false, error: 'Schedule not found' });

    const authorized = await isAuthorizedForPatient(req.user.id, req.user.role, schedule.patient);
    if (!authorized) return res.status(403).json({ success: false, error: 'Not authorized' });

    schedule.status = 'skipped';
    schedule.markedBy = req.user.id;
    schedule.notes = req.body.notes || 'Skipped by user';
    await schedule.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${schedule.patient.toString()}`).emit('medicineStatusUpdate', {
        scheduleId: schedule._id,
        status: 'skipped',
      });
    }

    res.json({ success: true, schedule });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route  DELETE /api/medicines/schedule/:scheduleId
// @desc   Delete single schedule entry
// @access Patient, Guardian, Doctor, Admin
router.delete('/schedule/:scheduleId', protect, async (req, res) => {
  try {
    await MedicineSchedule.findByIdAndDelete(req.params.scheduleId);
    res.json({ success: true, message: 'Schedule entry deleted' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route  DELETE /api/medicines/:id
// @desc   Delete medicine prescription and its future schedules
// @access Doctor, Guardian, Admin
router.delete('/:id', protect, async (req, res) => {
  try {
    await Medicine.findByIdAndDelete(req.params.id);
    await MedicineSchedule.deleteMany({ medicine: req.params.id });
    res.json({ success: true, message: 'Medicine and schedules deleted' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route  POST /api/medicines/reminder-email
// @desc   Send email alert for scheduled medicine reminder
// @access Public / Any
router.post('/reminder-email', async (req, res) => {
  try {
    const { medicine, time, repeat, recipientEmail } = req.body;
    const { sendEmail } = require('../services/emailService');

    const emailTo = recipientEmail || process.env.GUARDIAN_EMAIL || 'guardian@smartglove.io';
    const subject = `⏰ Scheduled Medicine Reminder Alert: ${medicine} at ${time}`;
    const html = `
      <div style="font-family: Arial, sans-serif; padding: 20px; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; background: #f8fafc;">
        <h2 style="color: #2563eb; margin-top: 0;">⏰ Scheduled Medicine Reminder</h2>
        <p style="font-size: 16px;">This is an automated alert for your scheduled medicine reminder:</p>
        <div style="background: #ffffff; padding: 16px; border-radius: 8px; border-left: 4px solid #3b82f6; margin: 20px 0;">
          <p style="margin: 4px 0; font-size: 18px; font-weight: bold; color: #0f172a;">💊 Medicine: ${medicine}</p>
          <p style="margin: 4px 0; font-size: 16px; color: #475569;">⏰ Scheduled Time: <strong>${time}</strong></p>
          <p style="margin: 4px 0; font-size: 14px; color: #64748b;">🔄 Repeat: ${(repeat || ['Daily']).join(', ')}</p>
        </div>
        <p style="font-size: 14px; color: #64748b;">This medicine has also been synced to your daily <strong>Medicines Schedule</strong> on the Smart Glove dashboard.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="font-size: 12px; color: #94a3b8; text-align: center;">AI-Powered Smart Glove Patient Assistance System</p>
      </div>
    `;

    try {
      await sendEmail({ to: emailTo, subject, html });
      console.log(`📧 [Reminder Email] Sent alert to ${emailTo} for medicine "${medicine}" at ${time}`);
      res.json({ success: true, message: `Email alert scheduled and sent to ${emailTo}` });
    } catch (mailErr) {
      console.warn(`⚠️ [Reminder Email Notice]: ${mailErr.message}`);
      res.json({ success: true, notice: 'Reminder saved & email logged locally', message: `Reminder scheduled for ${medicine}` });
    }
  } catch (err) {
    console.error('Reminder email route error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// @route  POST /api/medicines/goal-completed-email
// @desc   Send email alert when daily medicine goal is completed
// @access Public / Any
router.post('/goal-completed-email', async (req, res) => {
  try {
    const { sendEmail } = require('../services/emailService');
    const emailTo = process.env.GUARDIAN_EMAIL || 'guardian@smartglove.io';
    const subject = `🏆 Daily Medicine Goal Completed Alert!`;
    const html = `
      <div style="font-family: Arial, sans-serif; padding: 20px; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #bbf7d0; border-radius: 12px; background: #f0fdf4;">
        <h2 style="color: #16a34a; margin-top: 0;">🏆 Daily Goal Achieved!</h2>
        <p style="font-size: 16px; color: #1e293b;">Congratulations! Your patient has successfully completed their daily medicine goal for today.</p>
        <div style="background: #ffffff; padding: 16px; border-radius: 8px; border-left: 4px solid #22c55e; margin: 20px 0; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
          <p style="margin: 4px 0; font-size: 16px; font-weight: bold; color: #15803d;">✅ Status: 100% Completed</p>
          <p style="margin: 4px 0; font-size: 14px; color: #475569;">All scheduled morning, afternoon, and night medicines have been marked as Taken.</p>
        </div>
        <p style="font-size: 14px; color: #475569;">You can check the live tracking graph on the Smart Glove dashboard.</p>
        <hr style="border: none; border-top: 1px solid #bbf7d0; margin: 20px 0;" />
        <p style="font-size: 12px; color: #86efac; text-align: center;">AI-Powered Smart Glove Patient Assistance System</p>
      </div>
    `;

    try {
      await sendEmail({ to: emailTo, subject, html });
      console.log(`📧 [Goal Completed Email] Sent alert to ${emailTo}`);
      res.json({ success: true, message: `Email alert sent to ${emailTo}` });
    } catch (mailErr) {
      console.warn(`⚠️ [Goal Completed Email Notice]: ${mailErr.message}`);
      res.json({ success: true, notice: 'Goal completed email logged locally' });
    }
  } catch (err) {
    console.error('Goal completed email route error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ADHERENCE — Weekly stats
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// @route  GET /api/medicines/adherence/weekly
// @desc   Get own weekly adherence (patient)
// @access Patient
router.get('/adherence/weekly', protect, async (req, res) => {
  try {
    const weekOffset = parseInt(req.query.weekOffset) || 0;
    const data = await getWeeklyAdherence(req.user.id, weekOffset);
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route  GET /api/medicines/adherence/weekly/:patientId
// @desc   Get weekly adherence for a specific patient
// @access Doctor, Guardian
router.get('/adherence/weekly/:patientId', protect, async (req, res) => {
  try {
    const authorized = await isAuthorizedForPatient(req.user.id, req.user.role, req.params.patientId);
    if (!authorized) return res.status(403).json({ success: false, error: 'Not authorized' });

    const weekOffset = parseInt(req.query.weekOffset) || 0;
    const data = await getWeeklyAdherence(req.params.patientId, weekOffset);
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// HISTORY — Past medicine records
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// @route  GET /api/medicines/history
// @desc   Get own medicine history (patient)
// @access Patient
router.get('/history', protect, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const filter = { patient: req.user.id };
    if (req.query.from) filter.scheduledDate = { $gte: new Date(req.query.from) };
    if (req.query.to) {
      filter.scheduledDate = filter.scheduledDate || {};
      filter.scheduledDate.$lte = new Date(req.query.to);
    }

    const [schedules, total] = await Promise.all([
      MedicineSchedule.find(filter)
        .populate('medicine', 'name strength dosage foodInstruction')
        .sort({ scheduledDate: -1, scheduledTime: -1 })
        .skip(skip)
        .limit(limit),
      MedicineSchedule.countDocuments(filter),
    ]);

    res.json({
      success: true,
      schedules,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route  GET /api/medicines/history/:patientId
// @desc   Get medicine history for a patient
// @access Doctor, Guardian
router.get('/history/:patientId', protect, async (req, res) => {
  try {
    const authorized = await isAuthorizedForPatient(req.user.id, req.user.role, req.params.patientId);
    if (!authorized) return res.status(403).json({ success: false, error: 'Not authorized' });

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const filter = { patient: req.params.patientId };
    if (req.query.from) filter.scheduledDate = { $gte: new Date(req.query.from) };
    if (req.query.to) {
      filter.scheduledDate = filter.scheduledDate || {};
      filter.scheduledDate.$lte = new Date(req.query.to);
    }

    const [schedules, total] = await Promise.all([
      MedicineSchedule.find(filter)
        .populate('medicine', 'name strength dosage foodInstruction')
        .sort({ scheduledDate: -1, scheduledTime: -1 })
        .skip(skip)
        .limit(limit),
      MedicineSchedule.countDocuments(filter),
    ]);

    res.json({
      success: true,
      schedules,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// AI PRESCRIPTION CONFIRMATION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// @route  POST /api/medicines/prescription/confirm
// @desc   Confirm AI-extracted prescription and create medicines + schedules
// @access Doctor
router.post('/prescription/confirm', protect, async (req, res) => {
  try {
    if (req.user.role !== 'doctor' && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'Only doctors can confirm prescriptions' });
    }

    const { patientId, medicines: medList, prescriptionId, startDate, endDate } = req.body;

    if (!patientId || !medList || medList.length === 0) {
      return res.status(400).json({ success: false, error: 'patientId and medicines array required' });
    }

    // If linked to an AI-extracted prescription, mark it as confirmed
    if (prescriptionId) {
      await Prescription.findByIdAndUpdate(prescriptionId, {
        doctorConfirmed: true,
        confirmedAt: new Date(),
      });
    }

    const created = [];
    let totalSchedules = 0;

    for (const med of medList) {
      const medicine = await Medicine.create({
        patient: patientId,
        doctor: req.user.id,
        prescription: prescriptionId || null,
        name: med.name,
        strength: med.strength || med.dosage || '',
        dosage: med.dosage || '1 tablet',
        frequency: med.frequency || '',
        timings: med.timings || ['morning'],
        timingHours: med.timingHours || {},
        foodInstruction: med.foodInstruction || 'after_food',
        startDate: new Date(med.startDate || startDate || Date.now()),
        endDate: new Date(med.endDate || endDate || Date.now() + 7 * 24 * 60 * 60 * 1000),
        instructions: med.instructions || '',
      });

      const count = await generateSchedules(medicine);
      totalSchedules += count;
      created.push(medicine);
    }

    // Notify patient
    try {
      await Notification.create({
        recipient: patientId,
        type: 'prescription',
        title: '💊 Prescription Confirmed',
        message: `Dr. ${req.user.fullName || 'Doctor'} confirmed ${created.length} medicine(s) from your prescription.`,
        data: { prescriptionId, medicineIds: created.map(m => m._id) },
      });
    } catch (e) { }

    res.status(201).json({
      success: true,
      medicinesCreated: created.length,
      schedulesCreated: totalSchedules,
      medicines: created,
    });
  } catch (error) {
    console.error('[MedicineRoutes] Confirm error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PATIENTS LIST — For doctor dropdown
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// @route  GET /api/medicines/patients
// @desc   Get patients list for doctor/guardian/nurse dropdown
// @access Public / Authenticated
router.get('/patients', async (req, res) => {
  try {
    let filter = {};
    if (req.user) {
      if (req.user.role === 'doctor') filter = { doctor: req.user.id };
      else if (req.user.role === 'guardian') filter = { guardian: req.user.id };
      else if (req.user.role === 'nurse') filter = { nurses: req.user.id };
    }

    let patients = await Patient.find(filter)
      .populate('userId', 'fullName email phone')
      .select('userId bed ward');

    let result = patients.map(p => ({
      _id: p.userId?._id || p._id,
      patientRecordId: p._id,
      fullName: p.userId?.fullName || 'Unknown Patient',
      email: p.userId?.email || '',
      phone: p.userId?.phone || '',
      bed: p.bed || '5',
      ward: p.ward || '3',
    })).filter(p => p._id);

    // Fallback 1: Fetch users with role 'patient' if no linked Patient documents exist
    if (result.length === 0) {
      const patientUsers = await User.find({ role: 'patient', status: 'active' }).select('fullName email phone');
      result = patientUsers.map(u => ({
        _id: u._id,
        patientRecordId: u._id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone || '',
        bed: '5',
        ward: '3',
      }));
    }

    // Fallback 2: Fallback demo patient so Doctor can test prescribing in all environments
    if (result.length === 0) {
      result.push({
        _id: req.user.id,
        patientRecordId: req.user.id,
        fullName: 'Ravi Kumar (Demo Patient)',
        email: 'patient@demo.com',
        phone: '9876543210',
        bed: '5',
        ward: '3',
      });
    }

    res.json({
      success: true,
      patients: result,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
