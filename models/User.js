const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  fullName: {
    type: String,
    required: [true, 'Full name is required'],
    trim: true,
    minlength: 2,
    maxlength: 100,
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
  },
  phone: {
    type: String,
    trim: true,
    default: '',
  },
  password: {
    type: String,
    minlength: 6,
    select: false, // Don't return password by default
  },
  role: {
    type: String,
    enum: ['patient', 'guardian', 'doctor', 'nurse', 'sanitation', 'admin'],
    required: [true, 'Role is required'],
  },
  status: {
    type: String,
    enum: ['active', 'disabled'],
    default: 'active',
  },
  onlineStatus: {
    type: String,
    enum: ['online', 'offline'],
    default: 'offline',
  },
  lastActiveAt: {
    type: Date,
    default: null,
  },
  totalLogins: {
    type: Number,
    default: 0,
  },
  assignedDoctor: {
    type: String,
    default: '',
  },
  assignedGuardian: {
    type: String,
    default: '',
  },
  assignedNurse: {
    type: String,
    default: '',
  },
  assignedGlove: {
    type: String,
    default: '',
  },
  profilePicture: {
    type: String,
    default: '',
  },
  isVerified: {
    type: Boolean,
    default: false,
  },
  googleId: {
    type: String,
    default: null,
  },
  otpCode: {
    type: String,
    select: false,
  },
  otpExpires: {
    type: Date,
    select: false,
  },
  refreshToken: {
    type: String,
    select: false,
  },
  verificationToken: {
    type: String,
    select: false,
  },
  verificationExpires: {
    type: Date,
    select: false,
  },
  resetPasswordToken: {
    type: String,
    select: false,
  },
  resetPasswordExpires: {
    type: Date,
    select: false,
  },
  lastLogin: {
    type: Date,
    default: null,
  },
}, {
  timestamps: true,
});

// Index for fast lookups
userSchema.index({ role: 1 });
userSchema.index({ googleId: 1 });

// Hash password before saving
userSchema.pre('save', async function () {
  if (!this.isModified('password') || !this.password) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Remove sensitive fields from JSON output
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.refreshToken;
  delete obj.verificationToken;
  delete obj.verificationExpires;
  delete obj.resetPasswordToken;
  delete obj.resetPasswordExpires;
  delete obj.__v;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
