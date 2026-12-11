import mongoose from "mongoose";

const farmerSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    milkmanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Milkman",
      required: true,
    },
    farmerCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: null,
    },
    farmerName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    mobileNumber: {
      type: String,
      required: true,
      trim: true,
    },
    isMobileVerified: {
      type: Boolean,
      default: false,
    },
    profilePhoto: {
      type: String,
      default: null,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: null,
    },
    address: {
      village: { type: String, required: true, trim: true },
      district: { type: String, required: true, trim: true },
      state: { type: String, required: true, trim: true },
      pincode: {
        type: String,
        required: true,
        match: [/^\d{6}$/, "Enter a valid 6-digit pincode"],
      },
    },
    animalCounts: {
      cows: { type: Number, default: 0, min: 0 },
      buffaloes: { type: Number, default: 0, min: 0 },
      goats: { type: Number, default: 0, min: 0 },
    },
    expectedBillCycle: {
      type: String,
      enum: ["WEEKLY", "EVERY_10_DAYS", "EVERY_15_DAYS", "MONTHLY"],
      default: "MONTHLY",
    },
    nextBillDate: {
      type: Date,
      default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
    bankDetails: {
      accountHolderName: { type: String, trim: true, default: "" },
      accountNumber: { type: String, trim: true, default: "" },
      ifscCode: { type: String, trim: true, uppercase: true, default: "" },
      bankName: { type: String, trim: true, default: "" },
      upiId: { type: String, trim: true, default: "" },
    },
    advanceBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ["PENDING", "ACTIVE", "REJECTED", "SUSPENDED"],
      default: "PENDING",
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

farmerSchema.index(
  { farmerCode: 1 },
  {
    unique: true,
    partialFilterExpression: { farmerCode: { $type: "string" } },
  }
);
farmerSchema.index({ mobileNumber: 1 }, { unique: true });
farmerSchema.index({ milkmanId: 1, status: 1, createdAt: -1 });

export const Farmer = mongoose.model("Farmer", farmerSchema);
