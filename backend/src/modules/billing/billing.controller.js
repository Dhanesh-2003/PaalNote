import { sendSuccess } from "../../utils/ApiResponse.js";
import * as billingService from "./billing.service.js";

export const listBillsController = async (req, res, next) => {
  try {
    const { items, meta } = await billingService.listBills(req.user, req.query);
    return sendSuccess(res, 200, items, "Bills fetched", meta);
  } catch (err) {
    next(err);
  }
};

export const generateBillController = async (req, res, next) => {
  try {
    const bill = await billingService.generateBill(req.user.milkmanId, req.body);
    return sendSuccess(res, 201, bill, "Bill generated successfully");
  } catch (err) {
    next(err);
  }
};

export const farmerAcceptMonthlyController = async (req, res, next) => {
  try {
    const data = await billingService.farmerAcceptMonthlyRecord(
      req.user.farmerId,
      req.user.milkmanId,
      req.body.month
    );
    return sendSuccess(res, 200, data, data.message);
  } catch (err) {
    next(err);
  }
};

export const checkFarmerMonthBilledController = async (req, res, next) => {
  try {
    const data = await billingService.checkFarmerMonthBilled(req.user.farmerId, req.query.month);
    return sendSuccess(res, 200, data, "Month billing status checked");
  } catch (err) {
    next(err);
  }
};
