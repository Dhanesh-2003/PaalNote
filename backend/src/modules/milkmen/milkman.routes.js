import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/authorize.js";
import { uploadImageMemory } from "../../middlewares/upload.js";
import * as ctrl from "./milkman.controller.js";

const router = Router();

router.use(authenticate);

// Milkman self-profile routes
router.get("/profile/me", authorize("MILKMAN"), ctrl.getMyProfileController);
router.patch(
  "/profile/me",
  authorize("MILKMAN"),
  uploadImageMemory.single("profilePhoto"),
  (req, _res, next) => {
    if (typeof req.body.address === "string") req.body.address = JSON.parse(req.body.address);
    if (typeof req.body.bankDetails === "string") req.body.bankDetails = JSON.parse(req.body.bankDetails);
    next();
  },
  ctrl.updateMyProfileController
);

// Admin routes
router.get("/", authorize("ADMIN"), ctrl.listMilkmenController);
router.patch("/:id/approve", authorize("ADMIN"), ctrl.approveMilkmanController);
router.patch("/:id/reject", authorize("ADMIN"), ctrl.rejectMilkmanController);

export default router;
