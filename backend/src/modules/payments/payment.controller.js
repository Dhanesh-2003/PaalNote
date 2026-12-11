import { sendSuccess } from "../../utils/ApiResponse.js";
import * as paymentService from "./payment.service.js";

export const listPaymentsController = async (req, res, next) => {
  try {
    const payments = await paymentService.listPayments(req.user);
    return sendSuccess(res, 200, payments, "Payments fetched");
  } catch (err) {
    next(err);
  }
};

export const payBillController = async (req, res, next) => {
  try {
    const data = await paymentService.payBill(req.user.milkmanId, req.body);
    return sendSuccess(res, 201, data, "Bill paid successfully");
  } catch (err) {
    next(err);
  }
};
