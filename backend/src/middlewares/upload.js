import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import multer from "multer";
import sharp from "sharp";
import { ApiError } from "../utils/ApiError.js";

const UPLOAD_ROOT = path.resolve(process.cwd(), "storage", "uploads");

export const uploadImageMemory = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new ApiError(400, "Only image files are allowed"));
    }
    cb(null, true);
  },
});

const OCR_ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

export const uploadOcrImageMemory = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (OCR_ALLOWED_MIMES.has(file.mimetype) || [".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"].includes(ext)) {
      return cb(null, true);
    }
    cb(new ApiError(400, "Unsupported file type. Allowed: JPG, PNG, WebP, HEIC"));
  },
});

const ALLOWED_UPLOAD_FOLDERS = new Set(["general", "cattle", "milkmen", "farmers", "notebooks"]);

export const saveCompressedImage = async (fileBuffer, folder = "general", options = {}) => {
  const { width = 900, quality = 80 } = options;
  const safeFolder = String(folder || "general").trim();
  if (!ALLOWED_UPLOAD_FOLDERS.has(safeFolder)) {
    throw new ApiError(400, "Invalid upload folder");
  }

  const targetDir = path.resolve(UPLOAD_ROOT, safeFolder);
  if (!targetDir.startsWith(UPLOAD_ROOT + path.sep)) {
    throw new ApiError(400, "Invalid upload directory path");
  }
  await fs.mkdir(targetDir, { recursive: true });

  const fileName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.webp`;
  const outputPath = path.resolve(targetDir, fileName);
  if (!outputPath.startsWith(targetDir + path.sep)) {
    throw new ApiError(400, "Invalid upload file path");
  }

  await sharp(fileBuffer)
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality })
    .toFile(outputPath);

  return `/uploads/${safeFolder}/${fileName}`;
};
