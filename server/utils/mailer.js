import nodemailer from 'nodemailer';

/**
 * Outgoing email (signup verification codes).
 *
 * Configure in server/.env:
 *   SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, MAIL_FROM
 * For Gmail you only need SMTP_USER (your Gmail address) and SMTP_PASS (a
 * 16-character App Password from https://myaccount.google.com/apppasswords).
 *
 * If nothing is configured, emails are NOT sent: the code is printed in the
 * terminal instead, so you can still test signup on your own PC.
 */
const {
  SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, MAIL_FROM,
} = process.env;

export const mailConfigured = Boolean(SMTP_USER && SMTP_PASS);

let transporter = null;
if (mailConfigured) {
  const isGmail = !SMTP_HOST && /@(gmail|googlemail)\.com$/i.test(SMTP_USER);
  transporter = isGmail
    ? nodemailer.createTransport({ service: 'gmail', auth: { user: SMTP_USER, pass: SMTP_PASS } })
    : nodemailer.createTransport({
      host: SMTP_HOST || 'smtp.gmail.com',
      port: Number(SMTP_PORT) || 587,
      secure: SMTP_SECURE === 'true' || Number(SMTP_PORT) === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
}

const FROM = MAIL_FROM || (SMTP_USER ? `RMS <${SMTP_USER}>` : 'RMS <no-reply@rms.local>');

/** Checks the SMTP login once at startup, so a wrong password shows up straight away in the terminal. */
export async function verifyMailer() {
  if (!transporter) {
    console.log('Email: SMTP not configured — signup codes will be printed here in the terminal.');
    return;
  }
  try {
    await transporter.verify();
    console.log(`Email: ready, sending as ${FROM}`);
  } catch (err) {
    console.error(`Email: SMTP login failed (${err.message}). Check SMTP_* in server/.env.`);
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Sends the 6-digit signup code. Returns { delivered: boolean }. Throws if SMTP is set up but sending fails. */
export async function sendSignupOtp({ to, name, code, minutes }) {
  if (!transporter) {
    if (process.env.NODE_ENV === 'production') {
      throw Object.assign(new Error('Email is not configured on the server.'), { status: 503 });
    }
    const line = '─'.repeat(46);
    console.log(`\n┌${line}┐\n│  Signup code for ${to}\n│  ${code}   (valid ${minutes} min)\n│  Email is not set up, so it was not sent.\n└${line}┘\n`);
    return { delivered: false };
  }

  const hello = name ? `Hi ${escapeHtml(name)},` : 'Hi,';
  await transporter.sendMail({
    from: FROM,
    to,
    subject: `${code} is your RMS verification code`,
    text: `${name ? `Hi ${name},` : 'Hi,'}\n\nYour RMS verification code is ${code}.\nIt expires in ${minutes} minutes.\n\nIf you didn't try to create an RMS account, you can ignore this email.`,
    html: `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111113">
        <h2 style="margin:0 0 16px">Verify your email</h2>
        <p style="margin:0 0 16px">${hello}</p>
        <p style="margin:0 0 8px">Enter this code in the app to finish creating your RMS account:</p>
        <p style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:16px 0;padding:14px 0;text-align:center;background:#F4F4F4;border-radius:10px">${code}</p>
        <p style="margin:0 0 16px;color:#5B5B66">It expires in ${minutes} minutes.</p>
        <p style="margin:0;color:#8A8A94;font-size:13px">If you didn't try to create an RMS account, you can ignore this email.</p>
      </div>`,
  });
  return { delivered: true };
}
