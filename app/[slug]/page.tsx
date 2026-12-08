import { notFound, permanentRedirect } from 'next/navigation';
import type { Metadata } from 'next';
import Heading from '../Heading';
import { Copy, ContentImage, ContentLink } from '../Content';
import pages from '../../lib/venue-pages.json';
import { readPublished } from '../../lib/content-db';
import { textValue } from '../../lib/content-schema';
import EventCalendar from '../EventCalendar';
import { calendarToday, type CalendarEntry } from '../../lib/event-calendar';
import calendarStyles from '../event-calendar.module.css';

type VenuePage = {label:string;copy:string[];events?:CalendarEntry[];photos?:string[]};
const records:Record<string,VenuePage> = pages;
export function generateStaticParams() { return Object.keys(records).map(slug=>({slug})); }
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata> {
 const {slug}=await params;
 const document=await readPublished();
 const description=textValue(document,`${slug}.intro`).replace(/\*+/g,'').replace(/\s+/g,' ').trim();
 return {title:records[slug] ? `${records[slug].label} · Blågårds Apotek` : 'Blågårds Apotek',...(description?{description}: {})};
}
export default async function VenuePage({params}:{params:Promise<{slug:string}>}) {
 const {slug}=await params;
 if(slug==='1671-2') permanentRedirect('/spil-hos-os');
 const page=records[slug]; if(!page) notFound();
 const concerts=slug==='events';
 return <main id="main" className="experience venue-page">
  <section className={`scene venue-hero${concerts ? " " + calendarStyles.calendarHero : ""}`}>
   <ContentImage field={`${slug}.hero`} className="scene-photo" loading="eager" fetchPriority="high" sizes="100vw"/>
   <div className="scene-shade"/>
   <div className="scene-content"><Heading as="h1" data-reveal><Copy field={`${slug}.title`}/></Heading><p><Copy field={`${slug}.intro`}/></p><a href={concerts ? "#kalender" : "#content"} className="pill">{concerts ? "Se kalender" : <>Læs mere <span aria-hidden="true">↓</span></>}</a></div>
  </section>
  <div id="content">
   {page.copy.length>0 && <section className="venue-prose gold-section">{page.copy.map((id,index)=><p key={id} data-reveal className={index===0?'venue-lead':undefined}><Copy field={id}/></p>)}
    {slug==='spil-hos-os' && <div className="venue-actions"><a className="pill" href="mailto:booker@kroteket.dk">Booking</a><a className="pill" href="mailto:benjaminaggerbeck@gmail.com">Singer-songwriter</a></div>}
    {slug==='kunst' && <a className="pill" href="mailto:kunst@kroteket.dk">Send din portefølje</a>}
   </section>}
   {concerts && <EventCalendar entries={page.events ?? []} initialToday={calendarToday()}/>}
   {slug==='galleri' && <section className="venue-gallery" aria-label="Billeder fra Blågårds Apotek">{page.photos?.map(id=><figure key={id} data-reveal><ContentImage field={id} loading="lazy" sizes="(max-width:600px) 100vw, 50vw"/></figure>)}</section>}
   {slug==='kunst' && <section className="brand-world"><div className="world-heading"><Heading as="h2" data-reveal>Månedens udstilling</Heading></div><figure className="venue-exhibition"><ContentImage field="kunst.exhibition" loading="lazy" sizes="(max-width:600px) 100vw, 70vw"/></figure></section>}
   {slug==='kontakt' && <section className="venue-prose gold-section"><Heading as="h2" data-reveal>Skriv til os.</Heading><div className="venue-contacts">{['general','press','booking','art'].map(id=><div key={id}><h3><Copy field={`kontakt.${id}.label`}/></h3><ContentLink field={`kontakt.${id}.link`}><Copy field={`kontakt.${id}.email`}/></ContentLink></div>)}</div><p><Copy field="shared.address"/></p><p><Copy field="shared.hours"/></p><ContentLink field="shared.phoneLink" className="pill"><Copy field="shared.phone"/></ContentLink><ContentLink field="kontakt.map" className="pill">Find vej</ContentLink></section>}
  </div>
 </main>;
}
