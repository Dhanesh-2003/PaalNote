import { sendSuccess } from "../../utils/ApiResponse.js";
import * as ocrService from "./ocr.service.js";

export const extractTableController = async (req, res, next) => {
  try {
    const data = await ocrService.extractTableWithGemini(req.file);
    return sendSuccess(res, 200, data, "Table extracted and validated");
  } catch (err) {
    next(err);
  }
};

export const extractTableBatchController = async (req, res, next) => {
  try {
    const data = await ocrService.extractTableBatchWithGemini(req.files || []);
    return sendSuccess(res, 200, data, "Multi-photo tables extracted and validated");
  } catch (err) {
    next(err);
  }
};

export const extractMultiPhotoOcrController = async (req, res, next) => {
  try {
    const data = await ocrService.extractMultiPhotoOcr({
      files: req.files || [],
      month: req.body.month,
    });
    return sendSuccess(res, 200, data, "OCR extraction completed");
  } catch (err) {
    next(err);
  }
};

export const submitReviewedOcrController = async (req, res, next) => {
  try {
    const submission = await ocrService.submitReviewedOcrToMilkman({
      farmerId: req.user.farmerId,
      milkmanId: req.user.milkmanId,
      month: req.body.month,
      records: req.body.records,
      imageUrls: req.body.imageUrls,
    });
    return sendSuccess(res, 201, submission, "Verified OCR logbook sent to your Milkman!");
  } catch (err) {
    next(err);
  }
};

export const uploadOcrController = async (req, res, next) => {
  try {
    const submission = await ocrService.createOcrSubmission({
      farmerId: req.user.farmerId,
      milkmanId: req.user.milkmanId,
      file: req.file,
      rawEntries: req.body.entries,
    });
    return sendSuccess(res, 201, submission, "Notebook OCR converted and sent to Milkman");
  } catch (err) {
    next(err);
  }
};

export const listMyOcrController = async (req, res, next) => {
  try {
    const submissions = await ocrService.listMyOcrSubmissions(req.user.farmerId);
    return sendSuccess(res, 200, submissions, "OCR submissions fetched");
  } catch (err) {
    next(err);
  }
};

export const listIncomingOcrController = async (req, res, next) => {
  try {
    const submissions = await ocrService.listIncomingOcrSubmissions(req.user.milkmanId, req.query);
    return sendSuccess(res, 200, submissions, "Incoming OCR submissions fetched");
  } catch (err) {
    next(err);
  }
};
