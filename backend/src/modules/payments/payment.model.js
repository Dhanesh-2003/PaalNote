import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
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
    billId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Billing",
      required: true,
      unique: true,
    },
    amount: { type: Number, required: true, min: 0 },
    method: {
      type: String,
      enum: ["UPI", "BANK_TRANSFER", "CASH"],
      default: "UPI",
    },
    referenceId: { type: String, trim: true, default: "" },
    paidAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

paymentSchema.index({ milkmanId: 1, paidAt: -1 });

export const Payment = mongoose.model("Payment", paymentSchema);
