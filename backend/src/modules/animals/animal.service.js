import { Animal } from "./animal.model.js";
import { Expense } from "../expenses/expense.model.js";
import { ApiError } from "../../utils/ApiError.js";

export const listFarmerAnimals = async (farmerId) => {
  const animals = await Animal.find({ farmerId }).sort({ createdAt: -1 }).lean();
  const grouped = { COW: [], GOAT: [], BUFFALO: [] };
  for (const a of animals) {
    if (grouped[a.type]) grouped[a.type].push(a);
  }
  return { animals, grouped };
};

export const createAnimal = async ({ farmerId, milkmanId, name, type, tagNumber, photoUrl }) => {
  if (!name || !["COW", "GOAT", "BUFFALO"].includes(type)) {
    throw new ApiError(400, "Animal name and valid type (COW, GOAT, BUFFALO) are required");
  }

  return Animal.create({
    farmerId,
    milkmanId,
    name: name.trim(),
    type,
    tagNumber: tagNumber || "",
    photoUrl: photoUrl || null,
  });
};

export const addAnimalHealthRecord = async (farmerId, animalId, recordPayload) => {
  const animal = await Animal.findOne({ _id: animalId, farmerId });
  if (!animal) throw new ApiError(404, "Animal not found");

  animal.healthRecords.unshift(recordPayload);
  await animal.save();

  if (recordPayload.cost > 0) {
    await Expense.create({
      ownerRole: "FARMER",
      ownerId: farmerId,
      direction: "OUTGOING",
      category: "ANIMAL_HEALTH",
      animalId: animal._id,
      amount: recordPayload.cost,
      date: recordPayload.date,
      notes: `${animal.name} (${animal.type}): ${recordPayload.title}`,
    });
  }

  return animal;
};

export const updateAnimal = async (farmerId, animalId, updates) => {
  const allowed = {};
  for (const key of ["name", "type", "tagNumber", "photoUrl"]) {
    if (updates[key] !== undefined) allowed[key] = updates[key];
  }
  const animal = await Animal.findOneAndUpdate(
    { _id: animalId, farmerId },
    { $set: allowed },
    { new: true, runValidators: true }
  ).lean();
  if (!animal) throw new ApiError(404, "Animal not found");
  return animal;
};

export const deleteAnimal = async (farmerId, animalId) => {
  const deleted = await Animal.findOneAndDelete({ _id: animalId, farmerId }).lean();
  if (!deleted) throw new ApiError(404, "Animal not found");
  return { id: deleted._id };
};
