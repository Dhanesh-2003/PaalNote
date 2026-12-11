import { Expense } from "./expense.model.js";
import { ApiError } from "../../utils/ApiError.js";

const getOwnerContext = (user) => ({
  ownerRole: user.role,
  ownerId: user.role === "MILKMAN" ? user.milkmanId : user.farmerId,
});

export const listExpenses = async (user) => {
  const owner = getOwnerContext(user);
  return Expense.find(owner).sort({ date: -1, createdAt: -1 }).limit(100).lean();
};

export const createExpense = async (user, payload) => {
  const owner = getOwnerContext(user);
  return Expense.create({
    ...owner,
    ...payload,
    date: payload.date || new Date().toISOString().slice(0, 10),
  });
};

export const updateExpense = async (user, expenseId, updates) => {
  const owner = getOwnerContext(user);
  const expense = await Expense.findOneAndUpdate(
    { _id: expenseId, ...owner },
    { $set: updates },
    { new: true, runValidators: true }
  ).lean();
  if (!expense) throw new ApiError(404, "Expense entry not found");
  return expense;
};

export const deleteExpense = async (user, expenseId) => {
  const owner = getOwnerContext(user);
  const deleted = await Expense.findOneAndDelete({ _id: expenseId, ...owner }).lean();
  if (!deleted) throw new ApiError(404, "Expense entry not found");
  return { id: deleted._id };
};
