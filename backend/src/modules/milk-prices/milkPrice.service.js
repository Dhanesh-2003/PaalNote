import { MilkPrice } from "./milkPrice.model.js";

export const resolveEffectivePrice = async (milkmanId, farmerId, cattleType = "COW") => {
  const [farmerSpecific, defaultRate] = await Promise.all([
    farmerId ? MilkPrice.findOne({ milkmanId, farmerId, cattleType }).lean() : null,
    MilkPrice.findOne({ milkmanId, farmerId: null, cattleType }).lean(),
  ]);

  if (farmerSpecific) return farmerSpecific.pricePerLitre;
  if (defaultRate) return defaultRate.pricePerLitre;
  return cattleType === "BUFFALO" ? 47.5 : 38.5;
};

export const listMilkPrices = async (milkmanId) => {
  return MilkPrice.find({ milkmanId })
    .populate("farmerId", "farmerName farmerCode")
    .sort({ farmerId: 1, cattleType: 1 })
    .lean();
};

export const upsertMilkPrice = async (milkmanId, { farmerId, cattleType, pricePerLitre }) => {
  return MilkPrice.findOneAndUpdate(
    { milkmanId, farmerId: farmerId || null, cattleType },
    { $set: { pricePerLitre, effectiveFrom: new Date() } },
    { upsert: true, new: true, runValidators: true }
  ).lean();
};

export const getFarmerCurrentPrices = async (milkmanId, farmerId) => {
  const [cowPrice, buffaloPrice, goatPrice] = await Promise.all([
    resolveEffectivePrice(milkmanId, farmerId, "COW"),
    resolveEffectivePrice(milkmanId, farmerId, "BUFFALO"),
    resolveEffectivePrice(milkmanId, farmerId, "GOAT"),
  ]);
  return { cowPrice, buffaloPrice, goatPrice };
};
