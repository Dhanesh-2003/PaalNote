import { z } from "zod";

export const generateBillSchema = z.object({
  farmerId: z.string().min(10, "Select a valid farmer"),
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid start date required"),
  periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid end date required"),
  deductAdvance: z.boolean().optional().default(true),
  usedOcr: z.boolean().optional().default(false),
  reconciliationMatchPct: z.number().min(0).max(100).optional().default(100),
  sourceMode: z.enum(["COMPARE_OCR", "STORED_ONLY", "PHYSICAL_OCR_ONLY"]).optional().default("STORED_ONLY"),
  submissionId: z.string().optional(),
  physicalEntries: z
    .array(
      z.object({
        date: z.string(),
        session: z.enum(["MORNING", "EVENING"]),
        quantityLitres: z.number().min(0),
      })
    )
    .optional(),
  wasEditedByMilkman: z.boolean().optional().default(false),
  milkmanEditedNote: z.string().optional().default(""),
});
