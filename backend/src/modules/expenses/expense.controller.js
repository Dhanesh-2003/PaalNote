import { sendSuccess } from "../../utils/ApiResponse.js";
import * as expenseService from "./expense.service.js";

export const listExpensesController = async (req, res, next) => {
  try {
    const items = await expenseService.listExpenses(req.user);
    return sendSuccess(res, 200, items, "Expenses fetched");
  } catch (err) {
    next(err);
  }
};

export const createExpenseController = async (req, res, next) => {
  try {
    const expense = await expenseService.createExpense(req.user, req.body);
    return sendSuccess(res, 201, expense, "Entry recorded");
  } catch (err) {
    next(err);
  }
};

export const updateExpenseController = async (req, res, next) => {
  try {
    const expense = await expenseService.updateExpense(req.user, req.params.id, req.body);
    return sendSuccess(res, 200, expense, "Entry updated successfully");
  } catch (err) {
    next(err);
  }
};

export const deleteExpenseController = async (req, res, next) => {
  try {
    const data = await expenseService.deleteExpense(req.user, req.params.id);
    return sendSuccess(res, 200, data, "Entry deleted successfully");
  } catch (err) {
    next(err);
  }
};
