import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import * as ctrl from "./billing.controller.js";
import { generateBillSchema } from "./billing.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", authorize("MILKMAN", "FARMER"), ctrl.listBillsController);
router.get("/check-month", authorize("FARMER"), ctrl.checkFarmerMonthBilledController);
router.post("/generate", authorize("MILKMAN"), validate(generateBillSchema), ctrl.generateBillController);
router.post("/farmer-accept", authorize("FARMER"), ctrl.farmerAcceptMonthlyController);

export default router;
