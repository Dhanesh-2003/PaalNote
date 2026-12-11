import mongoose from "mongoose";

const advanceSchema = new mongoose.Schema(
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
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    remainingAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    reason: {
      type: String,
      trim: true,
      default: "Farmer advance",
    },
    date: {
      type: String,
      default: () => new Date().toISOString().slice(0, 10),
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

advanceSchema.index({ farmerId: 1, createdAt: -1 });

export const Advance = mongoose.model("Advance", advanceSchema);
