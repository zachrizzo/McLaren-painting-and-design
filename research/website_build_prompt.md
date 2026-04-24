# McLaren Painting & Design — Website Build Brief

You are a senior full-stack engineer tasked with building a production-grade, SEO-optimized website for McLaren Painting & Design, LLC — a 20-year-old painting contractor based in Reston, Virginia, acquiring a modern digital presence to scale across DMV, then Orlando, then Phoenix.

This is not a brochure site. It is a **lead-generation machine**. Every decision should be measured against: *does this convert a visitor into a booked job?*

---

## Business Context

- **Owner:** Robert Simpson (retiring, passing to software-background nephew)
- **Founded:** 2005, based at 2478 Ridgehampton Court, Reston VA 20191
- **Phone:** 703-587-2670
- **Current footprint:** ~$144K/year run-rate, 100% referral-driven
- **License:** DPOR #2705179336, SCC ID #S3762210, insured via Nationwide
- **Services:** Interior painting, exterior painting, commercial, drywall/repair, deck & fence, carpentry
- **Current markets:** Northern Virginia (Reston, Fairfax, Arlington, McLean, Vienna, Herndon, Great Falls)
- **Expansion targets Year 2:** Orlando FL, Phoenix AZ
- **Existing website:** mclarenpaintinganddesign.com (dated, no conversion features)

---

## Positioning & Differentiation

McLaren competes with CertaPro, Five Star Painting, WOW 1 Day, and hundreds of local one-truck operators. Our three unfair advantages:

1. **Instant pricing** — most painters take 2–5 days to return a quote. We give a real range in 60 seconds.
2. **Radical transparency** — real crew photos, real schedule availability, real-time job status, no subcontractors.
3. **Trust stack** — 20 years of DMV reputation + licensed/insured/W-2 employees + aggressive review flywheel.

**Tagline:** *"Painting, done right. On time."* (directly attacks the #1 customer complaint: painters who ghost or drag out the job.)

---

## Tech Stack (Non-Negotiable)

- **Framework:** Next.js 14+ App Router with TypeScript
- **Styling:** Tailwind CSS + shadcn/ui components
- **Database / Auth:** Supabase (Postgres + Auth + Storage)
- **CMS:** Sanity or Payload (so Rob can edit content)
- **Hosting:** Vercel (edge functions, ISR for SEO pages)
- **Email:** Resend for transactional (quote receipts, follow-ups)
- **SMS:** Twilio for automated follow-ups
- **Analytics:** GA4 + Google Tag Manager + Microsoft Clarity (heatmaps)
- **Maps:** Google Maps JavaScript API
- **Forms & CRM (phase 1):** Airtable via REST; phase 2 migrate to custom backend
- **Performance target:** Lighthouse >95 on all pages, LCP <2s, CLS <0.1

---

## Brand

- **Primary color:** Deep navy (#0A2540)
- **Accent:** Warm white (#FAFAFA) + one bright accent (teal #00B8A9 or burnt orange #E67E22 — pick one)
- **Typography:** Serif display (Playfair Display or Fraunces) + sans body (Inter)
- **Photography:** Real crew, real trucks, real McLaren jobs only — no stock photos
- **Voice:** Confident, specific, honest. No jargon. No "we strive to exceed expectations" filler.

---

## Required Pages

### 1. Homepage (`/`)
- Hero section with one clear value prop + two CTAs: "Get Instant Quote" (primary) and "See Our Work" (secondary)
- Trust bar immediately below hero: license #, insured, 20 years, Reston-based, 5-star rated
- Instant quote widget embedded inline (not behind a click)
- 3-step "How It Works" section: Quote → Schedule → Transparent Job Updates
- Before/after carousel pulling 8–12 recent projects
- Live Google reviews widget (pull via Places API)
- Service area map with highlighted zip codes
- Final CTA section + phone number

### 2. Instant Quote Tool (`/quote`)
This is the killer feature. Multi-step form:

**Step 1 — Job type:** Interior / Exterior / Commercial / Deck or Fence / Repair
**Step 2 — Address:** autocomplete via Google Places; auto-pull square footage from Zillow/Attom API if possible
**Step 3 — Scope:** room selection (for interior) or surface selection (for exterior). Checkboxes for specialty items: ceilings, trim, doors, cabinets.
**Step 4 — Condition:** 1–5 slider for wall condition. Optional photo upload (Supabase Storage).
**Step 5 — Contact:** name, email, phone, preferred start window.
**Step 6 — Result:** display a price **range** (not a single number) with clear disclaimer that final price confirmed on-site. Show "We'll text you within 24 hours to schedule a free on-site confirmation."

Pricing logic (v1) — implement as a TypeScript module that can be upgraded later:
```
walls_hours    = (wall_sqft / 175) * coats
ceiling_hours  = ceiling_sqft / 115 * coats (if included)
trim_hours     = linear_trim_ft / 25 (if included)
door_hours     = door_count * 4 (if included)
window_hours   = window_count * 2.3
prep_hours     = wall_sqft * prep_factor  // 0.01 light, 0.03 avg, 0.06 heavy
total_hours    = sum_above
labor_cost     = total_hours * regional_wage_rate  // default $60/hr DMV
materials      = wall_sqft * 0.35
overhead       = (labor + materials) * 0.25
profit         = (labor + materials + overhead) * 0.20
QUOTE_RANGE    = [total * 0.85, total * 1.15]
```

Regional wage rate must be configurable by zip code (different for DMV vs. Orlando vs. Phoenix when expansion happens).

Store every quote in Supabase regardless of whether the user completes. Even partial funnels are leads.

### 3. Services Pages
One page per service: `/interior-painting`, `/exterior-painting`, `/commercial`, `/repair-carpentry`, `/deck-fence`. Each has:
- Intro explaining what's included
- Photo gallery of that service type
- Common price ranges (pull from Rob's historical data when we have it)
- FAQ specific to service
- CTA to start a quote

### 4. Service Area Pages (SEO Gold)
Generate one page per target city. Start with these for DMV:
`/painters-in-reston-va`, `/painters-in-fairfax-va`, `/painters-in-arlington-va`, `/painters-in-mclean-va`, `/painters-in-vienna-va`, `/painters-in-herndon-va`, `/painters-in-great-falls-va`, `/painters-in-oakton-va`, `/painters-in-falls-church-va`, `/painters-in-tysons-va`

Each page needs unique content (300+ words), local case studies, local reviews, embedded Google Map. Include Schema.org `LocalBusiness` + `Service` markup on every page.

When expansion happens, generate parallel sets for Orlando metro and Phoenix metro.

### 5. Portfolio (`/portfolio`)
Filterable gallery: by job type, by city, by room. Each portfolio entry has:
- Cover photo
- 4–8 before/after photos
- Neighborhood + job type tags
- Duration of job
- Rough cost range (from Rob's data)
- Customer quote if available

### 6. About / Our Crew (`/about`)
Humans sell jobs. Photos and short bios of Rob + every crew lead. Real team, not stock models. Include Rob's story (20 years, started in 2005, why he does this).

### 7. Reviews (`/reviews`)
Aggregated from Google, Nextdoor, Houzz. Auto-pull via Places API where possible. Manual curation otherwise.

### 8. Blog (`/blog`)
SEO-driven content. Build a CMS-powered blog with categories. Start with these article titles:

1. How much does it cost to paint a 3-bedroom house in Northern Virginia?
2. Interior vs. exterior painting: how long does each take?
3. Best paint for Virginia humidity and weather
4. Do I need to move out during interior painting?
5. How often should you repaint the exterior of your home in DMV?
6. Should I paint my house before selling? (ROI breakdown with DMV data)
7. How to prep walls for painting — and why professionals skip steps you shouldn't
8. Sherwin Williams vs Benjamin Moore: which is worth the money?
9. Commercial painting: how we handle offices without disrupting business
10. How to choose a painting contractor: 7 red flags to avoid

### 9. Contact (`/contact`)
Form + phone + map. Push everyone toward the quote tool, but keep a contact option.

### 10. Customer Portal (`/portal/[customer-slug]`) — Phase 2
Each customer gets a unique URL. Shows:
- Job schedule
- Crew assigned (with photos + names)
- Daily progress photos
- Invoices + payment history
- Warranty info

---

## SEO Requirements (Do Not Skip)

1. **Schema.org markup on every page:** `LocalBusiness`, `Service`, `FAQPage`, `Review` as appropriate. This is how Google shows star ratings in search results.
2. **Auto-generated sitemap.xml** updated on every deploy.
3. **robots.txt** allowing all crawlers, pointing to sitemap.
4. **Meta tags unique per page** — no templated duplicates. Use Next.js Metadata API.
5. **OG images** auto-generated per page (use @vercel/og).
6. **Canonical URLs** on every page.
7. **Internal linking:** every city page links to the 3 nearest city pages. Service pages link to city pages. Blog articles link to quote tool and relevant service pages.
8. **NAP consistency:** name, address, phone must appear identically in footer across every page and match Google Business Profile exactly.
9. **Core Web Vitals green:** measure with Lighthouse in CI. Block deploys below 95 performance score.
10. **Image optimization:** next/image everywhere, WebP/AVIF formats, proper sizing.

---

## Lead Capture & CRM

Every form submission (quote, contact, newsletter) must:

1. Write to Supabase `leads` table with: timestamp, source page, UTM params, form data, IP/geo
2. Send confirmation email to customer via Resend within 5 seconds
3. Send SMS alert to Rob (Twilio) within 5 seconds: "NEW LEAD: [name] [phone] [service] — [zip]"
4. Trigger automated nurture sequence:
   - 24 hours later: "Just checking in — did you get our confirmation?"
   - 3 days later: "Ready to schedule a site visit?"
   - 7 days later: last-chance + special offer
5. Sync to Airtable for Rob's pipeline view (until we build a real CRM)

---

## Performance & Analytics

- Track every CTA click, form start, form submit, and form abandon.
- Set up GA4 events for `quote_started`, `quote_step_completed`, `quote_submitted`, `phone_clicked`, `email_clicked`.
- Microsoft Clarity installed for session recordings and heatmaps.
- Weekly automated report emailed to Rob: leads, conversion rate, top pages, top cities.

---

## Acceptance Criteria

The site is complete when:

- [ ] Lighthouse scores: Performance >95, Accessibility >95, Best Practices >95, SEO 100
- [ ] All 10 service area pages live, each with unique content and reviews
- [ ] Instant quote tool works end-to-end and stores leads in Supabase
- [ ] GBP integrated (auto-pulling reviews and posts)
- [ ] All 10 launch blog articles published
- [ ] Schema markup passes Google Rich Results Test on every page type
- [ ] Core Web Vitals all green in real-user monitoring
- [ ] Mobile experience is flawless (70% of local searches are mobile)
- [ ] Admin can edit all content via CMS without code changes
- [ ] Automated email + SMS flows tested and verified
- [ ] Google Analytics + Search Console verified

---

## Phase 2 Features (Build after launch)

- Customer portal with live job status
- Crew management dashboard
- Photo-upload AI that estimates wall condition from uploads
- Multi-city operations (Orlando + Phoenix tenants)
- Review automation flywheel (post-job SMS asking for Google review)
- Referral program with tracked links
- Gift cards / promo codes

---

## What To Deliver

1. Complete Next.js repo, deployable to Vercel
2. Supabase schema migration files
3. Seed data for content and test leads
4. README with setup instructions
5. Environment variables documented in `.env.example`
6. Deployment guide with domain migration from old site
7. Content migration plan from the existing mclarenpaintinganddesign.com

---

## Critical Reminders

- **Real content over placeholder text.** Write every word to sell. No lorem ipsum.
- **Real photos only.** If you don't have them yet, use tasteful placeholders labeled "PHOTO TO COME" — but never stock images of other people's jobs.
- **Mobile first, always.** Design every page on mobile before desktop.
- **SEO is not an afterthought.** Every page gets schema, meta, internal links from day one.
- **This site will be the backbone of a multi-million-dollar business within 2 years.** Build it to scale.

Begin by proposing a project structure and confirming the tech stack before writing any code.
