# Ahmedabad Reads

Static website for the Ahmedabad Reads Sunday reading club. Built with Astro,
deploys free to Cloudflare Pages, no database and no server.

---

## The only thing you do each week

Edit **`src/data/events.json`** and save. That's it.

Add the new Sunday to the **top** of the array. The site works out the rest:

- the newest event with a date of **today or later** becomes "This Sunday" on the homepage
- anything with a **past date** drops into the archive automatically
- each event gets its own page at `/events/<slug>` and its own `.ics` calendar file

You can edit this file straight from github.com — including on your phone.
Open the file, click the pencil, change it, hit *Commit changes*. Cloudflare
rebuilds in about 30 seconds.

### Event fields

| Field | Required | Notes |
|---|---|---|
| `slug` | yes | URL for the event. Use `YYYY-MM-DD-something`. Must be unique. |
| `date` | yes | `YYYY-MM-DD`. Drives everything — upcoming vs past, ordering, countdown. |
| `startTime` / `endTime` | yes | 24-hour `HH:MM`, IST. |
| `title` | yes | Usually "Sunday Silent Reading". |
| `theme` | yes | The line that changes weekly. Shown as the headline everywhere. |
| `summary` | yes | 1–2 sentences. Also used as the WhatsApp/Google preview text. |
| `venue.name` / `venue.area` / `venue.mapsUrl` | yes | Paste the Maps link straight from the app. |
| `capacity` | no | Upcoming events only. Shown as "we plan for about N people". |
| `bring` | no | Array of strings, shown as a bulleted list. |
| `schedule` | no | Array of `{ time, what }` — the run sheet. |
| `attendance` | no | Past events only. Feeds the "seats filled" counter. |
| `booksDiscussed` | no | Past events only. Array of `{ title, author }`. |

Minimum viable new event:

```json
{
  "slug": "2026-12-20-silent-reading",
  "date": "2026-12-20",
  "startTime": "16:00",
  "endTime": "18:30",
  "title": "Sunday Silent Reading",
  "theme": "Year-end favourites",
  "summary": "Bring the best thing you read this year.",
  "venue": {
    "name": "Law Garden",
    "area": "Ellisbridge",
    "mapsUrl": "https://maps.google.com/?q=Law+Garden+Ahmedabad"
  }
}
```

After the session, come back and add `attendance` and `booksDiscussed` so the
archive and the homepage counters stay accurate.

---

## One-time setup before launch

### 1. Your details — `src/data/site.json`

Replace every value containing `REPLACE_WITH`:

- **`rsvpFormUrl`** — your Google Form's normal share link
- **`rsvpFormEmbedUrl`** — in the form: **Send → `< >` tab → copy the `src` URL**
- **`whatsappGroup`** — group invite link
- `instagram`, `email`

Until the two form URLs are set, the RSVP section shows a setup notice instead
of embedding a broken form. It switches over by itself once they're real.

### 2. Your public URL — `astro.config.mjs`

```js
site: 'https://ahmedabadreads.pages.dev',
```

This builds the absolute URLs in the link previews, canonical tags and sitemap.
**Change it the day the custom domain goes live**, or WhatsApp previews keep
pointing at the pages.dev address. `robots.txt` is generated from this value, so
this is the only place the domain is written.

### 3. Placeholder content to replace

The five events currently in `events.json` are **made up** — sample data so you
can see the layout. Delete them and put your real sessions in. The venues named
are real public places but were chosen as plausible examples, not actual bookings.

---

## Deploying to Cloudflare Pages (free)

1. Push this folder to its own GitHub repo.
2. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** →
   **Connect to Git** → pick the repo.
3. Build settings:
   - Framework preset: **Astro**
   - Build command: `npm run build`
   - Output directory: `dist`
4. Save and deploy. You get `ahmedabadreads.pages.dev` with HTTPS, free, with no
   bandwidth cap on static assets.

Every push to `main` redeploys automatically — including edits made through the
GitHub web editor.

### Nightly rebuild (do this right after the first deploy)

Upcoming vs past is decided when the site is **built**, not when someone visits.
Skip a week's edit and the homepage will still show a finished session as
"In 7 days". `.github/workflows/nightly-rebuild.yml` fixes that, but it needs
one secret:

1. Pages project → **Settings → Builds & deployments → Deploy hooks** →
   **Create deploy hook**, branch `main`. Copy the URL.
2. GitHub repo → **Settings → Secrets and variables → Actions** →
   **New repository secret**, named `CLOUDFLARE_DEPLOY_HOOK`, value = that URL.

Until the secret exists the workflow runs and exits quietly. You can test it
from the repo's **Actions** tab with **Run workflow**.

### Custom domain later

Pages → your project → **Custom domains** → add `ahmedabadreads.in`. No rebuild
needed, nothing in the code changes except `site` in `astro.config.mjs`.

Note for `.in`: NIXI requires e-KYC on the registrant, and GoDaddy asks for it
within 7 days of registration. Miss it and the domain goes to `SERVERHOLD` —
inactive until you verify. Don't register it the week you need it live.

---

## The link preview

`public/images/og-default.png` (1200×630) is what WhatsApp, Instagram and
Google show when someone shares the link. **Replace it with a real photo from a
session** when you have a good one — a genuine photo converts far better than a
title card. Keep the same filename and dimensions and nothing else needs changing.

Preview tags are rendered into the HTML at build time, which is why this site is
pre-built rather than client-rendered: WhatsApp's crawler does not run JavaScript.

---

## Running it locally

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # outputs to dist/
npm run preview  # serve the built site
```

---

## Deliberately not here yet

Phase 1 is events only. These were considered and left for later:

- **RSVP on-site** instead of the Google Form — needs a database (Supabase or
  Cloudflare D1) and a Pages Function. Still free, just not static.
- **Accounts, reading shelves, reviews** — phase 3.
- **Book lending / swap / sell** — phase 4, and the hard part is social, not technical.
- **A git-based CMS at `/admin`** (Sveltia) — worth adding the week a second
  person needs to edit. Editors need GitHub accounts and repo access.

Photo albums should **not** go in this repo — git keeps every version of every
binary forever. Use Cloudflare R2 or link an Instagram post instead.
