/* The tester's page. Answers stay in their window until someone keeps them in this browser. Nothing is sent. */
document.documentElement.classList.add('js');
const NOTES = 'colloquy2-test-notes',
  /* How often the answers were erased in this browser. Kept answers carry the number of their time, so an old window cannot bring them back. */
  ERASED = 'colloquy2-test-erased',
  PLACE = 'colloquy2-test-place',
  APP = 'a[href="./app/"]',
  $ = s => document.querySelector(s),
  all = s => [...document.querySelectorAll(s)];

/* ---- the two stores of a browser, each of which can refuse every step ---- */
const open = name => {
  const s = {
    /* The text, null where there is none, and false where the browser does not let a page look. */
    read(key) {
      try {
        return window[name].getItem(key);
      } catch {
        return false;
      }
    },
    /* True once the text has been read there again. */
    write(key, text) {
      try {
        window[name].setItem(key, text);
      } catch {
        return false;
      }
      return s.read(key) === text;
    },
    /* True once nothing is left that a page can read. What cannot be taken out is written over. */
    clear(key) {
      for (const step of [
        () => window[name].removeItem(key),
        () => window[name].setItem(key, ''),
        () => window[name].removeItem(key),
      ]) {
        if (s.read(key) === null) return true;
        try {
          step();
        } catch {
          /* the next one may work */
        }
      }
      return !s.read(key);
    },
  };
  return s;
};
const device = open('localStorage'),
  here = open('sessionStorage');
const answers = text => {
    try {
      const o = JSON.parse(text);
      return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    } catch {
      return {};
    }
  },
  some = o => Object.entries(o).some(([k, v]) => k !== 'era' && String(v).trim() !== '');

/* where: 'window', 'browser' once they are kept, or 'page' where nothing but this page has them. */
let notes = {},
  where = 'window',
  era = +device.read(ERASED) || 0;
/* What this browser keeps, or null where it keeps nothing. Answers from before an erase are taken out by whoever sees them, and no window shows them. */
let left = false;
const kept = () => {
  era = Math.max(era, +device.read(ERASED) || 0);
  const text = device.read(NOTES),
    o = answers(text);
  left = false;
  if (!text) return null;
  if ((o.era || 0) >= era) return o;
  left = !device.clear(NOTES) && some(o);
  return null;
};

/* ---- the page ---- */
const show = () => {
  all('[data-note]').forEach(e => {
    const t = notes[e.dataset.note] || '';
    if (e.value !== t) e.value = t;
  });
  all('.picks input').forEach(e => (e.checked = notes[e.name] === e.value));
};
/* A line above the list or one under the buttons at the end, with a button of its own where something is left to do. The keyboard stays where it was. */
const say = (text, { at = '#said', again } = {}) => {
  const inside = $(at).contains(document.activeElement);
  $(at).textContent = text;
  if (inside) $(at).focus();
  if (again) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn quiet';
    b.textContent = 'Try again';
    b.addEventListener('click', () => erase(at));
    $(at).append(' ', b);
  }
  /* It answers a button that stands above it, so it has to be on the screen. */
  if (at === '#said') $(at).scrollIntoView({ block: 'nearest' });
};
const UNSURE =
  'Earlier answers may return on this device. Erasure was not confirmed. If trying again does not help, clear the data of this site in the settings of your browser.';
const tell = () => {
  $('#kept').textContent = {
    window: 'Your answers stay in this window until you close it.',
    browser: 'Your answers are kept in this browser until you choose “Start over” at the end.',
    page: 'This browser does not keep what you type here. Leave this page open, and copy your answers before you close it. The app opens in a new tab.',
  }[where];
  $('#keep').hidden = where !== 'window';
  /* The app then opens in a tab of its own, so the answers here are not lost on the way. */
  all(APP).forEach(a => (where === 'page' ? (a.target = '_blank') : a.removeAttribute('target')));
};
/* Into the store of this window. A reload and the way through the app keep that one. */
const hold = () => {
  where = here.write(NOTES, JSON.stringify(notes)) ? 'window' : 'page';
  if (!some(notes)) here.clear(NOTES);
  tell();
};
const start = () => {
  const mine = answers(here.read(NOTES)),
    there = kept();
  notes = some(mine) ? mine : there || {};
  if (some(there || {}) && !some(mine)) {
    where = 'browser';
    tell();
  } else hold();
  show();
  if (left) say(UNSURE, { at: '#keep-said', again: true });
};
start();

/* Another window erased the answers that this one shows. */
const gone = () => {
  notes = {};
  show();
  hold();
  say(left ? UNSURE : 'Your answers were erased in another window of this page.', { at: '#keep-said', again: left });
};
document.addEventListener('input', e => {
  const t = e.target,
    key = t.matches('[data-note]') ? t.dataset.note : t.matches('.picks input') ? t.name : '';
  if (!key) return;
  if (where !== 'browser') {
    notes = { ...notes, [key]: t.value };
    return hold();
  }
  const there = kept();
  if (!there) return gone();
  notes = { ...there, [key]: t.value, era };
  if (device.write(NOTES, JSON.stringify(notes))) return;
  hold();
  say(
    'This browser did not keep your last change. Your answers are in this window only. Copy them before you close it.',
    {
      at: '#keep-said',
    },
  );
});
/* What other windows do. This also runs when the browser brings back a page that it had put aside. */
const heard = () => {
  const there = kept();
  if (where === 'browser') {
    if (!there) return gone();
    notes = there;
    show();
  } else if (some(there || {}) && !some(notes)) {
    notes = there;
    where = 'browser';
    here.clear(NOTES);
    tell();
    show();
  }
};
addEventListener('storage', e => {
  if (e.key === null || e.key === NOTES || e.key === ERASED) heard();
});
addEventListener('pageshow', e => e.persisted && heard());

/* ---- Keep ---- */
/* Two windows that both have answers: the texts of one field stand one under the other, and a choice is the one made here. */
const together = (there, mine) => {
  const out = { ...there };
  for (const [k, v] of Object.entries(mine)) {
    const old = String(there[k] || ''),
      text = !!document.querySelector(`[data-note="${CSS.escape(k)}"]`);
    if (!String(v).trim()) continue;
    out[k] = !text || !old.trim() || String(v).includes(old) ? v : old.includes(v) ? old : old + '\n' + v;
  }
  return out;
};
$('#keep').addEventListener('click', () => {
  if (!some(notes)) return say('There is nothing to keep yet.', { at: '#keep-said' });
  const there = kept(),
    next = { ...(there ? together(there, notes) : notes), era },
    both = some(there || {});
  if (!device.write(NOTES, JSON.stringify(next)))
    return say('This browser did not keep your answers. They are in this window only. Copy them before you close it.', {
      at: '#keep-said',
    });
  notes = next;
  where = 'browser';
  here.clear(NOTES);
  tell();
  show();
  say(both ? 'This browser already held answers from another window. Both are here now.' : '', { at: '#keep-said' });
  $('#kept').focus();
});

/* On a phone the app and this list take turns. Coming back by the app's own link opens the page at the card that was left. The browser's Back button finds the place by itself. */
document.addEventListener('click', e => {
  const card = e.target.closest(APP)?.closest('.tries > li');
  if (!card) return;
  try {
    sessionStorage.setItem(PLACE, card.dataset.id);
  } catch {
    /* the app opens in a tab of its own */
  }
});
const came = performance.getEntriesByType('navigation')[0]?.type || 'navigate';
if (came === 'navigate' && !location.hash && document.referrer.startsWith(new URL('./app/', location.href).href)) {
  let id;
  try {
    id = sessionStorage.getItem(PLACE);
  } catch {
    /* no place kept */
  }
  const card = all('.tries > li').find(li => li.dataset.id === id);
  if (card) {
    card.tabIndex = -1;
    card.focus({ preventScroll: true });
    /* Safari can be here before the style sheet is, which then moves every card. So the page goes there again once the sheet is there and once all is loaded, unless someone has moved it by then. */
    let moved = false;
    const go = () => moved || card.scrollIntoView();
    for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown'])
      addEventListener(e, () => (moved = true), { once: true, passive: true });
    go();
    document.querySelector('link[rel=stylesheet]').addEventListener('load', go, { once: true });
    addEventListener('load', go, { once: true });
  }
}

/* ---- Copy and Share ---- */
const about = () => {
  const m = matchMedia('(display-mode: standalone)').matches ? ', from the Home Screen' : '';
  return `Browser: ${innerWidth} by ${innerHeight}${m}. ${navigator.userAgent}`;
};
/* The line can be read before anyone decides to add it. */
const line = () => ($('#browser-line').textContent = about());
line();
addEventListener('resize', line);
function written() {
  const out = ['Colloquy, version ' + document.body.dataset.version, ''];
  all('.tries > li').forEach((li, i) => {
    const id = li.dataset.id,
      a = notes[id],
      n = (notes[id + '-note'] || '').trim();
    if (!a && !n) return;
    out.push(`${i + 1}. ${li.querySelector('h3').textContent.trim()}: ${a || 'no answer'}`);
    if (n) out.push('   ' + n.replace(/\n/g, '\n   '));
  });
  [
    ['stop', 'What would stop me from using it in court'],
    ['missing', 'What is missing'],
    ['wrong', 'Wrong on the law'],
  ].forEach(([k, name]) => {
    const n = (notes[k] || '').trim();
    if (n) out.push('', name + ':', n);
  });
  if ($('#browser').checked) out.push('', about());
  return out.join('\n');
}
async function copy() {
  try {
    await navigator.clipboard.writeText(written());
    say('Copied. Paste them into an email or a message to the person who asked you to test.');
  } catch {
    const t = document.createElement('textarea');
    t.value = written();
    t.rows = 10;
    t.setAttribute('aria-label', 'Your answers');
    say('This browser did not allow copying. Select the text below and copy it.');
    $('#said').append(t);
    t.select();
  }
}
$('#copy').addEventListener('click', () => (some(notes) ? copy() : say('There is nothing to copy yet.')));
if (navigator.share) {
  $('#share').hidden = false;
  /* Closed or refused, a share never turns into a copy by itself. */
  $('#share').addEventListener('click', async () => {
    if (!some(notes)) return say('There is nothing to share yet.');
    try {
      await navigator.share({ title: 'Colloquy test answers', text: written() });
      say('Shared. “Start over” does not erase the copy you shared.');
    } catch (e) {
      say(
        e.name === 'AbortError'
          ? 'The share sheet was closed. Nothing was shared or copied.'
          : 'Sharing was not confirmed, and nothing was copied. To copy your answers instead, choose “Copy my answers.”',
      );
    }
  });
}

/* ---- Start over ---- */
/* Other windows of this page say whether they have answers of their own, which were never kept and stay there. */
const others = 'BroadcastChannel' in window ? new BroadcastChannel(ERASED) : null;
let more = false,
  busy = false;
others?.addEventListener('message', e => {
  if (e.data === 'own') more = true;
  else if (where !== 'browser' && some(notes)) others.postMessage('own');
});
const wait = ms => new Promise(r => setTimeout(r, ms));
/* Takes the answers out of both stores, looks again after a moment, and only then says what came of it. */
async function erase(at = '#said') {
  if (busy) return;
  busy = true;
  more = false;
  say('Erasing your answers…', { at });
  era = Math.max(era, +device.read(ERASED) || 0) + 1;
  notes = {};
  show();
  others?.postMessage('erase');
  let now;
  const holds = x => some(answers(x));
  for (let n = 0; n < 2 && (!now || now.some(holds)); n++) {
    /* The number goes first, so that an old window finds it. A full store has room for it once the answers are gone. */
    device.write(ERASED, String(era));
    device.clear(NOTES);
    here.clear(NOTES);
    here.clear(PLACE);
    device.write(ERASED, String(era));
    await wait(300);
    now = [device.read(NOTES), here.read(NOTES)];
  }
  busy = false;
  const failed = now.some(holds);
  hold();
  say(
    failed
      ? UNSURE
      : now.includes(false)
      ? 'The answers on this page were erased. This browser does not let this page look for earlier ones.'
      : 'Your answers were erased from this window and this browser. ' +
        (more ? 'Another open window of this page has answers of its own. They stay there until you close it. ' : '') +
        'Copies that you pasted, shared or sent are still where you put them.',
    { at, again: failed },
  );
}
$('#clear').addEventListener('click', () => {
  const there = answers(device.read(NOTES));
  if (!some(notes) && !some(there) && !left) return say('There is nothing to erase.');
  if (confirm('Erase all of your answers on this page?')) erase();
});

/* On a wide screen the app runs beside the list. It is loaded only there, and it must not take the page's focus. */
const wide = matchMedia('(min-width: 1020px) and (min-height: 540px)');
const frame = () => {
  if (!wide.matches || $('#phone iframe')) return;
  const box = document.createElement('div'),
    past = document.createElement('a'),
    f = document.createElement('iframe'),
    p = document.createElement('p'),
    own = document.createElement('a');
  past.href = '#try';
  past.className = 'skip';
  past.textContent = 'Skip the app and go to the things to try';
  f.src = './app/';
  f.title = 'The app, at phone size';
  /* The way in when the frame stays empty, for one because a browser blocks it. */
  own.href = './app/';
  own.textContent = 'open it on a page of its own';
  p.append('This is the app at phone size. Tap it to try it, or ', own, '.');
  box.append(past, f, p);
  $('#phone').append(box);
};
frame();
wide.addEventListener('change', frame);
