// Sends emails (currently only password reset links) through SMTP using nodemailer.
// Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and MAIL_FROM in .env.
// Without SMTP settings, emails are printed to the server console instead (handy for local testing).
const nodemailer = require('nodemailer');

let transporter = null;

function isMailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransporter() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465, // 465 uses SSL; 587 upgrades with STARTTLS
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

async function sendPasswordResetEmail({ to, name, link, minutes }) {
  const subject = 'Reset your StudyEase password';
  const text = [
    `Hi ${name},`,
    '',
    'We received a request to reset your StudyEase password.',
    `Open this link to choose a new password (it works for ${minutes} minutes):`,
    link,
    '',
    "If you didn't ask for this, you can ignore this email. Your password will stay the same.",
    '',
    'StudyEase',
  ].join('\n');

  const html = `
  <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;color:#1f2a2e;line-height:1.55">
    <h2 style="color:#2f6f6a;margin-bottom:8px">Reset your password</h2>
    <p>Hi ${escapeHtml(name)},</p>
    <p>We received a request to reset your StudyEase password. This link works for ${minutes} minutes.</p>
    <p style="margin:24px 0">
      <a href="${escapeHtml(link)}" style="background:#2f6f6a;color:#ffffff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Choose a new password</a>
    </p>
    <p style="font-size:13px;color:#5f6b70">If the button doesn't work, copy this link into your browser:<br>${escapeHtml(link)}</p>
    <p style="font-size:13px;color:#5f6b70">If you didn't ask for this, you can ignore this email. Your password will stay the same.</p>
  </div>`;

  if (!isMailConfigured()) {
    if (process.env.NODE_ENV === 'production') {
      // Never write reset links into production logs.
      console.error('[mailer] SMTP is not configured, so a password reset email could not be sent.');
    } else {
      console.info(`\n[mailer] SMTP is not configured, so the email was not sent.\n[mailer] Password reset link for ${to}:\n${link}\n`);
    }
    return { sent: false };
  }

  await getTransporter().sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
    html,
  });
  return { sent: true };
}

module.exports = { isMailConfigured, sendPasswordResetEmail };
