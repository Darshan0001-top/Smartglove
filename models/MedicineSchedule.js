const mongoose = require('mongoose');

const medicineScheduleSchema = new mongoose.Schema({
  medicine: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Medicine',
    required: true,
  },
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  scheduledDate: {
    type: Date,
    required: true,
  },
  scheduledTime: {
    type: String,
    required: true,
  },
  timingLabel: {
    type: String,
    enum: ['morning', 'afternoon', 'night'],
    required: true,
  },
  status: {
    type: String,
    enum: ['pending', 'taken', 'missed', 'skipped'],
    default: 'pending',
  },
  takenAt: {
    type: Date,
    default: null,
  },
  markedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  notes: {
    type: String,
    default: '',
  },
  gracePeriodMinutes: {
    type: Number,
    default: 60,
  },
}, {
  timestamps: true,
});

// Compound unique index to prevent duplicate schedule entries
medicineScheduleSchema.index(
  { medicine: 1, scheduledDate: 1, timingLabel: 1 },
  { unique: true }
);
medicineScheduleSchema.index({ patient: 1, scheduledDate: 1 });
medicineScheduleSchema.index({ patient: 1, status: 1 });
medicineScheduleSchema.index({ status: 1, scheduledDate: 1, scheduledTime: 1 });

module.exports = mongoose.model('MedicineSchedule', medicineScheduleSchema);
