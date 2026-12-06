// パラメータセット: spec（仕様書どおり＋補った値）と修正案
'use strict';
import { SPEC_PARAMS } from './engine.js';

const SETS = {
  spec: {},
};

export function defineParams(name, over) { SETS[name] = over; }
export function getParams(name) {
  const over = SETS[name];
  if (!over) throw new Error('unknown params ' + name);
  const P = JSON.parse(JSON.stringify(SPEC_PARAMS));
  deepAssign(P, over);
  P.name = name;
  return P;
}
function deepAssign(t, s) {
  for (const [k, v] of Object.entries(s)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && t[k] && typeof t[k] === 'object' && !Array.isArray(t[k])) deepAssign(t[k], v);
    else t[k] = v;
  }
}
