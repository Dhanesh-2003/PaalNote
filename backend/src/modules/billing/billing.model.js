import mongoose from "mongoose";

const billingSchema = new mongoose.Schema(
  {
    milkmanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Milkman",
      required: true,
    },
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Farmer",
      required: true,
    },
    billNumber: {
      type: String,
      required: true,
      unique: true,
    },
    periodStart: { type: String, required: true },
    periodEnd: { type: String, required: true },
    totalLitres: { type: Number, required: true, min: 0 },
    grossAmount: { type: Number, required: true, min: 0 },
    advanceDeducted: { type: Number, default: 0, min: 0 },
    netPayable: { type: Number, required: true, min: 0 },
    usedOcr: { type: Boolean, default: false },
    reconciliationMatchPct: { type: Number, default: 100 },
    status: {
      type: String,
      enum: ["GENERATED", "PAID"],
      default: "GENERATED",
    },
    paidAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

billingSchema.index({ milkmanId: 1, status: 1, createdAt: -1 });
billingSchema.index({ farmerId: 1, createdAt: -1 });

export const Billing = mongoose.model("Billing", billingSchema);
