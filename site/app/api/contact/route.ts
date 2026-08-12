import { NextRequest, NextResponse } from "next/server";
import { ContactRequestSchema } from "@/lib/validation";
import { createContact } from "@/lib/firebase/leads";
import { sendEmail, LEAD_ALERT_EMAIL } from "@/lib/resend";
import { contactAlert } from "@/lib/email-templates";
import { hashIp } from "@/lib/request-ip";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const parsed = ContactRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "validation", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const data = parsed.data;
  if (data.website && data.website.length > 0) {
    return NextResponse.json({ ok: true });
  }

  const ip_hash = hashIp(req);

  try {
    await createContact(
      { ...data, userAgent: data.userAgent ?? req.headers.get("user-agent") ?? undefined },
      ip_hash,
    );

    const mail = contactAlert({
      name: data.name,
      email: data.email,
      phone: data.phone,
      message: data.message,
    });
    await sendEmail({
      to: LEAD_ALERT_EMAIL,
      subject: mail.subject,
      html: mail.html,
      replyTo: data.email,
    }).catch((e) => console.error("contact alert email failed", e));

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("unexpected", e);
    return NextResponse.json({ ok: false, error: "internal" }, { status: 500 });
  }
}
