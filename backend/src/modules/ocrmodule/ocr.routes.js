import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/authorize.js";
import { uploadImageMemory } from "../../middlewares/upload.js";
import * as ctrl from "./ocr.controller.js";

const router = Router();
router.use(authenticate);

router.post("/extract", authorize("FARMER"), uploadImageMemory.array("notebookImages", 10), ctrl.extractMultiPhotoOcrController);
router.post("/submit", authorize("FARMER"), ctrl.submitReviewedOcrController);
router.post("/upload", authorize("FARMER"), uploadImageMemory.single("notebookImage"), ctrl.uploadOcrController);
router.get("/my", authorize("FARMER"), ctrl.listMyOcrController);
router.get("/incoming", authorize("MILKMAN"), ctrl.listIncomingOcrController);

export default router;
