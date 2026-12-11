import mongoose from "mongoose";

const milkRecordSchema = new mongoose.Schema(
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
    date: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"],
    },
    session: {
      type: String,
      enum: ["MORNING", "EVENING"],
      required: true,
    },
    cattleType: {
      type: String,
      enum: ["COW", "BUFFALO", "GOAT", "MIXED"],
      default: "COW",
    },
    quantityLitres: {
      type: Number,
      required: true,
      min: 0.1,
    },
    pricePerLitre: {
      type: Number,
      required: true,
      min: 1,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    source: {
      type: String,
      enum: ["MANUAL", "VOICE", "PHYSICAL_OCR"],
      default: "MANUAL",
    },
    isReconciled: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

milkRecordSchema.index({ farmerId: 1, date: 1, session: 1 }, { unique: true });
milkRecordSchema.index({ milkmanId: 1, date: -1 });

export const MilkRecord = mongoose.model("MilkRecord", milkRecordSchema);
