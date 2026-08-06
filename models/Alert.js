const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  gesture: {
    type: String,
    required: true,
  },
  emoji: {
    type: String,
    default: '🔔',
  },
  priority: {
    type: String,
    enum: ['info', 'normal', 'medium', 'urgent'],
    default: 'normal',
  },
  bed: {
    type: String,
    default: '1',
  },
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  patientName: {
    type: String,
    default: 'Unknown',
  },
  routes: [{
    type: String,
    enum: ['patient', 'guardian', 'doctor', 'nurse', 'sanitation'],
  }],
  attendedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  attendedAt: {
    type: Date,
    default: null,
  },
  emailSent: {
    type: Boolean,
    default: false,
  },
  details: {
    type: String,
    default: '',
  },
}, {
  timestamps: true,
});

alertSchema.index({ patient: 1 });
alertSchema.index({ priority: 1 });
alertSchema.index({ routes: 1 });
alertSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Alert', alertSchema);
