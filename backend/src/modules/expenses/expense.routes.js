import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import * as ctrl from "./expense.controller.js";
import { createExpenseSchema, updateExpenseSchema } from "./expense.validation.js";

const router = Router();
router.use(authenticate, authorize("MILKMAN", "FARMER"));

router.get("/", ctrl.listExpensesController);
router.post("/", validate(createExpenseSchema), ctrl.createExpenseController);
router.patch("/:id", validate(updateExpenseSchema), ctrl.updateExpenseController);
router.delete("/:id", ctrl.deleteExpenseController);

export default router;
