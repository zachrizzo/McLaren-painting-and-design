import Link from "next/link";
import { LogOut } from "lucide-react";
import { logoutAdmin } from "@/app/admin/actions";
import { requireAdminUser } from "@/lib/firebase/session";
import {
  formatDateTime,
  formatQuoteRange,
  hasCorrectedQuote,
  LEAD_STATUSES,
  listAdminLeads,
  STATUS_LABELS,
  type AdminLead,
  type LeadStatus,
} from "@/lib/admin/leads";

export const dynamic = "force-dynamic";

function aiRange(lead: AdminLead) {
  if (lead.ai_quote_low !== null && lead.ai_quote_high !== null) {
    return formatQuoteRange(lead.ai_quote_low, lead.ai_quote_mid, lead.ai_quote_high);
  }
  return formatQuoteRange(lead.quote_low, lead.quote_mid, lead.quote_high);
}

function correctedRange(lead: AdminLead) {
  if (!hasCorrectedQuote(lead)) return "—";
  return formatQuoteRange(
    lead.corrected_quote_low,
    lead.corrected_quote_mid,
    lead.corrected_quote_high,
  );
}

function photoCount(rawPhotos: unknown) {
  return Array.isArray(rawPhotos) ? rawPhotos.length : 0;
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams?: { status?: string };
}) {
  const user = await requireAdminUser("/admin");
  const activeStatus = searchParams?.status || null;
  const leads = await listAdminLeads(activeStatus);
  const total = leads.length;
  const newCount = leads.filter((lead) => lead.status === "new").length;
  const correctedCount = leads.filter((lead) => hasCorrectedQuote(lead)).length;

  return (
    <main className="min-h-screen bg-paper text-navy">
      <div className="mx-auto w-full max-w-7xl px-5 py-8">
        <header className="mb-8 flex flex-col gap-4 border-b border-navy/10 pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-accent-teal">Estimate desk</p>
            <h1 className="mt-2 font-display text-4xl font-normal">Quote requests</h1>
            <p className="mt-2 text-sm text-navy/60">
              Signed in as {user.email}. Review AI-generated prices, photos, and Rob's verified quote.
            </p>
          </div>
          <form action={logoutAdmin}>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-md border border-navy/15 bg-white px-3 py-2 text-sm font-semibold text-navy transition hover:border-navy/35"
            >
              <LogOut size={16} aria-hidden="true" />
              Log out
            </button>
          </form>
        </header>

        <section className="mb-6 grid gap-3 md:grid-cols-3">
          <div className="rounded-lg border border-navy/10 bg-white p-4">
            <div className="text-sm text-navy/55">Showing</div>
            <div className="mt-1 font-display text-3xl">{total}</div>
          </div>
          <div className="rounded-lg border border-navy/10 bg-white p-4">
            <div className="text-sm text-navy/55">New</div>
            <div className="mt-1 font-display text-3xl">{newCount}</div>
          </div>
          <div className="rounded-lg border border-navy/10 bg-white p-4">
            <div className="text-sm text-navy/55">Corrected</div>
            <div className="mt-1 font-display text-3xl">{correctedCount}</div>
          </div>
        </section>

        <nav className="mb-5 flex flex-wrap gap-2">
          <Link
            href="/admin"
            className={`rounded-md border px-3 py-2 text-sm font-semibold ${
              !activeStatus ? "border-navy bg-navy text-white" : "border-navy/15 bg-white text-navy"
            }`}
          >
            All
          </Link>
          {LEAD_STATUSES.map((status) => (
            <Link
              key={status}
              href={`/admin?status=${status}`}
              className={`rounded-md border px-3 py-2 text-sm font-semibold ${
                activeStatus === status ? "border-navy bg-navy text-white" : "border-navy/15 bg-white text-navy"
              }`}
            >
              {STATUS_LABELS[status]}
            </Link>
          ))}
        </nav>

        <div className="overflow-hidden rounded-lg border border-navy/10 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-sm">
              <thead className="bg-navy-50 text-xs font-semibold uppercase text-navy/60">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Job</th>
                  <th className="px-4 py-3">AI estimate</th>
                  <th className="px-4 py-3">Verified</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Photos</th>
                  <th className="px-4 py-3">Received</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((lead) => (
                  <tr key={lead.id} className="border-t border-navy/10 transition hover:bg-navy-50/60">
                    <td className="px-4 py-3">
                      <Link href={`/admin/leads/${lead.id}`} className="font-semibold text-navy hover:text-accent-teal">
                        {lead.first_name} {lead.last_name || ""}
                      </Link>
                      <div className="mt-1 text-xs text-navy/55">{lead.email}</div>
                    </td>
                    <td className="px-4 py-3 capitalize">
                      <div>{lead.job_type}</div>
                      <div className="mt-1 text-xs text-navy/55">{[lead.city, lead.zip].filter(Boolean).join(" ")}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{aiRange(lead)}</div>
                      <div className="mt-1 text-xs text-navy/55">{lead.ai_method || "rule_calculator_v1"}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold">{correctedRange(lead)}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-navy-50 px-2 py-1 text-xs font-semibold text-navy">
                        {STATUS_LABELS[lead.status as LeadStatus]}
                      </span>
                    </td>
                    <td className="px-4 py-3">{photoCount(lead.photos)}</td>
                    <td className="px-4 py-3 text-navy/60">{formatDateTime(lead.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {leads.length === 0 && (
            <div className="border-t border-navy/10 px-4 py-10 text-center text-sm text-navy/60">
              No quote requests match this filter yet.
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
