import dotenv from "dotenv";

dotenv.config();

const requiredVars = ["MONGODB_URI", "ADMIN_USERNAME", "ADMIN_PASSWORD"];
const missing = requiredVars.filter((key) => !process.env[key]);
if (missing.length > 0 && process.env.NODE_ENV !== "test") {
  console.warn(`Warning: Missing environment variables: ${missing.join(", ")}`);
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || "development",
  PORT: Number(process.env.PORT) || 5000,
  MONGODB_URI: process.env.MONGODB_URI || "",
  CLIENT_URL: process.env.CLIENT_URL || "http://localhost:5173",
  JWT_SECRET: process.env.JWT_SECRET || "paalnote-dev-jwt-secret-change-in-prod",
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",
  ADMIN_USERNAME: process.env.ADMIN_USERNAME || "admin",
  ADMIN_EMAIL: process.env.ADMIN_EMAIL || "admin@paalnote.local",
  ADMIN_MOBILE: process.env.ADMIN_MOBILE || "+919000000000",
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || "Admin@12345",
  ADMIN_NAME: process.env.ADMIN_NAME || "Platform Admin",
  TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID || "",
  TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN || "",
  TWILIO_VERIFY_SERVICE_SID: process.env.TWILIO_VERIFY_SERVICE_SID || "",
  TWILIO_PHONE_NUMBER: process.env.TWILIO_PHONE_NUMBER || "",
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || "",
};
