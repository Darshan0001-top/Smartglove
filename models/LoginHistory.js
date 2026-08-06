const mongoose = require('mongoose');

const loginHistorySchema = new mongoose.Schema({
  userId: {
    type: String,
    default: '',
  },
  userName: {
    type: String,
    default: 'Unknown',
  },
  email: {
    type: String,
    default: '',
  },
  role: {
    type: String,
    default: '',
  },
  loginTime: {
    type: Date,
    default: Date.now,
  },
  logoutTime: {
    type: Date,
    default: null,
  },
  browser: {
    type: String,
    default: 'Unknown',
  },
  os: {
    type: String,
    default: 'Unknown',
  },
  device: {
    type: String,
    default: 'Unknown',
  },
  ipAddress: {
    type: String,
    default: '',
  },
  location: {
    type: String,
    default: 'Unknown',
  },
  status: {
    type: String,
    enum: ['success', 'failed'],
    default: 'success',
  },
  sessionDuration: {
    type: Number,
    default: 0,
  },
  reason: {
    type: String,
    default: '',
  },
}, {
  timestamps: true,
});

loginHistorySchema.index({ createdAt: -1 });
loginHistorySchema.index({ userId: 1 });
loginHistorySchema.index({ email: 1 });
loginHistorySchema.index({ status: 1 });

module.exports = mongoose.model('LoginHistory', loginHistorySchema);
