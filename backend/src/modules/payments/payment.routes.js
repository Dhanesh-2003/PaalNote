import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import * as ctrl from "./payment.controller.js";
import { payBillSchema } from "./payment.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", authorize("MILKMAN", "FARMER"), ctrl.listPaymentsController);
router.post("/pay-bill", authorize("MILKMAN"), validate(payBillSchema), ctrl.payBillController);

export default router;
