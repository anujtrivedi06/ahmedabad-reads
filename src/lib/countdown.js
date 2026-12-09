// Keeps the "In 4 days" pill honest in the browser.
//
// The pill is rendered at build time, so without this it says whatever was
// true when the site was last deployed — wrong by one day for every day since,
// and still advertising a session that has already happened once the date
// passes. Computing it on view removes that whole class of staleness, with no
// scheduled job that can quietly stop running.
//
// Dates are compared in Asia/Kolkata, never the visitor's zone. Someone
// opening this from London at 9pm on Saturday is already on Sunday in
// Ahmedabad, and should be told the session is today.

/** Today in IST, as YYYY-MM-DD. */
function istToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
}

/** Whole days from today (IST) to an ISO date. Negative once it has passed. */
export function daysUntil(iso, today = istToday()) {
  // Parsed as UTC midnight on both sides, so the subtraction is a plain day
  // count with no daylight-saving or local-midnight surprises.
  const ms = Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`);
  return Math.round(ms / 86400000);
}

/** The pill wording. Returns null when the build-time text should stand. */
export function pillText(iso, today = istToday()) {
  const n = daysUntil(iso, today);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n > 1 && n <= 7) return `In ${n} days`;
  // Further out than a week, the build renders a date ("13 Dec") which does
  // not go stale, so there is nothing to correct.
  return null;
}

export function initCountdown() {
  const pill = document.querySelector('[data-event-date]');
  if (!pill) return;

  const iso = pill.dataset.eventDate;
  if (!iso) return;

  const n = daysUntil(iso);

  if (n < 0) {
    // The session has been and gone. Showing a past date as if it were next is
    // the worst failure here — it sends someone to a venue on the wrong day.
    const grid = document.querySelector('[data-hero-grid]');
    const empty = document.querySelector('[data-hero-empty]');

    if (grid && empty) {
      // Home page: fall back to the empty state it already carries.
      grid.hidden = true;
      empty.hidden = false;
    } else {
      // A single event's page, which has no empty state to fall back to.
      // The event still happened, so just stop calling it upcoming.
      pill.textContent = 'Past session';
      pill.classList.add('pill--quiet');
    }
    return;
  }

  const text = pillText(iso);
  if (text) pill.textContent = text;
}

/**
 * The archive's "Coming up" block, same problem: it is decided at build time,
 * so a finished session keeps sitting there as though it were still ahead.
 *
 * Finished sessions are dropped rather than moved into the timeline below.
 * The timeline entry wants attendance and the books discussed, and neither
 * exists until the session is written up — so a moved card would show up as a
 * hollow row. Leaving it out is honest; it joins the archive with its write-up.
 */
export function initArchive() {
  const block = document.querySelector('[data-upcoming]');
  if (!block) return;

  const cards = [...block.querySelectorAll('[data-event-date]')];
  if (cards.length === 0) return;

  let removed = 0;
  for (const card of cards) {
    if (daysUntil(card.dataset.eventDate) < 0) {
      card.remove();
      removed += 1;
    }
  }

  if (removed > 0 && block.querySelectorAll('[data-event-date]').length === 0) {
    block.hidden = true;
  }
}
