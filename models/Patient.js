const mongoose = require('mongoose');

const patientSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  bed: {
    type: String,
    default: '1',
  },
  ward: {
    type: String,
    default: '1',
  },
  doctor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  guardian: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  nurses: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  }],
  vitals: {
    bp: { type: String, default: '120/80' },
    sugar: { type: Number, default: 100 },
    pulse: { type: Number, default: 72 },
    temp: { type: Number, default: 98.6 },
  },
  medicines: [{
    name: String,
    dosage: String,
    times: [String],
    taken: [Boolean],
  }],
  condition: {
    type: String,
    default: '',
  },
  admissionDate: {
    type: Date,
    default: Date.now,
  },
  dischargeDate: {
    type: Date,
    default: null,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

patientSchema.index({ doctor: 1 });
patientSchema.index({ guardian: 1 });
patientSchema.index({ nurses: 1 });

module.exports = mongoose.model('Patient', patientSchema);
