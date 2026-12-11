import { z } from "zod";

export const resolveReconciliationSchema = z.object({
  mode: z.enum(["ACCEPT_OCR", "KEEP_STORED_100", "SPLIT_DIFFERENCE"]),
});
