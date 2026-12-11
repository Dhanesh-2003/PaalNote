import { sendSuccess } from "../../utils/ApiResponse.js";
import { saveCompressedImage } from "../../middlewares/upload.js";
import * as animalService from "./animal.service.js";

export const listAnimalsController = async (req, res, next) => {
  try {
    const data = await animalService.listFarmerAnimals(req.user.farmerId);
    return sendSuccess(res, 200, data, "Cattle fetched");
  } catch (err) {
    next(err);
  }
};

export const createAnimalController = async (req, res, next) => {
  try {
    let photoUrl = null;
    if (req.file) {
      photoUrl = await saveCompressedImage(req.file.buffer, "cattle", { width: 700 });
    }
    const animal = await animalService.createAnimal({
      farmerId: req.user.farmerId,
      milkmanId: req.user.milkmanId,
      name: req.body.name,
      type: req.body.type,
      tagNumber: req.body.tagNumber,
      photoUrl,
    });
    return sendSuccess(res, 201, animal, "Animal added");
  } catch (err) {
    next(err);
  }
};

export const addHealthRecordController = async (req, res, next) => {
  try {
    const animal = await animalService.addAnimalHealthRecord(
      req.user.farmerId,
      req.params.id,
      req.body
    );
    return sendSuccess(res, 201, animal, "Health/injection record added");
  } catch (err) {
    next(err);
  }
};

export const updateAnimalController = async (req, res, next) => {
  try {
    const updates = { ...req.body };
    if (req.file) {
      updates.photoUrl = await saveCompressedImage(req.file.buffer, "cattle", { width: 700 });
    }
    const animal = await animalService.updateAnimal(req.user.farmerId, req.params.id, updates);
    return sendSuccess(res, 200, animal, "Animal updated successfully");
  } catch (err) {
    next(err);
  }
};

export const deleteAnimalController = async (req, res, next) => {
  try {
    const data = await animalService.deleteAnimal(req.user.farmerId, req.params.id);
    return sendSuccess(res, 200, data, "Animal deleted successfully");
  } catch (err) {
    next(err);
  }
};
