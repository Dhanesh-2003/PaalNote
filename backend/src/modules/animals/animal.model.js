import mongoose from "mongoose";

const healthRecordSchema = new mongoose.Schema(
  {
    date: { type: String, required: true },
    recordType: {
      type: String,
      enum: ["INJECTION", "VACCINATION", "CHECKUP", "TREATMENT"],
      default: "INJECTION",
    },
    title: { type: String, required: true, trim: true },
    vetName: { type: String, trim: true, default: "" },
    notes: { type: String, trim: true, default: "" },
    cost: { type: Number, default: 0, min: 0 },
  },
  { _id: true, timestamps: true }
);

const animalSchema = new mongoose.Schema(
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
    name: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ["COW", "GOAT", "BUFFALO"],
      required: true,
    },
    tagNumber: {
      type: String,
      trim: true,
      default: "",
    },
    photoUrl: {
      type: String,
      default: null,
    },
    healthRecords: [healthRecordSchema],
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

animalSchema.index({ farmerId: 1, type: 1 });

export const Animal = mongoose.model("Animal", animalSchema);
