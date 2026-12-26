import test from 'node:test';
import assert from 'node:assert/strict';
import { dashboardSummary } from '../src/utils/dashboardSummary.js';

test('counts only the requested event kinds and saved study sessions', () => {
  assert.deepEqual(dashboardSummary({ items: [{ tool: 'schedule' }, { tool: 'calendar' }, { tool: 'schedule' }, { tool: 'library' }] },
    { blocks: [{}, {}] }, [{ score: 60, target: 70 }, { score: 80, target: 70 }]),
  { classes: 2, exams: 1, sessions: 2, review: 1 });
});
test('missing scores are unavailable rather than counted as failures', () => {
  assert.equal(dashboardSummary({}, {}, [{ score: null, target: 70 }, { score: undefined, target: 70 }, { score: '', target: 70 }]).review, null);
});
test('numeric strings work; invalid and nonfinite scores do not become evidence', () => {
  assert.equal(dashboardSummary({}, {}, [{ score: '65', target: '70' }, { score: 'NaN', target: 70 },
    { score: Infinity, target: 70 }, { score: 60, target: null }]).review, 1);
});
test('a measured score at its target does not require review', () => {
  assert.deepEqual(dashboardSummary({}, {}, [{ score: 70, target: 70 }]), { classes: 0, exams: 0, sessions: 0, review: 0 });
});
