const mongoose = require('mongoose');

const claimSchema = new mongoose.Schema(
  {
    report: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Report',
      required: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    claimant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    message: { type: String, required: true, trim: true, maxlength: 1500 },
    identifyingDetails: { type: String, required: true, trim: true, maxlength: 1500 },
    contactInfo: { type: String, required: true, trim: true, maxlength: 250 },
    status: {
      type: String,
      enum: ['Pending', 'Accepted', 'Rejected'],
      default: 'Pending',
      index: true,
    },
    rejectionReason: { type: String, default: '', trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

claimSchema.index({ report: 1, claimant: 1, status: 1 });
module.exports = mongoose.model('Claim', claimSchema);
