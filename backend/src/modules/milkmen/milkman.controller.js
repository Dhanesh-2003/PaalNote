import { sendSuccess } from "../../utils/ApiResponse.js";
import { saveCompressedImage } from "../../middlewares/upload.js";
import * as milkmanService from "./milkman.service.js";

export const listMilkmenController = async (req, res, next) => {
  try {
    const { items, meta } = await milkmanService.listMilkmen(req.query);
    return sendSuccess(res, 200, items, "Milkmen fetched", meta);
  } catch (err) {
    next(err);
  }
};

export const approveMilkmanController = async (req, res, next) => {
  try {
    const data = await milkmanService.approveMilkman(req.params.id, req.user.id);
    return sendSuccess(res, 200, data, "Milkman approved and credentials generated");
  } catch (err) {
    next(err);
  }
};

export const rejectMilkmanController = async (req, res, next) => {
  try {
    const data = await milkmanService.rejectMilkman(req.params.id, req.user.id);
    return sendSuccess(res, 200, data, "Milkman rejected");
  } catch (err) {
    next(err);
  }
};

export const getMyProfileController = async (req, res, next) => {
  try {
    const data = await milkmanService.getMilkmanProfile(req.user.milkmanId);
    return sendSuccess(res, 200, data, "Profile fetched");
  } catch (err) {
    next(err);
  }
};

export const updateMyProfileController = async (req, res, next) => {
  try {
    const updates = { ...req.body };
    if (req.file) {
      updates.profilePhoto = await saveCompressedImage(req.file.buffer, "milkmen", { width: 512 });
    }
    const data = await milkmanService.updateMilkmanProfile(req.user.milkmanId, updates);
    return sendSuccess(res, 200, data, "Profile updated");
  } catch (err) {
    next(err);
  }
};
