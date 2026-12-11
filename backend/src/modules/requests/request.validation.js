import { z } from "zod";

export const createRequestSchema = z.object({
  requestType: z.enum(["ADVANCE_MONEY", "CATTLE_FEED", "MEDICAL_HELP", "OTHER"]),
  amount: z.number().min(0).optional().default(0),
  description: z.string().min(3, "Description is required"),
});

export const updateRequestStatusSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  rejectReason: z.string().optional().default(""),
});
