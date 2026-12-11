import { sendSuccess } from "../../utils/ApiResponse.js";
import * as milkPriceService from "./milkPrice.service.js";

export const listMilkPricesController = async (req, res, next) => {
  try {
    const prices = await milkPriceService.listMilkPrices(req.user.milkmanId);
    return sendSuccess(res, 200, prices, "Milk prices fetched");
  } catch (err) {
    next(err);
  }
};

export const upsertMilkPriceController = async (req, res, next) => {
  try {
    const price = await milkPriceService.upsertMilkPrice(req.user.milkmanId, req.body);
    return sendSuccess(res, 200, price, "Milk price saved");
  } catch (err) {
    next(err);
  }
};

export const getMyCurrentPricesController = async (req, res, next) => {
  try {
    const prices = await milkPriceService.getFarmerCurrentPrices(req.user.milkmanId, req.user.farmerId);
    return sendSuccess(res, 200, prices, "Current milk prices fetched");
  } catch (err) {
    next(err);
  }
};

export const getFarmerPricesForMilkmanController = async (req, res, next) => {
  try {
    const prices = await milkPriceService.getFarmerCurrentPrices(req.user.milkmanId, req.params.farmerId);
    return sendSuccess(res, 200, prices, "Farmer milk prices fetched");
  } catch (err) {
    next(err);
  }
};
