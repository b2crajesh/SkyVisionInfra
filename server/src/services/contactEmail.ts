import { CreateContactInput } from "../validators/contact.validators";
import { sendEmail } from "./email";
import { logError, logInfo, logWarning } from "../utils/logger";

export type ContactEmailDeliveryStatus = "sent" | "failed";

export interface ContactEmailDelivery {
  support: ContactEmailDeliveryStatus;
  acknowledgement: ContactEmailDeliveryStatus;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendContactEmail(
  contact: CreateContactInput,
  recipient: string
): Promise<ContactEmailDelivery> {
  const subject = contact.subject.replace(/[\r\n]+/g, " ").trim();
  const supportMessageText = [
    `Name: ${contact.name}`,
    `Email: ${contact.email}`,
    `Phone: ${contact.phone}`,
    `Subject: ${subject}`,
    "",
    contact.message,
  ].join("\n");
  const supportMessageHtml = `
    <h2>Website contact form submission</h2>
    <p><strong>Name:</strong> ${escapeHtml(contact.name)}</p>
    <p><strong>Email:</strong> ${escapeHtml(contact.email)}</p>
    <p><strong>Phone:</strong> ${escapeHtml(contact.phone)}</p>
    <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
    <p><strong>Message:</strong><br>${escapeHtml(contact.message).replace(/\n/g, "<br>")}</p>
  `;
  const acknowledgementText = [
    `Hello ${contact.name},`,
    "",
    "Thank you for contacting Sky Vision Infra and Developers. We have received your message and our team will get back to you shortly.",
    "",
    `Subject: ${subject}`,
    "",
    "Regards,",
    "Sky Vision Infra and Developers",
  ].join("\n");
  const acknowledgementHtml = `
    <p>Hello ${escapeHtml(contact.name)},</p>
    <p>Thank you for contacting Sky Vision Infra and Developers. We have received your message and our team will get back to you shortly.</p>
    <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
    <p>Regards,<br>Sky Vision Infra and Developers</p>
  `;

  const startedAt = Date.now();
  logInfo("contact.email.attempt_started");
  const results = await Promise.allSettled([
    sendEmail({
      from: "support@skyvisioninfra.com",
      to: recipient,
      replyTo: contact.email,
      subject: `Website contact form: ${subject}`,
      text: supportMessageText,
      html: supportMessageHtml,
    }),
    sendEmail({
      from: "support@skyvisioninfra.com",
      to: contact.email,
      replyTo: recipient,
      subject: `We received your message: ${subject}`,
      text: acknowledgementText,
      html: acknowledgementHtml,
    }),
  ]);
  const delivery: ContactEmailDelivery = {
    support: results[0].status === "fulfilled" ? "sent" : "failed",
    acknowledgement: results[1].status === "fulfilled" ? "sent" : "failed",
  };
  for (const [index, result] of results.entries()) {
    const type = index === 0 ? "support" : "acknowledgement";
    if (result.status === "fulfilled") {
      logInfo(`contact.email.${type}_sent`, { messageId: result.value.messageId });
    } else {
      logError(
        `contact.email.${type}_failed`,
        result.reason
      );
    }
  }
  if (delivery.support === "sent" && delivery.acknowledgement === "sent") {
    logInfo("contact.email.sent", { durationMs: Date.now() - startedAt });
  } else {
    logWarning("contact.email.delivery_incomplete", delivery);
  }
  return delivery;
}
