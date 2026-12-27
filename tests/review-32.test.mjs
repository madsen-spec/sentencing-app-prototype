/* The stolen firearm. The deadly weapon points are never added to “theft when property stolen is a firearm”, 204 Pa. Code § 303a.3(b)(5)(i)(C)(VIII). Five lines of retail theft take in a firearm, a motor vehicle and any price over $1,000 at once, so what was taken decides, on every page alike.
   The cells were read in the printed matrix, 204 Pa. Code § 303a.14, at score 2: OGS 7 is 2–5 (RC), OGS 9 is 5–8 (RC) and OGS 10 is 7–10 (RC). Possessed adds 2 and used adds 3, § 303a.12.
   18 Pa.C.S. §§ 1103(3), 3929(b)(1)(v): a third-degree felony, up to 7 years, at any price for a firearm or a motor vehicle. */
import {
  test,
  assert,
  M,
  Engine,
  charge,
  caseOf,
  everywhere,
  nowhere,
  pages,
  flat,
  list,
  done,
} from './review/kit.mjs';
test.after(done);
const SUMMARY = 'own:retail-theft-summary',
  COMBINED = [595, 599, 604, 609, 614], // § 3929(a)(1) to (5), “>$1,000/or firearm/motor vehicle”, F-3, OGS 7
  THIRD = [597, 602, 607, 612, 617], // a third or later offense, F-3, OGS 7, at any price
  DISASTER = 598, // § 3903(a)(1), F-2, OGS 12
  FIRST = { retailValue: '100', retailOffense: '1' },
  RULE = '204 Pa. Code § 303a.3(b)(5)(i)(C)(VIII)',
  /* Both ways to the same line: the question on the summary offense, and the line itself. */
  WAYS = [[SUMMARY, FIRST], ...COMBINED.map(id => [id, {}])],
  one = (id, facts, o) => caseOf([charge(id, facts)], { prs: '2', ...o }),
  see = (id, facts, o) => M.caseView(one(id, facts, o)).views[0],
  figures = v => [v.row.ogs, flat(v.range.words)],
  weapon = v => M.factsFor(v.row).find(f => f.id === 'dw'),
  left = v => M.leftOutOf([v]).map(x => flat(`${x.title}. ${x.why} ${x.cite}`)),
  PLAIN = ['7', '2 to 5 months'],
  POSSESSED = ['9', '5 to 8 months'],
  USED = ['10', '7 to 10 months'];

/* ---- the firearm ---- */
test('a stolen firearm: the score stays at 7 and the range at 2 to 5 months, whatever is said about a weapon and however it is known', () => {
  for (const [id, more] of WAYS)
    for (const dw of ['none', 'no', 'possessed', 'used'])
      for (const dwBasis of ['', 'admitted', 'agreed', 'found', 'alleged', 'counted']) {
        const v = see(id, { ...more, retailKind: 'firearm', dw, dwBasis }),
          at = `${id} ${dw} ${dwBasis}`;
        assert.equal(v.row.grade, 'F-3', at);
        assert.deepEqual(figures(v), PLAIN, at);
        assert.equal(v.range.rc, true, at);
        assert.equal(flat(v.max), '7 years', at);
        assert.deepEqual([v.applied, v.ranges], [[], []], at);
        /* The rule has answered the question, so it is not open any more. */
        assert.deepEqual([v.unanswered, v.uncounted], [[], []], at);
        /* The score table shows the same row for every prior record score. */
        assert.deepEqual(
          v.strip.slice(0, 5).map(x => x.text),
          ['24 P', '1–4 RC', '2–5 RC', '3–6 RC', '4–7 RC'],
          at,
        );
      }
});
test('a stolen firearm: the page keeps what was answered, and says which rule leaves the points out and why', () => {
  for (const [id, more] of WAYS)
    for (const [dw, dwBasis, said] of [
      ['used', 'found', 'Used, found by the court'],
      ['possessed', '', 'Possessed'],
      ['used', 'alleged', 'Used, only alleged'],
    ]) {
      const s = one(id, { ...more, retailKind: 'firearm', dw, dwBasis }),
        v = M.caseView(s).views[0],
        f = weapon(v);
      assert.equal(f.kind, 'none', id);
      assert.match(flat(f.why), /theft when the property stolen is a firearm/);
      assert.equal(flat(f.kept), said);
      assert.equal(f.cite, RULE);
      const why = left(v).filter(t => /weapon/i.test(t));
      assert.equal(why.length, 1, id);
      assert.match(why[0], /^Points for a deadly weapon\. What was taken is a firearm/);
      assert.ok(why[0].includes(`“${said}”`), why[0]);
      assert.ok(why[0].endsWith(RULE), why[0]);
      /* Nothing is written over: neither a no nor another item. */
      assert.deepEqual([s.charges[0].facts.dw, s.charges[0].facts.dwBasis], [dw, dwBasis]);
      assert.equal(v.row.said.dw, dw);
      assert.equal(v.row.adjustments.dw, 'none');
    }
  /* With no answer about a weapon, or a no, there is nothing to keep and nothing to explain but the rule. */
  for (const dw of ['none', 'no']) {
    const v = see(595, { retailKind: 'firearm', dw });
    assert.equal(weapon(v).kind, 'none');
    assert.ok(!weapon(v).kept, dw);
    assert.deepEqual(
      left(v).filter(t => /weapon/i.test(t)),
      [],
      dw,
    );
  }
});
test('a stolen firearm: no page and no report adds a point, prints a higher range or still asks about a weapon', async () => {
  for (const [id, more] of [WAYS[0], WAYS[1], WAYS[3]])
    for (const [dw, dwBasis] of [
      ['none', ''],
      ['possessed', ''],
      ['used', ''],
      ['used', 'found'],
    ]) {
      const s = one(id, { ...more, retailKind: 'firearm', dw, dwBasis }),
        said = await everywhere(s),
        at = `${id} ${dw} ${dwBasis}`;
      nowhere(said, /OGS (?:9|10)\b|[57] to (?:8|10) months(?! of)|\+[23]\b/, at + ': a higher score');
      nowhere(
        said,
        /This score counts|This counts using|[Nn]obody has answered yet|Not answered: deadly|Still open:[^.]*deadly weapon|whether there was a weapon|Entered but not counted/,
        at + ': a question or a count that the rule has closed',
      );
      for (const k of ['short', 'full', 'client']) assert.match(said[k], /2 to 5 months/, at + ' ' + k);
      /* The full report gives the reason, with the answer it rests on. */
      if (dw !== 'none') assert.match(said.full, /Points for a deadly weapon\. What was taken is a firearm/, at);
    }
});
test('a stolen firearm: a rule that turns on the weapon itself, and not on the points, stays as it was', () => {
  /* 61 Pa.C.S. § 4503: an offense involving a deadly weapon can end RRRI with no points in the score. */
  for (const dw of ['none', 'used']) {
    const v = see(595, { retailKind: 'firearm', dw }),
      r = v.consequences.find(m => m.rule.id === 'rrri-weapon');
    assert.equal(r.status, 'depends', dw);
  }
});

/* ---- the controls ---- */
test('a stolen vehicle or other merchandise, and a separate weapon: the points are added as before', () => {
  for (const [id, more] of WAYS)
    for (const retailKind of ['vehicle', 'ordinary']) {
      const facts = { ...more, retailKind, ...(retailKind === 'ordinary' && { retailValue: '1500' }) },
        at = id + ' ' + retailKind;
      assert.deepEqual(figures(see(id, facts)), PLAIN, at);
      assert.deepEqual(figures(see(id, { ...facts, dw: 'possessed' })), POSSESSED, at);
      const v = see(id, { ...facts, dw: 'used', dwBasis: 'found' });
      assert.deepEqual(figures(v), USED, at);
      assert.equal(v.range.rc, true, at);
      assert.deepEqual(v.applied, ['Deadly weapon used, +3'], at);
      assert.deepEqual(see(id, facts).unanswered, ['Deadly weapon'], at);
      /* An allegation still adds nothing. */
      assert.deepEqual(figures(see(id, { ...facts, dw: 'used', dwBasis: 'alleged' })), PLAIN, at);
      /* With the item known, the warning about a firearm has nothing left to warn of. */
      assert.equal(weapon(v).kind, 'choice', at);
      assert.doesNotMatch(flat(weapon(v).why), /firearm/, at);
    }
});
test('the lines that name a firearm alone, and the lines that are not theft, are as they were', () => {
  for (const id of [425, 547, 548, 631]) {
    const v = see(id, { dw: 'used', dwBasis: 'found' });
    assert.equal(weapon(v).kind, 'none', id);
    assert.equal(v.row.ogs, v.row.entry.ogs, id);
  }
  /* § 2702(a)(1), F-1, OGS 18, and 3 for a weapon used. */
  assert.equal(see(98, { dw: 'used' }).row.ogs, '21');
  /* An answer that another line left behind says nothing about an assault. */
  assert.equal(see(98, { dw: 'used', retailKind: 'firearm' }).row.ogs, '21');
});

/* ---- nobody has said what was taken ---- */
test('a felony line of retail theft with the item unknown: no points before the question is answered, and the page asks it', () => {
  for (const id of [...COMBINED, ...THIRD])
    for (const [dw, dwBasis] of [
      ['possessed', ''],
      ['used', 'found'],
    ]) {
      const v = see(id, { dw, dwBasis });
      assert.deepEqual(figures(v), PLAIN, id);
      assert.deepEqual(v.applied, [], id);
      assert.ok(M.asksOf(v).includes('retailKind'), id + ' does not ask what was taken');
      assert.deepEqual(v.unanswered, [], id);
      assert.deepEqual(v.uncounted.map(flat), ['Deadly weapon (it is not entered what was taken)'], id);
      assert.equal(
        flat(M.unansweredText(v)),
        'Entered but not counted: deadly weapon (it is not entered what was taken). The figures here are without it.',
      );
      const f = weapon(v);
      assert.equal(f.kind, 'choice', id);
      assert.equal(f.value, dw);
      assert.match(flat(f.why), /“What was taken\?”/);
      /* The buttons promise no figure that the next answer can take back. */
      const w = M.weaponRanges(v);
      assert.deepEqual([flat(w.none), w.possessed, w.used], ['2–5 RC', '', ''], id);
    }
  /* A disaster makes it a second-degree felony, at any price and for any item. */
  assert.equal(see(DISASTER, { dw: 'used' }).row.ogs, '12');
  assert.equal(see(DISASTER, { dw: 'used', retailKind: 'firearm' }).row.ogs, '12');
  assert.equal(see(DISASTER, { dw: 'used', retailKind: 'ordinary' }).row.ogs, '15');
  assert.ok(M.asksOf(see(DISASTER, {})).includes('retailKind'));
});
test('the item unknown: every report says that the points wait, and on what', async () => {
  const held = await everywhere(one(595, { dw: 'used', dwBasis: 'found' }));
  nowhere(held, /OGS (?:9|10)\b|[57] to (?:8|10) months(?! of)|\+[23]\b|This score counts|This counts using/, 'points');
  for (const k of ['totals', 'plea', 'short', 'full'])
    assert.match(
      held[k],
      /Entered but not counted[^.]*: deadly weapon\. No points are added for a weapon where a firearm was taken, and it is not entered what was taken on this charge\./,
      k,
    );
  assert.match(
    held.client,
    /so the figures here leave it out: deadly weapon\. A weapon does not count on this charge if what was taken was a gun\./,
  );
  /* Nothing answered at all: a yes adds points only where no firearm was taken. */
  const blank = await everywhere(one(595, {}));
  for (const k of ['totals', 'plea', 'short', 'full'])
    assert.match(
      blank[k],
      /A yes would raise the gravity score: a deadly weapon by 2 points if it was possessed or 3 if it was used\. No points are added for a weapon where a firearm was taken, and it is not entered what was taken on this charge\./,
      k,
    );
  assert.match(blank.client, /But a weapon does not count on this charge if what was taken was a gun\./);
  /* The client reads none of the words of the score. */
  for (const said of [held, blank]) assert.doesNotMatch(said.client, /No points are added|not entered what was taken/);
  /* With a second charge the sentence names the one it speaks of. */
  const two = await everywhere(caseOf([charge(98), charge(595)], { prs: '2' }));
  assert.match(two.full, /where a firearm was taken, and it is not entered what was taken on charge 2\./);
  assert.match(two.client, /But a weapon does not count on charge 2 if what was taken was a gun\./);
  /* A vehicle: the question about the weapon is the only one left. */
  const vehicle = await everywhere(one(595, { retailKind: 'vehicle' }));
  assert.match(vehicle.full, /Nobody has answered yet: deadly weapon/);
  nowhere(vehicle, /where a firearm was taken/, 'the item is known');
});
test('the summary offense with the item unknown: the felony it could be shows 7, not 10, and the weapon stays in sight', () => {
  const v = see(SUMMARY, { ...FIRST, dw: 'used', dwBasis: 'found' });
  assert.equal(v.row.grade, 'Summary');
  const felony = v.row.open.find(o => o.cls === 'F-3');
  assert.equal(felony.ogs, '7');
  assert.deepEqual(
    v.ranges.map(r => [r.grade, r.ogs, flat(r.range.words)]),
    [['F-3', '7', '2 to 5 months']],
  );
  assert.deepEqual(v.uncounted.map(flat), ['Deadly weapon (it is not entered what was taken)']);
  /* A price over $1,000 makes it a felony by itself, and the item is still unknown. */
  const dear = see(SUMMARY, { retailValue: '1500', retailOffense: '1', dw: 'used' });
  assert.deepEqual([dear.row.grade, ...figures(dear)], ['F-3', ...PLAIN]);
  assert.deepEqual(dear.uncounted.map(flat), ['Deadly weapon (it is not entered what was taken)']);
  /* No weapon was entered: there is nothing to say about one on a summary offense. */
  assert.deepEqual([see(SUMMARY, FIRST).unanswered, see(SUMMARY, FIRST).uncounted], [[], []]);
});

/* ---- a change of mind, two sides, and an older case ---- */
test('from a vehicle to a firearm and back: the answer about the weapon is kept, and only its points come and go', () => {
  for (const [id, more] of WAYS) {
    const s = one(id, { ...more, retailKind: 'vehicle', dw: 'used', dwBasis: 'found' }),
      to = kind => {
        const t = structuredClone(s);
        t.charges[0].facts.retailKind = kind;
        return M.caseView(t).views[0];
      };
    assert.deepEqual(figures(to('vehicle')), USED, id);
    assert.deepEqual(figures(to('firearm')), PLAIN, id);
    assert.equal(weapon(to('firearm')).kept, 'Used, found by the court', id);
    assert.deepEqual(figures(to('vehicle')), USED, id);
    assert.deepEqual([weapon(to('vehicle')).value, weapon(to('vehicle')).basis.value], ['used', 'found'], id);
  }
});
test('each side goes by its own item: a vehicle as charged and a firearm in the offer, and the other way round', async () => {
  for (const [filed, offered, was, now] of [
    ['vehicle', 'firearm', USED, PLAIN],
    ['firearm', 'vehicle', PLAIN, USED],
  ]) {
    const facts = retailKind => ({ retailKind, dw: 'used', dwBasis: 'found' }),
      s = caseOf([charge(595, facts(filed))], { prs: '2', offer: [{ ...charge(595, facts(offered)), uid: 'b1' }] });
    assert.deepEqual(figures(M.caseView(s, 'charged').views[0]), was);
    assert.deepEqual(figures(M.caseView(s, 'offer').views[0]), now);
    for (const side of ['charged', 'offer']) {
      const t = (await pages('short', { ...s, side })).join(' ');
      for (const [, words] of [was, now]) assert.ok(t.includes(words), `${side}: ${words}`);
    }
  }
});
test('a case that was saved before this repair opens with the points gone and the answers as they were', () => {
  const old = JSON.parse(JSON.stringify(one(595, { retailKind: 'firearm', dw: 'used', dwBasis: 'found' })));
  assert.deepEqual(figures(M.caseView(old).views[0]), PLAIN);
  assert.deepEqual(old.charges[0].facts.dw, 'used');
  /* An older answer, that the weapon already counts in the line, still adds nothing and still says so. */
  const counted = see(595, { dw: 'possessed', dwBasis: 'counted' });
  assert.deepEqual(figures(counted), PLAIN);
  assert.ok(left(counted).some(t => /already counted in this line/.test(t)));
});

/* ---- the other theft lines ---- */
test('a theft line that does not say what was taken carries the warning, and one that names other property does not', () => {
  const says = id => flat(weapon(see(id, {})).why);
  /* Theft from a motor vehicle, organized retail theft, mail, a disaster, an amount: a firearm can be what was taken. */
  for (const id of [639, 2413, 2414, 2415, 621, 2408, 2692, 424, 430, 551, 596, 2405])
    assert.match(says(id), /Does not apply if the property stolen was a firearm\.$/, id + ' ' + list[id].desc);
  /* Anhydrous ammonia, a motorized vehicle, services, trade secrets, library material, and what is no theft. */
  for (const id of [423, 429, 562, 622, 620, 98, 393])
    assert.doesNotMatch(says(id), /stolen/, id + ' ' + list[id].desc);
  /* A warning is only that: an answered weapon counts on these lines as before. § 3934(a), M-1, OGS 7. */
  assert.equal(see(2414, { dw: 'possessed' }).row.ogs, '9');
  /* The question on the summary offense also settles a misdemeanor that it leads to. */
  const m = more => see(SUMMARY, { retailValue: '500', retailOffense: '1', ...more });
  assert.equal(m({}).row.grade, 'M-1');
  assert.match(flat(weapon(m({})).why), /property stolen was a firearm/);
  assert.doesNotMatch(flat(weapon(m({ retailKind: 'ordinary' })).why), /firearm/);
});
test('the calculator itself is untouched: the rule stands in the app’s own files', () => {
  const row = Engine.makeRow({ offense: 595, prs: '2', facts: { retailKind: 'firearm', dw: 'used' } });
  assert.equal(row.ogs, '7');
  assert.deepEqual(
    row.general.filter(g => g.id === 'dw'),
    [],
  );
});
