import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCalendarEvents, calendarOptions, calendarToday, emptyCalendarFilters, filterCalendar, parseCalendarDate,
} from '../lib/event-calendar.ts';
import { emptyDocument, textValue, validateDocument } from '../lib/content-schema.ts';
import pages from '../lib/venue-pages.json' with { type: 'json' };

const all = emptyCalendarFilters;
const entries = pages.events.events;
const events = buildCalendarEvents(entries, id => textValue(emptyDocument, id));

test('calendar parses editable dates and rejects rolled-over invalid dates', () => {
  assert.deepEqual(parseCalendarDate('**2027-01-30** · 21:00 · Dørene åbner kl. 20'), {
    date: '2027-01-30', detail: '21:00 · Dørene åbner kl. 20',
  });
  assert.equal(parseCalendarDate('5.2.2028 · 20:00').date, '2028-02-05');
  assert.equal(parseCalendarDate('2026-02-29 · 21:00').date, '');
  assert.equal(parseCalendarDate('Dato følger').date, '');
  assert.equal(calendarToday(new Date('2027-04-30T22:30:00Z')), '2027-05-01');
});

test('calendar preserves recurring shows and keeps dated past events searchable without publishing TBA slots', () => {
  const view = filterCalendar(events, all, '2026-12-08');
  assert.equal(view.total, 18);
  assert.equal(view.recurring.length, 3);
  assert.equal(view.past.length, 15);
  assert.equal(view.past[0].date, '2026-12-05');
  assert.equal(view.upcoming.length, 0);
  assert.deepEqual(calendarOptions(events).months, ['2026-09', '2026-10', '2026-11', '2026-12']);
});

test('calendar intersects query, month and category, including Danish names typed without accents', () => {
  const matches = filterCalendar(events, { search: 'soren host', category: ['Koncert'], month: ['2026-09'] }, '2026-09-26');
  assert.equal(matches.upcoming[0].title, 'Søren Høst Kvartet');
  assert.equal(matches.total, 1);
  assert.equal(filterCalendar(events, { search: 'soren host', category: ['Koncert'], month: ['2026-10'] }, '2026-09-26').total, 0);
  assert.equal(filterCalendar(events, { ...all, category: ['Jazzjam'] }, '2026-12-08').recurring.length, 1);
  assert.equal(filterCalendar(events, { ...all, category: ['Jazzjam'], month: ['2026-12'] }, '2026-12-08').total, 0);
});

test('editor category and date overrides regenerate filter options without changing existing defaults', () => {
  const draft = validateDocument({ text: { 'events.item.3.category': 'Verdensmusik', 'events.item.3.date': '2027-01-16 · 21:00' }, images: {} });
  const changed = buildCalendarEvents(entries, id => textValue(draft, id));
  const result = filterCalendar(changed, { category: ['Verdensmusik'], month: ['2027-01'], search: 'aline' }, '2026-12-08');
  assert.equal(result.upcoming[0].title, 'Brasil Night m. Aline Paes');
  assert.equal(result.upcoming[0].date, '2027-01-16');
  assert.ok(calendarOptions(changed).categories.includes('Verdensmusik'));
  assert.ok(calendarOptions(changed).months.includes('2027-01'));
  assert.equal(textValue(emptyDocument, 'events.item.3.category'), 'Koncert');
});

test('multiple categories or months are alternatives within one filter, combined across filters', () => {
  const view = filterCalendar(events, { search: '', category: ['Koncert', 'Særarrangement'], month: ['2026-09', '2026-10'] }, '2026-12-08');
  assert.equal(view.total, 10);
  assert.equal(view.past.filter(event => event.category === 'Særarrangement').length, 1);
  assert.ok(view.past.every(event => event.date.startsWith('2026-09') || event.date.startsWith('2026-10')));
});
