import mongoose from "mongoose";

const milkPriceSchema = new mongoose.Schema(
  {
    milkmanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Milkman",
      required: true,
    },
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Farmer",
      default: null,
    },
    cattleType: {
      type: String,
      enum: ["COW", "BUFFALO", "GOAT", "MIXED"],
      default: "COW",
    },
    pricePerLitre: {
      type: Number,
      required: true,
      min: 1,
    },
    effectiveFrom: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

milkPriceSchema.index({ milkmanId: 1, farmerId: 1, cattleType: 1 }, { unique: true });

export const MilkPrice = mongoose.model("MilkPrice", milkPriceSchema);
