import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { server } from '../tools/server.mjs';
const P = JSON.parse(fs.readFileSync('src/engine/PROVENANCE.json'));
const M = await server.ssrLoadModule('/src/app/model.js'),
  { rules, boards } = await server.ssrLoadModule('/src/app/data.js'),
  { AREAS, SUBJECTS, STATUS, RANK, areaOf } = await server.ssrLoadModule('/src/app/areas.js');
const done = () => server.close();
const list = M.getIndex().list.filter(e => !e.removed),
  mk = (id, facts) => ({ uid: 't', spec: { offense: id }, facts: M.blankFactsOf(facts), own: null });
const byCite = (cite, desc = /./) => list.find(e => e.cite.includes(cite) && desc.test(e.desc)).id;

export {
  test,
  assert,
  fs,
  crypto,
  server,
  P,
  M,
  rules,
  boards,
  AREAS,
  SUBJECTS,
  STATUS,
  RANK,
  areaOf,
  list,
  mk,
  byCite,
  done,
};
