import { loginAdmin } from "@/app/admin/actions";

const ERROR_COPY: Record<string, string> = {
  login: "That email or password did not work.",
  missing: "Enter Rob's admin email and password.",
  unauthorized: "That account is signed in, but it is not allowed to use this admin area.",
};

export default function AdminLoginPage({
  searchParams,
}: {
  searchParams?: { error?: string; next?: string };
}) {
  const error = searchParams?.error ? ERROR_COPY[searchParams.error] : null;
  const next = searchParams?.next || "/admin";

  return (
    <main className="min-h-screen bg-paper text-navy">
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-16">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase text-accent-teal">
            Rob's estimate desk
          </p>
          <h1 className="mt-3 font-display text-4xl font-normal">Admin login</h1>
          <p className="mt-3 text-sm leading-6 text-navy/65">
            Review quote requests, customer photos, and corrected pricing.
          </p>
        </div>

        <form action={loginAdmin} className="space-y-4 rounded-lg border border-navy/10 bg-white p-5 shadow-sm">
          <input type="hidden" name="next" value={next} />
          <div>
            <label htmlFor="email" className="text-xs font-semibold uppercase text-navy/55">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              className="mt-2 w-full rounded-md border border-navy/15 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-accent-teal focus:ring-2 focus:ring-accent-teal/20"
            />
          </div>
          <div>
            <label htmlFor="password" className="text-xs font-semibold uppercase text-navy/55">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="mt-2 w-full rounded-md border border-navy/15 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-accent-teal focus:ring-2 focus:ring-accent-teal/20"
            />
          </div>
          {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button
            type="submit"
            className="w-full rounded-md bg-navy px-4 py-3 text-sm font-semibold text-white transition hover:bg-navy-800"
          >
            Log in
          </button>
        </form>
      </div>
    </main>
  );
}
