import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import { uploadImageMemory } from "../../middlewares/upload.js";
import * as ctrl from "./animal.controller.js";
import { healthRecordSchema, updateAnimalSchema } from "./animal.validation.js";

const router = Router();
router.use(authenticate);

router.get("/", authorize("FARMER"), ctrl.listAnimalsController);
router.post("/", authorize("FARMER"), uploadImageMemory.single("photo"), ctrl.createAnimalController);
router.patch("/:id", authorize("FARMER"), uploadImageMemory.single("photo"), validate(updateAnimalSchema), ctrl.updateAnimalController);
router.delete("/:id", authorize("FARMER"), ctrl.deleteAnimalController);
router.post("/:id/health", authorize("FARMER"), validate(healthRecordSchema), ctrl.addHealthRecordController);

export default router;
