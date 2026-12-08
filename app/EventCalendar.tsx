'use client';

import { useEffect, useState } from 'react';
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
          sizes="(max-width: 599px) 90vw, (max-width: 899px) 44vw, (max-width: 1400px) 29vw, 390px"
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
      <article>
        <div className={styles.calendarMeta}>
          {event.date
            ? <time dateTime={event.date}>{calendarDay(event.date)}</time>
            : <span>{event.kind === 'recurring' ? 'Fast program' : 'Dato følger'}</span>}
          <span className={styles.calendarCategory}>{event.category}</span>
        </div>
        <EventPoster key={poster.src} field={field}/>
        <div className={styles.calendarCardCopy}>
          <div>
            <h4>{event.title}</h4>
            {event.detail && !(event.kind === 'undated' && /^dato følger\.?$/i.test(event.detail))
              && <p>{event.detail}</p>}
          </div>
          {hasLink && <ContentLink className={`pill ${styles.calendarEventLink}`} field={event.id + '.link'}
            aria-label={`Se event: ${event.title}`}>Se event</ContentLink>}
        </div>
      </article>
    </li>
  );
}

function EventGrid({ events }: { events: CalendarEvent[] }) {
  return <ul className={styles.calendarGrid}>{events.map(event => <EventCard key={event.id} event={event}/>)}</ul>;
}

export default function EventCalendar({ entries, initialToday }: { entries: CalendarEntry[]; initialToday: string }) {
  const document = useContent();
  const [filters, setFilters] = useState(emptyCalendarFilters);
  const [today, setToday] = useState(initialToday);
  useEffect(() => {
    const update = () => setToday(calendarToday());
    update();
    const timer = window.setInterval(update, 60_000);
    window.addEventListener('pageshow', update);
    return () => { window.clearInterval(timer); window.removeEventListener('pageshow', update); };
  }, []);

  const events = buildCalendarEvents(entries, id => textValue(document, id));
  const options = calendarOptions(events);
  const filtered = Boolean(filters.search.trim() || filters.category || filters.month);
  const { upcoming, recurring, undated, past, total } = filterCalendar(events, filters, today);

  return (
    <section id="kalender" className={styles.calendarSection} aria-labelledby="calendar-title">
      <div className={styles.calendarInner}>
        <h2 id="calendar-title">Kalender</h2>
        <search className={styles.calendarFilters} aria-label="Find arrangementer">
          <label className={styles.calendarSearch}>
            <span>Søg</span>
            <input type="search" value={filters.search} placeholder="Søg efter artist eller arrangement …"
              onChange={event => setFilters({ ...filters, search: event.target.value })}/>
          </label>
          <label>
            <span id="calendar-category-label">Kategori</span>
            <select aria-labelledby="calendar-category-label" value={filters.category} onChange={event => setFilters({ ...filters, category: event.target.value })}>
              <option value="">Alle kategorier</option>
              {options.categories.map(category => <option key={category}>{category}</option>)}
            </select>
          </label>
          <label>
            <span id="calendar-month-label">Måned</span>
            <select aria-labelledby="calendar-month-label" value={filters.month} onChange={event => setFilters({ ...filters, month: event.target.value })}>
              <option value="">Alle måneder</option>
              {options.months.map(month => <option value={month} key={month}>{calendarMonth(month)}</option>)}
            </select>
          </label>
        </search>

        <div className={styles.calendarResults}>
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
