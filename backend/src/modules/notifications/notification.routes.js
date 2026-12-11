import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/authorize.js";
import * as ctrl from "./notification.controller.js";

const router = Router();
router.use(authenticate, authorize("MILKMAN", "FARMER"));

router.get("/bill-reminders", ctrl.getBillRemindersController);

export default router;
