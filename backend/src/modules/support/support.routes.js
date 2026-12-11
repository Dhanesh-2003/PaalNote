import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import * as ctrl from "./support.controller.js";
import { createTicketSchema } from "./support.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", authorize("MILKMAN", "FARMER", "ADMIN"), ctrl.listTicketsController);
router.post("/", authorize("MILKMAN", "FARMER"), validate(createTicketSchema), ctrl.createTicketController);

export default router;
