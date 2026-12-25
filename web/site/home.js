/* The tester's page. Answers are kept in this browser. Nothing is sent. */
document.documentElement.classList.add('js');
const KEY = 'colloquy-test-notes',
  PLACE = 'colloquy-test-place',
  APP = 'a[href="./app/"]',
  $ = s => document.querySelector(s),
  all = s => [...document.querySelectorAll(s)];
let notes = {},
  kept = true;
/* What is kept now, which may hold answers from another tab. Where nothing can be kept, this page has the full set. */
const stored = () => {
  if (!kept) return notes;
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return notes;
  }
};
/* Storage can be switched off or full. The app then opens in a tab of its own, so the answers here are not lost on the way. */
const keep = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(notes));
    kept = true;
  } catch {
    kept = false;
    $('#kept').textContent =
      'This browser does not keep what you type here. Leave this page open, and copy your answers before you close it. The app opens in a new tab.';
    all(APP).forEach(a => (a.target = '_blank'));
  }
};
const show = () => {
  all('[data-note]').forEach(e => {
    const t = notes[e.dataset.note] || '';
    if (e.value !== t) e.value = t;
  });
  all('.picks input').forEach(e => (e.checked = notes[e.name] === e.value));
};
notes = stored();
show();
keep();
document.addEventListener('input', e => {
  const t = e.target,
    key = t.matches('[data-note]') ? t.dataset.note : t.matches('.picks input') ? t.name : '';
  if (!key) return;
  notes = { ...stored(), [key]: t.value };
  keep();
});
addEventListener('storage', e => {
  if (e.key && e.key !== KEY) return;
  notes = stored();
  show();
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
    card.scrollIntoView();
  }
}

const device = () => {
  const m = matchMedia('(display-mode: standalone)').matches ? ', from the Home Screen' : '';
  return `${innerWidth} by ${innerHeight}${m}. ${navigator.userAgent}`;
};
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
    ['law', 'Wrong on the law'],
  ].forEach(([k, name]) => {
    const n = (notes[k] || '').trim();
    if (n) out.push('', name + ':', n);
  });
  out.push('', 'Browser: ' + device());
  return out.join('\n');
}
const say = t => ($('#said').textContent = t),
  none = () => !Object.values(notes).some(v => String(v).trim());
async function copy(instead) {
  try {
    await navigator.clipboard.writeText(written());
    say(
      (instead ? 'This browser did not share them, so they are copied.' : 'Copied.') +
        ' Paste them into an email or a message to the person who asked you to test.',
    );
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
$('#copy').addEventListener('click', () => (none() ? say('There is nothing to copy yet.') : copy()));
if (navigator.share) {
  $('#share').hidden = false;
  $('#share').addEventListener('click', () => {
    if (none()) return say('There is nothing to share yet.');
    /* closing the share sheet is not a fault */
    navigator
      .share({ title: 'Colloquy test answers', text: written() })
      .catch(e => e.name === 'AbortError' || copy(true));
  });
}
$('#clear').addEventListener('click', () => {
  if (none()) return say('There is nothing to erase.');
  if (!confirm('Erase all of your answers on this page?')) return;
  notes = {};
  keep();
  show();
  say('Your answers were erased.');
});

/* On a wide screen the app runs beside the list. It is loaded only there, and it must not take the page's focus. */
const wide = matchMedia('(min-width: 1020px) and (min-height: 540px)');
const frame = () => {
  if (!wide.matches || $('#phone iframe')) return;
  const box = document.createElement('div'),
    past = document.createElement('a'),
    f = document.createElement('iframe'),
    p = document.createElement('p');
  past.href = '#try';
  past.className = 'skip';
  past.textContent = 'Skip the app and go to the things to try';
  f.src = './app/';
  f.title = 'The app, at phone size';
  p.textContent = 'This is the app at phone size. Tap it to try it.';
  box.append(past, f, p);
  $('#phone').append(box);
};
frame();
wide.addEventListener('change', frame);
