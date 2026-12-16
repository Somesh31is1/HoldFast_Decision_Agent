import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import tls from 'node:tls';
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
 * Sends a 6-digit OTP verification email via SMTP (Gmail App Password / AWS SES SMTP)
 * and returns a unique Message-ID used to correlate Mailer-Daemon bounce notifications.
 */
export async function sendVerificationOtpEmail(
  toEmail: string,
  username: string,
  otp: string
): Promise<{ messageId: string }> {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const smtpPort = parseInt(process.env.SMTP_PORT || '465', 10);
  const smtpFrom =
    process.env.SMTP_FROM?.trim() || (smtpUser ? `"Holdfast Verification" <${smtpUser}>` : '');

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

  const messageId = `<holdfast-${crypto.randomUUID()}@holdfast.ag>`;

  try {
    await transporter.sendMail({
      from: smtpFrom,
      to: toEmail,
      messageId,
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
    return { messageId };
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
      throw new Error(
        'SMTP authentication failed. Check SMTP_USER and SMTP_PASS (use a Google App Password).'
      );
    }
    throw new Error(`Failed to send verification email: ${msg || 'SMTP connection error'}`);
  }
}

/**
 * Layer 2B Bounce Detection:
 * Inspects recent Mailer-Daemon DSN bounces over TLS IMAP (port 993) to catch
 * non-existent mailboxes (e.g. "550 5.1.1 Address not found") that SMTP accepted asynchronously.
 */
export async function checkEmailBounceViaImap(params: {
  toEmail: string;
  messageId?: string;
  sinceMs?: number;
}): Promise<{ bounced: boolean; reason?: string }> {
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
  const imapHost =
    process.env.IMAP_HOST?.trim() ||
    (smtpHost.includes('gmail.com') ? 'imap.gmail.com' : '');

  if (
    !imapHost ||
    !smtpUser ||
    !smtpPass ||
    smtpUser.includes('your_') ||
    smtpPass.includes('your_')
  ) {
    return { bounced: false };
  }

  const normalizedTarget = params.toEmail.trim().toLowerCase();
  const cleanMsgId = (params.messageId || '').replace(/^<|>$/g, '').toLowerCase();
  const sinceCutoff = (params.sinceMs || Date.now() - 120_000) - 20_000;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: { bounced: boolean; reason?: string }) => {
      if (settled) return;
      settled = true;
      clearTimeout(hardTimer);
      try {
        socket.destroy();
      } catch {
        // ignore
      }
      resolve(result);
    };

    const hardTimer = setTimeout(() => finish({ bounced: false }), 5500);

    const socket = tls.connect(
      { host: imapHost, port: 993, servername: imapHost },
      () => {
        // Connected over TLS; wait for server greeting
      }
    );

    let buffer = '';
    let stage: 'greeting' | 'login' | 'examine' | 'search' | 'fetch' | 'done' = 'greeting';

    socket.on('error', () => finish({ bounced: false }));

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');

      if (stage === 'greeting' && buffer.includes('* OK')) {
        stage = 'login';
        buffer = '';
        socket.write(`A1 LOGIN ${JSON.stringify(smtpUser)} ${JSON.stringify(smtpPass)}\r\n`);
        return;
      }

      if (stage === 'login' && /^A1 OK\b/m.test(buffer)) {
        stage = 'examine';
        buffer = '';
        socket.write('A2 EXAMINE INBOX\r\n');
        return;
      }

      if (stage === 'examine' && /^A2 OK\b/m.test(buffer)) {
        stage = 'search';
        buffer = '';
        socket.write('A3 SEARCH FROM "mailer-daemon"\r\n');
        return;
      }

      if (stage === 'search' && /^A3 OK\b[^\r\n]*\r\n/m.test(buffer)) {
        const searchLine = buffer.split(/\r?\n/).find((l) => l.startsWith('* SEARCH')) || '';
        const ids = searchLine
          .replace('* SEARCH', '')
          .trim()
          .split(/\s+/)
          .filter(Boolean);

        if (ids.length === 0) {
          stage = 'done';
          socket.write('A5 LOGOUT\r\n');
          finish({ bounced: false });
          return;
        }

        // Only inspect the 6 most recent bounce notices for sub-second response
        const recentIds = ids.slice(-6).join(',');
        stage = 'fetch';
        buffer = '';
        socket.write(`A4 FETCH ${recentIds} (INTERNALDATE BODY[TEXT])\r\n`);
        return;
      }

      if (stage === 'fetch' && /^A4 OK\b[^\r\n]*\r\n/m.test(buffer)) {
        const sections = buffer.split(/^\* \d+ FETCH /m).slice(1);
        for (const sec of sections) {
          // Strip RFC 2045 quoted-printable soft line wraps before checking recipient & Message-ID
          const lowerSec = sec.replace(/=\r?\n/g, '').toLowerCase();
          const hasBounceSignal =
            lowerSec.includes('address not found') ||
            lowerSec.includes('550-5.1.1') ||
            lowerSec.includes('5.1.1') ||
            lowerSec.includes('user unknown') ||
            lowerSec.includes('does not exist') ||
            lowerSec.includes('no such user') ||
            lowerSec.includes('undeliverable') ||
            lowerSec.includes('550 ');

          if (!hasBounceSignal) continue;

          const matchedById = cleanMsgId.length > 0 && lowerSec.includes(cleanMsgId);
          const dateMatch = sec.match(/INTERNALDATE "([^"]+)"/)?.[1];
          const msgTimeMs = dateMatch ? Date.parse(dateMatch) : NaN;
          const isRecent = !Number.isNaN(msgTimeMs) ? msgTimeMs >= sinceCutoff : true;
          const matchedByEmailAndTime = isRecent && lowerSec.includes(normalizedTarget);

          if (matchedById || matchedByEmailAndTime) {
            stage = 'done';
            socket.write('A5 LOGOUT\r\n');
            finish({
              bounced: true,
              reason: `Email "${normalizedTarget}" does not exist. The mail server bounced delivery (Address not found).`,
            });
            return;
          }
        }

        stage = 'done';
        socket.write('A5 LOGOUT\r\n');
        finish({ bounced: false });
        return;
      }

      if (/^A\d+ (NO|BAD)\b/m.test(buffer)) {
        finish({ bounced: false });
      }
    });
  });
}
