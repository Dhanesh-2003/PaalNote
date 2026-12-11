import { sendSuccess } from "../../utils/ApiResponse.js";
import { MilkRecord } from "./milkRecord.model.js";
import * as milkRecordService from "./milkRecord.service.js";
import { resolveEffectivePrice } from "../milk-prices/milkPrice.service.js";
import { ApiError } from "../../utils/ApiError.js";

export const getMyMilkRecordsController = async (req, res, next) => {
  try {
    const [{ items, meta }, cowPrice, buffaloPrice] = await Promise.all([
      milkRecordService.listMilkRecords({ farmerId: req.user.farmerId }, req.query),
      resolveEffectivePrice(req.user.milkmanId, req.user.farmerId, "COW"),
      resolveEffectivePrice(req.user.milkmanId, req.user.farmerId, "BUFFALO"),
    ]);

    return sendSuccess(
      res,
      200,
      { records: items, currentPrices: { cowPrice, buffaloPrice } },
      "Verified milk records fetched",
      meta
    );
  } catch (err) {
    next(err);
  }
};

export const getMyMonthlyRecordsController = async (req, res, next) => {
  try {
    const data = await milkRecordService.getFarmerMonthlyCombinedRecords(
      req.user.farmerId,
      req.user.milkmanId,
      req.query.month
    );
    return sendSuccess(res, 200, data, "Monthly combined milk records fetched");
  } catch (err) {
    next(err);
  }
};

export const listMilkRecordsController = async (req, res, next) => {
  try {
    const { items, meta } = await milkRecordService.listMilkRecords(
      { milkmanId: req.user.milkmanId },
      req.query
    );
    return sendSuccess(res, 200, items, "Milk records fetched", meta);
  } catch (err) {
    next(err);
  }
};

export const createMilkRecordController = async (req, res, next) => {
  try {
    const record = await milkRecordService.createMilkRecord(req.user.milkmanId, req.body);
    return sendSuccess(res, 201, record, "Milk record saved");
  } catch (err) {
    next(err);
  }
};

export const voiceMilkRecordController = async (req, res, next) => {
  try {
    const result = await milkRecordService.parseVoiceAndCreateRecord(req.user.milkmanId, req.body);
    return sendSuccess(res, 201, result, "Voice milk record saved");
  } catch (err) {
    next(err);
  }
};

export const updateMilkRecordController = async (req, res, next) => {
  try {
    const record = await milkRecordService.updateMilkRecord(req.user.milkmanId, req.params.id, req.body);
    return sendSuccess(res, 200, record, "Milk record updated");
  } catch (err) {
    next(err);
  }
};

export const deleteMilkRecordController = async (req, res, next) => {
  try {
    const deleted = await MilkRecord.findOneAndDelete({
      _id: req.params.id,
      milkmanId: req.user.milkmanId,
    });
    if (!deleted) {
      throw new ApiError(404, "Record not found");
    }
    return sendSuccess(res, 200, { id: deleted._id }, "Milk record deleted");
  } catch (err) {
    next(err);
  }
};
