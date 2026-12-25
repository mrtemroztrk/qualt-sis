import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSearch, searchPages } from '../src/utils/pageSearch.js';

const pages = [
  { id: 'schedule', label: 'Haftalık ders programı', originalLabel: 'Weekly schedule', group: 'Ders ve dönem işlemleri' },
  { id: 'library', label: 'Kütüphane', originalLabel: 'Library', group: 'Ders ve dönem işlemleri' },
  { id: 'announcements', label: 'Duyurular', originalLabel: 'Announcements', group: 'Genel' }
];

test('matches Turkish accents, dotted I, dotless i and English case', () => {
  assert.equal(normalizeSearch('İŞLEMLERİ ı ÇĞÖŞÜ'), 'islemleri i cgosu');
  assert.deepEqual(searchPages(pages, 'KUTUPHANE').map(p => p.id), ['library']);
  assert.deepEqual(searchPages(pages, 'HAFTALIK').map(p => p.id), ['schedule']);
});

test('both translated and original labels can be searched', () => {
  assert.equal(searchPages(pages, 'weekly')[0].id, 'schedule');
  assert.equal(searchPages(pages, 'duyuru')[0].id, 'announcements');
});

test('all query words must match across page name and group', () => {
  assert.deepEqual(searchPages(pages, '  library   donem ').map(p => p.id), ['library']);
  assert.deepEqual(searchPages(pages, 'library genel'), []);
});

test('blank query preserves navigation order and leaves its input unchanged', () => {
  const before = JSON.stringify(pages);
  assert.deepEqual(searchPages(pages, '  '), pages);
  assert.equal(JSON.stringify(pages), before);
});

test('does not fabricate pages or return pages outside the supplied role scope', () => {
  assert.deepEqual(searchPages(pages, 'User accounts'), []);
  assert.deepEqual(searchPages([], 'schedule'), []);
});
