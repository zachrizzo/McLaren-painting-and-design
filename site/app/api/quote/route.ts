import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { QuoteRequestSchema } from "@/lib/validation";
import { supabaseAdmin } from "@/lib/supabase/server";
import { sendEmail, LEAD_ALERT_EMAIL } from "@/lib/resend";
import { customerQuoteConfirmation, robLeadAlert } from "@/lib/email-templates";
import { sendSms, SMS_ALERT_NUMBER } from "@/lib/sms";

export const runtime = "nodejs";

function hashIp(req: NextRequest): string {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  return crypto.createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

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

  // Honeypot: any value in `website` = bot
  if (data.website && data.website.length > 0) {
    return NextResponse.json({ ok: true, id: "honeypot" }); // pretend success
  }

  const ip_hash = hashIp(req);

  // Insert into Supabase
  try {
    const { data: row, error } = await supabaseAdmin()
      .from("leads")
      .insert({
        source: "quote_tool",
        job_type: data.jobType,
        address_line: data.addressLine,
        city: data.city,
        state: data.state,
        zip: data.zip,
        sqft: data.sqft,
        rooms: data.rooms,
        surfaces: data.surfaces,
        add_ons: data.addOns,
        condition: data.condition,
        photos: data.photos,
        first_name: data.firstName,
        last_name: data.lastName,
        email: data.email,
        phone: data.phone,
        preferred_window: data.preferredWindow,
        quote_low: data.quoteLow,
        quote_mid: data.quoteMid,
        quote_high: data.quoteHigh,
        quote_hours: data.quoteHours,
        quote_days: data.quoteDays,
        notes: data.notes,
        utm: data.utm,
        referer: data.referer,
        user_agent: data.userAgent ?? req.headers.get("user-agent") ?? undefined,
        ip_hash,
      })
      .select("id")
      .single();

    if (error) {
      console.error("supabase insert error", error);
      return NextResponse.json({ ok: false, error: "db" }, { status: 500 });
    }

    const leadId = row?.id as string;

    // Fire-and-forget notifications — don't block on them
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

    // Send both emails in parallel; log (not throw) on failure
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
