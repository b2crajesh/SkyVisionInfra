import { sendEmail } from "./email";
import { logError, logInfo } from "../utils/logger";

export async function sendAdminPasswordRecoveryEmail(
  resetUrl: string
): Promise<boolean> {
  const recipient = process.env.ADMIN_RECOVERY_EMAIL;
  if (!recipient) {
    logError(
      "auth.admin_password_recovery.email_not_configured",
      new Error("Admin recovery email recipient is not configured")
    );
    return false;
  }

  try {
    const { messageId } = await sendEmail({
      from: "support@skyvisioninfra.com",
      to: recipient,
      subject: "Admin password reset",
      text: [
        "A password reset was requested for the Sky Vision Infra admin account.",
        "",
        `Use this one-time link within 30 minutes: ${resetUrl}`,
        "",
        "If you did not request this reset, you can ignore this email.",
      ].join("\n"),
      html: `
        <p>A password reset was requested for the Sky Vision Infra admin account.</p>
        <p><a href="${resetUrl}">Reset admin password</a></p>
        <p>This one-time link expires in 30 minutes. If you did not request this reset, you can ignore this email.</p>
      `,
    });
    logInfo("auth.admin_password_recovery.email_sent", { messageId });
    return true;
  } catch (err) {
    logError("auth.admin_password_recovery.email_failed", err);
    return false;
  }
}
