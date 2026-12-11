export const validateMilkRecordEntry = ({ farmerId, date, quantityLitres }) => {
  if (!farmerId) return "Please select an active farmer";
  if (!date) return "Date is required";
  if (!quantityLitres || Number(quantityLitres) <= 0) return "Milk quantity must be greater than 0 litres";
  return null;
};

export const validateVoiceCommand = (transcript) => {
  if (!String(transcript || "").trim() || String(transcript).trim().length < 2) {
    return "Enter or speak a voice command (e.g. 'kannanfarmer 5 litre')";
  }
  return null;
};

export const validateGenerateBill = ({ farmerId, periodStart, periodEnd }) => {
  if (!farmerId) return "Please select a farmer";
  if (!periodStart || !periodEnd) return "Select both Period Start and Period End dates";
  if (periodStart > periodEnd) return "Period Start date cannot be after Period End date";
  return null;
};

export const validateAdvance = ({ farmerId, amount }) => {
  if (!farmerId) return "Please select a farmer";
  if (!amount || Number(amount) <= 0) return "Advance amount must be greater than 0";
  return null;
};
