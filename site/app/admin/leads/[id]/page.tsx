import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Save } from "lucide-react";
import { updateLeadEstimate } from "@/app/admin/actions";
import { requireAdminUser } from "@/lib/firebase/session";
import {
  formatDateTime,
  formatQuoteRange,
  getAdminLead,
  getDisplayPhotos,
  hasCorrectedQuote,
  LEAD_STATUSES,
  STATUS_LABELS,
  type AdminLead,
  type LeadStatus,
} from "@/lib/admin/leads";

export const dynamic = "force-dynamic";

function fullName(lead: AdminLead) {
  return [lead.first_name, lead.last_name].filter(Boolean).join(" ");
}

function displayJsonItems(value: unknown, emptyLabel: string) {
  if (!Array.isArray(value) || value.length === 0) {
    return <p className="text-sm text-navy/55">{emptyLabel}</p>;
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {value.map((item, index) => {
        const record = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
        const label = String(record.label || record.id || `Item ${index + 1}`);
        const detail = [
          record.count ? `${record.count}x` : null,
          record.wallSqft ? `${record.wallSqft} wall sqft` : null,
          record.sqft ? `${record.sqft} sqft` : null,
          record.trimFt ? `${record.trimFt} trim ft` : null,
          record.doors ? `${record.doors} doors` : null,
        ].filter(Boolean);

        return (
          <div key={`${label}-${index}`} className="rounded-md border border-navy/10 bg-white px-3 py-2">
            <div className="text-sm font-semibold">{label}</div>
            {detail.length > 0 && <div className="mt-1 text-xs text-navy/55">{detail.join(" · ")}</div>}
          </div>
        );
      })}
    </div>
  );
}

function activeAddOns(addOns: AdminLead["add_ons"]) {
  if (!addOns) return [];
  return Object.entries(addOns)
    .filter(([, enabled]) => enabled)
    .map(([key]) => key.replace(/_/g, " "));
}

export default async function AdminLeadPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams?: { saved?: string; error?: string };
}) {
  const [, lead] = await Promise.all([
    requireAdminUser(`/admin/leads/${params.id}`),
    getAdminLead(params.id),
  ]);
  if (!lead) notFound();

  const photos = await getDisplayPhotos(lead.photos);
  const addOns = activeAddOns(lead.add_ons);
  const corrected = hasCorrectedQuote(lead);
  const ai = {
    low: lead.ai_quote_low ?? lead.quote_low,
    mid: lead.ai_quote_mid ?? lead.quote_mid,
    high: lead.ai_quote_high ?? lead.quote_high,
    hours: lead.ai_quote_hours ?? lead.quote_hours,
    days: lead.ai_quote_days ?? lead.quote_days,
  };
  const correctedRange = formatQuoteRange(
    lead.corrected_quote_low,
    lead.corrected_quote_mid,
    lead.corrected_quote_high,
  );
  const headerRange = corrected
    ? correctedRange
    : formatQuoteRange(lead.quote_low, lead.quote_mid, lead.quote_high);

  return (
    <main className="min-h-screen bg-paper text-navy">
      <div className="mx-auto w-full max-w-7xl px-5 py-8">
        <div className="mb-6">
          <Link href="/admin" className="inline-flex items-center gap-2 text-sm font-semibold text-navy/70 hover:text-accent-teal">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to quote requests
          </Link>
        </div>

        <header className="mb-7 border-b border-navy/10 pb-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-accent-teal">Estimate review</p>
              <h1 className="mt-2 font-display text-4xl font-normal">{fullName(lead)}</h1>
              <p className="mt-2 text-sm text-navy/60">
                {lead.job_type} request received {formatDateTime(lead.created_at)}
              </p>
            </div>
            <div className="rounded-lg border border-navy/10 bg-white p-4">
              <div className="text-xs font-semibold uppercase text-navy/50">Current quote</div>
              <div className="mt-1 font-display text-3xl">{headerRange}</div>
              <div className="mt-1 text-xs text-navy/55">{corrected ? "Rob/team verified" : "AI estimate only"}</div>
            </div>
          </div>
        </header>

        {searchParams?.saved && (
          <div className="mb-5 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            Saved Rob's correction.
          </div>
        )}
        {searchParams?.error === "validation" && (
          <div className="mb-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            Check the corrected quote numbers and try again.
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-6">
            <section className="rounded-lg border border-navy/10 bg-white p-5">
              <h2 className="font-display text-2xl font-normal">Pricing</h2>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div className="rounded-md border border-navy/10 bg-navy-50 p-4">
                  <div className="text-sm font-semibold text-navy/60">AI-generated estimate</div>
                  <div className="mt-1 text-2xl font-semibold">
                    {formatQuoteRange(ai.low, ai.mid, ai.high)}
                  </div>
                  <div className="mt-2 text-sm text-navy/55">
                    {ai.hours ?? "—"} hours · {ai.days ?? "—"} days
                    {lead.ai_confidence !== null && lead.ai_confidence !== undefined
                      ? ` · ${Math.round(lead.ai_confidence * 100)}% confidence`
                      : ""}
                  </div>
                  <div className="mt-1 text-xs text-navy/45">{lead.ai_method || "rule_calculator_v1"}</div>
                </div>
                <div className="rounded-md border border-navy/10 bg-navy-50 p-4">
                  <div className="text-sm font-semibold text-navy/60">Rob/team verified quote</div>
                  <div className="mt-1 text-2xl font-semibold">
                    {corrected ? correctedRange : "Not corrected yet"}
                  </div>
                  <div className="mt-2 text-sm text-navy/55">
                    {lead.corrected_quote_updated_at
                      ? `Updated ${formatDateTime(lead.corrected_quote_updated_at)}`
                      : "Use the form below to adjust it."}
                  </div>
                </div>
              </div>

              <form action={updateLeadEstimate} className="mt-5 space-y-5">
                <input type="hidden" name="id" value={lead.id} />
                <div className="grid gap-3 md:grid-cols-3">
                  <label className="block">
                    <span className="text-xs font-semibold uppercase text-navy/55">Low</span>
                    <input
                      name="correctedQuoteLow"
                      type="number"
                      min="0"
                      step="50"
                      placeholder={lead.quote_low ? String(lead.quote_low) : ""}
                      defaultValue={lead.corrected_quote_low ?? ""}
                      className="mt-2 w-full rounded-md border border-navy/15 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-accent-teal focus:ring-2 focus:ring-accent-teal/20"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold uppercase text-navy/55">Mid</span>
                    <input
                      name="correctedQuoteMid"
                      type="number"
                      min="0"
                      step="50"
                      placeholder={lead.quote_mid ? String(lead.quote_mid) : ""}
                      defaultValue={lead.corrected_quote_mid ?? ""}
                      className="mt-2 w-full rounded-md border border-navy/15 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-accent-teal focus:ring-2 focus:ring-accent-teal/20"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold uppercase text-navy/55">High</span>
                    <input
                      name="correctedQuoteHigh"
                      type="number"
                      min="0"
                      step="50"
                      placeholder={lead.quote_high ? String(lead.quote_high) : ""}
                      defaultValue={lead.corrected_quote_high ?? ""}
                      className="mt-2 w-full rounded-md border border-navy/15 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-accent-teal focus:ring-2 focus:ring-accent-teal/20"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="text-xs font-semibold uppercase text-navy/55">Correction note</span>
                  <textarea
                    name="correctedQuoteNotes"
                    rows={3}
                    defaultValue={lead.corrected_quote_notes ?? ""}
                    className="mt-2 w-full rounded-md border border-navy/15 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-accent-teal focus:ring-2 focus:ring-accent-teal/20"
                  />
                </label>

                <div className="grid gap-3 md:grid-cols-[220px_1fr]">
                  <label className="block">
                    <span className="text-xs font-semibold uppercase text-navy/55">Status</span>
                    <select
                      name="status"
                      defaultValue={lead.status}
                      className="mt-2 w-full rounded-md border border-navy/15 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-accent-teal focus:ring-2 focus:ring-accent-teal/20"
                    >
                      {LEAD_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {STATUS_LABELS[status as LeadStatus]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold uppercase text-navy/55">Private owner note</span>
                    <textarea
                      name="ownerNote"
                      rows={3}
                      defaultValue={lead.owner_note ?? ""}
                      className="mt-2 w-full rounded-md border border-navy/15 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-accent-teal focus:ring-2 focus:ring-accent-teal/20"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-md bg-navy px-4 py-3 text-sm font-semibold text-white transition hover:bg-navy-800"
                >
                  <Save size={16} aria-hidden="true" />
                  Save correction
                </button>
              </form>
            </section>

            <section className="rounded-lg border border-navy/10 bg-white p-5">
              <h2 className="font-display text-2xl font-normal">Scope</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <div className="mb-2 text-sm font-semibold text-navy/60">Rooms</div>
                  {displayJsonItems(lead.rooms, "No rooms selected.")}
                </div>
                <div>
                  <div className="mb-2 text-sm font-semibold text-navy/60">Exterior surfaces</div>
                  {displayJsonItems(lead.surfaces, "No surfaces selected.")}
                </div>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <div className="mb-2 text-sm font-semibold text-navy/60">Add-ons</div>
                  {addOns.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {addOns.map((addOn) => (
                        <span key={addOn} className="rounded-md bg-navy-50 px-2 py-1 text-xs font-semibold capitalize">
                          {addOn}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-navy/55">No add-ons selected.</p>
                  )}
                </div>
                <div>
                  <div className="mb-2 text-sm font-semibold text-navy/60">Condition</div>
                  <p className="text-sm text-navy/80">{lead.condition ?? "—"} / 5</p>
                </div>
              </div>
              {lead.notes && (
                <div className="mt-4 rounded-md border border-navy/10 bg-navy-50 p-4">
                  <div className="text-sm font-semibold text-navy/60">Customer notes</div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-navy/80">{lead.notes}</p>
                </div>
              )}
            </section>
          </div>

          <aside className="space-y-6">
            <section className="rounded-lg border border-navy/10 bg-white p-5">
              <h2 className="font-display text-2xl font-normal">Customer</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-navy/50">Email</dt>
                  <dd className="font-semibold">
                    <a href={`mailto:${lead.email}`} className="hover:text-accent-teal">
                      {lead.email}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="text-navy/50">Phone</dt>
                  <dd className="font-semibold">
                    <a href={`tel:${lead.phone}`} className="hover:text-accent-teal">
                      {lead.phone}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="text-navy/50">Preferred window</dt>
                  <dd>{lead.preferred_window || "—"}</dd>
                </div>
                <div>
                  <dt className="text-navy/50">Address</dt>
                  <dd>{[lead.address_line, lead.city, lead.state, lead.zip].filter(Boolean).join(", ") || "—"}</dd>
                </div>
                <div>
                  <dt className="text-navy/50">Square footage</dt>
                  <dd>{lead.sqft ? `${lead.sqft.toLocaleString()} sqft` : "—"}</dd>
                </div>
              </dl>
            </section>

            <section className="rounded-lg border border-navy/10 bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-normal">Photos</h2>
                <span className="text-sm text-navy/50">{photos.length}</span>
              </div>
              {photos.length > 0 ? (
                <div className="mt-4 grid gap-3">
                  {photos.map((photo, index) => (
                    <div key={`${photo.detail || photo.label}-${index}`} className="overflow-hidden rounded-md border border-navy/10 bg-navy-50">
                      {photo.src ? (
                        <a href={photo.src} target="_blank" rel="noreferrer" className="group block">
                          <img src={photo.src} alt={photo.label} className="aspect-[4/3] w-full object-cover" />
                          <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-navy/65">
                            <span className="truncate">{photo.label}</span>
                            <ExternalLink size={14} aria-hidden="true" className="shrink-0" />
                          </div>
                        </a>
                      ) : (
                        <div className="p-4 text-sm text-navy/55">{photo.detail || "Photo could not be displayed."}</div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-sm text-navy/55">No photos were attached to this estimate.</p>
              )}
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
