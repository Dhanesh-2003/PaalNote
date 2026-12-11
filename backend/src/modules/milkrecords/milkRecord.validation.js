import { z } from "zod";

export const createMilkRecordSchema = z.object({
  farmerId: z.string().min(10, "Select a valid farmer"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  session: z.enum(["MORNING", "EVENING"]),
  cattleType: z.enum(["COW", "BUFFALO", "GOAT", "MIXED"]).optional().default("COW"),
  quantityLitres: z.number().positive("Quantity must be greater than 0"),
});

export const voiceMilkRecordSchema = z.object({
  transcript: z.string().min(2, "Voice transcript is required"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  session: z.enum(["MORNING", "EVENING"]).optional(),
});

export const updateMilkRecordSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD").optional(),
  session: z.enum(["MORNING", "EVENING"]).optional(),
  cattleType: z.enum(["COW", "BUFFALO", "GOAT", "MIXED"]).optional(),
  quantityLitres: z.number().positive("Quantity must be greater than 0").optional(),
});
