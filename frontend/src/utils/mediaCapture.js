// Helpers for the SOS media/battery enrichment (Order 1).
// Everything here is best-effort and honest: when the browser cannot
// provide a value (e.g. iPhone Safari has no Battery API), callers get
// null and simply omit the field — nothing is ever fabricated.

export const PHOTO_MAX_BYTES = 300 * 1024; // matches backend cap (decoded)
export const VIDEO_MAX_BYTES = 5 * 1024 * 1024; // matches backend cap (decoded)

/**
 * Battery level as an integer 0-100, or null when unavailable.
 */
export const readBatteryLevel = async () => {
  try {
    if (!navigator.getBattery) return null;
    const battery = await navigator.getBattery();
    if (!battery || typeof battery.level !== 'number') return null;
    return Math.round(battery.level * 100);
  } catch {
    return null;
  }
};

const decodedBytes = (dataUrl) => {
  const b64 = dataUrl.split(',')[1] || '';
  return Math.floor((b64.length * 3) / 4);
};

/**
 * Compress a picked image to a JPEG data URI whose decoded size is
 * <= PHOTO_MAX_BYTES. Resizes to max 1280 px on the long edge and
 * steps quality down until it fits.
 * Resolves { dataUrl } or { error: 'too-large' | 'not-image' | 'read-failed' }.
 */
export const compressImageToDataUri = (file) =>
  new Promise((resolve) => {
    if (!file || !file.type?.startsWith('image/')) {
      resolve({ error: 'not-image' });
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => resolve({ error: 'read-failed' });
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve({ error: 'read-failed' });
      img.onload = () => {
        try {
          const MAX_EDGE = 1280;
          const scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          for (const quality of [0.82, 0.7, 0.55, 0.4, 0.3]) {
            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            if (decodedBytes(dataUrl) <= PHOTO_MAX_BYTES) {
              resolve({ dataUrl });
              return;
            }
          }
          resolve({ error: 'too-large' });
        } catch {
          resolve({ error: 'read-failed' });
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

/**
 * Read a picked video clip as a data URI, enforcing the decoded cap.
 * Browsers cannot cheaply re-encode video, so an oversize clip is
 * rejected with a clear error instead of being silently truncated.
 * Resolves { dataUrl } or { error: 'too-large' | 'bad-type' | 'read-failed' }.
 */
export const videoFileToDataUri = (file) =>
  new Promise((resolve) => {
    if (!file) {
      resolve({ error: 'read-failed' });
      return;
    }
    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) {
      resolve({ error: 'bad-type' });
      return;
    }
    if (file.size > VIDEO_MAX_BYTES) {
      resolve({ error: 'too-large' });
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => resolve({ error: 'read-failed' });
    reader.onload = () => resolve({ dataUrl: reader.result });
    reader.readAsDataURL(file);
  });
