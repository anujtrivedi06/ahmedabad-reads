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

## Member accounts (Supabase)

Accounts power profiles, reading lists, reviews and — later — book lending.
Until the two environment variables below are set, `/signin` and `/me` show a
setup notice and the rest of the site is unaffected.

### 1. Create the project

1. **supabase.com** → **Start your project**. Sign in with GitHub (same account
   as the repo is simplest).
2. Create an organisation. Any name; choose the **Free** plan.
3. **New project**:
   - **Name:** `ahmedabad-reads`
   - **Database password:** click Generate, then **save it in a password
     manager**. This is not your login password — it is the Postgres password,
     and you need it for backups. It cannot be recovered, only reset.
   - **Region:** do not leave this on **Auto**. Click **"Need a specific
     region?"** and pick **Mumbai (`ap-south-1`)**; fall back to
     **Asia-Pacific** only if Mumbai is not listed. A generic Asia-Pacific
     pick can land in Singapore, roughly 1,500 km further from your members.
     **A project's region cannot be changed later** — only recreated.
   - **Data access** — three switches:
     - *Enable Data API* — **leave on.** This is how the site reaches the
       database; off means nothing works.
     - *Grant API access to new tables automatically* — **on**
     - *Enable RLS on new tables automatically* — **on**

     Turn those last two on together. Exposing tables without RLS is the one
     combination that leaves your database public. `schema.sql` grants and
     locks down its own tables explicitly, so it works whatever you choose —
     but these are the right defaults for the tables added later.
4. Wait ~2 minutes while it provisions.

### 2. Create the tables

**SQL Editor** → **New query** → paste the whole of `supabase/schema.sql` →
**Run**. It is idempotent, so re-running it is safe.

Check **Table Editor** afterwards: you should see `profiles` and `attendance`.

Then run `supabase/002_shelves.sql` the same way. That adds `books` and
`shelf_items`, which power the reading list at `/shelf`. Run the files in
order — `002` references a trigger function that `schema.sql` defines.

### 3. Copy the keys

**Project Settings → API**. You need two values:

| Value | Goes in | Notes |
|---|---|---|
| Project URL | `PUBLIC_SUPABASE_URL` | |
| **anon / public** key | `PUBLIC_SUPABASE_ANON_KEY` | Safe in the browser |
| `service_role` key | **nowhere** | Bypasses all security. Never commit it, never put it in a `PUBLIC_` variable |

Locally: `cp .env.example .env` and fill in the two values.

In production: Pages project → **Settings → Environment variables** → add both
to **Production *and* Preview**, then redeploy. Env vars are read at build time,
so an existing deployment will not pick them up until it rebuilds.

### 4. Tell Supabase where to send people back

**Authentication → URL Configuration**:

- **Site URL:** `https://ahmedabadreads.pages.dev`
- **Redirect URLs** — add both:
  - `https://ahmedabadreads.pages.dev/auth/callback`
  - `http://localhost:4321/auth/callback`

Miss these and sign-in links will fail with a redirect error.

### 5. Make yourself an admin

Sign in once at `/signin` so your account exists, then in the SQL Editor:

```sql
update public.profiles set is_admin = true
where id = (select id from auth.users where email = 'you@example.com');
```

By design the app cannot grant admin to anyone — it has to be done here.

### Things that will catch you out

- **The built-in mailer is rate limited** to a few messages per hour on the free
  plan. Fine for testing, useless for real sign-ups. Fix it by adding custom
  SMTP (Brevo's free tier is 300/day) under **Project Settings → Auth → SMTP**,
  or by enabling Google sign-in so most people never need an email at all.
- **Free projects pause after 7 days with no database activity.** The nightly
  GitHub Action keeps the site rebuilding but does not touch the database — add
  a query to it, or just sign in occasionally.
- **No backups on the free plan.** Take a weekly `pg_dump` into a private repo.
- **Two active projects** on free. Paused ones do not count.
- Whoever owns the Supabase account owns the members' data. Use an address the
  club can keep hold of, not one tied to a single person leaving.

### Optional: Google sign-in

Better than email links in practice — instant, and immune to the mail rate
limit. It needs a Google Cloud OAuth client, with
`https://<your-project>.supabase.co/auth/v1/callback` as the authorised redirect
URI, then paste the client ID and secret into **Authentication → Providers →
Google**. The button on `/signin` starts working as soon as it is enabled.

---

## Reading shelves

Members get a reading list at `/shelf`: search a book, add it, and move it
between **Want to read**, **Reading now**, **Read** and **Gave up on**.

### Why books come from Open Library

The search box queries [Open Library](https://openlibrary.org) — free, no API
key, and it allows browser requests directly, so no server is involved.

The real reason is not search, it is **identity**. Each book is stored under
Open Library's work id (`OL20893680W`), not its title. Without that, three
members adding the same book by hand produce `Piranesi`, `piranesi` and
`Piranesi - Susanna Clarke` as three unrelated rows, and the moment you want
"what has the club read most" or reviews gathered per book, the data is
already too dirty to answer it. Picking from a canonical list up front is much
easier than de-duplicating later.

### The two tables

| Table | Holds | Who can write |
|---|---|---|
| `books` | one row per title: name, author, cover, year | any member may **add**; nobody may edit or delete |
| `shelf_items` | which member has which book, and its status | only your own rows |

`books` is append-only on purpose. A title on your shelf may be on twenty
other shelves, so letting one person rename or delete it would quietly change
what everyone else sees.

Covers are hotlinked from Open Library rather than copied into this repo —
they are not ours to redistribute, and git would keep every version forever.

## Deploying to Cloudflare Pages (free)

1. Push this folder to its own GitHub repo.
2. Cloudflare dashboard → **Workers & Pages** → **Create application**. The
   "Make something new" screen that appears is the Workers flow. Scroll to the
   **bottom** and click the small link **"Need to use the legacy Pages workflow?
   Continue to Pages"**, then **Connect to Git** and pick the repo.
3. Build settings:
   - Framework preset: **Astro**
   - Build command: `npm run build`
   - Output directory: `dist`
4. Save and deploy. You get `ahmedabadreads.pages.dev` with HTTPS, free, with no
   bandwidth cap on static assets.

Every push to `main` redeploys automatically — including edits made through the
GitHub web editor.

> **Make sure you get Pages, not Workers.** Cloudflare now steers new projects
> toward Workers, and the Workers path produces a URL shaped like
> `<project>.<your-account>.workers.dev` — which puts your account name, derived
> from your email, into the public URL. Check the build log:
>
> - **Pages (what you want):** the URL ends in `.pages.dev`
> - **Workers (wrong path):** the log says `Uploaded <name>`, mentions
>   `wrangler.jsonc`, `workers_dev` or bindings like `env.SESSION`
>
> Cloudflare has moved Pages behind a legacy link at the bottom of the
> "Create application" screen — there is no longer a Pages tab. Do not use
> `wrangler pages project create` either; it now produces a Worker. Keep this
> repo free of any `wrangler.*` config file, or Cloudflare's build switches to
> Workers mode.
>
> Cloudflare labels this flow "legacy" and directs new projects to Workers.
> Pages is not end-of-lifed and static sites on it are fine, but if it is ever
> retired, moving to Workers is a config change, not a rewrite.

**The project name is the URL, and it is globally unique across all Cloudflare
users.** If `ahmedabadreads` is taken you will silently get something else — in
which case update `site:` in `astro.config.mjs` to match and push again.

### How "In 4 days" stays correct

The countdown is computed **in the browser**, by `src/lib/countdown.js`, from
the date in `data-event-date`. A static build would otherwise say whatever was
true when it was last deployed — wrong by a day for every day since, and still
advertising a session after it has happened.

It compares dates in **Asia/Kolkata**, not the visitor's timezone, so someone
opening the site from abroad on Saturday evening is correctly told the session
is today.

If the queued session's date has passed and nothing newer is in
`events.json`, the homepage swaps itself to the "No session scheduled" state
rather than advertising a Sunday that is over. On `/events`, a finished
session is dropped from "Coming up" for the same reason.

It is dropped rather than moved down into the archive timeline, because a
timeline entry wants `attendance` and `booksDiscussed` and neither exists
until you write the session up. It joins the archive when you add that.

**What this does not fix:** the JSON-LD and link-preview tags. Crawlers do
not run JavaScript, so WhatsApp and Google read whatever the last build put
in the HTML. In practice this only bites if you stop queueing events for
weeks — and if nothing is queued, there is no upcoming session to advertise
anyway. A rebuild (a push, or the optional nightly workflow) is the only fix.

### Nightly rebuild (optional)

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

Done so far: events, member accounts, reading shelves. Left for later:

- **RSVP on-site** instead of the Google Form — needs a database (Supabase or
  Cloudflare D1) and a Pages Function. Still free, just not static.
- **Reviews** — the next piece. `shelf_items` already has a `rating` column
  that nothing writes to yet, which is where this starts.
- **Book lending / swap / sell** — phase 4, and the hard part is social, not technical.
- **A git-based CMS at `/admin`** (Sveltia) — worth adding the week a second
  person needs to edit. Editors need GitHub accounts and repo access.

Photo albums should **not** go in this repo — git keeps every version of every
binary forever. Use Cloudflare R2 or link an Instagram post instead.
