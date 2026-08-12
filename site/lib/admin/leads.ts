import { firebaseBucket, signedReadUrl } from "@/lib/firebase/admin";
import { sql, sqlOne } from "@/lib/firebase/sql";
import { isQuotePhotoReference } from "@/lib/quote-photos";

const ONE_HOUR_MS = 60 * 60 * 1000;

export const LEAD_STATUSES = ["new", "contacted", "quoted", "booked", "lost"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const STATUS_LABELS: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  quoted: "Quoted",
  booked: "Booked",
  lost: "Lost",
};

export type AdminLead = {
  id: string;
  created_at: string;
  source: string;
  job_type: string;
  address_line: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  sqft: number | null;
  rooms: unknown;
  surfaces: unknown;
  add_ons: Record<string, boolean> | null;
  condition: number | null;
  photos: unknown;
  first_name: string;
  last_name: string | null;
  email: string;
  phone: string;
  preferred_window: string | null;
  quote_low: number | null;
  quote_mid: number | null;
  quote_high: number | null;
  quote_hours: number | null;
  quote_days: number | null;
  ai_quote_low: number | null;
  ai_quote_mid: number | null;
  ai_quote_high: number | null;
  ai_quote_hours: number | null;
  ai_quote_days: number | null;
  ai_confidence: number | null;
  ai_method: string | null;
  verified_quote_low: number | null;
  verified_quote_mid: number | null;
  verified_quote_high: number | null;
  verified_at: string | null;
  verified_by: string | null;
  corrected_quote_low: number | null;
  corrected_quote_mid: number | null;
  corrected_quote_high: number | null;
  corrected_quote_notes: string | null;
  corrected_quote_updated_at: string | null;
  corrected_quote_updated_by: string | null;
  notes: string | null;
  status: LeadStatus;
  owner_note: string | null;
};

const LEAD_SELECT = `
  id,
  created_at,
  source,
  job_type,
  address_line,
  city,
  state,
  zip,
  sqft,
  rooms,
  surfaces,
  add_ons,
  condition,
  photos,
  first_name,
  last_name,
  email,
  phone,
  preferred_window,
  quote_low,
  quote_mid,
  quote_high,
  quote_hours,
  quote_days,
  ai_quote_low,
  ai_quote_mid,
  ai_quote_high,
  ai_quote_hours,
  ai_quote_days,
  ai_confidence,
  ai_method,
  verified_quote_low,
  verified_quote_mid,
  verified_quote_high,
  verified_at,
  verified_by,
  corrected_quote_low,
  corrected_quote_mid,
  corrected_quote_high,
  corrected_quote_notes,
  corrected_quote_updated_at,
  corrected_quote_updated_by,
  notes,
  status,
  owner_note
`;

export async function listAdminLeads(status?: string | null): Promise<AdminLead[]> {
  const where =
    status && LEAD_STATUSES.includes(status as LeadStatus) ? "where status = $1" : "";
  const params = where ? [status] : [];

  return sql<AdminLead>(
    `
      select ${LEAD_SELECT}
      from leads
      ${where}
      order by created_at desc
      limit 100
    `,
    params,
  );
}

export async function getAdminLead(id: string): Promise<AdminLead | null> {
  return sqlOne<AdminLead>(
    `
      select ${LEAD_SELECT}
      from leads
      where id = $1
      limit 1
    `,
    [id],
  );
}

export type DisplayPhoto = {
  src: string | null;
  label: string;
  detail?: string;
};

export async function getDisplayPhotos(rawPhotos: unknown): Promise<DisplayPhoto[]> {
  const photos = Array.isArray(rawPhotos) ? rawPhotos : [];
  const defaultBucket = firebaseBucket();

  return Promise.all(
    photos.map(async (photo, index): Promise<DisplayPhoto> => {
      const label = `Photo ${index + 1}`;

      if (typeof photo === "string") {
        if (/^https?:\/\//i.test(photo)) return { src: photo, label };

        const src = await signedReadUrl(defaultBucket, photo, ONE_HOUR_MS);
        return { src, label, detail: photo };
      }

      if (isQuotePhotoReference(photo)) {
        const bucket = photo.bucket === defaultBucket.name ? defaultBucket : firebaseBucket();
        const src = await signedReadUrl(bucket, photo.path, ONE_HOUR_MS);
        return {
          src,
          label: photo.name || label,
          detail: photo.path,
        };
      }

      return { src: null, label, detail: "Unsupported photo reference" };
    }),
  );
}

export function formatMoney(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(number);
}

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export function hasCorrectedQuote(lead: Pick<AdminLead, "corrected_quote_low" | "corrected_quote_mid" | "corrected_quote_high">): boolean {
  return (
    lead.corrected_quote_low !== null ||
    lead.corrected_quote_mid !== null ||
    lead.corrected_quote_high !== null
  );
}

export function formatQuoteRange(
  low: number | null | undefined,
  mid: number | null | undefined,
  high: number | null | undefined,
): string {
  if (low !== null && low !== undefined && high !== null && high !== undefined) {
    return `${formatMoney(low)} - ${formatMoney(high)}`;
  }
  return formatMoney(mid);
}
