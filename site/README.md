# McLaren Painting & Design

Next.js 14 App Router website for [McLaren Painting & Design, LLC](https://mclarenpainting.com) — a 20-year-old DMV painting contractor.

## Stack

- **Framework**: Next.js 14 (App Router) + TypeScript
- **Styling**: Tailwind CSS + inline styles (legacy, from the original Claude Design export)
- **Fonts**: Fraunces (display) + Inter (body) via `next/font`
- **Firebase**: App Hosting, Auth, Cloud Storage, Data Connect / Cloud SQL Postgres
- **Email**: Resend
- **SMS**: Twilio (stubbed — A2P registration in progress)
- **Hosting**: Firebase App Hosting
- **Analytics**: GA4 + GTM + Microsoft Clarity (all env-gated)

## Getting started

```bash
# 1. Install
npm install

# 2. Set up environment
cp .env.example .env.local
# Fill in values from Firebase + Resend dashboards

# 3. Run dev server
npm run dev
# Open http://localhost:3030
```

## Environment variables

See [.env.example](.env.example) for the full list. Required for production:

- `FIREBASE_PROJECT_ID` — Firebase project ID
- `NEXT_PUBLIC_FIREBASE_API_KEY` — Firebase Web API key for Auth login
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` — Firebase Auth domain
- `FIREBASE_STORAGE_BUCKET` — Cloud Storage bucket for quote photos
- `FIREBASE_DATABASE_URL` — Cloud SQL Postgres connection string
- `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY` — local/server Admin SDK credentials when application-default credentials are unavailable
- `RESEND_API_KEY` — email sending
- `LEAD_NOTIFICATION_EMAIL` — where Rob receives lead alerts
- `ADMIN_EMAILS` — comma-separated Firebase Auth emails allowed into `/admin` unless custom claims are set
- `NEXT_PUBLIC_SITE_URL` — canonical base (e.g. `https://mclarenpainting.com`)

Optional:
- `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_GTM_ID`, `NEXT_PUBLIC_CLARITY_ID` — analytics
- `SMS_ENABLED=true` + Twilio creds — enable SMS alerts once A2P approval lands

## Firebase setup

Create the Firebase project with Auth, Cloud Storage, App Hosting, and Data Connect / Cloud SQL. Apply the SQL schema in [firebase/sql/0001_admin_portal.sql](firebase/sql/0001_admin_portal.sql) to the Cloud SQL Postgres database.

```bash
npx firebase-tools deploy --only storage
# Data Connect schema lives in dataconnect/ and can be deployed after the Firebase CLI is initialized.
```

This creates:
- `leads` — quote tool submissions
- Cloud Storage quote photos under `incoming/{YYYY-MM}/...`
- `contacts` — contact form submissions
- `estimate_audit_events` — future audit trail for admin estimate verification

All lead/contact writes go through server API routes. Storage rules deny direct browser access; the app serves admin previews with signed URLs.

## Deploy to Firebase App Hosting

```bash
npx firebase-tools init apphosting dataconnect storage
npx firebase-tools deploy
```

## Routes

| URL                             | Page                            |
| ------------------------------- | ------------------------------- |
| `/`                             | Homepage with instant-quote hero |
| `/quote`                        | 6-step quote tool               |
| `/services`                     | Services index                  |
| `/services/{interior,exterior,commercial,repair,deck}` | Per-service page |
| `/portfolio`                    | Project gallery                 |
| `/portfolio/[slug]`             | Project detail                  |
| `/painters-in-{city}-va`        | SEO city landing pages (10)     |
| `/about`, `/reviews`, `/blog`   | Info pages                      |
| `/blog/[slug]`                  | Article detail                  |
| `/contact`                      | Contact form                    |
| `/admin`                        | Rob's private estimate review queue |
| `/admin/login`                  | Admin login                     |
| `/portal`                       | Customer portal (demo)          |
| `/thank-you`                    | Post-submit success             |
| `/sitemap.xml`, `/robots.txt`   | Auto-generated                  |
| `/opengraph-image`              | Dynamic OG (edge)               |

## API routes

- `POST /api/quote` — validates (Zod), writes to Firebase SQL, emails customer + Rob
- `POST /api/quote/photos` — uploads quote photos to private Cloud Storage
- `POST /api/contact` — validates, writes to `contacts`, emails Rob

Both use a honeypot field (`website`) for bot protection and hash the submitter IP with SHA-256 for rate limiting without storing PII.

## Content model

All content is in [`lib/data/`](lib/data/) as typed TypeScript modules:

- `services.ts`, `cities.ts`, `projects.ts`, `posts.ts`, `reviews.ts`, `crew.ts`
- `all-reviews.ts`, `city-data.ts`, `city-reviews.ts`, `portfolio-strip.ts`
- `schema-examples.ts`, `seo-pages.ts`
- `wage-by-zip.ts`, `room-presets.ts`, `surface-presets.ts` (quote tool inputs)

Non-technical editing is deferred to Phase 5 (Payload CMS) — see the project plan.

## Pricing formula

The instant-quote calculation lives in [`lib/pricing.ts`](lib/pricing.ts). It's the v1 formula from the website_build_prompt spec:

```
walls_hours    = (wall_sqft / 175) × coats
ceiling_hours  = (ceiling_sqft / 115) × coats
trim_hours     = linear_trim_ft / 25
door_hours     = door_count × 4
window_hours   = window_count × 2.3
prep_hours     = wall_sqft × prepFactor (0.01 light, 0.03 avg, 0.06 heavy)

labor_cost     = total_hours × regional_wage_rate
materials      = wall_sqft × $0.35
overhead       = (labor + materials) × 0.25
profit         = (labor + materials + overhead) × 0.20
quote_range    = [total × 0.85, total × 1.15] rounded to nearest $50
```

Regional wage rates are keyed by zip prefix in `WAGE_BY_ZIP_PREFIX` (DMV + Orlando + Phoenix ready).

Calibration against Rob's 400 historical estimate PDFs happens in Phase 7 via [`research/extract_estimate.py`](../research/extract_estimate.py).

## Structure

```
site/
├── app/                      # Next.js App Router
│   ├── layout.tsx            # Root + fonts + JSON-LD LocalBusiness + Analytics
│   ├── page.tsx              # Homepage
│   ├── {route}/layout.tsx    # Per-route metadata + page-specific JSON-LD
│   ├── {route}/page.tsx      # Thin route file delegating to DesignApp
│   ├── api/quote/route.ts    # Lead capture endpoint
│   ├── api/contact/route.ts  # Contact form endpoint
│   ├── sitemap.ts            # Auto-generated sitemap
│   ├── robots.ts             # Robots.txt
│   └── opengraph-image.tsx   # Dynamic OG (edge)
├── components/
│   ├── design/DesignApp.jsx  # The design system monolith (5000+ lines, inline-styled)
│   ├── shell.tsx             # Nav + Footer wrapper
│   ├── seo/json-ld.tsx       # Schema.org helpers
│   └── analytics.tsx         # GA4/GTM/Clarity loader
├── lib/
│   ├── data/                 # Typed content modules
│   ├── pricing.ts            # Quote formula
│   ├── validation.ts         # Zod schemas for API routes
│   ├── firebase/             # Firebase Admin/Auth/Storage/SQL helpers
│   ├── resend.ts             # Email sender
│   ├── sms.ts                # Twilio stub
│   ├── navigation.ts         # Legacy-page-id → URL mapper
│   ├── email-templates.ts    # HTML for transactional emails
│   └── track.ts              # Analytics event helper
├── public/img/               # Design images
├── firebase/sql/             # Cloud SQL schema
├── dataconnect/              # Firebase Data Connect schema + admin connector
├── tailwind.config.ts        # Design tokens
├── postcss.config.mjs
└── next.config.mjs           # Rewrites `/painters-in-{city}-va` → `/locations/{city}`
```

## Known limitations (follow-ups)

- **Tailwind migration incomplete**: components in `components/design/DesignApp.jsx` still use inline React styles from the Claude Design export. The Tailwind config, tokens, and fonts are set up — individual components need to be ported page-by-page. Low-risk refactor, high surface area.
- **No CMS yet**: content edits require a code change. Data modules are structured to accept a CMS swap (Payload recommended — see plan) without breaking pages.
- **Twilio SMS stubbed**: `lib/sms.ts` is a no-op until A2P 10DLC registration clears.
- **PDF ingestion not wired**: `research/extract_estimate.py` works end-to-end on a single PDF; importing historical estimates into Firebase SQL is a follow-up.
- **Customer portal is demo-only**: `/portal` shows mock data. Firebase Auth customer access is a follow-up.

## Running verification

```bash
# Type-check
npx tsc --noEmit

# Production build (must pass before deploy)
npm run build

# End-to-end smoke test after deploy:
# 1. Load / — hero renders
# 2. Submit /quote with real contact info → new row in Firebase SQL `leads` + email to Rob
# 3. GET /sitemap.xml returns all 40+ URLs
# 4. Google Rich Results test passes for /, /services/interior, /painters-in-reston-va
# 5. Paste / URL in Slack → OG image renders
```

## Plan reference

Full phased plan at [`~/.claude/plans/make-a-plan-to-logical-feigenbaum.md`](../../.claude/plans/make-a-plan-to-logical-feigenbaum.md) for what shipped vs. what's next.

## License

Private. All content © McLaren Painting & Design, LLC.
