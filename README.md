# McLaren Painting & Design

Next.js 14 website + data tools for [McLaren Painting & Design, LLC](https://mclarenpaintinganddesign.com) — a 20-year-old Northern Virginia painting contractor.

## Repo layout

| Directory | Purpose |
|---|---|
| [`site/`](./site) | Next.js 14 App Router site — homepage, quote tool, service pages, city SEO pages, blog, API routes, Supabase schema. **Vercel root directory: `site`**. |
| [`research/`](./research) | PDF extractor, historical-job analysis, growth model, website build spec. |
| `.claude/` | Claude Code project config (launch settings). |

## Getting started

```bash
cd site
npm install
cp .env.example .env.local   # fill in Supabase + Resend keys
npm run dev                  # http://localhost:3030
```

Deploy guide, env var reference, routing, API contract, and Supabase schema are all in [`site/README.md`](./site/README.md).

## License

Private. All content © McLaren Painting & Design, LLC.
