/* Which count a line of a paper stands for, where the offense alone does not say it. Two counts of the same offense look alike on every paper. What tells them apart is the act and the person it names, the number that a paper gives the count, also after the numbers were changed, and the day (printed.mjs).
   Nothing here decides for a person. It puts the lines that belong together side by side, keeps those apart that speak of two counts, and says where a paper leaves it open. */

/* These papers give a charge its first number. An information can give it another one. */
export const FIRST = [
    'complaint',
    'private_complaint',
    'mdj_docket',
    'notice',
    'summons',
    'warrant',
    'charge_attachment',
    'bail_bond',
  ],
  kind = r => String(r.group || '').split(':')[0],
  dayOf = v => {
    const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(String(v ?? '').trim());
    return m ? `${+m[1]}/${+m[2]}/${m[3].slice(-2)}` : '';
  },
  meet = (a, b) => a.some(v => b.includes(v)),
  join = l => [...new Set(l.flat())],
  /* Two words that differ in one letter, as a scan can make two of one: one letter changed, added or left out. */
  close = (a, b) => {
    if (a.length > b.length) [a, b] = [b, a];
    if (b.length - a.length > 1 || a.length < 5) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return a.slice(b.length === a.length ? i + 1 : i) === b.slice(i + 1);
  },
  NONE = {
    numbers: [],
    first: [],
    day: null,
    words: [],
    own: [],
    names: [],
    given: {},
    outcome: null,
  };

/* facts: what the pages print around each row (printed.mjs, factsOf). one(g, h): whether two papers are of one case. units(r): the quantity of a row.
   → { of(p, r, rivals): { act, label, day }, each 1 (it speaks for one count), -1 (against it) or 0 (it says nothing), and act 0.5 where only the initials of a person fit, apart(e): two of them speak against it and none for it, facts(r) } */
export function evidenceIn(charges, facts, one, units, like = () => true, maybe = like) {
  const fact = r => facts.rows[r.id] || NONE,
    note = r => facts.notes[r.evidence?.page],
    /* A row with the quantity 2 and one number: the papers after it count on from there, so their numbers are others. */
    shifted = new Set(
      charges.filter(r => fact(r).numbers.length && units(r) > fact(r).numbers.length).map(r => r.group),
    ),
    cache = new Map(),
    /* Papers whose own acts showed that their numbers are others than before. */
    turned = new Set(),
    /* A later paper that counts from 1 without a gap and has fewer counts of an offense than the papers before it may have moved up the rest. And a number that stood for another offense before was moved. */
    closed = r => {
      const key = 'c:' + r.group;
      if (!cache.has(key)) {
        const mine = charges.filter(q => q.group === r.group && fact(q).numbers.length),
          /* An amended information follows the first one in the same way. */
          at = g => charges.findIndex(q => q.group === g),
          before = charges.filter(
            q =>
              (FIRST.includes(kind(q)) || (kind(q) === kind(r) && at(q.group) < at(r.group))) &&
              fact(q).numbers.length &&
              one(q.group, r.group),
          ),
          nums = join(mine.map(q => fact(q).numbers)).map(Number),
          top = l => Math.max(0, ...join(l.map(q => fact(q).numbers)).map(Number)),
          full = nums.length > 0 && Math.max(...nums) === nums.length,
          /* A page that is in the file twice gives its counts once. */
          size = (l, q) =>
            l
              .filter(
                (o, i) => like(o, q) && !l.slice(0, i).some(p => like(p, o) && meet(fact(p).numbers, fact(o).numbers)),
              )
              .reduce((n, o) => n + units(o), 0),
          first = [...new Set(before.map(q => q.group))].map(g => before.filter(q => q.group === g));
        cache.set(
          key,
          (full && mine.some(q => first.some(l => size(l, q) > size(mine, q)))) ||
            mine.some(q => {
              const old = before.filter(o => FIRST.includes(kind(o))),
                at = (old.length ? old : before).filter(o => meet(fact(o).numbers, fact(q).numbers));
              if (!at.length || at.some(o => like(o, q)) || !before.some(o => like(o, q))) return false;
              /* A subsection that was misread or changed looks like this too. The later paper then has one more of these counts than before. */
              return !at.some(o => maybe(o, q)) || first.every(l => size(l, q) >= size(mine, q));
            }),
        );
      }
      return cache.get(key);
    },
    changesIn = group => {
      if (!cache.has(group)) {
        const l = charges.filter(r => one(r.group, group)),
          said = new Set(
            l
              .map(r => note(r))
              .filter(n => n?.moved.length)
              .map(n => JSON.stringify(n.moved)),
          );
        cache.set(group, {
          any:
            said.size > 0 ||
            l.some(r => turned.has(r.group)) ||
            l.some(
              r =>
                note(r)?.before ||
                note(r)?.unclear ||
                (fact(r).first.length && fact(r).numbers.length && !meet(fact(r).first, fact(r).numbers)),
            ),
          several: said.size > 1,
        });
      }
      return cache.get(group);
    },
    /* The first number of the count that a row stands for. [] where the paper leaves it open. */
    numberOf = r => {
      const f = fact(r),
        n = note(r);
      if (!f.numbers.length && !f.first.length) return [];
      if (FIRST.includes(kind(r))) return shifted.has(r.group) ? [] : f.numbers;
      if (f.first.length) return f.first;
      if (n?.before) return f.numbers;
      const { any, several } = changesIn(r.group);
      if (n?.moved.length) {
        if (several) return [];
        const old = f.numbers.map(
          k => n.moved.find(([, b]) => b === k)?.[0] ?? (n.moved.some(([a]) => a === k) ? null : k),
        );
        return old.includes(null) ? [] : old;
      }
      return any || closed(r) ? [] : f.numbers;
    };
  /* What is known of a charge from the rows in which it was found so far. The same list of rows gives the same answer, so it is worked out once. */
  const known = new WeakMap(),
    about = l => {
      if (!known.has(l))
        known.set(l, {
          words: new Set(l.flatMap(q => fact(q).words)),
          /* As the paper that lists the charge names the offense. Another paper shortens the words in its own way. */
          own: new Set((l[0] && fact(l[0]).own) || []),
          group: l[0]?.group,
          list: l,
          names: new Set(l.flatMap(q => fact(q).names)),
          rows: l.map(q => new Set(fact(q).words)),
          like: { words: new Map(), own: new Map() },
          days: l.map(q => dayOf(fact(q).day)).filter(Boolean),
        });
      return known.get(l);
    },
    /* The same of one row. */
    single = new Map(),
    only = q => single.get(q) || (single.set(q, about([q])), single.get(q)),
    /* Whether a charge has this word. The letters of a name count one by one. */
    has = (o, key, w) => {
      if (o[key].has(w) || !o.like[key]) return o[key].has(w);
      if (!o.like[key].has(w))
        o.like[key].set(
          w,
          [...o[key]].some(v => close(v, w)),
        );
      return o.like[key].get(w);
    },
    /* The number that a line of its own gives the charge goes before one that a line gives to several. */
    numbersOn = l => {
      const all = l.map(numberOf).filter(n => n.length),
        single = all.filter(n => n.length === 1);
      return single.length ? single : all;
    };
  const added = r => {
    const n = FIRST.includes(kind(r)) || fact(r).first.length ? [] : numberOf(r),
      before = charges.filter(q => FIRST.includes(kind(q)) && fact(q).numbers.length && one(q.group, r.group));
    return n.length > 0 && before.length > 0 && !before.some(q => shifted.has(q.group) || meet(fact(q).numbers, n));
  };
  /* The letters of the given names that some lines have beside a surname. plain: only where the words cannot be anything else. */
  const lettersOf = (l, w, plain) =>
      l.flatMap(q => ((g = fact(q).given?.[w]) => (g && !(plain && g.begins) ? g.letters : []))()),
    /* Whether two names can be of one person: “Avery Doe” is “A.D.” on another paper, and “C.D.” is somebody else. */
    sameName = (l, v, m, w) =>
      [
        [v, w, m],
        [w, v, l],
      ].some(
        ([i, n, rows]) =>
          /^[a-z](\.[a-z])+$/.test(i) &&
          /^[a-z]{2,}$/.test(n) &&
          i.at(-1) === n[0] &&
          lettersOf(rows, n).includes(i[0]),
      ),
    /* One surname and two given names: another child of the family. */
    kin = (p, r) =>
      fact(r).names.some(w => {
        const [a, b] = [lettersOf(p, w, true), lettersOf([r], w, true)];
        return a.length > 0 && b.length > 0 && !meet(a, b);
      });
  /* A paper that prints one day for all of its charges, two at least, can mean the day of the arrest or the last one of several. Only where each line that has a like charge on another paper has the number of one: one more count can come with a day of its own. Where a count was withdrawn the numbers are compared as they are printed. */
  const oneDay = r => {
    const key = 'd:' + r.group;
    if (!cache.has(key)) {
      const l = charges.filter(q => q.group === r.group),
        at = charges.indexOf(l[0]),
        old = charges.filter(
          (q, i) => q.group !== r.group && (i < at || FIRST.includes(kind(q))) && one(q.group, r.group),
        ),
        d = dayOf(fact(l[0]).day),
        no = q => (n => (n.length ? n : fact(q).numbers))(numberOf(q));
      cache.set(
        key,
        l.length > 1 &&
          !!d &&
          l.every(q => {
            const same = old.filter(o => like(o, q));
            return dayOf(fact(q).day) === d && (!same.length || same.some(o => meet(no(o), no(q))));
          }),
      );
    }
    return cache.get(key);
  };
  /* p: the rows in which a charge was found so far. rivals: those of the other charges that the row could stand for. doubt: rows of this charge that tell of something else and still wait for a person. Their day is asked only where no other row has one. */
  function of(p, r, rivals = [], doubt = []) {
    const f = fact(r),
      mine = about(p),
      own = f.own || [],
      d = dayOf(f.day),
      n = numberOf(r),
      /* The number that a charge has on the papers so far: 1 the same, -1 another one, 0 where one of the two has none. */
      numberAt = l => (k => (!k.length ? 0 : k.some(v => meet(v, n)) ? 1 : -1))(n.length ? numbersOn(l) : []),
      /* Whether this line can name the same person as those rows: “D.M.” for Drew Moe. Initials say nothing where the day is another one and the number does not speak for it. */
      names = (o, w) =>
        o.names.has(w) ||
        ([...o.names].some(v => sameName(o.list, v, [r], w)) &&
          !(d && o.days.length && !o.days.includes(d) && numberAt(o.list) <= 0));
    let act = 0;
    if (f.names.length || ((f.words.length || own.length) && (rivals.length || f.words.length > 2))) {
      const others = rivals.map(about),
        all = [mine, ...others],
        /* How many of these are on this charge alone, and on another one alone at the most. The name of the offense is compared with that of the other paper only. */
        lead = (...some) => {
          const n = new Map(),
            keys = some.filter(k => k !== 'own' || all.every(o => o.group === mine.group));
          for (const [w, key] of keys.flatMap(k => (f[k] || []).map(w => [w, k]))) {
            let owner = null,
              several = false;
            for (const o of all)
              if (key === 'names' ? names(o, w) : has(o, key, w)) {
                if (owner) {
                  several = true;
                  break;
                }
                owner = o;
              }
            /* “Assault” beside “Simple Assault” only says less. A name tells the counts apart where the others name something else. */
            const other = o => key !== 'own' || [...o.own].some(v => !own.some(u => u === v || close(u, v)));
            if (owner && !several && all.every(o => o === owner || other(o))) n.set(owner, (n.get(owner) || 0) + 1);
          }
          return [n.get(mine) || 0, Math.max(0, ...[...n].filter(([o]) => o !== mine).map(([, k]) => k))];
        },
        /* The very same words, on one row of this charge and on none of another. */
        very = o => o.rows.some(q => q.size === f.words.length && f.words.every(w => q.has(w))),
        shares = f.names.some(w => names(mine, w)),
        /* Where a paper gives no words for one of the charges, a few words in common with another say nothing: two thefts from one shop are told in much the same way. Most of them do. */
        silent = all.some(o => !o.words.size),
        near = o => f.words.length > 2 && f.words.filter(w => has(o, 'words', w)).length >= f.words.length * 0.75,
        lean = () => {
          const [my, best] = silent ? lead('own') : lead('words', 'own');
          return Math.sign(my - best) || +(silent && near(mine) && !others.some(near));
        };
      if (f.words.length > 2 && very(mine) && !others.some(very)) act = 1;
      else if (f.names.length && mine.names.size) {
        const [my, best] = lead('names');
        act = !shares ? -1 : my !== best ? Math.sign(my - best) : my ? 0 : lean();
        /* Initials that fit say more than the number, and less than the name: “A.D.” beside “Avery Doe” on one paper is somebody else. */
        if (act > 0 && !f.names.some(w => mine.names.has(w))) act = 0.5;
      } else if (others.length) act = lean();
    }
    const unsure = mine.days.length ? [] : about(doubt).days,
      day = !d
        ? 0
        : mine.days.length
        ? mine.days.includes(d)
          ? 1
          : -1
        : unsure.length && !unsure.includes(d)
        ? -1
        : 0,
      /* The two tell of the act, and in other words. Three words out of four, because two papers can both say “possess” or “shop”. */
      told = f.words.length > 2 && mine.words.size > 2,
      unlike =
        told && f.words.filter(w => has(mine, 'words', w)).length * 4 < Math.min(f.words.length, mine.words.size);
    /* Another act, under a number that no paper before had, on a paper that kept its numbers: one more count. */
    if (!act && unlike && !f.words.some(w => mine.words.has(w)) && added(r)) act = -1;
    const label = numberAt(p);
    /* The line names somebody of another charge, and nobody of this one. A name that is new to the case says less: it can be that of the defendant, or the victim's in another form. */
    const other =
      act < 0 &&
      mine.names.size > 0 &&
      f.names.some(w => charges.some(q => FIRST.includes(kind(q)) && one(q.group, r.group) && names(only(q), w))) &&
      !f.names.some(w => names(mine, w));
    /* Another act or another person, or another day where the words do not say that the act is the same. Nothing but the number or the offense makes it that count. An information that tells the act in the words of the statute, with the last day of several, looks the same as a new count under an old number. So it stays a repeat, and a person looks at it. Not where the number and the day agree and the names are only written in another way, or a few of the words lean to another count. */
    const named = f.names.length > 0 && mine.names.size > 0,
      /* Only the initials fit. They can be those of somebody else, so the number and the day may not speak against it. */
      initials = named && !f.names.some(w => mine.names.has(w)) && f.names.some(w => names(mine, w)),
      agree = label > 0 && !(named && !f.names.some(w => names(mine, w))) && day > 0 && !unlike,
      strange =
        kin(p, r) ||
        /* The same person under another number and on another day can be one more count. */
        (label < 0 && day < 0) ||
        (initials && (label < 0 || day < 0 || !f.names.every(w => names(mine, w)))) ||
        (act < 0 && !agree) ||
        (act <= 0 && day < 0 && (unlike || (!told && !oneDay(r))));
    return { act, label, day, other, strange };
  }
  /* The acts of a paper say that its numbers are others than before. */
  const turn = r => {
    if (FIRST.includes(kind(r)) || turned.has(r.group)) return false;
    turned.add(r.group);
    cache.clear();
    return true;
  };
  return { of, fact, numberOf, turn };
}
/* Two things speak against it, and neither the act nor the number for it. One alone is not enough: a number can be misread, and two papers can give a day or an act in different ways. The number alone does not hold against another act on another day: a new count can take the number of one that was withdrawn. */
export const apart = e =>
  e.other || (e.act < 0 && e.day < 0) || (e.act <= 0 && e.label <= 0 && (e.act < 0) + (e.label < 0) + (e.day < 0) >= 2);
/* The act or the number says which one it is. */
export const known = e => e.act > 0 || e.label > 0;
/* o speaks as much for another charge, or the day on both papers names that one and not this one, and no act settles it. */
export const doubted = (e, o) => !order(e, o) || (e.act <= 0 && e.day < 0 && o.day > 0);
/* o fits as well as e, or better. A day that only one of the two has says nothing about the other. */
export const rival = (e, o) => order(e, o) >= 0 || (e.day > 0 && !o.day && order({ ...e, day: 0 }, o) >= 0);
/* The one that more speaks for comes first. */
export const order = (a, b) => b.act - a.act || b.label - a.label || b.day - a.day;
