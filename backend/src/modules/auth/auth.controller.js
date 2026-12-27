import { sendSuccess } from "../../utils/ApiResponse.js";
import * as authService from "./auth.service.js";
import { saveCompressedImage } from "../../middlewares/upload.js";
import { env } from "../../config/env.js";

const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "none",
  secure: true,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/",
};

export const listMilkmenPublicController = async (_req, res, next) => {
  try {
    const data = await authService.listActiveMilkmenForRegistration();
    return sendSuccess(res, 200, data, "Active milkmen fetched");
  } catch (err) {
    next(err);
  }
};

export const sendOtpController = async (req, res, next) => {
  try {
    const data = await authService.sendMobileOtp(req.body);
    return sendSuccess(res, 200, data, "SMS OTP sent via Twilio");
  } catch (err) {
    next(err);
  }
};

export const verifyRegistrationOtpController = async (req, res, next) => {
  try {
    const data = await authService.verifyRegistrationMobileOtp(req.body);
    return sendSuccess(res, 200, data, "Mobile number verified");
  } catch (err) {
    next(err);
  }
};

export const registerMilkmanController = async (req, res, next) => {
  try {
    const payload = { ...req.body };
    if (req.file) {
      payload.profilePhoto = await saveCompressedImage(req.file.buffer, "milkmen", { width: 512 });
    }
    const data = await authService.registerMilkman(payload);
    return sendSuccess(res, 201, data, data.message);
  } catch (err) {
    next(err);
  }
};

export const registerFarmerController = async (req, res, next) => {
  try {
    const payload = { ...req.body };
    if (req.file) {
      payload.profilePhoto = await saveCompressedImage(req.file.buffer, "farmers", { width: 512 });
    }
    const data = await authService.registerFarmer(payload);
    return sendSuccess(res, 201, data, data.message);
  } catch (err) {
    next(err);
  }
};

export const loginController = async (req, res, next) => {
  try {
    const data = await authService.loginWithUsernamePassword(req.body);
    res.cookie("paalnote_session", data.token, SESSION_COOKIE_OPTIONS);
    return sendSuccess(res, 200, { user: data.user, profile: data.profile }, "Login successful");
  } catch (err) {
    next(err);
  }
};

export const farmerLoginController = async (req, res, next) => {
  try {
    const data = await authService.loginFarmerWithOtp(req.body);
    res.cookie("paalnote_session", data.token, SESSION_COOKIE_OPTIONS);
    return sendSuccess(res, 200, { user: data.user, profile: data.profile }, "Farmer login successful");
  } catch (err) {
    next(err);
  }
};

export const logoutController = async (_req, res) => {
  res.clearCookie("paalnote_session", { 
    httpOnly: true,
    sameSite: "none",
    secure: true,
    path: "/",});
  return sendSuccess(res, 200, { loggedOut: true }, "Logged out");
};

export const meController = async (req, res, next) => {
  try {
    const data = await authService.getCurrentSession(req.user);
    return sendSuccess(res, 200, data, "Session loaded");
  } catch (err) {
    next(err);
  }
};

export const changePasswordController = async (req, res, next) => {
  try {
    const data = await authService.changeUserPassword(req.user.id, req.body);
    return sendSuccess(res, 200, data, data.message);
  } catch (err) {
    next(err);
  }
};
