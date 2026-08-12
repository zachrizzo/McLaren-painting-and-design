"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { LEAD_STATUSES } from "@/lib/admin/leads";
import {
  clearAdminSession,
  createAdminSession,
  requireAdminUser,
  signInWithPassword,
} from "@/lib/firebase/session";
import { sql } from "@/lib/firebase/sql";

function cleanText(value: FormDataEntryValue | null, max = 4000): string | null {
  const text = String(value ?? "").trim();
  if (!text) return null;
  return text.slice(0, max);
}

function parseMoney(value: FormDataEntryValue | null): number | null {
  const text = String(value ?? "").replace(/[$,\s]/g, "");
  if (!text) return null;
  const number = Number(text);
  if (!Number.isFinite(number) || number < 0) return Number.NaN;
  return Math.round(number * 100) / 100;
}

const LeadUpdateSchema = z
  .object({
    id: z.string().uuid(),
    status: z.enum(LEAD_STATUSES),
    correctedQuoteLow: z.number().nonnegative().nullable(),
    correctedQuoteMid: z.number().nonnegative().nullable(),
    correctedQuoteHigh: z.number().nonnegative().nullable(),
    correctedQuoteNotes: z.string().nullable(),
    ownerNote: z.string().nullable(),
  })
  .superRefine((data, ctx) => {
    const { correctedQuoteLow: low, correctedQuoteMid: mid, correctedQuoteHigh: high } = data;
    if ([low, mid, high].some((value) => Number.isNaN(value))) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Invalid quote amount" });
    }
    if (low !== null && mid !== null && low > mid) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Low quote must be below mid quote" });
    }
    if (mid !== null && high !== null && mid > high) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Mid quote must be below high quote" });
    }
  });

export async function loginAdmin(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/admin");

  if (!email || !password) {
    redirect(`/admin/login?error=missing&next=${encodeURIComponent(next)}`);
  }

  try {
    const idToken = await signInWithPassword(email, password);
    await createAdminSession(idToken);
  } catch {
    redirect(`/admin/login?error=login&next=${encodeURIComponent(next)}`);
  }

  revalidatePath("/admin", "layout");
  redirect(next.startsWith("/admin") ? next : "/admin");
}

export async function logoutAdmin() {
  await clearAdminSession();
  revalidatePath("/admin", "layout");
  redirect("/admin/login");
}

export async function updateLeadEstimate(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const user = await requireAdminUser(id ? `/admin/leads/${id}` : "/admin");

  const parsed = LeadUpdateSchema.safeParse({
    id,
    status: String(formData.get("status") ?? "new"),
    correctedQuoteLow: parseMoney(formData.get("correctedQuoteLow")),
    correctedQuoteMid: parseMoney(formData.get("correctedQuoteMid")),
    correctedQuoteHigh: parseMoney(formData.get("correctedQuoteHigh")),
    correctedQuoteNotes: cleanText(formData.get("correctedQuoteNotes"), 2000),
    ownerNote: cleanText(formData.get("ownerNote"), 4000),
  });

  if (!parsed.success) {
    redirect(`/admin/leads/${id}?error=validation`);
  }

  const values = parsed.data;
  const hasCorrection =
    values.correctedQuoteLow !== null ||
    values.correctedQuoteMid !== null ||
    values.correctedQuoteHigh !== null ||
    values.correctedQuoteNotes !== null;

  await sql(
    `
      update leads
      set
        status = $2,
        corrected_quote_low = $3,
        corrected_quote_mid = $4,
        corrected_quote_high = $5,
        corrected_quote_notes = $6,
        corrected_quote_updated_at = $7,
        corrected_quote_updated_by = $8,
        verified_quote_low = $3,
        verified_quote_mid = $4,
        verified_quote_high = $5,
        verified_at = $7,
        verified_by = $8,
        owner_note = $9,
        updated_at = now()
      where id = $1
    `,
    [
      values.id,
      values.status,
      values.correctedQuoteLow,
      values.correctedQuoteMid,
      values.correctedQuoteHigh,
      values.correctedQuoteNotes,
      hasCorrection ? new Date().toISOString() : null,
      hasCorrection ? user.email : null,
      values.ownerNote,
    ],
  );

  revalidatePath("/admin");
  revalidatePath(`/admin/leads/${values.id}`);
  redirect(`/admin/leads/${values.id}?saved=1`);
}
