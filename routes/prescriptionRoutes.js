const express = require('express');
const router = express.Router();
const Prescription = require('../models/Prescription');
const { protect, authorize } = require('../middleware/authMiddleware');

// @route POST /api/prescriptions
// @desc  Doctor creates a prescription for a patient
router.post('/', protect, authorize('doctor'), async (req, res) => {
  try {
    const { patient, medicines, diagnosis, notes } = req.body;

    if (!patient || !medicines || medicines.length === 0) {
      return res.status(400).json({ success: false, error: 'Patient ID and at least one medicine required' });
    }

    const prescription = await Prescription.create({
      patient,
      doctor: req.user._id,
      medicines,
      diagnosis: diagnosis || '',
      notes: notes || '',
    });

    // Notify the patient via Socket.IO
    const io = req.app.get('io');
    if (io) {
      io.to(`user:${patient}`).emit('newNotification', {
        title: '💊 New Prescription',
        message: `Dr. ${req.user.fullName} added a prescription for you.`,
        type: 'prescription',
      });
    }

    res.status(201).json({ success: true, prescription });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route GET /api/prescriptions/my
// @desc  Get prescriptions for the logged-in patient
router.get('/my', protect, async (req, res) => {
  try {
    const prescriptions = await Prescription.find({ patient: req.user._id })
      .populate('doctor', 'fullName email profilePicture')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: prescriptions.length, prescriptions });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route GET /api/prescriptions/patient/:patientId
// @desc  Doctor/nurse gets prescriptions for a specific patient
router.get('/patient/:patientId', protect, async (req, res) => {
  try {
    const prescriptions = await Prescription.find({ patient: req.params.patientId })
      .populate('doctor', 'fullName email profilePicture')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: prescriptions.length, prescriptions });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
