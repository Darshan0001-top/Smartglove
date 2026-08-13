const mongoose = require('mongoose');

const prescriptionSchema = new mongoose.Schema({
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  doctor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  medicines: [{
    name: { type: String, required: true },
    dosage: { type: String, required: true },
    frequency: { type: String, required: true },
    times: [String],
    duration: String,
  }],
  diagnosis: {
    type: String,
    default: '',
  },
  notes: {
    type: String,
    default: '',
  },
  date: {
    type: Date,
    default: Date.now,
  },
  source: {
    type: String,
    enum: ['manual', 'ai_extracted'],
    default: 'manual',
  },
  prescriptionImage: {
    type: String,
    default: '',
  },
  aiExtractedData: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  doctorConfirmed: {
    type: Boolean,
    default: false,
  },
  confirmedAt: {
    type: Date,
    default: null,
  },
}, {
  timestamps: true,
});

prescriptionSchema.index({ patient: 1 });
prescriptionSchema.index({ doctor: 1 });

module.exports = mongoose.model('Prescription', prescriptionSchema);
