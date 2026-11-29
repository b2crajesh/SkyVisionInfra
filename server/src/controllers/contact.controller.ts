import { Request, Response, NextFunction } from "express";
import { prisma } from "../utils/prisma";
import { CreateContactInput } from "../validators/contact.validators";
import { sendContactEmail } from "../services/contactEmail";
import { logError, logInfo } from "../utils/logger";

export async function createContactMessage(
  req: Request<unknown, unknown, CreateContactInput>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const recipient = process.env.CONTACT_FORM_RECIPIENT_EMAIL;
    if (!recipient) {
      logError(
        "contact.email.recipient_unset",
        new Error("Contact form recipient email is not configured")
      );
      res.status(500).json({ message: "Email recipient not configured" });
      return;
    }

    const { name, email, phone, subject, message } = req.body;
    const contact = await prisma.contactMessage.create({
      data: { name, email, phone, subject, message },
    });
    const delivery = await sendContactEmail(
      { name, email, phone, subject, message },
      recipient
    );
    logInfo("contact.email.delivery_complete", delivery);
    if (delivery.support !== "sent" || delivery.acknowledgement !== "sent") {
      res.status(500).json({
        message: "We couldn't send your message. Please try again.",
      });
      return;
    }

    res.status(201).json({
      id: contact.id,
      message: "Your message was received.",
      emailDelivery: "sent",
    });
  } catch (err) {
    next(err);
  }
}
