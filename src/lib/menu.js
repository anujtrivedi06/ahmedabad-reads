// The site menu drawer.
//
// A drawer is more than a panel that slides in. Done carelessly it traps
// keyboard users, leaves the page scrolling underneath, and strands focus on
// an element nobody can see. The fiddly parts here are all about that.

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

export function initMenu() {
  const menu = document.getElementById('menu');
  const panel = document.getElementById('menu-panel');
  const toggle = document.getElementById('menu-btn');
  if (!menu || !panel || !toggle) return;

  let lastFocused = null;
  let memberLoaded = false;

  const isOpen = () => !menu.hidden;

  function open() {
    if (isOpen()) return;
    lastFocused = document.activeElement;

    menu.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');

    // Lock the page behind the drawer. Compensating for the scrollbar's width
    // stops the whole layout jumping sideways as it disappears.
    const barWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (barWidth > 0) document.body.style.paddingRight = `${barWidth}px`;

    // The element has just stopped being `hidden`, so the browser has to lay
    // it out before a transition between states can mean anything.
    //
    // Reading offsetHeight forces that layout synchronously. requestAnimation-
    // Frame looks like the natural choice here and is a trap: it does not fire
    // while the page is not being painted — a background tab, a hidden pane —
    // so the drawer would open logically, lock the page, and never appear.
    void menu.offsetHeight;
    menu.classList.add('is-open');

    (panel.querySelector(FOCUSABLE) || panel).focus();
    loadMemberState();
  }

  function close() {
    if (!isOpen()) return;
    menu.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';

    const done = () => { menu.hidden = true; };
    const motionOk = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (motionOk) {
      panel.addEventListener('transitionend', done, { once: true });
      // Belt and braces: if the transition never fires (element hidden by a
      // tab switch, say) the drawer would stay open forever.
      setTimeout(done, 400);
    } else {
      done();
    }

    // Focus goes back where it came from, or the menu button is left dangling
    // and keyboard users land at the top of the document.
    if (lastFocused && document.contains(lastFocused)) lastFocused.focus();
    else toggle.focus();
  }

  toggle.addEventListener('click', () => (isOpen() ? close() : open()));

  menu.addEventListener('click', (e) => {
    if (e.target.closest('[data-menu-close]')) close();
  });

  // A link inside the drawer may only change the hash, which does not reload
  // the page — so the drawer has to shut itself.
  panel.addEventListener('click', (e) => {
    if (e.target.closest('a[href]')) close();
  });

  document.addEventListener('keydown', (e) => {
    if (!isOpen()) return;

    if (e.key === 'Escape') { close(); return; }
    if (e.key !== 'Tab') return;

    // Keep Tab inside the panel while it is modal.
    const items = [...panel.querySelectorAll(FOCUSABLE)].filter(
      (el) => el.offsetParent !== null,
    );
    if (items.length === 0) return;

    const first = items[0];
    const last = items[items.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  });

  /**
   * Who is signed in, worked out the first time the drawer opens.
   *
   * Public pages deliberately do not load supabase-js — it is a large
   * download for a visitor who may never have an account. Deferring it to the
   * first open means the cost falls only on people looking for their account,
   * and the drawer can then say "Anuj" rather than a generic "Members" link.
   */
  async function loadMemberState() {
    if (memberLoaded) return;
    memberLoaded = true;

    const slot = document.getElementById('menu-member');
    if (!slot) return;

    try {
      const { getSupabase } = await import('./supabase.js');
      const supabase = getSupabase();
      if (!supabase) return;

      const { data } = await supabase.auth.getSession();
      if (!data.session) return; // the signed-out markup already stands

      const user = data.session.user;
      const { data: profile } = await supabase
        .from('profiles').select('display_name').eq('id', user.id).single();

      const name = profile?.display_name || user.email?.split('@')[0] || 'your account';

      slot.innerHTML = `
        <p class="menu__who">Signed in as <strong></strong></p>
        <ul class="menu__list menu__list--member">
          <li><a href="/shelf">Your books</a></li>
          <li><a href="/me">Your profile</a></li>
        </ul>
        <button type="button" class="menu__signout" id="menu-signout">Sign out</button>`;
      // textContent, not interpolation: a display name is user input and ends
      // up on every page of the site.
      slot.querySelector('strong').textContent = name;

      slot.querySelector('#menu-signout').addEventListener('click', async () => {
        await supabase.auth.signOut();
        window.location.href = '/';
      });
    } catch {
      // Leave the signed-out markup in place; the menu still works.
      memberLoaded = false;
    }
  }
}
