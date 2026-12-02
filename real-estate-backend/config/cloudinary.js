const cloudinary = require("cloudinary").v2;
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const isCloudinaryConfigured = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

const createUploadStorage = (folder, localDir, filenamePrefix = "file") => {
  if (isCloudinaryConfigured) {
    return new CloudinaryStorage({
      cloudinary,
      params: async (req, file) => ({
        folder: `bds-3man/${folder}`,
        resource_type: "auto",
      }),
    });
  }

  if (localDir && !fs.existsSync(localDir)) {
    fs.mkdirSync(localDir, { recursive: true });
  }

  return multer.diskStorage({
    destination: (req, file, cb) => cb(null, localDir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname || ".jpg");
      cb(null, `${filenamePrefix}_${Date.now()}_${Math.round(Math.random() * 1e6)}${ext}`);
    },
  });
};

const getFileUrl = (file, localPrefix = "/uploads") => {
  if (!file) return null;
  if (file.path && file.path.startsWith("http")) {
    return file.path;
  }
  return `${localPrefix}/${file.filename}`;
};

module.exports = {
  cloudinary,
  isCloudinaryConfigured,
  createUploadStorage,
  getFileUrl,
};
