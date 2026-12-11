import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorize } from "../../middlewares/authorize.js";
import { uploadImageMemory } from "../../middlewares/upload.js";
import * as ctrl from "./farmer.controller.js";

const router = Router();

router.use(authenticate);

// Farmer self-profile
router.get("/profile/me", authorize("FARMER"), ctrl.getMyFarmerProfileController);
router.patch(
  "/profile/me",
  authorize("FARMER"),
  uploadImageMemory.single("profilePhoto"),
  (req, _res, next) => {
    if (typeof req.body.address === "string") req.body.address = JSON.parse(req.body.address);
    if (typeof req.body.animalCounts === "string") req.body.animalCounts = JSON.parse(req.body.animalCounts);
    if (typeof req.body.bankDetails === "string") req.body.bankDetails = JSON.parse(req.body.bankDetails);
    next();
  },
  ctrl.updateMyFarmerProfileController
);

// Milkman manages farmers
router.post(
  "/",
  authorize("MILKMAN"),
  uploadImageMemory.single("profilePhoto"),
  (req, _res, next) => {
    if (typeof req.body.address === "string") req.body.address = JSON.parse(req.body.address);
    if (typeof req.body.animalCounts === "string") req.body.animalCounts = JSON.parse(req.body.animalCounts);
    if (typeof req.body.bankDetails === "string") req.body.bankDetails = JSON.parse(req.body.bankDetails);
    next();
  },
  ctrl.createFarmerController
);
router.get("/", authorize("MILKMAN"), ctrl.listFarmersController);
router.patch("/:id/approve", authorize("MILKMAN"), ctrl.approveFarmerController);
router.patch("/:id/reject", authorize("MILKMAN"), ctrl.rejectFarmerController);
router.patch("/:id/suspend", authorize("MILKMAN"), ctrl.suspendFarmerController);
router.delete("/:id", authorize("MILKMAN"), ctrl.deleteFarmerController);

export default router;
