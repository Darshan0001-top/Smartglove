const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema({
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
  action: {
    type: String,
    enum: [
      'LOGIN', 'LOGOUT', 'GOOGLE_SIGNIN', 'REGISTER', 'ROLE_CHANGE',
      'USER_DELETE', 'USER_DISABLE', 'USER_ENABLE', 'DEVICE_REGISTER',
      'PROFILE_UPDATE', 'PASSWORD_CHANGE', 'ADMIN_ACTION', 'FAILED_LOGIN',
      'UNAUTHORIZED_ACCESS', 'OTP_VERIFIED', 'PASSWORD_RESET'
    ],
    required: true,
  },
  date: {
    type: String,
    default: '',
  },
  time: {
    type: String,
    default: '',
  },
  ipAddress: {
    type: String,
    default: '',
  },
  device: {
    type: String,
    default: 'Unknown',
  },
  browser: {
    type: String,
    default: 'Unknown',
  },
  os: {
    type: String,
    default: 'Unknown',
  },
  status: {
    type: String,
    enum: ['success', 'failed'],
    default: 'success',
  },
  details: {
    type: String,
    default: '',
  },
}, {
  timestamps: true,
});

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ action: 1 });
activityLogSchema.index({ userId: 1 });
activityLogSchema.index({ email: 1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
