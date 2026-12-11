import { SupportTicket } from "./support.model.js";

export const listSupportTickets = async (user) => {
  const filter = user.role === "ADMIN" ? {} : { userId: user.id };
  return SupportTicket.find(filter).sort({ createdAt: -1 }).limit(50).lean();
};

export const createSupportTicket = async (user, payload) => {
  return SupportTicket.create({
    userId: user.id,
    role: user.role,
    ...payload,
  });
};
