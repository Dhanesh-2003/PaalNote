import { sendSuccess } from "../../utils/ApiResponse.js";
import * as supportService from "./support.service.js";

export const listTicketsController = async (req, res, next) => {
  try {
    const tickets = await supportService.listSupportTickets(req.user);
    return sendSuccess(res, 200, tickets, "Support tickets fetched");
  } catch (err) {
    next(err);
  }
};

export const createTicketController = async (req, res, next) => {
  try {
    const ticket = await supportService.createSupportTicket(req.user, req.body);
    return sendSuccess(res, 201, ticket, "Support ticket submitted");
  } catch (err) {
    next(err);
  }
};
