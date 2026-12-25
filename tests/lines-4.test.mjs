import {
  test,
  assert,
  fs,
  crypto,
  P,
  M,
  rules,
  boards,
  AREAS,
  SUBJECTS,
  areaOf,
  list,
  mk,
  byCite,
  done,
} from './setup.mjs';
test.after(done);
test('every line at every score gives clean text and a bar inside its limits, part 4 of 4', () => {
  const part = list.filter((e, i) => i % 4 === 3);
  let n = 0;
  for (const e of part)
    for (const p of [null, '0', '1', '2', '3', '4']) {
      const v = M.charge(mk(e.id), p),
        words = JSON.stringify([v.range, v.max, v.min, v.fine, v.title, v.strip]);
      n++;
      assert.doesNotMatch(words, /undefined|NaN|null null|\[object/, e.cite + ' ' + p);
      const b = v.bar;
      if (b && !b.life) {
        if (b.lo !== undefined)
          assert.ok(b.lo <= b.hi && b.hi <= b.max + 0.01, `${e.cite} ${e.desc} PRS ${p} ${JSON.stringify(b)}`);
        for (const k of ['mit', 'agg', 'floor'])
          if (b[k] != null) assert.ok(b[k] >= 0 && b[k] <= b.max + 0.01, k + ' ' + e.cite);
        if (b.kind === 'confinement' && b.agg != null) assert.ok(b.agg > b.hi);
      }
    }
  assert.equal(n, part.length * 6);
  assert.equal(list.length, 2761);
});
