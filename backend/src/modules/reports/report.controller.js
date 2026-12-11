import { sendSuccess } from "../../utils/ApiResponse.js";
import * as reportService from "./report.service.js";

export const milkmanDashboardController = async (req, res, next) => {
  try {
    const data = await reportService.getMilkmanDashboardAnalytics(req.user.milkmanId);
    return sendSuccess(res, 200, data, "Milkman analytics loaded");
  } catch (err) {
    next(err);
  }
};

export const farmerDashboardController = async (req, res, next) => {
  try {
    const data = await reportService.getFarmerDashboardAnalytics(req.user.farmerId, req.query.month);
    return sendSuccess(res, 200, data, "Farmer analytics loaded");
  } catch (err) {
    next(err);
  }
};

export const milkLedgerReportController = async (req, res, next) => {
  try {
    const data = await reportService.getMilkmanMilkLedgerReport(req.user.milkmanId, req.query);
    return sendSuccess(res, 200, data, "Milk ledger report loaded");
  } catch (err) {
    next(err);
  }
};
