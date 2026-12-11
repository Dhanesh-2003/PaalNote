import twilio from "twilio";
import { env } from "./env.js";
import { ApiError } from "../utils/ApiError.js";

let client = null;

const getTwilioClient = () => {
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_VERIFY_SERVICE_SID) {
    throw new ApiError(500, "Twilio Verify credentials are missing in .env");
  }
  if (!client) {
    client = twilio(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN);
  }
  return client;
};

export const sendSmsVerification = async (phoneNumber) => {
  try {
    const twilioClient = getTwilioClient();
    const verification = await twilioClient.verify.v2
      .services(env.TWILIO_VERIFY_SERVICE_SID)
      .verifications.create({
        to: phoneNumber,
        channel: "sms",
      });

    return {
      sid: verification.sid,
      status: verification.status,
      to: verification.to,
    };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(502, `Twilio SMS failed: ${err.message}`);
  }
};

export const checkSmsVerification = async (phoneNumber, code) => {
  try {
    const twilioClient = getTwilioClient();
    const check = await twilioClient.verify.v2
      .services(env.TWILIO_VERIFY_SERVICE_SID)
      .verificationChecks.create({
        to: phoneNumber,
        code: String(code).trim(),
      });

    if (check.status !== "approved") {
      throw new ApiError(400, "Invalid or expired OTP");
    }

    return {
      verified: true,
      to: check.to,
      status: check.status,
    };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(400, `OTP verification failed: ${err.message}`);
  }
};

export const sendSmsMessage = async (to, body) => {
  if (!env.TWILIO_PHONE_NUMBER || !env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN) {
    console.log(`[Twilio-SMS-Fallback] To: ${to} | Message: ${body}`);
    return { delivered: false, mode: "console" };
  }

  try {
    const twilioClient = getTwilioClient();
    const msg = await twilioClient.messages.create({
      to,
      from: env.TWILIO_PHONE_NUMBER,
      body,
    });
    return { delivered: true, sid: msg.sid, mode: "twilio" };
  } catch (err) {
    console.warn(`[Twilio-SMS-Error] To: ${to} | ${err.message}`);
    return { delivered: false, mode: "error", error: err.message };
  }
};
