const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema({
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  patientName: {
    type: String,
    default: '',
    trim: true,
  },
  doctor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  prescription: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Prescription',
    default: null,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  strength: {
    type: String,
    default: '',
    trim: true,
  },
  dosage: {
    type: String,
    default: '1 tablet',
    trim: true,
  },
  frequency: {
    type: String,
    default: '',
    trim: true,
  },
  timings: [{
    type: String,
    enum: ['morning', 'afternoon', 'night'],
  }],
  timingHours: {
    morning: { type: String, default: '08:00' },
    afternoon: { type: String, default: '14:00' },
    night: { type: String, default: '20:00' },
  },
  foodInstruction: {
    type: String,
    enum: ['before_food', 'after_food', 'with_food', 'empty_stomach', 'any'],
    default: 'after_food',
  },
  startDate: {
    type: Date,
    required: true,
  },
  endDate: {
    type: Date,
    required: true,
  },
  instructions: {
    type: String,
    default: '',
  },
  status: {
    type: String,
    enum: ['active', 'completed', 'stopped'],
    default: 'active',
  },
  stoppedAt: {
    type: Date,
    default: null,
  },
  stoppedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
}, {
  timestamps: true,
});

medicineSchema.index({ patient: 1, status: 1 });
medicineSchema.index({ doctor: 1 });
medicineSchema.index({ prescription: 1 });
medicineSchema.index({ endDate: 1, status: 1 });

module.exports = mongoose.model('Medicine', medicineSchema);
