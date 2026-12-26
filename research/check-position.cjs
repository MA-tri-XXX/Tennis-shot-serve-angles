const assert = require('node:assert/strict');

function checkPosition(p, count, hasCore, searchDepth = false) {
  if (!count) return assert.equal(p, null);
  assert.ok(p && Number.isFinite(p.y));
  if (p.status === 'unresolved') {
    assert.equal(p.reason, 'no-contact-window');
    assert.equal(p.x, null);
    return;
  }
  assert.equal(p.status, 'conditional');
  assert.equal(p.certified, false);
  assert.equal(p.hasCore, hasCore);
  assert.equal(p.threats, count);
  assert.equal(p.searchDepth, searchDepth);
  assert.deepEqual(p.searchRegion, searchDepth ? {minX:-9,maxX:9,minY:2,maxY:16} : null);
  const w = p.extremeWeight;
  assert.ok(Number.isFinite(w) && w >= 0 && w <= 1);
  for (const s of [p, p.fixedDepth]) {
    assert.ok([s.x,s.y,s.outer,s.value].every(Number.isFinite));
    assert.ok(Math.abs(s.x) <= 9.000001 && s.y >= .5 && s.y <= 20);
    if (hasCore) assert.ok(Number.isFinite(s.inner) && s.inner >= s.outer);
    else assert.equal(s.inner, null);
    assert.equal(s.value, hasCore ? (1-w)*s.inner+w*s.outer : s.outer);
  }
  if (searchDepth) assert.ok(p.y >= 2 && p.y <= 16 && p.value >= p.fixedDepth.value - 1e-9);
  else for (const key of Object.keys(p.fixedDepth)) assert.equal(p[key], p.fixedDepth[key]);
}
module.exports = checkPosition;
