import { sendEmail } from "./email";
import { logError, logInfo } from "../utils/logger";
import type { CredentialDeliveryStatus } from "./whatsapp";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendMemberCredentialsEmail(
  email: string,
  name: string,
  userId: string,
  tempPassword: string
): Promise<CredentialDeliveryStatus> {
  try {
    const { messageId } = await sendEmail({
      from: "support@skyvisioninfra.com",
      to: email,
      subject: "Your Sky Vision Infra associate login credentials",
      text: [
        `Hello ${name},`,
        "",
        "Your associate account has been created. Use the credentials below to sign in:",
        `User ID: ${userId}`,
        `Temporary password: ${tempPassword}`,
        "",
        "You will be asked to change your password after signing in.",
        "",
        "Sky Vision Infra and Developers",
      ].join("\n"),
      html: `
        <p>Hello ${escapeHtml(name)},</p>
        <p>Your associate account has been created. Use the credentials below to sign in:</p>
        <p><strong>User ID:</strong> ${escapeHtml(userId)}<br>
        <strong>Temporary password:</strong> ${escapeHtml(tempPassword)}</p>
        <p>You will be asked to change your password after signing in.</p>
        <p>Sky Vision Infra and Developers</p>
      `,
    });
    logInfo("member.credentials.email.sent", { messageId });
    return "sent";
  } catch (err) {
    logError("member.credentials.email.failed", err);
    return "failed";
  }
}
