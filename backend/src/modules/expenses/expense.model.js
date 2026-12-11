import mongoose from "mongoose";

const expenseSchema = new mongoose.Schema(
  {
    ownerRole: {
      type: String,
      enum: ["MILKMAN", "FARMER"],
      required: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    direction: {
      type: String,
      enum: ["INCOMING", "OUTGOING"],
      required: true,
    },
    category: {
      type: String,
      enum: [
        "MILK_SALE",
        "MILK_BILL_INCOME",
        "FARMER_PAYOUT",
        "ANIMAL_HEALTH",
        "ANIMAL_FEED",
        "EQUIPMENT",
        "TRANSPORT",
        "OTHER",
      ],
      default: "OTHER",
    },
    animalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Animal",
      default: null,
    },
    amount: { type: Number, required: true, min: 0 },
    date: {
      type: String,
      default: () => new Date().toISOString().slice(0, 10),
    },
    notes: { type: String, trim: true, default: "" },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

expenseSchema.index({ ownerRole: 1, ownerId: 1, date: -1 });

export const Expense = mongoose.model("Expense", expenseSchema);
