const { Schema, model, Types } = require('mongoose');

const notificationSchema = new Schema(
  {
    recipient: { type: Types.ObjectId, required: true },
    recipientRole: { type: String, enum: ['vendor', 'institution'], required: true },
    type: {
      type: String,
      enum: ['offer_received', 'offer_accepted', 'offer_rejected', 'offer_reopened', 'offer_withdrawn'],
      required: true
    },
    title: { type: String, required: true, maxlength: 140 },
    message: { type: String, maxlength: 400 },
    link: { type: String, maxlength: 200 },
    read: { type: Boolean, default: false }
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, recipientRole: 1, createdAt: -1 });

module.exports = model('Notification', notificationSchema);
