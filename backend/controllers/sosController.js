const SOSAlert = require('../models/SOSAlert');
const Guardian = require('../models/Guardian');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { sendMail } = require('../config/mail');
const { uploadDataUri } = require('../config/cloudinary');
const mongoose = require('mongoose');
const { formatDateTime } = require('../utils/dateFormatter');

// Media caps for SOS attachments (decoded bytes, not base64 length)
const PHOTO_MAX_BYTES = 300 * 1024; // 300 KB
const VIDEO_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Validate an optional media data URI from the SOS body.
 * Returns { value } (null when absent), or { error } with a client message.
 * Only the declared mime families are accepted; size is measured on the
 * decoded payload so the cap cannot be dodged with padding tricks.
 */
const validateMediaData = (raw, kind) => {
  if (raw === undefined || raw === null || raw === '') return { value: null };
  const isPhoto = kind === 'photo';
  const pattern = isPhoto
    ? /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/
    : /^data:video\/(mp4|webm|quicktime);base64,([A-Za-z0-9+/=]+)$/;
  const max = isPhoto ? PHOTO_MAX_BYTES : VIDEO_MAX_BYTES;
  if (typeof raw !== 'string' || !pattern.test(raw)) {
    return { error: `Invalid ${kind} format. Expected a ${isPhoto ? 'JPEG, PNG or WebP image' : 'MP4, WebM or MOV video'} as a data URI.` };
  }
  const decoded = Buffer.from(raw.split(',')[1], 'base64');
  if (decoded.length === 0) return { error: `The attached ${kind} is empty.` };
  if (decoded.length > max) {
    return { error: `The attached ${kind} is too large (max ${isPhoto ? '300 KB' : '5 MB'}).` };
  }
  return { value: raw };
};

/** Strip heavy media from an alert payload; expose presence flags instead.
 *  Cloudinary URLs are light, so they stay in the payload for display. */
const presentAlert = (sos) => {
  if (!sos) return sos;
  const obj = typeof sos.toObject === 'function' ? sos.toObject() : { ...sos };
  obj.hasPhoto = Boolean(obj.photoData || obj.photoUrl);
  obj.hasVideo = Boolean(obj.videoData || obj.videoUrl);
  delete obj.photoData;
  delete obj.videoData;
  return obj;
};

/**
 * Trigger SOS Alert
 */
const triggerSOS = async (req, res, next) => {
  const { latitude, longitude, browserInfo } = req.body;
  const alertType = ['unsafe', 'threat', 'police'].includes(req.body.alertType) ? req.body.alertType : 'unsafe';
  const alertLabel = { unsafe: 'Feeling Unsafe', threat: 'Facing a Threat', police: 'Police Help Needed' }[alertType];

  // Battery: store only a real reported value (0-100). Anything else
  // (absent, non-numeric, out of range) stays null — never fabricated.
  const rawBattery = req.body.batteryLevel;
  const batteryLevel =
    typeof rawBattery === 'number' && Number.isFinite(rawBattery) && rawBattery >= 0 && rawBattery <= 100
      ? Math.round(rawBattery)
      : null;

  const photo = validateMediaData(req.body.photoData, 'photo');
  if (photo.error) return res.status(400).json({ success: false, message: photo.error });
  const video = validateMediaData(req.body.videoData, 'video');
  if (video.error) return res.status(400).json({ success: false, message: video.error });

  // Prefer object storage: when Cloudinary is configured, upload the
  // media and keep only its URL on the alert. When it is not configured
  // (or an upload fails), store the data URI on the document as before.
  let photoData = photo.value;
  let photoUrl = null;
  if (photo.value) {
    photoUrl = await uploadDataUri(photo.value, 'safeher_sos', 'image');
    if (photoUrl) photoData = null;
  }
  let videoData = video.value;
  let videoUrl = null;
  if (video.value) {
    videoUrl = await uploadDataUri(video.value, 'safeher_sos', 'video');
    if (videoUrl) videoData = null;
  }

  try {
    // 1. Create SOS Alert Record
    const sos = await SOSAlert.create({
      userId: req.user.id,
      alertType,
      location: {
        type: 'Point',
        coordinates: [parseFloat(longitude), parseFloat(latitude)] // [lng, lat]
      },
      batteryLevel,
      photoData,
      videoData,
      photoUrl,
      videoUrl,
      browserInfo: browserInfo || {}
    });

    // 2. Fetch approved guardians
    const guardiansList = await Guardian.find({
      userId: req.user.id,
      status: 'approved'
    }).populate('guardianId', 'name email');

    // 3. Create emergency Google Maps URL
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;

    // 4. Send email notification to each guardian
    const emailPromises = guardiansList.map(async (guard) => {
      const guardianUser = guard.guardianId;
      if (!guardianUser || !guardianUser.email) return;

      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 2px solid #ef4444; border-radius: 10px;">
          <h2 style="color: #ef4444; text-align: center; margin-top: 0;">🚨 EMERGENCY SOS ALERT 🚨</h2>
          <p>Dear ${guardianUser.name},</p>
          <p style="font-size: 16px; font-weight: bold; color: #333;">
            Your contact, <strong>${req.user.name}</strong>, has triggered an emergency SOS alert from SafeHer AI!
          </p>
          
          <div style="background-color: #fef2f2; padding: 15px; border-left: 4px solid #ef4444; border-radius: 4px; margin: 20px 0;">
            <p style="margin: 5px 0;"><strong>Alert Type:</strong> ${alertLabel}</p>
            <p style="margin: 5px 0;"><strong>User:</strong> ${req.user.name}</p>
            <p style="margin: 5px 0;"><strong>Phone:</strong> ${req.user.phone || 'Not provided'}</p>
            <p style="margin: 5px 0;"><strong>Battery Level:</strong> ${batteryLevel !== null ? `${batteryLevel}%` : 'Not shared by the device'}</p>
            ${photo.value ? '<p style="margin: 5px 0;"><strong>Photo:</strong> A photo is attached to this alert — open the SafeHer app to view it.</p>' : ''}
            ${video.value ? '<p style="margin: 5px 0;"><strong>Video:</strong> A short video clip is attached to this alert — open the SafeHer app to view it.</p>' : ''}
            <p style="margin: 5px 0;"><strong>Timestamp:</strong> ${formatDateTime(sos.createdAt)}</p>
          </div>

          <p style="text-align: center; margin: 30px 0;">
            <a href="${mapsUrl}" style="background-color: #ef4444; color: white; padding: 14px 28px; text-decoration: none; border-radius: 5px; font-weight: bold; font-size: 16px; display: inline-block; box-shadow: 0 4px 6px -1px rgba(239, 68, 68, 0.4);">
              View Real-time Location on Maps
            </a>
          </p>

          <p>Please check on them or call local emergency services immediately.</p>
          <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
          <p style="font-size: 11px; color: #ef4444; text-align: center; font-style: italic;">SafeHer AI Emergency Dispatch System.</p>
        </div>
      `;

      const batteryText = batteryLevel !== null ? ` Battery: ${batteryLevel}%.` : '';
      const mediaText = `${photo.value ? ' A photo is attached — open the SafeHer app to view it.' : ''}${video.value ? ' A short video clip is attached in the app.' : ''}`;

      // Create Notification Record for Guardian in DB FIRST (ensures DB write succeeds even if SMTP fails)
      await Notification.create({
        recipientId: guardianUser._id,
        title: `🚨 EMERGENCY: SOS Alert from ${req.user.name}`,
        message: `${req.user.name} has triggered an SOS alert (${alertLabel}).${batteryText} Check their location immediately.${mediaText}`,
        type: 'sos'
      });

      // Dispatch Email
      await sendMail({
        to: guardianUser.email,
        subject: `🚨 EMERGENCY: SOS Alert from ${req.user.name}!`,
        text: `EMERGENCY ALERT: ${req.user.name} has triggered SOS. Location: ${mapsUrl}. Phone: ${req.user.phone || 'N/A'}.${batteryText}${mediaText}`,
        html: emailHtml
      });
    });

    // Execute email dispatch in the background to ensure instant API response during emergencies
    Promise.all(emailPromises).catch((err) => {
      console.error('Background SOS Dispatch Error:', err);
    });

    res.status(201).json({
      success: true,
      message: 'SOS Alert triggered successfully. Guardians have been notified.',
      sos: presentAlert(sos)
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Resolve SOS Alert
 */
const resolveSOS = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid SOS ID format' });
    }
    const sos = await SOSAlert.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id, status: 'active' },
      { status: 'resolved' },
      { new: true }
    );

    if (!sos) {
      return res.status(404).json({ success: false, message: 'Active SOS alert not found or already resolved' });
    }

    // Notify guardians that the emergency has been resolved
    const guardiansList = await Guardian.find({
      userId: req.user.id,
      status: 'approved'
    }).populate('guardianId', 'name email');

    guardiansList.forEach(async (guard) => {
      const guardianUser = guard.guardianId;
      if (!guardianUser) return;

      await Notification.create({
        recipientId: guardianUser._id,
        title: `✅ SOS Resolved: ${req.user.name}`,
        message: `${req.user.name} has marked their emergency alert as resolved.`,
        type: 'system'
      });
    });

    res.status(200).json({
      success: true,
      message: 'SOS Alert resolved successfully',
      sos: presentAlert(sos)
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Active SOS Alert for User
 */
const getActiveSOS = async (req, res, next) => {
  try {
    const sos = await SOSAlert.findOne({ userId: req.user.id, status: 'active' }).sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      hasActiveSos: !!sos,
      sos: presentAlert(sos)
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get SOS History
 */
const getSOSHistory = async (req, res, next) => {
  try {
    const history = await SOSAlert.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(20);

    res.status(200).json({
      success: true,
      history: history.map(presentAlert)
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  triggerSOS,
  resolveSOS,
  getActiveSOS,
  getSOSHistory
};
