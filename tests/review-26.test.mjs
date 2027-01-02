/* Item 2 of the repair list of December 26, 2026 [D09]. A DUI line prints the number of the offense, and the entered history gives another one.
   Highest rate, 75 Pa.C.S. § 3802(c), worked out by hand from the statute and the matrix:
     first offense: ungraded misdemeanor with up to six months, § 3803(b)(2); at least 72 consecutive hours and $1,000 to $5,000, § 3804(c)(1); gravity score 7
     second offense: first-degree misdemeanor with up to five years, § 3803(b)(4), 18 Pa.C.S. § 1104(1); at least 90 days and at least $1,500, § 3804(c)(2), up to $10,000, 18 Pa.C.S. § 1101(4); gravity score 9, so 3 to 6 months at score 0
   A prior offense is counted within ten years, § 3806(b).
   Either one can be the wrong one, so the app changes neither. The count has no figure until they agree, and the lawyer sees what each reading would bring. */
import {
  test,
  assert,
  M,
  Plea,
  server,
  list,
  charge,
  caseOf,
  everywhere,
  nowhere,
  pages,
  row,
  flat,
  strings,
  done,
} from './review/kit.mjs';
test.after(done);
const Spoken = await server.ssrLoadModule('/src/app/spoken.js'),
  Output = await server.ssrLoadModule('/src/app/output.js'),
  Misfit = await server.ssrLoadModule('/src/app/misfit.js'),
  Saved = await server.ssrLoadModule('/src/app/saved.js'),
  Merge = await server.ssrLoadModule('/src/app/merge.js'),
  { lineOf } = await server.ssrLoadModule('/src/engine/dui-after.mjs'),
  FIRST = 2031, // § 3802(c), first offense
  SECOND = 2034, // the same, second offense
  GENERAL_FIRST = 1927, // § 3802(a)(1), general impairment, first offense
  GENERAL_SECOND = 1930, // the same, second offense
  DIVERTED = 2727, // § 3802(h)(1), DUI after diversion, highest rate
  DEATH = 1773, // § 3735(a)(1)(i), homicide by vehicle while DUI
  DEATH_PRIOR = 1774, // the same with an earlier DUI matter
  THEFT = 430, // § 3921, a felony of the third degree
  D = '2026-08-12';
const cite = id => list.find(e => e.id === id),
  [FIRST_NAME, SECOND_NAME] = [FIRST, SECOND].map(M.lineName);
test('the lines these tests stand on are the ones they name', () => {
  for (const [id, section, words] of [
    [FIRST, '75 Pa.C.S. § 3802(c)', /1st off/],
    [SECOND, '75 Pa.C.S. § 3802(c)', /2nd off/],
    [GENERAL_FIRST, '75 Pa.C.S. § 3802(a)(1)', /general impairment.*1st off/],
    [GENERAL_SECOND, '75 Pa.C.S. § 3802(a)(1)', /general impairment.*2nd off/],
    [DIVERTED, '75 Pa.C.S. § 3802(h)(1)', /following diversion/],
    [DEATH, '75 Pa.C.S. § 3735(a)(1)(i)', /while DUI$/],
    [DEATH_PRIOR, '75 Pa.C.S. § 3735(a)(1)(ii)', /prior DUI/],
  ]) {
    assert.equal(cite(id).cite, section, String(id));
    assert.match(cite(id).desc, words, String(id));
  }
  assert.match(cite(THEFT).cite, /^18 Pa\.C\.S\. § 3921/);
  assert.equal(cite(THEFT).cls, 'F-3');
});
let n = 0;
const NONE = { dui: 'none', list: [] },
  UNKNOWN = { dui: '', list: [] },
  /* An ordinary Pennsylvania conviction, seen in the record, well inside the ten years. */
  matter = (year, more = {}) => ({
    id: 'd' + ++n,
    kind: 'dui',
    what: 'dui',
    state: 'pa',
    offense: `${year}-03-02`,
    convicted: `${year}-09-10`,
    sentenced: `${year}-10-15`,
    seen: 'yes',
    ...more,
  }),
  some = (...l) => ({ dui: 'some', list: l }),
  ONE = some(matter(2019)),
  /* Through the store and back, as a saved case comes back after a reload. */
  reloaded = c => JSON.parse(JSON.stringify(c)),
  on = (ids, history, more = {}) =>
    reloaded(
      caseOf(
        [].concat(ids).map(x => (Array.isArray(x) ? charge(...x) : charge(x))),
        { prs: '0', dates: { offense: D }, history, ...more },
      ),
    ),
  say = (...x) => flat(strings(x).join(' | ')),
  held = x => !!(x.row.none && x.row.none.held);
/* What each surface prints for the case, with what a screen reader is given and the words of the preview. */
async function printed(state) {
  const v = M.caseView(state),
    said = await everywhere(state);
  return {
    row: say(v.views.map(x => [M.rangeLine(x), M.maxLine(x), M.minLine(x), M.beneath(x)])),
    page: say(
      v.views.map(x => [
        x.maxFull,
        x.fine,
        x.min.text,
        x.min.caution,
        x.min.notes,
        x.range && x.range.words,
        x.strip,
        x.alerts.map(a => a.text),
        M.notesFor(x, true).map(k => k.text),
        M.minimums(x),
      ]),
    ),
    spoken: say(
      v.views.map(x => [Spoken.sayRow(x, state), Spoken.sayAnswer(x)]),
      Spoken.sayTotals(v),
    ),
    totals: say(
      v.totals && v.totals.rows.flatMap(r => M.linesOf(r)).map(r => [r.name, M.altText(r), r.gaps]),
      v.notes.map(k => k.text),
      v.conditions.map(M.floorText),
    ),
    preview: say(Output.outputOf('short', state, v, new Date(2026, 11, 26))),
    plea: said.plea,
    short: said.short,
    full: said.full.replace(APART, ''),
    client: said.client.replace(APART, ''),
  };
}
/* Rules of their own with a figure that looks the same: the license after ARD or after a death, and the total that becomes a judgment. */
const APART =
  /suspends your license for up to 90 days|License suspension with DUI ARD: none to 90 days|the total is more than \$1,000|suspended for 3 years for each conviction|[^.|]*\b(?:suspension|license)\b[^.|]*\b\d+ (?:days|years)\b/gi;
/* The figures of each line, wherever they could stand. */
const OF_SECOND = /\b90[- ]days?\b|\b5 years\b|\$1,500|\$10,000|\b3(?: to |–)6 months/i,
  OF_FIRST = /\b72[- ]hours? (?:mandatory|or more)|at least 72 hours|\b6 months\b|\$1,000|\$5,000/i,
  /* The one place for the lawyer where both readings stand, each under its own name. */
  without = (said, ...keys) => Object.fromEntries(Object.entries(said).filter(([k]) => !keys.includes(k)));

/* ---- a second-offense line, and no earlier DUI ---- */
test('D09: a second-offense line with no earlier DUI shows no figure of either offense as the answer', async () => {
  const state = on(SECOND, NONE),
    said = await printed(state);
  nowhere(without(said, 'full'), OF_SECOND, 'second-offense line, no earlier DUI');
  nowhere(without(said, 'full'), OF_FIRST, 'second-offense line, no earlier DUI');
  for (const k of ['page', 'totals', 'plea', 'short', 'full', 'preview'])
    assert.match(said[k], /This line is for a second offense\b.*\bmakes this a first offense/i, k);
  for (const k of ['row', 'spoken', 'short', 'full', 'plea']) assert.match(said[k], /held back/i, k);
  /* The client hears that it is not settled, and that no plea should rest on it. */
  assert.match(said.client, /Your sentence is still being checked/);
  assert.match(said.client, /which earlier DUI cases count/);
  assert.doesNotMatch(said.client, /because of the day of the offense/);
});
test('D09, the other way round: a first-offense line with an earlier conviction that counts', async () => {
  const said = await printed(on(FIRST, ONE));
  nowhere(without(said, 'full'), OF_FIRST, 'first-offense line, one earlier DUI');
  nowhere(without(said, 'full'), OF_SECOND, 'first-offense line, one earlier DUI');
  for (const k of ['page', 'totals', 'plea', 'short', 'full', 'preview'])
    assert.match(said[k], /This line is for a first offense\b.*\bmakes this a second offense/i, k);
  assert.match(said.client, /Your sentence is still being checked/);
});
/* What was typed in is what stays: the count, its number on the charging document and the entries. */
test('neither the filed line nor an entry is changed', async () => {
  for (const [id, history] of [
    [SECOND, NONE],
    [FIRST, ONE],
  ]) {
    const state = on([[id, { event: 'A' }, { count: '3' }]], history),
      before = JSON.stringify(state);
    await printed(state);
    assert.equal(JSON.stringify(state), before);
    const x = M.caseView(state).views[0];
    assert.equal(x.row.entry.id, id);
    assert.equal(x.charge.count, '3');
    assert.match(x.row.none.text, /The charge as filed was not changed/);
  }
});
/* id → grade, score, longest sentence, minimum, fine, range at score 0 */
const BY_HAND = {
  [FIRST]: ['M', '7', '6 months', /^72 hours, or restrictive probation$/, '$1,000 to $5,000'],
  [SECOND]: ['M-1', '9', '5 years', /^90 days, or restrictive probation$/, '$1,500 to $10,000', '3 to 6 months'],
};
function figures(x, id, why) {
  const [grade, ogs, max, min, fine, range] = BY_HAND[id];
  assert.equal(x.row.grade, grade, why);
  assert.equal(x.row.ogs, ogs, why);
  assert.equal(flat(x.maxFull), max, why);
  assert.match(flat(x.min.text), min, why);
  assert.equal(flat(x.fine), fine, why);
  if (range) assert.equal(flat(x.range.words), range, why);
}
test('the lawyer sees both readings, each with its own grade, range, minimum, maximum and fine', async () => {
  for (const [id, history, fits] of [
    [SECOND, NONE, FIRST],
    [FIRST, ONE, SECOND],
  ]) {
    const state = on(id, history),
      x = M.caseView(state).views[0];
    assert.deepEqual(
      x.readings.map(r => [r.view.row.entry.id, r.by]),
      [
        [fits, 'entries'],
        [id, 'line'],
      ],
    );
    x.readings.forEach(r => figures(r.view, r.view.row.entry.id, r.by));
    /* The full report prints them under their names, and nowhere else. */
    const full = (await pages('full', state)).join(' ');
    assert.match(full, /What each reading would bring/);
    assert.match(full, /First offense, if .*?6 months.*?\$1,000 to \$5,000/);
    assert.match(full, /Second offense, if .*?90 days.*?5 years.*?\$1,500 to \$10,000/);
  }
});
test('once they agree the figures come back, whichever of the two was corrected', async () => {
  for (const [id, history] of [
    [FIRST, NONE],
    [SECOND, ONE],
  ]) {
    const state = on(id, history),
      v = M.caseView(state);
    assert.ok(!v.views[0].row.none);
    figures(v.views[0], id, 'settled');
    assert.ok(v.totals.counted.includes(1));
    nowhere(await printed(state), /held back|do not fit|must first settle which earlier DUI cases count/i, 'settled');
  }
});
test('an answer that is missing is no contradiction', () => {
  for (const id of [FIRST, SECOND]) {
    assert.ok(!held(M.caseView(on(id, UNKNOWN)).views[0]), id + ', not known');
    assert.ok(!held(M.caseView(on(id, some())).views[0]), id + ', yes without an entry');
    /* With no day for this offense nobody can say whether the ten years from 2015 had run: on some of the days from January 1, 2024 to today they had, and on some not. */
    assert.ok(!held(M.caseView(on(id, some(matter(2015)), { dates: {} })).views[0]), id + ', no day of the offense');
    assert.ok(!held(M.caseView(on(id, some(matter(2019, { sentenced: '' })))).views[0]), id + ', no day of sentence');
  }
  /* Changed by hand on December 30, 2026: the ten years from 2019 end in 2029, so on every day that the app covers, the first offense contradicts this matter and the second does not. No day has to be entered for that. */
  assert.deepEqual(
    [FIRST, SECOND].map(id => held(M.caseView(on(id, ONE, { dates: {} })).views[0])),
    [true, false],
  );
  /* One that is too old is an answer. */
  const old = some(matter(2009));
  assert.ok(!held(M.caseView(on(FIRST, old)).views[0]));
  assert.ok(held(M.caseView(on(SECOND, old)).views[0]));
});

/* ---- more than one count ---- */
test('two counts from one drive have the same earlier offenses, so both are held back', () => {
  for (const events of [
    ['', ''],
    ['A', 'A'],
  ]) {
    const v = M.caseView(
      on(
        [GENERAL_SECOND, SECOND].map((id, i) => [id, events[i] ? { event: events[i] } : {}]),
        NONE,
      ),
    );
    assert.deepEqual(v.views.map(held), [true, true], events.join());
  }
});
test('another drive in the case can be the earlier offense, and only one with a lower number', () => {
  const two = (a, b, more = {}) =>
    M.caseView(
      on(
        [
          [a, { event: 'A' }, more],
          [b, { event: 'B' }],
        ],
        NONE,
      ),
    );
  const v = two(GENERAL_FIRST, SECOND);
  assert.deepEqual(v.views.map(held), [false, false]);
  assert.match(say(M.notesFor(v.views[1])), /unless another DUI in this case counts too/);
  assert.deepEqual(two(GENERAL_SECOND, SECOND).views.map(held), [true, true]);
  /* A charge that was withdrawn brings no conviction to count. */
  assert.deepEqual(two(GENERAL_FIRST, SECOND, { outcome: 'withdrawn' }).views.map(held), [false, true]);
});
test('the other charges keep their figures, and the totals say what they leave out', async () => {
  const state = on([SECOND, THEFT], NONE),
    alone = M.caseView(on(THEFT, NONE)),
    v = M.caseView(state),
    said = await printed(state);
  assert.deepEqual(v.views.map(held), [true, false]);
  assert.deepEqual(v.totals.counted, [2]);
  for (const k of ['maximum', 'fine'])
    assert.equal(flat(row(v, k).both || row(v, k).together), flat(row(alone, k).both || row(alone, k).together), k);
  assert.equal(flat(v.views[1].range.words), flat(alone.views[0].range.words));
  assert.match(said.totals, /The totals leave (?:it|charge 1) out/);
  assert.match(said.short, /Not in the totals: held back/);
  assert.match(said.client, /Do not decide whether to plead from these figures\. They leave out charge 1/);
  nowhere(without(said, 'full'), /\b90[- ]days?\b|\$1,500|\$10,000|\$1,000\b/i, 'a theft beside it');
});
test('an offer is not compared with a charge that has no figures, and the reason is the right one', async () => {
  const state = { ...on(SECOND, NONE), offer: reloaded([{ ...charge(FIRST), uid: 'c1' }]) },
    x = M.compareView(state);
  assert.match(
    x.empty,
    /As charged, charge 1 is not calculated, because its line and the entered history do not match/,
  );
  assert.deepEqual(x.figures, []);
  const all = await printed(state);
  nowhere(all, /because of the day of the offense/, 'a conflict is not a question of the day');
  assert.match(all.client, /does not compare the offer.*which earlier DUI cases count/);
  /* The offer alone has its own figures. */
  assert.ok(!held(M.caseView(state, 'offer').views[0]));
});

/* ---- what else follows from the count ---- */
test('a rule that both readings bring stands, and one that only one of them brings turns on the number', () => {
  const rules = (id, history) => {
      const l = M.caseView(on(id, history)).consequences;
      return { sure: new Set(l.filter(m => m.status === 'yes').map(m => m.rule.id)), l };
    },
    first = rules(FIRST, NONE),
    second = rules(SECOND, ONE),
    both = [...first.sure].filter(id => second.sure.has(id)),
    here = M.caseView(on(SECOND, NONE)).consequences,
    of = id => here.find(m => m.rule.id === id);
  assert.ok(both.length > 10, 'the two lines share their rules');
  for (const id of both) assert.equal((of(id) || {}).status, 'yes', id);
  assert.equal(of('lic-dui-18').status, 'depends');
  assert.match(M.needsOf(of('lic-dui-18')), /this is a second offense/);
  assert.equal(of('lic-dui-12-first').status, 'depends');
  assert.match(M.needsOf(of('lic-dui-12-first')), /this is a first offense/);
});
test('the line for Driving does not state a suspension that turns on the number as if it were certain', () => {
  const line = (id, history) => {
    const v = M.caseView(on(id, history));
    return M.byArea(v.consequences, {}).find(a => a.id === 'driving').headline;
  };
  assert.match(line(SECOND, ONE), /18-month license suspension$/);
  assert.match(line(SECOND, NONE), /license suspension, if this is a (?:first|second) offense$/);
});
test('a duty that the charge as filed starts does not wait for the number', () => {
  const duties = (id, history) =>
    M.caseView(on(id, history, { profile: { school: true } }))
      .duties.map(d => d.id)
      .sort();
  assert.deepEqual(duties(SECOND, NONE), duties(SECOND, ONE));
  assert.ok(duties(SECOND, NONE).length > 0);
});
test('the form that settles it is still offered', () => {
  const state = on(SECOND, NONE),
    v = M.caseView(state);
  assert.ok(M.asksOf(v.views[0]).includes('dui'));
  assert.ok(M.earlierKinds(state).includes('dui'));
  assert.ok(v.views[0].alerts.some(a => a.settle === 'dui'));
  assert.ok(v.notes.some(k => k.closed && k.settle === 'dui'));
  /* The form says it before anything is saved, for the counts it concerns. */
  assert.deepEqual(
    M.misfitsOf(on([THEFT, SECOND], NONE)).map(x => x.ids),
    [[2]],
  );
  assert.deepEqual(M.misfitsOf(on([THEFT, SECOND], ONE)), []);
});

/* ---- the lawyer takes the line that fits ---- */
/* The charging document says second offense, and the record makes it a first. The figures change to those of the line that fits. What was filed stays in sight. */
const taken = (id, fits, history, facts = {}, more = {}) => {
  const c = charge(id, facts, more);
  Misfit.readAs(c, fits);
  return { ...on(id, history), charges: reloaded([{ ...c, uid: 'c1' }]) };
};
test('the line that fits can be used, and every page still says how the charge was filed', async () => {
  for (const [id, fits, history, filed, now] of [
    [SECOND, FIRST, NONE, 'a second offense', 'a first offense'],
    [FIRST, SECOND, ONE, 'a first offense', 'a second offense'],
  ]) {
    const state = taken(id, fits, history, { event: 'A' }, { count: '3' }),
      x = M.caseView(state).views[0],
      said = await printed(state);
    assert.ok(!held(x));
    figures(x, fits, 'the line that was taken');
    assert.equal(x.charge.facts.event, 'A', 'the facts stay');
    assert.equal(x.charge.count, '3');
    assert.deepEqual(x.charge.filed, { offense: id });
    assert.equal(
      M.filedText(x),
      `Filed as ${filed}. The figures are for ${now}, the line chosen to match the entered history.`,
    );
    for (const k of ['plea', 'short', 'full']) assert.ok(said[k].includes(`Filed as ${filed}.`), k);
    assert.ok(said.client.includes(`The charge was filed as ${filed}. The numbers here are for ${now}`));
    nowhere(
      without(said, 'full'),
      fits === FIRST
        ? /\b90[- ]days? mandatory|at least 90 days|\b5 years\b|\$1,500|\$10,000/i
        : /\b72 hours(?:, or| mandatory)|at least 72 hours|(?<!\b3(?: to |–))\b6 months\b|\$5,000/i,
      'figures of the line as filed',
    );
  }
});
test('the line as filed can be used again, and then nothing is said about another one', async () => {
  const state = taken(SECOND, FIRST, ONE),
    x = M.caseView(state).views[0];
  /* The entries were corrected afterwards, so now the filed line is the one that fits. */
  assert.ok(held(x));
  assert.equal(x.readings.find(r => r.by === 'entries').view.row.entry.id, SECOND);
  assert.equal(M.filedText(x), 'Filed as a second offense.');
  Misfit.readAs(state.charges[0], SECOND);
  assert.equal(state.charges[0].filed, undefined);
  nowhere(await printed(state), /Filed as|was filed as/, 'back on the filed line');
});
test('a notice that an arrest on the charge as filed starts does not go away with the line', () => {
  const duties = state =>
      M.caseView({ ...state, profile: { school: true, immigrant: true } })
        .duties.map(d => d.id)
        .sort(),
    filed = duties(on(SECOND, ONE));
  assert.deepEqual(duties(taken(SECOND, FIRST, NONE)), filed);
});
test('the filed line is stored by its name, and two windows cannot pull it apart from the line in use', () => {
  const state = { ...taken(SECOND, FIRST, NONE), id: 'k', updated: 1 },
    stored = reloaded(Saved.pack(state)),
    c = stored.charges[0];
  assert.equal(c.line, FIRST_NAME);
  assert.equal(c.filed.line, SECOND_NAME);
  assert.deepEqual(Saved.unpack(stored, state).charges[0].filed, { offense: SECOND });
  /* One window takes the other line, the other window changes a fact. Both are kept, and the filed line comes along. */
  const base = { ...on(SECOND, NONE), id: 'k', updated: 1 },
    mine = { ...structuredClone(state), updated: 2 },
    theirs = structuredClone({ ...base, updated: 3 });
  theirs.charges[0].facts.event = 'B';
  const { value, open } = Merge.mergeCase(base, mine, theirs, 'me');
  assert.equal(open, 0);
  assert.deepEqual([value.charges[0].spec.offense, value.charges[0].filed], [FIRST, { offense: SECOND }]);
  assert.equal(value.charges[0].facts.event, 'B');
});

/* ---- every line of the list ---- */
const LINES = list.filter(e => /^75 Pa\.C\.S\. § 3802\((?!h)/.test(e.cite) && !e.removed && lineOf(e)),
  YEARS = [2024, 2022, 2020, 2018];
test('every ordinary DUI line, with no to four earlier convictions: held back exactly where the numbers differ', () => {
  assert.ok(LINES.length > 200, 'there are ' + LINES.length);
  const wrong = [];
  let read = 0;
  for (const e of LINES) {
    const k = lineOf(e);
    for (let priors = 0; priors < 5; priors++) {
      /* A line for a person with an earlier § 3735 conviction needs one here too. It is a matter of its own and no prior offense by itself. */
      const l = YEARS.slice(0, priors).map(y => matter(y)),
        killed = k.killed ? [matter(2015, { what: '3735' })] : [],
        history = priors || k.killed ? some(...l, ...killed) : NONE,
        x = M.charge(charge(e.id), '0', 1, M.aboutOf(on(e.id, history))),
        fits = k.n === priors + 1 || (k.more && priors + 1 >= k.n),
        name = `${e.id} (${e.desc}) with ${priors}`;
      if (held(x) === fits) wrong.push(name);
      if (fits || !held(x)) continue;
      const own = x.readings.filter(r => r.by === 'entries').map(r => r.view.row.entry),
        want = lineOf(own[0] || {});
      /* The Commission prints no fifth offense with a passenger under 18, and the notice says so. */
      if (k.child && k.level === 'C' && priors === 4) {
        if (own.length || !/has no line for what you entered/.test(x.row.none.text)) wrong.push(name + ': no line');
        continue;
      }
      /* One line fits the entries: same subsection, the right number, and the same words about § 3735. */
      if (own.length !== 1 || !want || own[0].cite !== e.cite || want.killed !== k.killed) wrong.push(name + ': line');
      else if (want.n !== priors + 1 && !(want.more && priors + 1 >= want.n)) wrong.push(`${name}: number ${want.n}`);
      else read++;
    }
  }
  assert.deepEqual(wrong.slice(0, 12), []);
  assert.ok(read > 700, 'readings compared: ' + read);
});
test('a passenger under 18 cannot be counted more often than there were offenses', () => {
  const twice = list.find(
      e => e.cite === '75 Pa.C.S. § 3802(c)' && /2nd off\); 2nd violation involving minor/.test(e.desc),
    ),
    x = M.caseView(on(twice.id, NONE)).views[0];
  assert.match(x.readings[0].view.row.entry.desc, /1st off\); 1st violation involving minor/);
});

/* ---- the other DUI lines that ask for an earlier matter ---- */
test('homicide by vehicle while DUI: the line for an earlier DUI matter, and the line for none', async () => {
  for (const [id, history, fits] of [
    [DEATH_PRIOR, NONE, DEATH],
    [DEATH, ONE, DEATH_PRIOR],
  ]) {
    const state = on(id, history, { dates: { offense: D, sentencing: '2027-02-01' } }),
      x = M.caseView(state).views[0];
    assert.ok(held(x), String(id));
    assert.deepEqual(
      x.readings.map(r => r.view.row.entry.id),
      [fits, id],
    );
    nowhere(without(await printed(state), 'full', 'client'), /\b(?:3|5|10|20) years\b/, 'line ' + id);
    assert.match((await pages('client', state)).join(' '), /which earlier DUI cases count/);
  }
});
test('an earlier conviction for homicide by vehicle while DUI has lines of its own', () => {
  const killed = matter(2016, { what: '3735' }),
    line = re => list.find(e => e.cite === '75 Pa.C.S. § 3802(a)(1)' && re.test(e.desc)).id,
    MARKED = line(/general impairment.*\(prior conviction 75-3735\) \(2nd off\)/),
    /* The conviction for the DUI behind it is the prior offense. */
    x = M.caseView(on(GENERAL_SECOND, some(killed, matter(2017)))).views[0];
  assert.ok(held(x));
  assert.match(x.row.none.text, /third-degree felony, however long ago/);
  assert.equal(x.readings[0].view.row.entry.id, MARKED);
  assert.ok(!held(M.caseView(on(MARKED, some(killed, matter(2017)))).views[0]));
  assert.ok(held(M.caseView(on(MARKED, ONE)).views[0]));
});
test('DUI after diversion needs a completed program', async () => {
  const state = on(DIVERTED, NONE),
    x = M.caseView(state).views[0],
    said = await printed(state);
  assert.ok(held(x));
  assert.match(x.row.none.text, /needs a completed diversion program/);
  nowhere(without(said, 'full', 'client'), /\b90[- ]days?\b|\$1,500|\$10,000/, 'no diversion');
  assert.doesNotMatch(said.full, /What each reading would bring/);
  assert.ok(
    !held(M.caseView(on(DIVERTED, some(matter(2024, { what: 'completed', completed: '2024-06-15' })))).views[0]),
  );
});
test('an offense from before 2024 is still outside the app for that reason', () => {
  const x = M.caseView(on(SECOND, NONE, { dates: { offense: '2023-08-12' } })).views[0];
  assert.ok(x.row.none.closed && !held(x));
  assert.match(x.row.none.text, /The offense is from August 12, 2023/);
});
test('every page of the hearing list keeps its order and its items', () => {
  const v = hearing => M.caseView(on([SECOND, THEFT], NONE, { dates: { offense: D, hearing } })),
    ids = x => Plea.plea(x).groups.flatMap(g => g.items.map(i => i.id));
  for (const hearing of ['2026-12-30', '2027-01-20']) {
    const settled = M.caseView(on([SECOND, THEFT], ONE, { dates: { offense: D, hearing } }));
    assert.deepEqual(ids(v(hearing)), ids(settled), hearing);
  }
});
