import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/shell";
import { BUSINESS } from "@/lib/data";

export const metadata: Metadata = {
  title: "Thanks — we'll be in touch",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Shell>
      <section className="px-10 py-32">
        <div className="mx-auto max-w-2xl text-center">
          <div className="mb-4 text-xs uppercase tracking-[0.18em] text-accent-orange font-semibold">
            Quote received
          </div>
          <h1 className="font-display text-display-lg font-light text-navy">
            Thanks — we'll be <span className="italic text-accent-orange">in touch.</span>
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-navy/70">
            Rob just got a text. You'll hear back within the hour during business hours, or by
            9am tomorrow if you submitted overnight. We'll confirm the on-site visit and lock in
            a start window.
          </p>
          <div className="mt-10 flex items-center justify-center gap-3">
            <Link
              href="/"
              className="rounded-full bg-navy px-6 py-3 text-sm font-medium text-white"
            >
              Back to home
            </Link>
            <a
              href={BUSINESS.phoneHref}
              className="rounded-full border border-navy/20 px-6 py-3 text-sm font-medium text-navy"
            >
              Call {BUSINESS.phone}
            </a>
          </div>
        </div>
      </section>
    </Shell>
  );
}
