const cloudinary = require('cloudinary').v2;
const fs = require('fs');
const path = require('path');
const { logger } = require('../utils/logger');

// Configure Cloudinary if credentials exist
const isCloudinaryConfigured = 
  process.env.CLOUDINARY_CLOUD_NAME && 
  process.env.CLOUDINARY_API_KEY && 
  process.env.CLOUDINARY_API_SECRET;

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
  });
  logger.info('Cloudinary Configured successfully.');
} else {
  logger.warn('Cloudinary credentials missing. Falling back to local file storage for uploads.');
}

/**
 * Uploads a file to Cloudinary, or saves it to local public/uploads directory as a fallback.
 * @param {string} localFilePath - Path of the file on disk
 * @param {string} folder - Destination folder name
 * @returns {Promise<{url: string, public_id: string}>}
 */
const uploadImage = async (localFilePath, folder = 'safeher') => {
  try {
    if (!localFilePath) {
      throw new Error('Local file path is required');
    }

    if (isCloudinaryConfigured) {
      const result = await cloudinary.uploader.upload(localFilePath, {
        folder: folder,
        resource_type: 'auto'
      });
      // Delete temporary file from local disk
      try {
        fs.unlinkSync(localFilePath);
      } catch (err) {
        logger.error(`Failed to delete temp file: ${err.message}`);
      }
      return {
        url: result.secure_url,
        public_id: result.public_id
      };
    } else {
      // Fallback: Move file to public static folder
      const fileName = path.basename(localFilePath);
      const publicDir = path.join(__dirname, '..', 'public', 'uploads');
      
      if (!fs.existsSync(publicDir)) {
        fs.mkdirSync(publicDir, { recursive: true });
      }

      const destPath = path.join(publicDir, fileName);
      fs.copyFileSync(localFilePath, destPath);
      
      try {
        fs.unlinkSync(localFilePath);
      } catch (err) {
        logger.error(`Failed to delete temp file: ${err.message}`);
      }

      const port = process.env.PORT || 5000;
      const url = `http://localhost:${port}/uploads/${fileName}`;
      
      return {
        url: url,
        public_id: fileName
      };
    }
  } catch (error) {
    logger.error(`Upload Error: ${error.message}`);
    // Attempt cleanup if file exists
    try {
      if (fs.existsSync(localFilePath)) {
        fs.unlinkSync(localFilePath);
      }
    } catch (e) {}
    throw error;
  }
};

/**
 * Uploads a data URI (e.g. an SOS photo/video captured in the browser)
 * directly to Cloudinary.
 * @param {string} dataUri - Full data URI (data:<mime>;base64,...)
 * @param {string} folder - Destination folder name
 * @param {string} resourceType - 'image', 'video' or 'auto'
 * @returns {Promise<string|null>} The secure URL, or null when Cloudinary
 *   is not configured or the upload fails — callers then fall back to
 *   storing the data URI itself.
 */
const uploadDataUri = async (dataUri, folder = 'safeher', resourceType = 'auto') => {
  if (!isCloudinaryConfigured || !dataUri) {
    return null;
  }
  try {
    const result = await cloudinary.uploader.upload(dataUri, {
      folder: folder,
      resource_type: resourceType
    });
    return result.secure_url;
  } catch (error) {
    logger.error(`Cloudinary data-URI upload failed: ${error.message}`);
    return null;
  }
};

module.exports = {
  cloudinary,
  uploadImage,
  uploadDataUri,
  isCloudinaryConfigured
};
