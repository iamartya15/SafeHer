const mongoose = require('mongoose');

const sosAlertSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true
      }
    },
    alertType: {
      type: String,
      enum: ['unsafe', 'threat', 'police'],
      default: 'unsafe'
    },
    source: {
      // How this alert was raised. 'journey' = the check-in timer
      // expired without an arrival confirmation (see journeyWatcher).
      type: String,
      enum: ['manual', 'guest', 'journey'],
      default: 'manual'
    },
    batteryLevel: {
      // Only stored when the triggering device actually reported it
      // (navigator.getBattery). Never defaulted or fabricated.
      type: Number,
      min: 0,
      max: 100,
      default: null
    },
    photoData: {
      // Optional one-tap photo, stored as a data URI (image/jpeg|png|webp,
      // base64). Decoded size is capped at 300 KB in the controller.
      // Known limitation: media lives on the alert document, not in
      // object storage — fine for one small attachment per alert.
      type: String,
      default: null
    },
    videoData: {
      // Optional short clip, data URI (video/mp4|webm|quicktime, base64),
      // decoded size capped at 5 MB in the controller.
      type: String,
      default: null
    },
    photoUrl: {
      // Cloudinary URL for the attached photo when object storage is
      // configured; the controller then leaves photoData null so the
      // heavy data URI is not duplicated onto the alert document.
      type: String,
      default: null
    },
    videoUrl: {
      // Cloudinary URL for the attached clip, same arrangement as photoUrl.
      type: String,
      default: null
    },
    browserInfo: {
      userAgent: String,
      platform: String,
      screenResolution: String
    },
    status: {
      type: String,
      enum: ['active', 'resolved'],
      default: 'active'
    }
  },
  {
    timestamps: true
  }
);

sosAlertSchema.index({ location: '2dsphere' });
sosAlertSchema.index({ status: 1, createdAt: -1 });
sosAlertSchema.index({ userId: 1, status: 1 });

module.exports = mongoose.model('SOSAlert', sosAlertSchema);
