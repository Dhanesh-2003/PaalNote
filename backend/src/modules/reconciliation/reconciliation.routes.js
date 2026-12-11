import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import * as ctrl from "./reconciliation.controller.js";
import { resolveReconciliationSchema } from "./reconciliation.validation.js";

const router = Router();
router.use(authenticate, authorize("MILKMAN"));

router.get("/compare/:submissionId", ctrl.compareOcrController);
router.post("/:submissionId/resolve", validate(resolveReconciliationSchema), ctrl.resolveOcrController);

export default router;
