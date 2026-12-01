const Journey = require('../models/Journey');
const SOSAlert = require('../models/SOSAlert');
const Guardian = require('../models/Guardian');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendMail } = require('../config/mail');

/**
 * Journey expiry watcher.
 *
 * Every sweep (default 30s, JOURNEY_SWEEP_MS overrides — tests use a
 * short interval) finds journeys whose expected arrival time has
 * passed while still 'active'. Each is claimed atomically (status ->
 * 'alerted') so two sweeps can never double-alert, then a real SOS
 * alert is created at the traveller's last known location and every
 * approved guardian gets an in-app notification + email, mirroring
 * the manual SOS dispatch in sosController.
 *
 * Honest limit: the sweep runs while this backend process is awake.
 * The traveller's own open journey page also counts down locally and
 * keeps sending location pings, but the server-side alert is the one
 * that fires even if her phone dies — as long as the server is up.
 */
async function alertGuardians(journey) {
  const traveller = await User.findById(journey.userId).select('name phone');
  const name = traveller?.name || 'Your contact';
  const [lng, lat] = journey.lastLocation.coordinates;
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  const destText = journey.destinationLabel
    ? ` Destination: ${journey.destinationLabel}.`
    : '';

  const sos = await SOSAlert.create({
    userId: journey.userId,
    alertType: 'unsafe',
    source: 'journey',
    location: { type: 'Point', coordinates: [lng, lat] },
    browserInfo: {}
  });
  journey.alertId = sos._id;
  await journey.save();

  const guardians = await Guardian.find({
    userId: journey.userId,
    status: 'approved'
  }).populate('guardianId', 'name email');

  await Promise.allSettled(
    guardians.map(async (guard) => {
      const guardianUser = guard.guardianId;
      if (!guardianUser) return;
      await Notification.create({
        recipientId: guardianUser._id,
        title: `⏰ Journey Alert: ${name} did not check in`,
        message: `${name} started a SafeHer journey and did not confirm arrival in time.${destText} Last known location: ${mapsUrl}`,
        type: 'sos'
      });
      if (guardianUser.email) {
        await sendMail({
          to: guardianUser.email,
          subject: `⏰ Journey Alert: ${name} did not check in on SafeHer`,
          text: `${name} started a journey on SafeHer AI and did not confirm arrival by the expected time.${destText} Phone: ${traveller?.phone || 'Not provided'}. Last known location: ${mapsUrl}. Please check on them.`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 2px solid #f59e0b; border-radius: 10px;">
              <h2 style="color: #d97706; text-align: center; margin-top: 0;">⏰ JOURNEY CHECK-IN MISSED ⏰</h2>
              <p>Dear ${guardianUser.name},</p>
              <p style="font-size: 16px; color: #333;">
                Your contact, <strong>${name}</strong>, started a journey on SafeHer AI and
                <strong>did not confirm arrival</strong> by the expected time.
              </p>
              <div style="background-color: #fffbeb; padding: 15px; border-left: 4px solid #f59e0b; border-radius: 4px; margin: 20px 0;">
                ${journey.destinationLabel ? `<p style="margin: 5px 0;"><strong>Destination:</strong> ${journey.destinationLabel}</p>` : ''}
                <p style="margin: 5px 0;"><strong>Phone:</strong> ${traveller?.phone || 'Not provided'}</p>
                <p style="margin: 5px 0;"><strong>Expected by:</strong> ${new Date(journey.expectedArrivalAt).toLocaleString('en-IN')}</p>
              </div>
              <p style="text-align: center; margin: 30px 0;">
                <a href="${mapsUrl}" style="background-color: #d97706; color: white; padding: 14px 28px; text-decoration: none; border-radius: 5px; font-weight: bold; font-size: 16px; display: inline-block;">View Last Known Location</a>
              </p>
              <p>Please try to reach them, and contact local emergency services if you cannot.</p>
              <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
              <p style="font-size: 11px; color: #d97706; text-align: center; font-style: italic;">SafeHer AI Journey Watch.</p>
            </div>`
        });
      }
    })
  );
  return sos;
}

async function sweepOnce() {
  const due = await Journey.find({
    status: 'active',
    expectedArrivalAt: { $lte: new Date() }
  }).limit(20);
  for (const candidate of due) {
    // Atomic claim: only the sweep that flips active -> alerted alerts.
    const claimed = await Journey.findOneAndUpdate(
      { _id: candidate._id, status: 'active' },
      { $set: { status: 'alerted' } },
      { new: true }
    );
    if (!claimed) continue;
    try {
      await alertGuardians(claimed);
    } catch (err) {
      console.error(`Journey watcher: alert failed for journey ${claimed._id}:`, err.message);
    }
  }
}

function startJourneyWatcher() {
  const intervalMs = parseInt(process.env.JOURNEY_SWEEP_MS || '30000', 10);
  const timer = setInterval(() => {
    sweepOnce().catch((err) => console.error('Journey watcher sweep error:', err.message));
  }, intervalMs);
  if (typeof timer.unref === 'function') timer.unref();
  return timer;
}

module.exports = { startJourneyWatcher, sweepOnce };
