const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Alert = require('../models/Alert');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { processAndBroadcastAlert } = require('../services/notificationService');
const memoryStore = require('../services/memoryStore');

// Role-based email routing: gestures → recipient roles (fetched dynamically from MongoDB)
const gestureRouting = {
  "HELLO":     ["patient", "guardian", "doctor", "nurse", "sanitation"],
  "WATER":     ["patient", "guardian"],
  "FOOD":      ["patient", "guardian"],
  "MEDICINE":  ["patient", "nurse", "doctor"],
  "I AM FINE": ["patient", "guardian"],
  "PAIN":      ["patient", "guardian", "nurse", "doctor"],
  "WASHROOM":  ["patient", "sanitation"],
  "CLEAN BED": ["patient", "sanitation"],
  "EMERGENCY": ["patient", "guardian", "nurse", "doctor", "sanitation"],
};

const gesturePriority = {
  "PAIN": "urgent",
  "EMERGENCY": "urgent",
  "HELP": "urgent",
  "HELLO": "info",
  "WATER": "normal",
  "FOOD": "normal",
  "MEDICINE": "medium",
  "I AM FINE": "info",
  "WASHROOM": "normal",
  "CLEAN BED": "normal",
};

const gestureEmojis = {
  "HELLO": "👋",
  "WATER": "💧",
  "FOOD": "🍽️",
  "MEDICINE": "💊",
  "I AM FINE": "👍",
  "WASHROOM": "🚽",
  "CLEAN BED": "🧹",
  "PAIN": "🚨",
  "EMERGENCY": "🆘",
};

// @route POST /api/alerts (also works for POST /gesture)
router.post('/', optionalAuth, async (req, res) => {
  try {
    const { gesture, bed, patient, patientName, timestamp, emoji } = req.body;

    if (!gesture) {
      return res.status(400).json({ success: false, error: 'Gesture required' });
    }

    const routes = gestureRouting[gesture] || ["nurse", "guardian"];
    const priority = gesturePriority[gesture] || "normal";
    const alertEmoji = emoji || gestureEmojis[gesture] || "🖐️";

    let alertDoc;
    if (mongoose.connection.readyState === 1) {
      alertDoc = await Alert.create({
        gesture,
        emoji: alertEmoji,
        priority,
        bed: bed || "5",
        patient: req.user ? req.user._id : null,
        patientName: patientName || (req.user ? req.user.fullName : (patient || "Ravi Kumar")),
        routes,
        emailSent: true,
      });
    } else {
      alertDoc = await memoryStore.createAlert({
        gesture,
        emoji: alertEmoji,
        priority,
        bed: bed || "5",
        patient: req.user ? req.user._id : null,
        patientName: patientName || (req.user ? req.user.fullName : (patient || "Ravi Kumar")),
        routes,
        emailSent: true,
      });
    }

    const io = req.app.get('io');
    const alertData = typeof alertDoc.toObject === 'function' ? alertDoc.toObject() : { ...alertDoc };
    await processAndBroadcastAlert(io, alertData);

    res.status(201).json({ success: true, alert: alertDoc, routes });
  } catch (error) {
    console.error('Alert creation error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route GET /api/alerts
// @desc Get alerts filtered by role
router.get('/', protect, async (req, res) => {
  try {
    const userRole = req.user.role;
    let alerts;
    if (mongoose.connection.readyState === 1) {
      alerts = await Alert.find({ routes: userRole })
        .sort({ createdAt: -1 })
        .limit(50);
    } else {
      alerts = await memoryStore.getAlertsByRole(userRole);
    }

    res.json({ success: true, count: alerts.length, alerts });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// @route PUT /api/alerts/:id/attend
// @desc Mark alert as attended
router.put('/:id/attend', protect, async (req, res) => {
  try {
    let alert;
    if (mongoose.connection.readyState === 1) {
      alert = await Alert.findById(req.params.id);
      if (!alert) {
        return res.status(404).json({ success: false, error: 'Alert not found' });
      }

      alert.attendedBy = req.user._id;
      alert.attendedAt = new Date();
      await alert.save();
    } else {
      alert = await memoryStore.attendAlert(req.params.id, req.user._id);
      if (!alert) {
        return res.status(404).json({ success: false, error: 'Alert not found' });
      }
    }

    const io = req.app.get('io');
    if (io) {
      io.emit('alertAttended', { alertId: alert._id, role: req.user.role, attendedAt: alert.attendedAt });
    }

    res.json({ success: true, alert });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
