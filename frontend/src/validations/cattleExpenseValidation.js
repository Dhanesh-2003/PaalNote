export const validateAnimal = ({ name, type }) => {
  if (!name || name.trim().length < 2) return "Animal Name is required";
  if (!["COW", "GOAT", "BUFFALO"].includes(type)) return "Select a valid Animal Type";
  return null;
};

export const validateHealthRecord = ({ date, title, cost }) => {
  if (!date) return "Date is required";
  if (!title || title.trim().length < 2) return "Medicine / Injection Title is required";
  if (Number(cost) < 0) return "Cost cannot be negative";
  return null;
};

export const validateExpense = ({ amount }) => {
  if (!amount || Number(amount) <= 0) return "Expense / Income amount must be greater than 0";
  return null;
};

export const validateFarmerRequest = ({ description, amount }) => {
  if (!description || description.trim().length < 3) return "Description must be at least 3 characters";
  if (Number(amount) < 0) return "Amount cannot be negative";
  return null;
};

export const validateSupportTicket = ({ subject, message }) => {
  if (!subject || subject.trim().length < 3) return "Subject must be at least 3 characters";
  if (!message || message.trim().length < 5) return "Message must be at least 5 characters";
  return null;
};
