import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import * as ctrl from "./milkPrice.controller.js";
import { upsertMilkPriceSchema } from "./milkPrice.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", authorize("MILKMAN"), ctrl.listMilkPricesController);
router.get("/farmer/:farmerId", authorize("MILKMAN"), ctrl.getFarmerPricesForMilkmanController);
router.put("/", authorize("MILKMAN"), validate(upsertMilkPriceSchema), ctrl.upsertMilkPriceController);
router.get("/my-current", authorize("FARMER"), ctrl.getMyCurrentPricesController);

export default router;
