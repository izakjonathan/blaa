'use client';

import { useEffect, useRef, useState } from 'react';
import { ContentImage, ContentLink, useContent } from './Content';
import { imageValue, safeLink, textValue } from '../lib/content-schema';
import {
  buildCalendarEvents, calendarDay, calendarMonth, calendarOptions, calendarToday,
  emptyCalendarFilters, filterCalendar, type CalendarEntry, type CalendarEvent,
} from '../lib/event-calendar';
import styles from './event-calendar.module.css';

function EventPoster({ field }: { field: string }) {
  const [unavailable, setUnavailable] = useState(false);
  return (
    <figure className={styles.calendarImage}>
      {unavailable
        ? <span className={styles.calendarImageFallback} aria-hidden="true">Blågårds Apotek</span>
        : <ContentImage field={field} loading="lazy"
          sizes="(max-width: 639px) 170vw, (max-width: 999px) 90vw, (max-width: 1500px) 58vw, 840px"
          onError={() => setUnavailable(true)}/>}
    </figure>
  );
}

function EventCard({ event }: { event: CalendarEvent }) {
  const hasLink = event.href && safeLink(event.href);
  const field = event.id + '.image';
  const poster = imageValue(useContent(), field);
  return (
    <li className={styles.calendarCard}>
      <article className={styles.calendarTile}>
        <EventPoster key={poster.src} field={field}/>
        <div className={styles.calendarMeta}>
          {event.date
            ? <time dateTime={event.date}>{calendarDay(event.date)}</time>
            : <span>{event.kind === 'recurring' ? 'Fast program' : 'Dato følger'}</span>}
          <span>{event.category}</span>
        </div>
        <div className={styles.calendarCardCopy}>
          <div>
            <h4>{hasLink
              ? <ContentLink className={styles.calendarEventLink} field={event.id + '.link'}
                  aria-label={`Se event: ${event.title}`}>{event.title}</ContentLink>
              : event.title}</h4>
            {event.detail && !(event.kind === 'undated' && /^dato følger\.?$/i.test(event.detail))
              && <p>{event.detail}</p>}
          </div>
          {hasLink && <svg className={styles.calendarEventArrow} aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <path d="M4 20 20 4M8 4h12v12" stroke="currentColor" strokeWidth="1.5"/>
          </svg>}
        </div>
      </article>
    </li>
  );
}

function EventGrid({ events }: { events: CalendarEvent[] }) {
  return <ul className={styles.calendarGrid}>{events.map(event => <EventCard key={event.id} event={event}/>)}</ul>;
}

type FilterKind = 'category' | 'month';
const filterLabels = { category: 'Kategori', month: 'Måned' } as const;

function FilterMenu({ kind, options, selected, expanded, onToggle, onChange }: {
  kind: FilterKind;
  options: string[];
  selected: string[];
  expanded: boolean;
  onToggle: () => void;
  onChange: (selection: string[]) => void;
}) {
  const label = filterLabels[kind];
  return <div className={styles.calendarFilterCell} data-filter={kind}>
    <button id={`calendar-filter-${kind}`} type="button" className={styles.calendarFilterButton}
      aria-expanded={expanded} aria-controls={`calendar-options-${kind}`} onClick={onToggle}>
      <span>{label}{selected.length ? ` (${selected.length})` : ''}</span>
      <svg aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="m3 6 5 5 5-5" stroke="currentColor" strokeWidth="1.5"/></svg>
    </button>
    <div id={`calendar-options-${kind}`} className={styles.calendarFilterMenu} hidden={!expanded}>
      <fieldset aria-label={label}>
        <label>
          <input type="checkbox" checked={!selected.length} disabled={!selected.length} onChange={() => onChange([])}/>
          <span>{kind === 'category' ? 'Alle kategorier' : 'Alle måneder'}</span>
        </label>
        {options.map(option => <label key={option}>
          <input type="checkbox" checked={selected.includes(option)} onChange={(event) => onChange(event.target.checked
            ? [...selected, option] : selected.filter(value => value !== option))}/>
          <span>{kind === 'month' ? calendarMonth(option) : option}</span>
        </label>)}
      </fieldset>
    </div>
  </div>;
}

export default function EventCalendar({ entries, initialToday }: { entries: CalendarEntry[]; initialToday: string }) {
  const content = useContent();
  const [filters, setFilters] = useState(emptyCalendarFilters);
  const [expanded, setExpanded] = useState<FilterKind | null>(null);
  const filterBar = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!expanded) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !filterBar.current?.contains(event.target)) setExpanded(null);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [expanded]);

  const [today, setToday] = useState(initialToday);
  useEffect(() => {
    const update = () => setToday(calendarToday());
    update();
    const timer = window.setInterval(update, 60_000);
    window.addEventListener('pageshow', update);
    return () => { window.clearInterval(timer); window.removeEventListener('pageshow', update); };
  }, []);

  const events = buildCalendarEvents(entries, id => textValue(content, id));
  const options = calendarOptions(events);
  const filtered = Boolean(filters.search.trim() || filters.category.length || filters.month.length);
  const { upcoming, recurring, undated, past, total } = filterCalendar(events, filters, today);

  return (
    <section id="kalender" className={styles.calendarSection} aria-labelledby="calendar-title">
      <div className={styles.calendarInner}>
        <h2 id="calendar-title">Kalender</h2>
        <search ref={filterBar} className={styles.calendarFilters} aria-label="Find arrangementer"
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || !expanded) return;
            event.preventDefault();
            setExpanded(null);
            document.getElementById(`calendar-filter-${expanded}`)?.focus();
          }}
          onBlur={(event) => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setExpanded(null);
          }}>
          <label className={styles.calendarSearch}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
              <circle cx="10.5" cy="10.5" r="6" stroke="currentColor" strokeWidth="1.5"/>
              <path d="m15 15 5 5" stroke="currentColor" strokeWidth="1.5"/>
            </svg>
            <input aria-label="Søg" type="search" value={filters.search} placeholder="Søg…" maxLength={256}
              onFocus={() => setExpanded(null)} onChange={event => setFilters({ ...filters, search: event.target.value })}/>
          </label>
          <FilterMenu kind="category" options={options.categories} selected={filters.category}
            expanded={expanded === 'category'} onToggle={() => setExpanded(expanded === 'category' ? null : 'category')}
            onChange={category => setFilters({ ...filters, category })}/>
          <FilterMenu kind="month" options={options.months} selected={filters.month}
            expanded={expanded === 'month'} onToggle={() => setExpanded(expanded === 'month' ? null : 'month')}
            onChange={month => setFilters({ ...filters, month })}/>
        </search>

        <div className={styles.calendarResults} data-filtered={filtered}>
          <p role="status">{total} {total === 1 ? 'arrangement' : 'arrangementer'}{filtered ? ' fundet' : ' i program og arkiv'}</p>
          {filtered && <button type="button" className={styles.calendarReset} onClick={() => setFilters(emptyCalendarFilters)}>Nulstil filtre</button>}
        </div>

        {!total && <p className={styles.calendarEmpty}>{filtered ? 'Ingen arrangementer matcher. Prøv en anden søgning eller nulstil filtrene.' : 'Der er endnu ingen arrangementer i kalenderen.'}</p>}

        {!!upcoming.length && <section className={styles.calendarGroup} aria-label="Kommende arrangementer">
          <h3>Kommende</h3><EventGrid events={upcoming}/>
        </section>}
        {!!recurring.length && <section className={styles.calendarGroup} aria-label="Fast program">
          <h3>Fast program</h3><EventGrid events={recurring}/>
        </section>}
        {!!undated.length && <section className={styles.calendarGroup} aria-label="Dato følger">
          <h3>Dato følger</h3><EventGrid events={undated}/>
        </section>}
        {!filtered && !upcoming.length && total > 0 && <p className={styles.calendarNote}>Nye datoer bliver lagt her, når programmet er klar.</p>}
        {!!past.length && (filtered
          ? <section className={styles.calendarGroup} aria-label="Tidligere arrangementer">
            <h3>Tidligere arrangementer</h3><EventGrid events={past}/>
          </section>
          : <details className={styles.calendarArchive}>
            <summary><span>Tidligere arrangementer</span><span>{past.length}</span></summary>
            <EventGrid events={past}/>
          </details>)}
      </div>
    </section>
  );
}
