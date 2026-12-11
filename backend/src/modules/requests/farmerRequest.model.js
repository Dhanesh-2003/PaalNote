import mongoose from "mongoose";

const farmerRequestSchema = new mongoose.Schema(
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
    requestType: {
      type: String,
      enum: ["ADVANCE_MONEY", "CATTLE_FEED", "MEDICAL_HELP", "OTHER"],
      default: "ADVANCE_MONEY",
    },
    amount: { type: Number, default: 0, min: 0 },
    description: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["PENDING", "APPROVED", "PAID", "REJECTED"],
      default: "PENDING",
    },
    rejectReason: { type: String, trim: true, default: "" },

    // Set when the milkman pays an approved advance
    paidAt: { type: Date },
    advanceApplied: { type: Number, default: 0, min: 0 },
    appliedBillNumber: { type: String, trim: true, default: "" },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

farmerRequestSchema.index({ milkmanId: 1, status: 1, createdAt: -1 });

export const FarmerRequest = mongoose.model("FarmerRequest", farmerRequestSchema);