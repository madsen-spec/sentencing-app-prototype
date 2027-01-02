/* The files that add further branches to a count (branches.mjs), in the order in which they are read. Each exports one function:
 *   make(a, row, info, { p, f, started, add, rule })
 *     a        Limits, the engine's own limits          p        a.identify(row): title, section, key, cite, desc, grade
 *     row      the count                                 f        row.facts: what was answered about it, blank where nothing was
 *     info     its ordinary result                       started  true for an attempt, a solicitation or a conspiracy
 *     add(b)   one more result that a fact would bring   rule({ family, why, cite })  a result an answer took away, with the reason */
import { deathResults, duiResults } from './dui-after.mjs';
import { make as grading } from './grading.mjs';
import { make as findings } from './findings.mjs';
import { scoreResults } from './prior.mjs';
import { gainResults, paidResults } from './fines.mjs';
import { sourceResults } from './sources.mjs';
import { refusalResults } from './refusal.mjs';

export const MAKERS = [
  grading,
  findings,
  duiResults,
  deathResults,
  refusalResults,
  scoreResults,
  gainResults,
  paidResults,
  sourceResults,
];
