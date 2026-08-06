const express = require('express');
const router = express.Router();
const Patient = require('../models/Patient');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/authMiddleware');

// @route GET /api/patients/my
// @desc Get current patient's data
router.get('/my', protect, async (req, res) => {
  try {
    let patient = await Patient.findOne({ userId: req.user.id })
      .populate('userId', 'fullName email phone profilePicture')
      .populate('doctor', 'fullName email phone profilePicture')
      .populate('guardian', 'fullName email phone profilePicture')
      .populate('nurses', 'fullName email phone profilePicture');

    if (!patient && req.user.role === 'patient') {
      patient = await Patient.create({ userId: req.user.id });
    }

    res.json({ success: true, patient });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route GET /api/patients
// @desc Get all patients (Doctors, Nurses, Guardians)
router.get('/', protect, async (req, res) => {
  try {
    let filter = {};

    if (req.user.role === 'doctor') {
      filter = { doctor: req.user.id };
    } else if (req.user.role === 'guardian') {
      filter = { guardian: req.user.id };
    } else if (req.user.role === 'nurse') {
      filter = { nurses: req.user.id };
    }

    const patients = await Patient.find(filter)
      .populate('userId', 'fullName email phone profilePicture')
      .populate('doctor', 'fullName email phone')
      .populate('guardian', 'fullName email phone')
      .populate('nurses', 'fullName email phone');

    res.json({ success: true, count: patients.length, patients });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route PUT /api/patients/:id/assign
// @desc Assign doctor, guardian, or nurse to patient
router.put('/:id/assign', protect, async (req, res) => {
  try {
    const { doctorId, guardianId, nurseId } = req.body;
    const patient = await Patient.findById(req.params.id);

    if (!patient) {
      return res.status(404).json({ success: false, error: 'Patient not found' });
    }

    if (doctorId) patient.doctor = doctorId;
    if (guardianId) patient.guardian = guardianId;
    if (nurseId && !patient.nurses.includes(nurseId)) {
      patient.nurses.push(nurseId);
    }

    await patient.save();
    res.json({ success: true, patient });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
