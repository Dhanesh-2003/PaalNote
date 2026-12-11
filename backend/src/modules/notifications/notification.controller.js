import { sendSuccess } from "../../utils/ApiResponse.js";
import * as notificationService from "./notification.service.js";

export const getBillRemindersController = async (req, res, next) => {
  try {
    const reminders = await notificationService.getPrioritizedBillReminders(req.user);
    return sendSuccess(res, 200, reminders, "Bill reminders prioritized");
  } catch (err) {
    next(err);
  }
};
