const { Schema, model } = require('mongoose');

const vendorSchema = new Schema(
  {
    businessName: { type: String, required: true, trim: true, maxlength: 120 },
    contactName: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    phone: { type: String, trim: true },
    companyUrl: { type: String, trim: true },
    industry: { type: String, trim: true, maxlength: 80 },
    about: { type: String, trim: true, maxlength: 1000 }
  },
  { timestamps: true }
);

module.exports = model('Vendor', vendorSchema);
