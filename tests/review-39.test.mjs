/* Repair item 7, second group [K2-4, K3-1, K3-2, K4-3, R01, R04, R11, and the accepted choice A08]. What turns on who the victim was, on the drug and its weight, on the vehicle, and on what a statute names.
   The ties: 18 U.S.C. § 921(a)(33)(A)(ii), (C), (a)(37); 18 Pa.C.S. §§ 6105(c)(9), 6105.2. The score asks about a wider group, 23 Pa.C.S. § 6102.
   Custody: 8 U.S.C. § 1226(a), (c)(1); Buele Morocho v. Warden, Nos. 26-1150, 26-1454 (3d Cir. Aug. 28, 2026); Nielsen v. Preap, 586 U.S. 392 (2019).
   Weights: 61 Pa.C.S. §§ 4103, 4104(a)(2), 4503, 4505(b). Business offenses: 18 U.S.C. §§ 921(a)(20)(A), 922(g)(1), (n). Vehicles: 75 Pa.C.S. § 1611(b), (b.1), (c.1), (d).
   Boats and a suspended license: 30 Pa.C.S. § 5502; 75 Pa.C.S. § 1543(b)(1.1); Matter of Castillo-Perez, 27 I&N Dec. 664, 665 n.1 (A.G. 2019).
   March 3, 2027 is a Wednesday. */
import { test, assert, M, rules, list, charge, caseOf, pages, flat, strings, server, done } from './review/kit.mjs';
import fs from 'node:fs';
test.after(done);
const S = await server.ssrLoadModule('/src/engine/risks.mjs'),
  { RISK } = await server.ssrLoadModule('/src/app/questions.js'),
  D = await server.ssrLoadModule('/src/app/duties.js'),
  json = f => JSON.parse(fs.readFileSync(f, 'utf8')),
  plain = json('content/plain.json'),
  duty = id => json('rules/duties.json').duties.find(d => d.id === id),
  rule = id => rules.find(r => r.id === id),
  said = r => flat(strings([r.title, r.text, r.needs, r.duration, r.relief].filter(Boolean)).join(' ')),
  client = id => {
    const p = plain.rules[id];
    return typeof p === 'string' ? p : [p.say, ...(p.more || [])].join(' ');
  },
  SIMPLE = 85, // § 2701(a)(1), M-2
  one = x => (typeof x === 'object' && !Array.isArray(x) ? { ...x } : Array.isArray(x) ? charge(...x) : charge(x)),
  kase = (charges, profile = {}, risks = {}, o = {}) =>
    caseOf(charges.map(one), { profile, risks, now: '2027-03-03T16:00', ...o }),
  AFTER = { events: [{ id: 'e1', kind: 'conviction', at: '2027-03-03T14:30' }] },
  home = s => M.caseView(s).duties.find(d => d.rule === 'gun-domestic'),
  /* One charge by itself: a line, or a charge that is already made. */
  alone = x => M.charge(one(x), '0').consequences,
  of = (id, x) => alone(x).find(m => m.rule.id === id),
  has = (id, x) => !!of(id, x);

/* ---- K3-1: the 24 hours ---- */
const HOUSEHOLD = [SIMPLE, { dv: true }],
  tie = (victim, o = {}, x = SIMPLE) => ({
    ...kase([x], { gun: true }, victim ? { victim: { c1: victim } } : {}),
    ...o,
  });
test('the score’s household answer raises the question of the 24 hours and never starts them', () => {
  const before = home(kase([HOUSEHOLD], { gun: true })),
    after = home({ ...kase([HOUSEHOLD], { gun: true }), ...AFTER });
  assert.equal(before.status, 'ask');
  assert.equal(after.status, 'ask');
  for (const d of [before, after]) {
    assert.match(d.when, /exactly who the victim was/);
    /* The points say why the answer that is there does not settle it. */
    assert.match(d.points.join(' '), /score .*wider group.*another relative/i);
    assert.doesNotMatch(d.client.first, /every gun must go to the police/);
    assert.match(d.client.first, /another relative/);
  }
  /* The hour at which the time would end is there, under its condition. */
  assert.match(after.when, /If it was a spouse.* end at 2:30 p\.m\. on Thursday, March 4, 2027/);
  assert.match(after.client.first, /would end at 2:30 p\.m\./);
});
test('each tie that both laws name starts the 24 hours, and the row names the tie', () => {
  for (const [victim, name] of [
    ['spouse', /entered as a spouse or former spouse/],
    ['coparent', /entered as the other parent of the person’s child/],
    ['child', /entered as the person’s child or ward/],
    ['home', /entered as someone with whom the person lived as a spouse, parent or guardian/],
  ]) {
    assert.equal(home(tie(victim)).status, 'plea', victim);
    const d = home(tie(victim, AFTER));
    assert.equal(d.status, 'due', victim);
    assert.equal(d.due, '2027-03-04T14:30', victim);
    assert.match(d.points.join(' '), name);
    assert.match(d.points.join(' '), /Confirm it in the record/);
    assert.doesNotMatch(d.points.join(' '), /not settled/);
    /* The answer about the tie goes before the score. */
    assert.equal(home(tie(victim, AFTER, HOUSEHOLD)).status, 'due', victim);
  }
});
test('a serious dating partner is a tie of its own: federal yes, state open', () => {
  const d = home(tie('dating', AFTER));
  assert.equal(d.status, 'due');
  assert.match(d.points.join(' '), /serious dating partner/);
  assert.match(d.points.join(' '), /state’s 24 hours.*not settled/);
  assert.match(d.when, /The federal ban on having a gun has already begun/);
});
test('another relative or a housemate is no tie by itself, with or without the score’s answer', () => {
  for (const x of [SIMPLE, HOUSEHOLD])
    for (const o of [{}, AFTER]) {
      const s = tie('other', o, x);
      assert.equal(home(s), undefined);
      const out = M.caseView(s)
        .dutiesOut.map(d => d.why)
        .join(' ');
      assert.match(out, /another relative or a housemate/);
      assert.match(out, /§ 921\(a\)\(33\)/);
      /* A relative can still have stood in a parent's place. */
      assert.match(out, /in the place of a parent/);
    }
  assert.equal(home(tie('none', AFTER, HOUSEHOLD)), undefined);
});
test('an answer saved by an earlier version is kept, says too little and is asked again', () => {
  const s = tie('family', AFTER);
  assert.equal(S.risksOf(s).victim.c1, 'family');
  assert.equal(home(s).status, 'ask');
  assert.match(home(s).points.join(' '), /earlier answer.*family/i);
  const q = D.victimsOf(M.hitsOf(s))[0];
  /* It is offered only where it stands, so that the screen never shows a blank for it. */
  assert.ok(RISK.victimOf('family').some(([v]) => v === 'family'));
  assert.ok(!RISK.victimOf('spouse').some(([v]) => v === 'family'));
  assert.ok(q.label.includes('who was the victim'));
});
test('the question names the ties, and every option fits a closed list on a phone', () => {
  const l = RISK.victimOf('');
  assert.deepEqual(
    l.map(([v]) => v),
    ['spouse', 'coparent', 'child', 'home', 'dating', 'other', 'none', ''],
  );
  for (const [, words] of RISK.victimOf('family')) assert.ok(words.length <= 36, words + ' ' + words.length);
  assert.match(RISK.victimWhy, /score/);
  assert.match(RISK.victimWhy, /sibling/);
});
test('the duty tells how the guns are given up, and when a failure is an offense', () => {
  const d = duty('gun-domestic'),
    all = flat(strings([d.text, d.how, d.penalty, d.short, d.last]).join(' '));
  assert.match(d.text, /because of where it is/);
  assert.match(d.how, /tells the court how/);
  assert.match(d.how, /affidavit on the State Police form/);
  assert.match(d.how, /same time/);
  assert.match(d.how, /not on it goes to the police/);
  assert.match(d.penalty, /^Intentionally or knowingly failing/);
  assert.doesNotMatch(all, /someone who lived with the person,/);
  assert.match(plain.duties['gun-domestic'].more.join(' '), /form.*same time.*not on the form goes to the police/);
});
test('the state rule leaves out a sibling and a housemate, and the client’s 24 hours stay under the condition', () => {
  const r = rule('fa-pa-dv');
  assert.match(r.needs, /sibling.*housemate/);
  assert.match(r.text, /because of where it is/);
  assert.match(r.note, /[Ii]ntentional or knowing failure/);
  assert.match(plain.rules['fa-pa-dv'].more.join(' '), /^In that case /);
  for (const id of ['fa-pa-dv', 'fa-fed-g9', 'fa-ltcf-dv', 'fa-ltcf-dv-review', 'fa-pa-dv-review'])
    assert.doesNotMatch(rule(id).title, /family/, id);
});
test('the license row names the condition of the 24 hours in the same words', () => {
  /* Aggravated assault, F-1, bars the license from the charge on. The 24 hours come from the simple assault. */
  const s = {
      ...kase([98, HOUSEHOLD], { gun: true }, { carry: 'yes' }),
      events: [{ id: 'e1', kind: 'conviction', at: '2027-03-03T14:30', counts: ['c2'] }],
    },
    d = M.caseView(s).duties.find(x => x.rule === 'gun-license');
  assert.match(d.when, /24 hours after the plea or verdict on charge 2, if the victim had one of the ties that count/);
});

/* ---- A08: the first gun step on the client's page ---- */
const A08 =
  'Follow court orders now. Show your lawyer all notices immediately. Do not arrange to move or transfer guns on your own. Ask about ammunition and carry permits.';
test('the accepted gun precautions stand together beside the first alert, once', async () => {
  const count = t => t.split(A08).length - 1;
  for (const s of [
    tie('spouse'),
    tie('spouse', AFTER),
    kase([98], { gun: true }, { paper: 'information', carry: 'yes' }),
    kase([SIMPLE], { gun: true, order: true }, { orders: [{ id: 'p1', kind: 'final', surrender: 'yes' }] }),
  ]) {
    const [first, ...rest] = (await pages('client', s)).map(flat);
    assert.equal(count(first), 1);
    assert.equal(count(rest.join(' ')), 0);
    /* It comes before the figures. */
    assert.ok(first.indexOf(A08) < first.indexOf('The numbers in short'));
  }
  /* Nobody has said that there is a gun or a permit: the page asks, and gives no instruction. */
  assert.equal(count((await pages('client', kase([SIMPLE]))).join(' ')), 0);
  assert.equal(count((await pages('client', kase([98], { gun: false }))).join(' ')), 0);
});

/* ---- K3-2: five years ---- */
test('the five-year end belongs to a lone dating conviction, and no spouse, co-parent, child or live-in partner has it', () => {
  const r = rule('fa-fed-g9'),
    t = said(r);
  assert.match(r.duration, /^No end date\./);
  assert.match(r.duration, /dating/);
  assert.match(r.text, /[Nn]o five-year end .*spouse, co-parent, child or live-in partner/);
  assert.match(r.needs, /serious.*dating relationship/);
  assert.match(t, /later of the judgment and the end of custody and supervision/);
  assert.match(t, /§ 921\(a\)\(33\)\(C\), \(37\)/);
  assert.match(t, /An application by itself restores nothing/);
  assert.match(client('fa-fed-g9'), /serious dating partner, now or recently/);
  assert.match(client('fa-fed-g9'), /a spouse, an ex-spouse, your child.* there is no such end/);
  assert.doesNotMatch(client('fa-fed-g9'), /someone you date/);
  for (const id of ['fa-fed-g9-review', 'fa-ltcf-dv'])
    assert.doesNotMatch(
      said(rule(id)) + client(id),
      /recent former dating partner|someone you date|or a dating partner/,
      id,
    );
});

/* ---- K2-4: immigration custody ---- */
test('the detention rule promises no bond hearing, and names what can still bar one', () => {
  const r = rule('imm-custody-act'),
    t = flat(r.relief);
  assert.doesNotMatch(t, /are entitled to a bond hearing/);
  assert.match(t, /§ 1226\(c\)\(1\)\(A\) to \(D\)/);
  assert.match(t, /two people/);
  assert.match(t, /§ 1226\(a\)/);
  assert.match(t, /A hearing is not a release/);
  assert.match(t, /Supreme Court is reviewing/);
  assert.match(t, /[Cc]onfirm the current law/);
  assert.match(t, /need not follow .*at once/);
  assert.ok(
    r.authority.some(a => /^Nielsen v\. Preap, 586 U\.S\. 392 \(2019\)/.test(a.cite) && a.weight === 'binding'),
  );
});

/* ---- K4-3: the drug and its weight ---- */
test('five grams of fentanyl is under the trafficking bar, and carfentanil is not', () => {
  for (const [id, section] of [
    ['rrri', /§ 4505\(b\)/],
    ['tp', /§ 4104\(a\)\(2\)/],
  ]) {
    /* 1 to under 10 grams. */
    for (const line of [1554, 1395]) {
      const m = of(id + '-fentanyl-under', line);
      assert.ok(m, id + ' ' + line);
      assert.equal(m.status, 'depends');
      assert.match(M.needsOf(m), /^the drug is carfentanil/);
      assert.match(m.rule.text, /10 grams of fentanyl/);
      assert.match(m.rule.text, /whole mixture/);
      assert.match(m.rule.text, /lab report/);
      assert.match(flat(m.rule.relief), section);
      assert.match(m.rule.relief, /victim/);
      assert.match(m.rule.relief, /can refuse/);
      assert.ok(!has(id + '-trafficking-amount', line) && !has(id + '-fentanyl-over', line), line);
    }
    /* 10 to under 100 grams: fentanyl itself is over the line. */
    for (const line of [1551, 1548, 1393, 1391]) {
      const m = of(id + '-fentanyl-over', line);
      assert.ok(m, id + ' ' + line);
      assert.match(M.needsOf(m), /^the drug is fentanyl or carfentanil/);
      assert.match(M.needsOf(m), /not another derivative or analogue/);
      assert.ok(!has(id + '-trafficking-amount', line) && !has(id + '-fentanyl-under', line), line);
    }
    /* Controls: under a gram nothing is said, from 100 grams the bar is sure, and the other drugs keep their rule. */
    for (const line of [1557, 1397]) assert.ok(!has(id + '-fentanyl-under', line) && !has(id + '-trafficking', line));
    for (const line of [1545, 1389]) assert.ok(has(id + '-trafficking', line) && !has(id + '-fentanyl-over', line));
    const sold = list.filter(e => e.cite === '35 P.S. § 780-113(a)(30)'),
      pills = sold.find(e => /other narcotics, Sched I & II \(100-1,000 pills\)$/.test(e.desc)).id,
      mdma = sold.find(e => /MDMA \(100-1,000 g\)$/.test(e.desc)).id;
    for (const line of [pills, mdma]) assert.ok(has(id + '-trafficking-amount', line), String(line));
    assert.doesNotMatch(rule(id + '-trafficking-amount').text, /carfentanil/);
  }
});
test('the worked example with five grams says that fentanyl is under the bar', async () => {
  const { default: cases } = await server.ssrLoadModule('/web/site/cases.mjs'),
    c = cases.find(x => x.id === 'fentanyl-school'),
    t = flat(strings([c.facts, c.more || [], c.look]).join(' '));
  assert.match(t, /Five grams of fentanyl, weighed as the whole mixture/);
  assert.match(t, /61 Pa\.C\.S\. § 4103/);
});

/* ---- R01: business offenses ---- */
test('the business-offense gun rule covers ammunition, commerce and transport, and a complaint alone starts nothing', () => {
  const r = rule('fa-fed-g1-business');
  assert.match(r.text, /gun or ammunition/);
  assert.match(r.text, /pending information or indictment, not a complaint alone/);
  assert.match(r.text, /shipping or transporting/);
  assert.match(r.text, /interstate or foreign commerce/);
  assert.match(r.text, /business setting alone does not settle/);
  assert.doesNotMatch(r.text, /receiving guns, not possession/);
  assert.match(r.relief, /An application by itself restores nothing/);
  assert.match(r.relief, /[Bb]ail/);
  assert.match(client('fa-fed-g1-business'), /ship/);
  assert.match(client('fa-fed-g1-business'), /ammunition.*ammunition/);
  assert.ok(has('fa-fed-g1-business', 666));
});

/* ---- R04: sixteen people ---- */
test('the 16 people of the three-year term include the driver, wherever the app says it', () => {
  const files = fs
      .readdirSync('rules')
      .map(f => fs.readFileSync('rules/' + f, 'utf8'))
      .join('\n'),
    all = files + fs.readFileSync('content/plain.json', 'utf8');
  assert.doesNotMatch(all, /16-passenger|16 or more passengers/);
  const l = rules.filter(r => r.subject === 'cdl' && /placard/.test(said(r)));
  assert.ok(l.length >= 7, String(l.length));
  for (const r of l) {
    assert.match(said(r), /16 or more people, counting the driver/, r.id);
    /* The material has to need a placard. Whether one was on the vehicle is not the test. */
    assert.match(said(r), /must be placarded/, r.id);
  }
});
test('driving a commercial vehicle while suspended: out-of-service orders are apart, and nothing comes back by itself', () => {
  const r = rule('cdl-driving-suspended');
  assert.match(said(r), /out-of-service order/);
  assert.match(said(r), /§ 1611\(b\.1\), \(c\.1\)/);
  assert.match(said(r), /never automatic/);
});

/* ---- R11: boats and a suspended license ---- */
test('the immigration rule on DUI is for motor vehicles, and boats and § 1543(b)(1.1) are read on their own', () => {
  const FIRST = { uid: 't', spec: { own: 'suspended-alcohol-first' }, facts: M.blankFactsOf(), own: null },
    rows = list.filter(e => /^75 Pa\.C\.S\. § 3802\(/.test(e.cite) && !e.removed).slice(0, 40),
    boats = list.filter(e => /^30 Pa\.C\.S\. § 5502\(/.test(e.cite) && !e.removed);
  for (const e of rows) assert.ok(has('imm-dui', e.id) && !has('imm-boat-suspended', e.id), String(e.id));
  assert.ok(boats.length > 100);
  for (const x of [...boats.map(e => e.id), 1760, 1761, FIRST]) {
    const id = typeof x === 'object' ? x.spec.own : x;
    assert.ok(!has('imm-dui', x), String(id));
    assert.ok(has('imm-boat-suspended', x), String(id));
  }
  const r = rule('imm-boat-suspended'),
    t = flat(strings([r.title, r.text, r.relief, r.note]).join(' '));
  assert.equal(r.status, 'review');
  assert.match(t, /motor vehicle/);
  assert.match(t, /not .*automatically/);
  assert.match(t, /notice of the suspension/);
  assert.match(t, /\.02/);
  assert.match(t, /metabolite/);
  assert.match(t, /refus/);
  assert.match(t, /controlled substance/);
  assert.match(t, /moral turpitude/);
  assert.match(rule('imm-dui').text, /rebuttable/);
  /* The other suspension offenses need neither alcohol nor a drug, and are not in it. */
  for (const own of ['suspended-first', 'suspended-dui-first'])
    assert.ok(!has('imm-boat-suspended', { ...FIRST, spec: { own } }), own);
});
