import dns from 'node:dns/promises';
import nodemailer from 'nodemailer';

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  '10minutemail.com',
  'guerrillamail.com',
  'yopmail.com',
  'trashmail.com',
  'throwawaymail.com',
  'fakeinbox.com',
  'dispostable.com',
  'sharklasers.com',
  'maildrop.cc',
  'getnada.com',
  'mohmal.com',
  'temp-mail.org',
  'emailondeck.com',
]);

async function resolveMxWithTimeout(domain: string, timeoutMs = 4000) {
  return Promise.race([
    dns.resolveMx(domain),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('DNS lookup timed out')), timeoutMs)
    ),
  ]);
}

/**
 * Layer 1 Verification:
 * Checks email syntax, blocks temporary/disposable domains, and verifies live DNS MX mail servers.
 */
export async function verifyEmailDeliverable(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();

  if (!EMAIL_REGEX.test(normalized)) {
    throw new Error('Please enter a valid email address format.');
  }

  const domain = normalized.split('@')[1];
  if (!domain || DISPOSABLE_DOMAINS.has(domain)) {
    throw new Error('Temporary or disposable emails are not allowed. Please use a real email.');
  }

  try {
    const mxRecords = await resolveMxWithTimeout(domain);
    const validHosts = mxRecords?.filter((r) => r.exchange && r.exchange.trim() !== '.');
    if (!validHosts || validHosts.length === 0) {
      throw new Error(`Email domain "${domain}" does not exist or cannot receive emails.`);
    }
  } catch (err: any) {
    if (err?.message?.includes('does not exist')) throw err;
    throw new Error(`Email domain "${domain}" does not exist or has no active mail server.`);
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Layer 2 Verification:
 * Sends a 6-digit OTP verification email via SMTP (Gmail App Password / AWS SES SMTP).
 */
export async function sendVerificationOtpEmail(
  toEmail: string,
  username: string,
  otp: string
): Promise<void> {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const smtpPort = parseInt(process.env.SMTP_PORT || '465', 10);
  const smtpFrom = process.env.SMTP_FROM?.trim() || (smtpUser ? `"Holdfast Verification" <${smtpUser}>` : '');

  if (!smtpUser || !smtpPass || smtpUser.includes('your_') || smtpPass.includes('your_')) {
    throw new Error(
      'Email OTP service is not configured. Set SMTP_USER and SMTP_PASS (Gmail App Password) in server/.env and AWS Lambda Environment Variables.'
    );
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
    connectionTimeout: 6000,
    greetingTimeout: 6000,
    socketTimeout: 8000,
  });

  try {
    await transporter.sendMail({
      from: smtpFrom,
      to: toEmail,
      subject: `${otp} is your Holdfast Farmer Verification Code`,
      text: [
        `Hello ${username},`,
        '',
        `Your Holdfast farmer registration verification code is: ${otp}`,
        '',
        'This code expires in 10 minutes. Enter it on the Holdfast registration screen to confirm your email address really exists.',
        '',
        'If you did not request this, you can safely ignore this email.',
      ].join('\n'),
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; background: #0b0d0e; color: #f5f5f4; padding: 32px; border-radius: 16px; border: 1px solid #1f2937;">
          <div style="font-size: 12px; letter-spacing: 2px; text-transform: uppercase; color: #34d399; font-weight: 700;">Holdfast &bull; Alexa+ Precision Ag</div>
          <h2 style="margin: 12px 0 8px; color: #ffffff; font-size: 22px;">Verify your farmer email</h2>
          <p style="color: #a8a29e; font-size: 14px; line-height: 1.6;">Hello <strong style="color: #ffffff;">${escapeHtml(username)}</strong>, enter this 6-digit verification code to complete your Holdfast registration:</p>
          <div style="margin: 24px 0; padding: 18px; text-align: center; background: #052e16; border: 1px solid #10b981; border-radius: 12px; font-family: monospace; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #6ee7b7;">
            ${otp}
          </div>
          <p style="color: #a8a29e; font-size: 12px;">This code expires in <strong style="color: #e7e5e4;">10 minutes</strong>. If you did not try to register, ignore this message.</p>
        </div>
      `,
    });
  } catch (err: any) {
    const msg = String(err?.message || '');
    const code = Number(err?.responseCode || 0);
    if (
      code >= 550 ||
      msg.toLowerCase().includes('recipient') ||
      msg.toLowerCase().includes('user unknown') ||
      msg.toLowerCase().includes('does not exist') ||
      msg.toLowerCase().includes('no such user')
    ) {
      throw new Error(`Email "${toEmail}" does not exist or rejected mail delivery.`);
    }
    if (msg.toLowerCase().includes('invalid login') || code === 535) {
      throw new Error('SMTP authentication failed. Check SMTP_USER and SMTP_PASS (use a Google App Password).');
    }
    throw new Error(`Failed to send verification email: ${msg || 'SMTP connection error'}`);
  }
}
