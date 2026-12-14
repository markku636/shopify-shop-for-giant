/* Shared, dependency-free configurator logic.
 * Runs unchanged in the browser (window.GiantLogic) and in Node (require).
 * The API re-validates builds with the exact same rules as the client.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GiantLogic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function optionAvailable(option, frame) {
    if (!option) return true;
    const requires = option.requires || [];
    if (!requires.length) return true;
    return !frame || requires.includes(frame.code);
  }

  function lockedReason(group, frame, rules = []) {
    if (!frame) return null;
    const rule = rules.find(r => r.when === `frame:${frame.code}` && r.rejectGroups && r.rejectGroups.includes(group.code));
    return rule ? (rule.reason || 'Fixed specification') : null;
  }

  function selectedList(value) {
    if (Array.isArray(value)) return value;
    return value ? [value] : [];
  }

  /* Non-mutating: returns a selections object that satisfies the current frame. */
  function sanitize(selections, groups, rules = []) {
    const frame = selections.frame || null;
    const next = {};
    groups.forEach(g => {
      if (lockedReason(g, frame, rules)) { next[g.code] = g.multiple ? [] : null; return; }
      if (g.multiple) {
        next[g.code] = selectedList(selections[g.code]).filter(o => optionAvailable(o, frame));
      } else {
        const cur = selections[g.code];
        next[g.code] = cur && optionAvailable(cur, frame)
          ? cur
          : (g.required ? g.options.find(o => optionAvailable(o, frame) && o.is_active !== false) || null : null);
      }
    });
    return next;
  }

  function selectedFlat(selections, groups) {
    return groups.flatMap(g => selectedList(selections[g.code]));
  }

  function compute(selections, groups, rules = []) {
    const frame = selections.frame || null;
    const baseCents = frame ? frame.priceCents || 0 : 0;
    const extras = selectedFlat(selections, groups).filter(o => o !== frame);
    const extrasCents = extras.reduce((n, o) => n + (o.priceCents || 0), 0);
    const weightG = selectedFlat(selections, groups).reduce((n, o) => n + (o.weightG || 0), 0);
    const missing = groups.filter(g =>
      g.required && !lockedReason(g, frame, rules) && selectedList(selections[g.code]).length === 0
    );
    return { baseCents, extrasCents, totalCents: baseCents + extrasCents, weightG, missing };
  }

  function buildCode(selections, groups) {
    const codes = ['frame', 'size', 'color', 'groupset', 'wheelset'];
    return ['GB', ...codes.map(code => {
      const v = selections[code];
      const first = Array.isArray(v) ? v[0] : v;
      return (first && first.code ? first.code : 'XX');
    })].join('-').toUpperCase();
  }

  /* Resolve a {groupCode: code | [codes]} payload into option objects. */
  function resolve(payload, groups) {
    const selections = {};
    groups.forEach(g => {
      const raw = payload ? payload[g.code] : undefined;
      if (g.multiple) {
        const codes = Array.isArray(raw) ? raw : (raw ? [raw] : []);
        selections[g.code] = codes.map(c => g.options.find(o => o.code === c)).filter(Boolean);
      } else {
        selections[g.code] = g.options.find(o => o.code === raw) || null;
      }
    });
    return selections;
  }

  function payloadOf(selections, groups) {
    return Object.fromEntries(groups.map(g => [g.code, g.multiple
      ? selectedList(selections[g.code]).map(o => o.code)
      : (selections[g.code] ? selections[g.code].code : null)]));
  }

  /* Server-side guard: never trust client totals or compatibility claims. */
  function validateBuild(payload, groups, rules = []) {
    const selections = resolve(payload, groups);
    const frame = selections.frame;
    const errors = [];
    groups.forEach(g => {
      if (lockedReason(g, frame, rules)) return;
      selectedList(selections[g.code]).forEach(o => {
        if (!optionAvailable(o, frame)) errors.push(`${g.code}:${o.code} is not compatible with frame ${frame ? frame.code : 'none'}`);
      });
      if (g.required && selectedList(selections[g.code]).length === 0) errors.push(`${g.code} is required`);
      if (!g.multiple && selectedList(selections[g.code]).length > 1) errors.push(`${g.code} accepts one option`);
      if (g.multiple && selectedList(selections[g.code]).length > g.max_selections) errors.push(`${g.code} exceeds max_selections`);
    });
    const totals = compute(selections, groups, rules);
    return { valid: errors.length === 0, errors, selections, totals, code: buildCode(selections, groups) };
  }

  return {
    optionAvailable, lockedReason, selectedList, sanitize, selectedFlat,
    compute, buildCode, resolve, payloadOf, validateBuild
  };
});
