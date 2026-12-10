import nodemailer from "nodemailer";

export async function sendEmailChangeMail(oldEmail: string, newEmail: string, code: string) {
  const from = process.env.SMTP_USER;
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: from, pass: process.env.SMTP_PASS },
  });
  await transporter.sendMail({
    from,
    to: oldEmail,
    subject: "SCNE Ads email change requested",
    text: "An email change was requested on your SCNE Ads account. If you did not request it, change your password immediately and contact support.",
  });
  await transporter.sendMail({
    from,
    to: newEmail,
    subject: "Confirm your new SCNE Ads email address",
    text: `In your signed-in SCNE Ads profile, enter this one-time code to confirm your new email: ${code}\nThe code expires in 15 minutes. Do not share it.`,
  });
}
