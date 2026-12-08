export type CalendarEntry = {
  id: string;
  section: string;
  linked: boolean;
};

export type CalendarEvent = CalendarEntry & {
  title: string;
  category: string;
  dateText: string;
  href: string;
  date: string;
  detail: string;
  kind: 'dated' | 'recurring' | 'undated';
};

export type CalendarFilters = { search: string; category: string[]; month: string[] };
export const emptyCalendarFilters: CalendarFilters = { search: '', category: [], month: [] };

const localDate = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: 'Europe/Copenhagen' });
const monthName = new Intl.DateTimeFormat('da-DK', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayName = new Intl.DateTimeFormat('da-DK', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function calendarToday(now = new Date()) { return localDate.format(now); }
export function calendarMonth(month: string) { return monthName.format(new Date(month + '-01T12:00:00Z')); }
export function calendarDay(day: string) { return dayName.format(new Date(day + 'T12:00:00Z')); }

export function defaultEventCategory(id: string) {
  switch (id) {
    case 'events.item.0': return 'Jazzjam';
    case 'events.item.1': return 'Vinyl';
    case 'events.item.2': return 'Singer-songwriter';
    case 'events.item.12': return 'Særarrangement';
    default: return 'Koncert';
  }
}

function plain(value: string) { return value.replace(/\*/g, '').trim(); }
function folded(value: string) {
  return plain(value).toLocaleLowerCase('da-DK').normalize('NFD')
    .replace(/\p{M}/gu, '').replace(/ø/g, 'o').replace(/æ/g, 'ae');
}

export function parseCalendarDate(text: string): { date: string; detail: string } {
  const clean = plain(text);
  const iso = clean.match(/^(\d{4})-(\d{2})-(\d{2})(?!\d)/);
  const danish = iso ? null : clean.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?!\d)/);
  const key = iso ? iso[0] : danish ? [danish[3], danish[2].padStart(2, '0'), danish[1].padStart(2, '0')].join('-') : '';
  if (!key) return { date: '', detail: clean };
  const time = new Date(key + 'T12:00:00Z');
  if (!Number.isFinite(time.getTime()) || time.toISOString().slice(0, 10) !== key) return { date: '', detail: clean };
  return { date: key, detail: clean.slice((iso || danish)![0].length).replace(/^\s*[·,]?\s*/, '') };
}

export function buildCalendarEvents(entries: CalendarEntry[], read: (id: string) => string): CalendarEvent[] {
  return entries.flatMap((entry) => {
    const { id } = entry;
    const title = plain(read(id + '.name'));
    if (!title || /^(?:TBA|TBD)$/i.test(title)) return [];
    const dateText = read(id + '.date');
    const { date, detail } = parseCalendarDate(dateText);
    const kind = date ? 'dated' : entry.section === 'tilbagevendende koncerter' ? 'recurring' : 'undated';
    return [{
      ...entry, title, dateText, date, detail, kind,
      category: plain(read(id + '.category')).replace(/\s+/g, ' ') || defaultEventCategory(id),
      href: entry.linked ? read(id + '.link') : '',
    }];
  });
}

export function calendarOptions(events: CalendarEvent[]) {
  return {
    categories: [...new Set(events.map(event => event.category))].sort((a, b) => a.localeCompare(b, 'da')),
    months: [...new Set(events.filter(event => event.date).map(event => event.date.slice(0, 7)))].sort(),
  };
}

export function filterCalendar(events: CalendarEvent[], filters: CalendarFilters, today: string) {
  const terms = folded(filters.search).split(/\s+/).filter(Boolean);
  const matching = events.filter(event => {
    if (filters.category.length && !filters.category.includes(event.category)) return false;
    if (filters.month.length && !filters.month.includes(event.date.slice(0, 7))) return false;
    if (!terms.length) return true;
    const haystack = folded([event.title, event.category, event.dateText, event.kind === 'dated' ? calendarDay(event.date) + ' ' + calendarMonth(event.date.slice(0, 7)) : ''].join(' '));
    return terms.every(term => haystack.includes(term));
  });
  const upcoming = matching.filter(event => event.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.detail.localeCompare(b.detail));
  const recurring = matching.filter(event => event.kind === 'recurring');
  const undated = matching.filter(event => event.kind === 'undated');
  const past = matching.filter(event => event.date && event.date < today).sort((a, b) => b.date.localeCompare(a.date) || b.detail.localeCompare(a.detail));
  return { upcoming, recurring, undated, past, total: matching.length };
}
