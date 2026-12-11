export const validateMilkPrice = ({ pricePerLitre }) => {
  const num = Number(pricePerLitre);
  if (!num || num <= 0) return "Price per litre must be greater than 0";
  return null;
};

export const validateMilkmanProfile = (prof) => {
  if (!prof.name || prof.name.trim().length < 2) return "Full Name is required";
  if (!prof.businessName || prof.businessName.trim().length < 2) return "Business Name is required";
  if (prof.accountNumber && !/^\d{9,18}$/.test(String(prof.accountNumber).trim())) {
    return "Account Number must be 9-18 digits";
  }
  return null;
};
