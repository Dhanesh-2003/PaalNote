import { sendSuccess } from "../../utils/ApiResponse.js";
import * as requestService from "./request.service.js";

export const listRequestsController = async (req, res, next) => {
  try {
    const items = await requestService.listRequests(req.user);
    return sendSuccess(res, 200, items, "Requests fetched");
  } catch (err) {
    next(err);
  }
};

export const createRequestController = async (req, res, next) => {
  try {
    const item = await requestService.createFarmerRequest(req.user, req.body);
    return sendSuccess(res, 201, item, "Request sent to Milkman");
  } catch (err) {
    next(err);
  }
};

export const updateRequestStatusController = async (req, res, next) => {
  try {
    const item = await requestService.updateRequestStatus(
      req.user.milkmanId,
      req.params.id,
      req.body.status,
      req.body.rejectReason
    );
    return sendSuccess(res, 200, item, `Request ${item.status.toLowerCase()}`);
  } catch (err) {
    next(err);
  }
};

export const payAdvanceRequestController = async (req, res, next) => {
  try {
    const item = await requestService.payApprovedAdvanceRequest(req.user.milkmanId, req.params.id);
    return sendSuccess(res, 200, item, "Advance paid! It will be deducted from the next gross bill.");
  } catch (err) {
    next(err);
  }
};
