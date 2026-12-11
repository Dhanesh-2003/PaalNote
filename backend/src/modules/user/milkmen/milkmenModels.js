import mongoose from "mongoose";

const milkmanSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    milkmanCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: null,
    },
    profilePhoto: {
      type: String,
      default: null,
    },
    name: {
      type: String,
      required: [true, "Milkman name is required"],
      trim: true,
      maxlength: [100, "Name cannot exceed 100 characters"],
    },
    businessName: {
      type: String,
      required: [true, "Business name is required"],
      trim: true,
      maxlength: [150, "Business name cannot exceed 150 characters"],
    },
    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      lowercase: true,
      trim: true,
    },
    isPhoneVerified: {
      type: Boolean,
      default: false,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    aadhaarNumber: {
      type: String,
      select: false,
      default: null,
    },
    address: {
      street: { type: String, trim: true, default: "" },
      village: { type: String, required: true, trim: true },
      district: { type: String, required: true, trim: true },
      state: { type: String, required: true, trim: true },
      pincode: {
        type: String,
        trim: true,
        match: [/^\d{6}$/, "Enter a valid 6-digit pincode"],
      },
    },
    bankDetails: {
      accountHolderName: { type: String, trim: true, required: true },
      accountNumber: { type: String, trim: true, required: true },
      ifscCode: { type: String, trim: true, uppercase: true, default: "" },
      bankName: { type: String, trim: true, default: "" },
      upiId: { type: String, trim: true, default: "" },
    },
    status: {
      type: String,
      enum: ["PENDING", "ACTIVE", "REJECTED", "SUSPENDED"],
      default: "PENDING",
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

milkmanSchema.index(
  { milkmanCode: 1 },
  {
    unique: true,
    partialFilterExpression: { milkmanCode: { $type: "string" } },
  }
);
milkmanSchema.index({ phone: 1 }, { unique: true });
milkmanSchema.index({ email: 1 }, { unique: true });
milkmanSchema.index({ status: 1, createdAt: -1 });

export const Milkman = mongoose.model("Milkman", milkmanSchema);
