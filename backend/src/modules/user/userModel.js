import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    displayName: {
      type: String,
      trim: true,
      default: null,
    },
    mobileNumber: {
      type: String,
      trim: true,
      default: null,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: null,
    },
    username: {
      type: String,
      trim: true,
      lowercase: true,
      default: null,
      minlength: 4,
      maxlength: 40,
    },
    passwordHash: {
      type: String,
      select: false,
      default: null,
    },
    role: {
      type: String,
      enum: ["ADMIN", "MILKMAN", "FARMER"],
      required: true,
      immutable: true,
    },
    isMobileVerified: {
      type: Boolean,
      default: false,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["PENDING", "ACTIVE", "REJECTED", "SUSPENDED"],
      default: "PENDING",
    },
    mustChangePassword: {
      type: Boolean,
      default: false,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

userSchema.index(
  { username: 1 },
  {
    unique: true,
    partialFilterExpression: { username: { $type: "string" } },
  }
);

userSchema.index(
  { mobileNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { mobileNumber: { $type: "string" } },
  }
);

userSchema.index({ role: 1, status: 1 });

userSchema.pre("validate", function () {
  if (this.role === "FARMER" && !this.mobileNumber) {
    this.invalidate("mobileNumber", "Farmer mobile number is required");
  }

  if (this.role === "ADMIN" || (this.role === "MILKMAN" && this.status === "ACTIVE")) {
    if (!this.username) {
      this.invalidate("username", "Username is required");
    }
    if (!this.passwordHash) {
      this.invalidate("passwordHash", "Password hash is required");
    }
  }
});

export const User = mongoose.model("User", userSchema);
