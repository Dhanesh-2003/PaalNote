import { sendSuccess } from "../../utils/ApiResponse.js";
import * as reconciliationService from "./reconciliation.service.js";

export const compareOcrController = async (req, res, next) => {
  try {
    const data = await reconciliationService.compareOcrSubmission(
      req.user.milkmanId,
      req.params.submissionId
    );
    return sendSuccess(res, 200, data, "OCR reconciliation computed");
  } catch (err) {
    next(err);
  }
};

export const resolveOcrController = async (req, res, next) => {
  try {
    const data = await reconciliationService.resolveOcrSubmission(
      req.user.milkmanId,
      req.params.submissionId,
      req.body.mode
    );
    return sendSuccess(res, 200, data, data.message);
  } catch (err) {
    next(err);
  }
};
