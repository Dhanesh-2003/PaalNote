import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { User } from "./src/modules/user/userModel.js";

const required = ["MONGODB_URI", "ADMIN_USERNAME", "ADMIN_EMAIL", "ADMIN_MOBILE", "ADMIN_PASSWORD"];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) throw new Error(`Missing environment values: ${missing.join(", ")}`);

await mongoose.connect(process.env.MONGODB_URI);
try {
  const username = process.env.ADMIN_USERNAME.toLowerCase();
  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);

  let admin = await User.findOne({ username });

  if (!admin) {
    admin = new User({
      role: "ADMIN",
      username,
    });
  }

  admin.displayName = process.env.ADMIN_NAME || "Platform Admin";
  admin.email = process.env.ADMIN_EMAIL.toLowerCase();
  admin.mobileNumber = process.env.ADMIN_MOBILE;
  admin.passwordHash = passwordHash;
  admin.status = "ACTIVE";
  admin.isMobileVerified = true;
  admin.isEmailVerified = true;

  await admin.save();

  console.log(`Admin account ready: ${admin.username}`);
} finally {
  await mongoose.disconnect();
}
