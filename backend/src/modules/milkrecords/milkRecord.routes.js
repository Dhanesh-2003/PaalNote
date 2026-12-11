import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import * as ctrl from "./milkRecord.controller.js";
import { createMilkRecordSchema, updateMilkRecordSchema, voiceMilkRecordSchema } from "./milkRecord.validation.js";

const router = Router();
router.use(authenticate);

router.get("/my", authorize("FARMER"), ctrl.getMyMilkRecordsController);
router.get("/my-monthly", authorize("FARMER"), ctrl.getMyMonthlyRecordsController);
router.get("/", authorize("MILKMAN"), ctrl.listMilkRecordsController);
router.post("/", authorize("MILKMAN"), validate(createMilkRecordSchema), ctrl.createMilkRecordController);
router.post("/voice", authorize("MILKMAN"), validate(voiceMilkRecordSchema), ctrl.voiceMilkRecordController);
router.patch("/:id", authorize("MILKMAN"), validate(updateMilkRecordSchema), ctrl.updateMilkRecordController);
router.delete("/:id", authorize("MILKMAN"), ctrl.deleteMilkRecordController);

export default router;
