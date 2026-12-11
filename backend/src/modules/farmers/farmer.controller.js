import { sendSuccess } from "../../utils/ApiResponse.js";
import { saveCompressedImage } from "../../middlewares/upload.js";
import * as farmerService from "./farmer.service.js";

export const createFarmerController = async (req, res, next) => {
  try {
    const payload = { ...req.body };
    if (req.file) {
      payload.profilePhoto = await saveCompressedImage(req.file.buffer, "farmers", { width: 512 });
    }
    const data = await farmerService.createFarmerByMilkman(req.user.milkmanId, payload);
    return sendSuccess(res, 201, data, "Farmer created and approved");
  } catch (err) {
    next(err);
  }
};

export const listFarmersController = async (req, res, next) => {
  try {
    const { items, meta } = await farmerService.listFarmersForMilkman(req.user.milkmanId, req.query);
    return sendSuccess(res, 200, items, "Farmers fetched", meta);
  } catch (err) {
    next(err);
  }
};

export const approveFarmerController = async (req, res, next) => {
  try {
    const data = await farmerService.updateFarmerStatus(req.user.milkmanId, req.params.id, "ACTIVE");
    return sendSuccess(res, 200, data, "Farmer approved");
  } catch (err) {
    next(err);
  }
};

export const rejectFarmerController = async (req, res, next) => {
  try {
    const data = await farmerService.updateFarmerStatus(req.user.milkmanId, req.params.id, "REJECTED");
    return sendSuccess(res, 200, data, "Farmer rejected");
  } catch (err) {
    next(err);
  }
};

export const suspendFarmerController = async (req, res, next) => {
  try {
    const data = await farmerService.updateFarmerStatus(req.user.milkmanId, req.params.id, "SUSPENDED");
    return sendSuccess(res, 200, data, "Farmer suspended and login restricted");
  } catch (err) {
    next(err);
  }
};

export const deleteFarmerController = async (req, res, next) => {
  try {
    const data = await farmerService.deleteFarmer(req.user.milkmanId, req.params.id);
    return sendSuccess(res, 200, data, "Farmer deleted and login access removed");
  } catch (err) {
    next(err);
  }
};

export const getMyFarmerProfileController = async (req, res, next) => {
  try {
    const data = await farmerService.getFarmerProfile(req.user.farmerId);
    return sendSuccess(res, 200, data, "Farmer profile fetched");
  } catch (err) {
    next(err);
  }
};

export const updateMyFarmerProfileController = async (req, res, next) => {
  try {
    const updates = { ...req.body };
    if (req.file) {
      updates.profilePhoto = await saveCompressedImage(req.file.buffer, "farmers", { width: 512 });
    }
    const data = await farmerService.updateFarmerProfile(req.user.farmerId, updates);
    return sendSuccess(res, 200, data, "Farmer profile updated");
  } catch (err) {
    next(err);
  }
};
