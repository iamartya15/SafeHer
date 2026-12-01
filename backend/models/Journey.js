const mongoose = require('mongoose');
const crypto = require('crypto');

/**
 * Journey — a timed trip share (Hollie Guard-style journey tracking +
 * check-in timer in one model).
 *
 * The traveller starts a journey with an expected arrival time and
 * shares a public link (shareToken). While active, the client posts
 * location updates. If the expected time passes with no "arrived"
 * confirmation, the journey watcher creates a real SOS alert and
 * notifies the traveller's approved guardians.
 *
 * destinationLabel may be empty — that is the pure check-in timer
 * mode ("check on me in 30 minutes"), which works the same way.
 */
const journeySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    destinationLabel: {
      type: String,
      trim: true,
      default: ''
    },
    note: {
      type: String,
      trim: true,
      default: ''
    },
    shareToken: {
      type: String,
      unique: true,
      index: true,
      default: () => crypto.randomBytes(18).toString('hex')
    },
    status: {
      type: String,
      enum: ['active', 'arrived', 'alerted', 'cancelled'],
      default: 'active'
    },
    startedAt: {
      type: Date,
      default: Date.now
    },
    expectedArrivalAt: {
      type: Date,
      required: true
    },
    arrivedAt: {
      type: Date,
      default: null
    },
    lastLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true
      }
    },
    locationTrail: [
      {
        _id: false,
        coordinates: { type: [Number] },
        at: { type: Date, default: Date.now }
      }
    ],
    alertId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SOSAlert',
      default: null
    }
  },
  {
    timestamps: true
  }
);

journeySchema.index({ userId: 1, status: 1 });
journeySchema.index({ status: 1, expectedArrivalAt: 1 });

module.exports = mongoose.model('Journey', journeySchema);
