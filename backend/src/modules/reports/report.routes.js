import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/authorize.js";
import * as ctrl from "./report.controller.js";

const router = Router();
router.use(authenticate);

router.get("/milkman-dashboard", authorize("MILKMAN"), ctrl.milkmanDashboardController);
router.get("/milk-ledger", authorize("MILKMAN"), ctrl.milkLedgerReportController);
router.get("/farmer-dashboard", authorize("FARMER"), ctrl.farmerDashboardController);

export default router;
