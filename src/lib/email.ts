import nodemailer from "nodemailer";
import type { Enquiry } from "./types";

export async function sendEnquiryReplyEmail(
  enquiry: Enquiry,
  throwIfUnconfigured = false
): Promise<void> {
  if (!enquiry.email) {
    if (throwIfUnconfigured) {
      throw new Error("This enquiry does not have an email address");
    }
    return;
  }

  const user = process.env.GMAIL_USER?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.trim();
  if (!user || !pass) {
    if (throwIfUnconfigured) {
      throw new Error("GMAIL_USER or GMAIL_APP_PASSWORD is not set");
    }
    console.log("[email] GMAIL_USER or GMAIL_APP_PASSWORD not set, skipping email");
    return;
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });

  const replyText =
    enquiry.draft_reply ||
    `Hi ${enquiry.name},\n\nThank you for reaching out. We have received your enquiry and our team will get back to you shortly.`;

  await transporter.sendMail({
    from: `"Enquiry Support" <${user}>`,
    to: enquiry.email,
    subject: "Thank you for your enquiry",
    text: replyText,
  });

  console.log("[email] Reply sent to", enquiry.email);
}
