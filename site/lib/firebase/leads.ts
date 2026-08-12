import type { ContactRequest, QuoteRequest } from "@/lib/validation";
import { sql, sqlOne } from "@/lib/firebase/sql";

function jsonOrNull(value: unknown): unknown {
  return value === undefined ? null : value;
}

export async function createQuoteLead(data: QuoteRequest, ipHash: string): Promise<string> {
  const row = await sqlOne<{ id: string }>(
    `
      insert into leads (
        source, job_type, address_line, city, state, zip, sqft,
        rooms, surfaces, add_ons, condition, photos,
        first_name, last_name, email, phone, preferred_window,
        quote_low, quote_mid, quote_high, quote_hours, quote_days,
        ai_quote_low, ai_quote_mid, ai_quote_high, ai_quote_hours, ai_quote_days,
        ai_method, ai_confidence,
        notes, utm, referer, user_agent, ip_hash
      )
      values (
        'quote_tool', $1, $2, $3, $4, $5, $6,
        $7::jsonb, $8::jsonb, $9::jsonb, $10, $11::jsonb,
        $12, $13, $14, $15, $16,
        $17, $18, $19, $20, $21,
        $17, $18, $19, $20, $21,
        'rule_calculator_v1', $22,
        $23, $24::jsonb, $25, $26, $27
      )
      returning id
    `,
    [
      data.jobType,
      data.addressLine ?? null,
      data.city ?? null,
      data.state ?? null,
      data.zip ?? null,
      data.sqft ?? null,
      JSON.stringify(jsonOrNull(data.rooms)),
      JSON.stringify(jsonOrNull(data.surfaces)),
      JSON.stringify(jsonOrNull(data.addOns)),
      data.condition ?? null,
      JSON.stringify(jsonOrNull(data.photos)),
      data.firstName,
      data.lastName ?? null,
      data.email,
      data.phone,
      data.preferredWindow ?? null,
      data.quoteLow ?? null,
      data.quoteMid ?? null,
      data.quoteHigh ?? null,
      data.quoteHours ?? null,
      data.quoteDays ?? null,
      data.photos && data.photos.length > 0 ? 0.7 : 0.55,
      data.notes ?? null,
      JSON.stringify(jsonOrNull(data.utm)),
      data.referer ?? null,
      data.userAgent ?? null,
      ipHash,
    ],
  );

  if (!row) throw new Error("quote_insert_failed");
  return row.id;
}

export async function createContact(data: ContactRequest, ipHash: string): Promise<void> {
  await sql(
    `
      insert into contacts (name, email, phone, message, referer, user_agent, ip_hash)
      values ($1, $2, $3, $4, $5, $6, $7)
    `,
    [
      data.name,
      data.email,
      data.phone ?? null,
      data.message,
      data.referer ?? null,
      data.userAgent ?? null,
      ipHash,
    ],
  );
}
