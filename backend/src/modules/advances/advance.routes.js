import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import * as ctrl from "./advance.controller.js";
import { createAdvanceSchema } from "./advance.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", authorize("MILKMAN", "FARMER"), ctrl.listAdvancesController);
router.post("/", authorize("MILKMAN"), validate(createAdvanceSchema), ctrl.createAdvanceController);

export default router;
