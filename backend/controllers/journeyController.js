const Journey = require('../models/Journey');
const SOSAlert = require('../models/SOSAlert');

const MIN_MINUTES = 5;
const MAX_MINUTES = 480;

const validCoords = (lat, lng) =>
  Number.isFinite(lat) && Number.isFinite(lng) &&
  lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

/** Fields safe to return to the journey owner. */
const ownView = (j) => ({
  id: j._id,
  destinationLabel: j.destinationLabel,
  note: j.note,
  status: j.status,
  shareToken: j.shareToken,
  startedAt: j.startedAt,
  expectedArrivalAt: j.expectedArrivalAt,
  arrivedAt: j.arrivedAt,
  lastLocation: j.lastLocation,
  alertId: j.alertId,
  createdAt: j.createdAt,
  updatedAt: j.updatedAt
});

// POST /api/journeys/start — start a journey (or a destination-less
// check-in timer when destinationLabel is empty).
const startJourney = async (req, res) => {
  const { destinationLabel = '', note = '' } = req.body || {};
  const minutes = Number(req.body?.minutes);
  const latitude = parseFloat(req.body?.latitude);
  const longitude = parseFloat(req.body?.longitude);

  if (!Number.isFinite(minutes) || minutes < MIN_MINUTES || minutes > MAX_MINUTES) {
    return res.status(400).json({ success: false, message: `Journey time must be between ${MIN_MINUTES} and ${MAX_MINUTES} minutes.` });
  }
  if (!validCoords(latitude, longitude)) {
    return res.status(400).json({ success: false, message: 'A valid current location is required to start a journey.' });
  }

  try {
    // One live journey per user: a new start supersedes the old one.
    await Journey.updateMany(
      { userId: req.user.id, status: { $in: ['active', 'alerted'] } },
      { $set: { status: 'cancelled' } }
    );

    const journey = await Journey.create({
      userId: req.user.id,
      destinationLabel: String(destinationLabel).slice(0, 120),
      note: String(note).slice(0, 300),
      expectedArrivalAt: new Date(Date.now() + minutes * 60 * 1000),
      lastLocation: { type: 'Point', coordinates: [longitude, latitude] },
      locationTrail: [{ coordinates: [longitude, latitude], at: new Date() }]
    });

    return res.status(201).json({ success: true, journey: ownView(journey) });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Could not start the journey.' });
  }
};

// POST /api/journeys/:id/location — throttled location ping from the
// traveller's device while the journey is live.
const updateLocation = async (req, res) => {
  const latitude = parseFloat(req.body?.latitude);
  const longitude = parseFloat(req.body?.longitude);
  if (!validCoords(latitude, longitude)) {
    return res.status(400).json({ success: false, message: 'Valid coordinates are required.' });
  }
  try {
    const journey = await Journey.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id, status: { $in: ['active', 'alerted'] } },
      {
        $set: { lastLocation: { type: 'Point', coordinates: [longitude, latitude] } },
        $push: { locationTrail: { $each: [{ coordinates: [longitude, latitude], at: new Date() }], $slice: -100 } }
      },
      { new: true }
    );
    if (!journey) return res.status(404).json({ success: false, message: 'Live journey not found.' });
    return res.json({ success: true, journey: ownView(journey) });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Could not update location.' });
  }
};

// POST /api/journeys/:id/arrived — "Main pahuch gayi". If the watcher
// already raised the journey SOS, arriving resolves that alert too.
const arrived = async (req, res) => {
  try {
    const journey = await Journey.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id, status: { $in: ['active', 'alerted'] } },
      { $set: { status: 'arrived', arrivedAt: new Date() } },
      { new: true }
    );
    if (!journey) return res.status(404).json({ success: false, message: 'Live journey not found.' });
    if (journey.alertId) {
      await SOSAlert.updateOne({ _id: journey.alertId, status: 'active' }, { $set: { status: 'resolved' } });
    }
    return res.json({ success: true, journey: ownView(journey) });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Could not confirm arrival.' });
  }
};

// POST /api/journeys/:id/extend — add minutes to the expected time.
const extend = async (req, res) => {
  const minutes = Number(req.body?.minutes);
  if (!Number.isFinite(minutes) || minutes < 5 || minutes > 120) {
    return res.status(400).json({ success: false, message: 'Extension must be between 5 and 120 minutes.' });
  }
  try {
    const journey = await Journey.findOne({ _id: req.params.id, userId: req.user.id, status: 'active' });
    if (!journey) return res.status(404).json({ success: false, message: 'Active journey not found.' });
    journey.expectedArrivalAt = new Date(journey.expectedArrivalAt.getTime() + minutes * 60 * 1000);
    await journey.save();
    return res.json({ success: true, journey: ownView(journey) });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Could not extend the journey.' });
  }
};

// POST /api/journeys/:id/cancel
const cancel = async (req, res) => {
  try {
    const journey = await Journey.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id, status: { $in: ['active', 'alerted'] } },
      { $set: { status: 'cancelled' } },
      { new: true }
    );
    if (!journey) return res.status(404).json({ success: false, message: 'Live journey not found.' });
    return res.json({ success: true, journey: ownView(journey) });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Could not cancel the journey.' });
  }
};

// GET /api/journeys/my-active — the caller's live journey, if any.
const myActive = async (req, res) => {
  try {
    const journey = await Journey.findOne({
      userId: req.user.id,
      status: { $in: ['active', 'alerted'] }
    }).sort({ createdAt: -1 });
    return res.json({ success: true, journey: journey ? ownView(journey) : null });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Could not load your journey.' });
  }
};

// GET /api/journeys/guardian-active — live journeys of the people the
// caller guards (approved relations only). Includes the share token
// so the guardian can open the public tracking page.
const guardianActive = async (req, res) => {
  try {
    const Guardian = require('../models/Guardian');
    const relations = await Guardian.find({ guardianId: req.user.id, status: 'approved' }).select('userId');
    const userIds = relations.map((r) => r.userId);
    if (userIds.length === 0) return res.json({ success: true, journeys: [] });
    const journeys = await Journey.find({
      userId: { $in: userIds },
      status: { $in: ['active', 'alerted'] }
    })
      .populate('userId', 'name')
      .sort({ createdAt: -1 });
    return res.json({
      success: true,
      journeys: journeys.map((j) => ({
        ...ownView(j),
        travellerName: j.userId?.name || 'Your contact'
      }))
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Could not load journeys.' });
  }
};

// GET /api/journeys/track/:token — PUBLIC. Whoever holds the link the
// traveller shared can follow the trip. Only the traveller's first
// name is exposed — no account details.
const trackPublic = async (req, res) => {
  try {
    const journey = await Journey.findOne({ shareToken: req.params.token })
      .populate('userId', 'name');
    if (!journey) return res.status(404).json({ success: false, message: 'This tracking link is not valid.' });
    const fullName = journey.userId?.name || 'Traveller';
    return res.json({
      success: true,
      journey: {
        travellerFirstName: fullName.trim().split(/\s+/)[0],
        destinationLabel: journey.destinationLabel,
        status: journey.status,
        startedAt: journey.startedAt,
        expectedArrivalAt: journey.expectedArrivalAt,
        arrivedAt: journey.arrivedAt,
        lastLocation: journey.lastLocation,
        trail: journey.locationTrail.slice(-100),
        updatedAt: journey.updatedAt
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Could not load this journey.' });
  }
};

module.exports = {
  startJourney,
  updateLocation,
  arrived,
  extend,
  cancel,
  myActive,
  guardianActive,
  trackPublic
};
