import { z } from "zod";

export const updateAnimalSchema = z.object({
  name: z.string().min(2, "Animal name is required").optional(),
  type: z.enum(["COW", "GOAT", "BUFFALO"]).optional(),
  tagNumber: z.string().optional(),
});

export const healthRecordSchema = z.object({
  date: z.string().min(4, "Date is required"),
  recordType: z.enum(["INJECTION", "VACCINATION", "CHECKUP", "TREATMENT"]).optional().default("INJECTION"),
  title: z.string().min(2, "Title is required"),
  vetName: z.string().optional().default(""),
  notes: z.string().optional().default(""),
  cost: z.number().min(0).optional().default(0),
});
