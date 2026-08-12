import { NextRequest, NextResponse } from "next/server";
import { QuoteRequestSchema } from "@/lib/validation";
import { createQuoteLead } from "@/lib/firebase/leads";
import { sendEmail, LEAD_ALERT_EMAIL } from "@/lib/resend";
import { customerQuoteConfirmation, robLeadAlert } from "@/lib/email-templates";
import { sendSms, SMS_ALERT_NUMBER } from "@/lib/sms";
import { hashIp } from "@/lib/request-ip";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const parsed = QuoteRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "validation", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const data = parsed.data;

  if (data.website && data.website.length > 0) {
    return NextResponse.json({ ok: true, id: "honeypot" });
  }

  const ip_hash = hashIp(req);

  try {
    const leadId = await createQuoteLead(
      { ...data, userAgent: data.userAgent ?? req.headers.get("user-agent") ?? undefined },
      ip_hash,
    );

    const customerEmail = customerQuoteConfirmation({
      firstName: data.firstName,
      jobType: data.jobType,
      quoteLow: data.quoteLow,
      quoteHigh: data.quoteHigh,
    });
    const robEmail = robLeadAlert({
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      phone: data.phone,
      jobType: data.jobType,
      addressLine: data.addressLine,
      city: data.city,
      zip: data.zip,
      quoteLow: data.quoteLow,
      quoteHigh: data.quoteHigh,
      rooms: data.rooms,
      surfaces: data.surfaces,
      condition: data.condition,
      notes: data.notes,
      preferredWindow: data.preferredWindow,
      leadId,
    });

    await Promise.allSettled([
      sendEmail({
        to: data.email,
        subject: customerEmail.subject,
        html: customerEmail.html,
      }).catch((e) => console.error("customer email failed", e)),
      sendEmail({
        to: LEAD_ALERT_EMAIL,
        subject: robEmail.subject,
        html: robEmail.html,
        replyTo: data.email,
      }).catch((e) => console.error("rob alert email failed", e)),
      SMS_ALERT_NUMBER
        ? sendSms(
            SMS_ALERT_NUMBER,
            `New ${data.jobType} lead: ${data.firstName} ${data.lastName ?? ""} · ${data.phone}`,
          ).catch((e) => console.error("sms failed", e))
        : Promise.resolve(),
    ]);

    return NextResponse.json({ ok: true, id: leadId });
  } catch (e) {
    console.error("unexpected", e);
    return NextResponse.json({ ok: false, error: "internal" }, { status: 500 });
  }
}
