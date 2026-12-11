import crypto from "crypto";
import dotenv from "dotenv";

dotenv.config();

const readEnv = (key, fallback = "") => process.env[key] || fallback;

const requiredVars = ["MONGODB_URI", "ADMIN_USERNAME", "ADMIN_PASSWORD"];
const missing = requiredVars.filter((key) => !process.env[key]);
if (missing.length > 0 && process.env.NODE_ENV !== "test") {
  console.warn(`Warning: Missing environment variables: ${missing.join(", ")}`);
}

const runtimeJwtFallback =
  process.env.NODE_ENV === "production" ? "" : crypto.randomBytes(32).toString("hex");

export const env = {
  NODE_ENV: readEnv("NODE_ENV", "development"),
  PORT: Number(process.env.PORT) || 5000,
  MONGODB_URI: readEnv("MONGODB_URI"),
  CLIENT_URL: readEnv("CLIENT_URL", "http://localhost:5173"),
  JWT_SECRET: readEnv("JWT_SECRET", runtimeJwtFallback),
  JWT_EXPIRES_IN: readEnv("JWT_EXPIRES_IN", "7d"),
  ADMIN_USERNAME: readEnv("ADMIN_USERNAME", "admin"),
  ADMIN_EMAIL: readEnv("ADMIN_EMAIL", "admin@paalnote.local"),
  ADMIN_MOBILE: readEnv("ADMIN_MOBILE", "+919000000000"),
  ADMIN_PASSWORD: readEnv("ADMIN_PASSWORD"),
  ADMIN_NAME: readEnv("ADMIN_NAME", "Platform Admin"),
  TWILIO_ACCOUNT_SID: readEnv("TWILIO_ACCOUNT_SID"),
  TWILIO_AUTH_TOKEN: readEnv("TWILIO_AUTH_TOKEN"),
  TWILIO_VERIFY_SERVICE_SID: readEnv("TWILIO_VERIFY_SERVICE_SID"),
  TWILIO_PHONE_NUMBER: readEnv("TWILIO_PHONE_NUMBER"),
  GEMINI_API_KEY: readEnv("GEMINI_API_KEY"),
};
