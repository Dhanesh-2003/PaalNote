import { Router } from "express";
import { validate } from "../../middlewares/validate.js";
import { authenticate } from "../../middlewares/authenticate.js";
import { authRateLimiter, otpRateLimiter } from "../../middlewares/rateLimiters.js";
import { uploadImageMemory } from "../../middlewares/upload.js";
import * as ctrl from "./auth.controller.js";
import {
  changePasswordSchema,
  farmerLoginSchema,
  farmerRegisterSchema,
  loginSchema,
  milkmanRegisterSchema,
  sendOtpSchema,
  verifyRegOtpSchema,
} from "./auth.validation.js";

const router = Router();

const parseMultipartJson = (fields) => (req, _res, next) => {
  for (const field of fields) {
    if (typeof req.body[field] === "string") {
      req.body[field] = JSON.parse(req.body[field]);
    }
  }
  next();
};

router.get("/milkmen-list", ctrl.listMilkmenPublicController);
router.post("/otp/send", otpRateLimiter, validate(sendOtpSchema), ctrl.sendOtpController);
router.post("/otp/verify", otpRateLimiter, validate(verifyRegOtpSchema), ctrl.verifyRegistrationOtpController);

router.post(
  "/milkman/register",
  authRateLimiter,
  uploadImageMemory.single("profilePhoto"),
  parseMultipartJson(["address", "bankDetails"]),
  validate(milkmanRegisterSchema),
  ctrl.registerMilkmanController
);

router.post(
  "/farmer/register",
  authRateLimiter,
  uploadImageMemory.single("profilePhoto"),
  parseMultipartJson(["address", "animalCounts", "bankDetails"]),
  validate(farmerRegisterSchema),
  ctrl.registerFarmerController
);

router.post("/login", authRateLimiter, validate(loginSchema), ctrl.loginController);
router.post("/logout", ctrl.logoutController);
router.post("/change-password", authenticate, validate(changePasswordSchema), ctrl.changePasswordController);
router.post("/farmer/login", authRateLimiter, validate(farmerLoginSchema), ctrl.farmerLoginController);
router.get("/me", authenticate, ctrl.meController);

export default router;
