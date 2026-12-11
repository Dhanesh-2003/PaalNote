import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { env } from "../src/config/env.js";
import { User } from "../src/modules/user/userModel.js";

const required = ["MONGODB_URI", "ADMIN_USERNAME", "ADMIN_PASSWORD"];
const missing = required.filter((key) => !env[key]);
if (missing.length) {
  throw new Error(`Missing environment values: ${missing.join(", ")}`);
}

await mongoose.connect(env.MONGODB_URI);

try {
  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
  await User.findOneAndUpdate(
    { username: env.ADMIN_USERNAME.toLowerCase() },
    {
      $set: {
        role: "ADMIN",
        displayName: env.ADMIN_NAME,
        username: env.ADMIN_USERNAME.toLowerCase(),
        email: env.ADMIN_EMAIL.toLowerCase(),
        mobileNumber: env.ADMIN_MOBILE,
        passwordHash,
        isMobileVerified: true,
        isEmailVerified: true,
        status: "ACTIVE",
        approvedAt: new Date(),
      },
    },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  console.log(`Admin account ready: ${env.ADMIN_USERNAME}`);
} finally {
  await mongoose.disconnect();
}
