import { BUSINESS } from "@/lib/data";

function escape(s: string | undefined | null): string {
  if (!s) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const BRAND_NAVY = "#0A2540";
const BRAND_ACCENT = "#f02e19";

function layout(title: string, body: string): string {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${escape(title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#FAF9F4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;color:${BRAND_NAVY};">
    <div style="max-width:600px;margin:0 auto;padding:40px 24px;">
      <div style="text-align:center;margin-bottom:32px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;font-size:12px;color:${BRAND_ACCENT};">
        ${escape(BUSINESS.shortName)}
      </div>
      ${body}
      <div style="margin-top:48px;padding-top:24px;border-top:1px solid rgba(10,37,64,.1);font-size:12px;color:rgba(10,37,64,.6);text-align:center;">
        ${escape(BUSINESS.name)} · ${escape(BUSINESS.address.street)}, ${escape(BUSINESS.address.city)} ${escape(BUSINESS.address.state)} ${escape(BUSINESS.address.zip)}<br/>
        ${escape(BUSINESS.phone)} · ${escape(BUSINESS.email)}
      </div>
    </div>
  </body>
</html>`;
}

export function customerQuoteConfirmation(opts: {
  firstName: string;
  jobType: string;
  quoteLow?: number;
  quoteHigh?: number;
}): { subject: string; html: string } {
  const subject = `We got your quote request — ${BUSINESS.shortName}`;
  const range =
    opts.quoteLow && opts.quoteHigh
      ? `<p style="font-size:18px;font-weight:500;">Estimated range: <strong>$${opts.quoteLow.toLocaleString()}–$${opts.quoteHigh.toLocaleString()}</strong></p>`
      : "";
  const body = `
    <h1 style="font-size:28px;font-weight:400;margin:0 0 16px;">Thanks, ${escape(opts.firstName)}.</h1>
    <p style="font-size:16px;line-height:1.6;">
      Rob just got a text that your ${escape(opts.jobType)} quote came in.
      You'll hear back within the hour during business hours, or by 9am tomorrow if you submitted overnight.
    </p>
    ${range}
    <p style="font-size:15px;line-height:1.6;color:rgba(10,37,64,.7);">
      The range above is based on the scope you described. We'll lock in the exact price after a free 20-minute on-site walkthrough.
    </p>
    <p style="font-size:15px;line-height:1.6;">
      If you need to reach us sooner, call or text Rob directly at
      <a href="${escape(BUSINESS.phoneHref)}" style="color:${BRAND_ACCENT};text-decoration:none;">${escape(BUSINESS.phone)}</a>.
    </p>`;
  return { subject, html: layout(subject, body) };
}

export function robLeadAlert(opts: {
  firstName: string;
  lastName?: string;
  email: string;
  phone: string;
  jobType: string;
  addressLine?: string;
  city?: string;
  zip?: string;
  quoteLow?: number;
  quoteHigh?: number;
  rooms?: unknown;
  surfaces?: unknown;
  condition?: number;
  notes?: string;
  preferredWindow?: string;
  leadId: string;
}): { subject: string; html: string } {
  const who = `${opts.firstName} ${opts.lastName || ""}`.trim();
  const subject = `New ${opts.jobType} lead: ${who} (${opts.city || "?"})`;
  const range =
    opts.quoteLow && opts.quoteHigh
      ? `<strong>$${opts.quoteLow.toLocaleString()}–$${opts.quoteHigh.toLocaleString()}</strong>`
      : "—";
  const body = `
    <h1 style="font-size:24px;font-weight:500;margin:0 0 16px;">New lead — ${escape(opts.jobType)}</h1>
    <table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;font-size:14px;">
      <tr><td style="padding:8px 0;color:rgba(10,37,64,.6);width:130px;">Name</td><td style="padding:8px 0;">${escape(who)}</td></tr>
      <tr><td style="padding:8px 0;color:rgba(10,37,64,.6);">Email</td><td style="padding:8px 0;"><a href="mailto:${escape(opts.email)}">${escape(opts.email)}</a></td></tr>
      <tr><td style="padding:8px 0;color:rgba(10,37,64,.6);">Phone</td><td style="padding:8px 0;"><a href="tel:${escape(opts.phone)}">${escape(opts.phone)}</a></td></tr>
      <tr><td style="padding:8px 0;color:rgba(10,37,64,.6);">Job type</td><td style="padding:8px 0;">${escape(opts.jobType)}</td></tr>
      <tr><td style="padding:8px 0;color:rgba(10,37,64,.6);">Address</td><td style="padding:8px 0;">${escape(opts.addressLine || "—")}, ${escape(opts.city || "—")} ${escape(opts.zip || "")}</td></tr>
      <tr><td style="padding:8px 0;color:rgba(10,37,64,.6);">Estimated range</td><td style="padding:8px 0;">${range}</td></tr>
      <tr><td style="padding:8px 0;color:rgba(10,37,64,.6);">Condition</td><td style="padding:8px 0;">${opts.condition ?? "—"}</td></tr>
      <tr><td style="padding:8px 0;color:rgba(10,37,64,.6);">Preferred window</td><td style="padding:8px 0;">${escape(opts.preferredWindow || "—")}</td></tr>
      ${opts.notes ? `<tr><td style="padding:8px 0;color:rgba(10,37,64,.6);vertical-align:top;">Notes</td><td style="padding:8px 0;white-space:pre-wrap;">${escape(opts.notes)}</td></tr>` : ""}
      <tr><td style="padding:8px 0;color:rgba(10,37,64,.6);">Lead ID</td><td style="padding:8px 0;font-family:ui-monospace,monospace;font-size:12px;color:rgba(10,37,64,.5);">${escape(opts.leadId)}</td></tr>
    </table>
    ${
      opts.rooms
        ? `<p style="margin-top:24px;font-size:13px;color:rgba(10,37,64,.6);">Rooms: <code>${escape(JSON.stringify(opts.rooms))}</code></p>`
        : ""
    }
    ${
      opts.surfaces
        ? `<p style="margin-top:8px;font-size:13px;color:rgba(10,37,64,.6);">Surfaces: <code>${escape(JSON.stringify(opts.surfaces))}</code></p>`
        : ""
    }`;
  return { subject, html: layout(subject, body) };
}

export function contactAlert(opts: {
  name: string;
  email: string;
  phone?: string;
  message: string;
}): { subject: string; html: string } {
  const subject = `Contact form: ${opts.name}`;
  const body = `
    <h1 style="font-size:22px;font-weight:500;margin:0 0 16px;">New contact form submission</h1>
    <p><strong>${escape(opts.name)}</strong> · <a href="mailto:${escape(opts.email)}">${escape(opts.email)}</a>${opts.phone ? ` · <a href="tel:${escape(opts.phone)}">${escape(opts.phone)}</a>` : ""}</p>
    <div style="margin-top:16px;padding:16px;background:#F5F3EC;border-radius:8px;white-space:pre-wrap;">${escape(opts.message)}</div>`;
  return { subject, html: layout(subject, body) };
}
