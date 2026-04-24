import { Resend } from "resend";

let _resend: Resend | null = null;

export function resend(): Resend {
  if (_resend) return _resend;
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY env var missing");
  _resend = new Resend(key);
  return _resend;
}

const FROM = process.env.RESEND_FROM || "McLaren Painting <hello@mclarenpainting.com>";

export async function sendEmail(opts: {
  to: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
}) {
  const { error } = await resend().emails.send({
    from: FROM,
    to: Array.isArray(opts.to) ? opts.to : [opts.to],
    subject: opts.subject,
    html: opts.html,
    replyTo: opts.replyTo,
  });
  if (error) throw new Error(`Resend send failed: ${error.message}`);
}

export const LEAD_ALERT_EMAIL =
  process.env.LEAD_NOTIFICATION_EMAIL || "rsimpson@mclarenpainting.com";
