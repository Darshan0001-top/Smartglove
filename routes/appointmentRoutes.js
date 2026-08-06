const express = require('express');
const router = express.Router();
const Appointment = require('../models/Appointment');
const { protect, authorize } = require('../middleware/authMiddleware');

// @route POST /api/appointments
// @desc  Doctor schedules an appointment
router.post('/', protect, authorize('doctor'), async (req, res) => {
  try {
    const { patient, date, time, reason, hospital } = req.body;

    if (!patient || !date || !time) {
      return res.status(400).json({ success: false, error: 'Patient, date and time required' });
    }

    const appointment = await Appointment.create({
      patient,
      doctor: req.user._id,
      date: new Date(date),
      time,
      reason: reason || '',
      hospital: hospital || 'City Hospital OPD',
    });

    // Notify patient
    const io = req.app.get('io');
    if (io) {
      io.to(`user:${patient}`).emit('newNotification', {
        title: '📅 Appointment Scheduled',
        message: `Dr. ${req.user.fullName} scheduled an appointment on ${date} at ${time}.`,
        type: 'appointment',
      });
    }

    res.status(201).json({ success: true, appointment });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route GET /api/appointments/my
// @desc  Get current user's appointments (patient or doctor view)
router.get('/my', protect, async (req, res) => {
  try {
    let filter = {};
    if (req.user.role === 'patient')  filter = { patient: req.user._id };
    if (req.user.role === 'doctor')   filter = { doctor: req.user._id };
    if (req.user.role === 'guardian') filter = { patient: req.user._id }; // guardian sees patient

    const appointments = await Appointment.find(filter)
      .populate('doctor',  'fullName email profilePicture')
      .populate('patient', 'fullName email profilePicture')
      .sort({ date: 1 });

    res.json({ success: true, count: appointments.length, appointments });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route PUT /api/appointments/:id/status
// @desc  Update appointment status (cancel / complete)
router.put('/:id/status', protect, async (req, res) => {
  try {
    const { status } = req.body;
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      return res.status(404).json({ success: false, error: 'Appointment not found' });
    }

    appointment.status = status;
    await appointment.save();

    res.json({ success: true, appointment });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
