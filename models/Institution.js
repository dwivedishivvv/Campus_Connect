const { Schema, model } = require('mongoose');
const { PHASES } = require('../utils/validate');

const tierSchema = new Schema(
  {
    phase: { type: String, enum: PHASES, required: true },
    askingPrice: { type: Number, required: true, min: 0 },
    capacity: { type: Number, default: 1, min: 1, max: 1000 },
    perks: { type: String, trim: true, maxlength: 1000 },
    expiresAt: Date
  },
  { _id: false }
);

const institutionSchema = new Schema(
  {
    institutionName: { type: String, required: true, trim: true, maxlength: 150 },
    contactName: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    phone: { type: String, trim: true },
    city: { type: String, trim: true, maxlength: 80 },
    eventName: { type: String, trim: true, maxlength: 150 },
    about: { type: String, trim: true, maxlength: 1000 },
    website: { type: String, trim: true, maxlength: 200 },
    tiers: { type: [tierSchema], default: [] }
  },
  { timestamps: true }
);

module.exports = model('Institution', institutionSchema);
