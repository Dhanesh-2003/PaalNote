import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import * as ctrl from "./request.controller.js";
import { createRequestSchema, updateRequestStatusSchema } from "./request.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", authorize("MILKMAN", "FARMER"), ctrl.listRequestsController);
router.post("/", authorize("FARMER"), validate(createRequestSchema), ctrl.createRequestController);
router.patch("/:id/status", authorize("MILKMAN"), validate(updateRequestStatusSchema), ctrl.updateRequestStatusController);
router.post("/:id/pay", authorize("MILKMAN"), ctrl.payAdvanceRequestController);

export default router;
