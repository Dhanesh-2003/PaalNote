import { sendSuccess } from "../../utils/ApiResponse.js";
import * as advanceService from "./advance.service.js";

export const listAdvancesController = async (req, res, next) => {
  try {
    const advances = await advanceService.listAdvances(req.user, req.query);
    return sendSuccess(res, 200, advances, "Advances fetched");
  } catch (err) {
    next(err);
  }
};

export const createAdvanceController = async (req, res, next) => {
  try {
    const data = await advanceService.createAdvance(req.user.milkmanId, req.body);
    return sendSuccess(res, 201, data, "Advance recorded");
  } catch (err) {
    next(err);
  }
};
