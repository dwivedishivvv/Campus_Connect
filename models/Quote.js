const { Schema, model, Types } = require('mongoose');
const { PHASES } = require('../utils/validate');

const quoteSchema = new Schema(
  {
    vendor: { type: Types.ObjectId, ref: 'Vendor', required: true, index: true },
    institution: { type: Types.ObjectId, ref: 'Institution', required: true, index: true },
    tierPhase: { type: String, enum: PHASES, required: true },
    vendorAmount: { type: Number, required: true, min: 0 },
    institutionExpectation: { type: Number, required: true },
    status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
    notes: { type: String, trim: true, maxlength: 1000 }
  },
  { timestamps: true }
);

module.exports = model('Quote', quoteSchema);
