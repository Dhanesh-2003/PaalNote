import mongoose from "mongoose";

const ocrEntrySchema = new mongoose.Schema(
  {
    date: { type: String, required: true },
    session: { type: String, enum: ["MORNING", "EVENING"], default: "MORNING" },
    quantityLitres: { type: Number, required: true, min: 0 },
    rawLine: { type: String, default: "" },
  },
  { _id: false }
);

const ocrSubmissionSchema = new mongoose.Schema(
  {
    farmerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Farmer",
      required: true,
    },
    milkmanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Milkman",
      required: true,
    },
    imageUrl: {
      type: String,
      default: "",
    },
    imageUrls: {
      type: [String],
      default: [],
    },
    rawText: {
      type: String,
      default: "",
    },
    confidence: {
      type: Number,
      default: 95,
    },
    entries: [ocrEntrySchema],
    status: {
      type: String,
      enum: ["PENDING_REVIEW", "RECONCILED", "BYPASSED"],
      default: "PENDING_REVIEW",
    },
    wasEditedByMilkman: {
      type: Boolean,
      default: false,
    },
    milkmanEditedNote: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

ocrSubmissionSchema.index({ milkmanId: 1, status: 1, createdAt: -1 });
ocrSubmissionSchema.index({ farmerId: 1, createdAt: -1 });

export const OcrSubmission = mongoose.model("OcrSubmission", ocrSubmissionSchema);
