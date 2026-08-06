const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const User = require('../models/User');
const { protect } = require('../middleware/authMiddleware');
const { logActivity } = require('../services/loggerService');

// Storage for avatars
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/avatars/');
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `avatar-${req.user.id}-${Date.now()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  },
});

// @route GET /api/users/me
router.get('/me', protect, async (req, res) => {
  res.json({ success: true, user: req.user });
});

// @route PUT /api/users/me
router.put('/me', protect, async (req, res) => {
  try {
    const { fullName, phone, role } = req.body;
    if (fullName) req.user.fullName = fullName;
    if (phone !== undefined) req.user.phone = phone;
    if (role && ['patient', 'guardian', 'doctor', 'nurse', 'sanitation', 'admin'].includes(role)) {
      req.user.role = role;
    }

    await req.user.save({ validateBeforeSave: false });
    await logActivity(req, 'PROFILE_UPDATE', `Profile updated: ${req.user.fullName}`);
    res.json({ success: true, user: req.user });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route PUT /api/users/role
router.put('/role', protect, async (req, res) => {
  try {
    const { role } = req.body;
    const validRoles = ['patient', 'guardian', 'doctor', 'nurse', 'sanitation', 'admin'];
    if (!role || !validRoles.includes(role)) {
      return res.status(400).json({ success: false, error: 'Invalid role specified' });
    }
    const oldRole = req.user.role;
    req.user.role = role;
    await req.user.save({ validateBeforeSave: false });
    await logActivity(req, 'ROLE_CHANGE', `Role switched from ${oldRole} to ${role}`);
    res.json({ success: true, role: req.user.role, user: req.user });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route POST /api/users/avatar
router.post('/avatar', protect, upload.single('avatar'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'Please upload an image file' });
    }
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    req.user.profilePicture = avatarUrl;
    await req.user.save();

    res.json({ success: true, profilePicture: avatarUrl });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route GET /api/users/role/:role
router.get('/role/:role', protect, async (req, res) => {
  try {
    const users = await User.find({ role: req.params.role }).select('fullName email phone role profilePicture');
    res.json({ success: true, count: users.length, users });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
