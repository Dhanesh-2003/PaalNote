import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { User } from "../modules/user/userModel.js";

export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      throw new ApiError(401, "Authorization token required");
    }

    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, env.JWT_SECRET);

    const user = await User.findById(decoded.sub).lean();
    if (!user) {
      throw new ApiError(401, "Account not found");
    }

    if (user.status !== "ACTIVE") {
      throw new ApiError(403, `Account is ${user.status}. Approval is required before login.`);
    }

    req.user = {
      id: String(user._id),
      role: user.role,
      status: user.status,
      username: user.username,
      mobileNumber: user.mobileNumber,
      milkmanId: decoded.milkmanId || null,
      farmerId: decoded.farmerId || null,
    };

    next();
  } catch (err) {
    next(err);
  }
};
