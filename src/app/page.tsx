"use client";
import { PublicPhoto } from "@/components/public-photo";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, Clock3, Sparkles, Star } from "lucide-react";
import { demoServices, demoStylists } from "@/lib/demo-data";
import { filterPublicCategory, formatPublicPrice, salonHoursSummary } from "@/lib/public-catalog";

type Service = typeof demoServices[number] & { photoUrl?: string | null };
type Stylist = typeof demoStylists[number];
type Salon = { name: string; address: string; phone: string; email: string; currency: string };
const categories = ["All services", "Hair", "Skin", "Nails", "Makeup"];

export default function HomePage() {
  const [services, setServices] = useState<Service[]>(demoServices);
  const [stylists, setStylists] = useState<Stylist[]>(demoStylists);
  const [salon, setSalon] = useState<Salon | null>(null);
  const [category, setCategory] = useState("All services");
  const [teamLoading, setTeamLoading] = useState(true);
  const [teamError, setTeamError] = useState(false);
  useEffect(() => {
    fetch("/api/services").then(async (response) => {
      if (!response.ok) throw new Error("Service menu unavailable");
      const data = await response.json();
      setServices(Array.isArray(data.services) ? data.services : []);
    }).catch(() => setServices([]));
    fetch("/api/stylists").then(async (response) => {
      if (!response.ok) throw new Error("Stylist profiles unavailable");
      const data = await response.json();
      if (!Array.isArray(data.stylists)) throw new Error("Stylist profiles unavailable");
      setStylists(data.stylists);
      setTeamError(false);
    }).catch(() => { setStylists([]); setTeamError(true); }).finally(() => setTeamLoading(false));
    fetch("/api/salon").then(async (response) => {
      if (!response.ok) throw new Error("Salon details unavailable");
      const data = await response.json();
      setSalon(data.salon ?? null);
    }).catch(() => setSalon(null));
  }, []);
  const filtered = useMemo(() => filterPublicCategory(services, category), [services, category]);
  const postedHours = salonHoursSummary(stylists);
  return <>
    <section className="hero section-wrap">
      <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-line" /> YOUR NEIGHBOURHOOD SALON</div><h1>A little time<br />for <em>yourself.</em></h1><p className="hero-description">Good hair, good skin, good company. Settle in, take a breath, and let us take care of the rest.</p><div className="hero-actions"><Link className="button button-purple" href="/book">Find your appointment <ArrowUpRight size={17} /></Link><Link className="button button-quiet" href="#services">Explore services <ArrowDown size={15} /></Link></div><div className="hero-proof"><div className="avatar-stack"><span>MC</span><span>AJ</span><span>SR</span></div><div><div className="stars" role="img" aria-label="5 out of 5"><Star size={12} fill="currentColor"/><Star size={12} fill="currentColor"/><Star size={12} fill="currentColor"/><Star size={12} fill="currentColor"/><Star size={12} fill="currentColor"/></div><small>Come as you are. Leave feeling lovely.</small></div></div></div>
      <div className="hero-art" aria-label="Illustration of a quiet salon moment" role="img"><div className="art-sun" /><div className="art-plant art-plant-one"><i /><i /><i /><i /><i /></div><div className="art-arch"><div className="art-arch-inner"><div className="art-person"><div className="person-hair" /><div className="person-face" /><div className="person-neck" /><div className="person-top" /></div></div><div className="art-vase"><span /><b /><i /></div><div className="art-table" /></div><div className="art-card"><span className="card-sparkle"><Sparkles size={15}/></span><span>your next<br/><b>little reset</b></span><span className="card-arrow">↗</span></div><div className="art-caption">A SOFTER KIND OF APPOINTMENT</div></div>
      <div className="hero-scroll"><span>SCROLL TO FEEL GOOD</span><span className="scroll-rule" /></div>
    </section>

    <section className="intro-strip"><div className="intro-strip-inner"><span className="intro-number">01 / THE BOOKWISE WAY</span><p>A good appointment is more than a service.<br/><em>It&apos;s a moment that belongs to you.</em></p><Link href="/#team" aria-label="Meet the team"><ArrowRight size={18}/></Link></div></section>

    <section className="services-section section-wrap" id="services"><div className="section-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> THE MENU</div><h2>A little something<br/><em>for every you.</em></h2></div><p>Thoughtful services, lovely details, and a team that listens first. Find what feels right.</p></div>
      <div className="category-tabs" role="group" aria-label="Filter services">{categories.map((c) => <button key={c} className={category === c ? "category-tab active" : "category-tab"} aria-pressed={category === c} onClick={() => setCategory(c)}>{c}</button>)}</div>
      <div className="service-grid">{filtered.map((service, i) => <article className={`service-card service-tone-${i % 4}`} key={service.id}><div className="service-art"><PublicPhoto src={service.photoUrl} alt={service.name + " service"} sizes="(max-width: 700px) 100vw, 33vw" /><span className="service-art-label">{service.category}</span><span className="service-number">0{i + 1}</span><div className="service-shape"><span>{service.category === "HAIR" ? "✳" : service.category === "SKIN" ? "◉" : service.category === "NAILS" ? "❋" : "✺"}</span></div></div><div className="service-info"><div className="service-title-row"><h3><Link href={`/services/${service.slug}`}>{service.name}</Link></h3><span className="service-price">{service.priceEstimate ? "From " : ""}{formatPublicPrice(service.price, salon?.currency ?? "USD")}{service.priceEstimate ? " +" : ""}</span></div><p>{service.description}</p><div className="service-meta"><span><Clock3 size={14}/>{service.durationMinutes} min</span><Link href={`/book?service=${service.id}`}>Book this <ArrowRight size={14}/></Link></div></div></article>)}</div>
      {filtered.length === 0 && <div className="empty-state">No services in this category right now. <button onClick={() => setCategory("All services")}>See everything</button></div>}
      <p className="service-note">Your exact price is confirmed before your appointment. Services marked + may vary with length or finish.</p>
    </section>

    <section className="quote-section"><div className="quote-orbit orbit-one"/><div className="quote-orbit orbit-two"/><div className="quote-content"><span className="quote-mark">“</span><blockquote>It&apos;s not just a haircut.<br/>It&apos;s the way you feel <em>walking out.</em></blockquote><div className="quote-attribution"><span className="quote-dot"/> A note from our chair <span className="quote-divider">/</span> 05.24.25</div></div><div className="quote-side-note">GOOD THINGS<br/>TAKE A LITTLE<br/>TIME.</div></section>

    <section className="team-section section-wrap" id="team"><div className="section-heading team-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> GOOD PEOPLE, GOOD HANDS</div><h2>Meet your<br/><em>new regular.</em></h2></div><p>Kind, talented, and always happy to talk through an idea. Get to know the people behind your appointment.</p></div>{teamLoading?<p className="team-state" role="status">Opening the stylist profiles…</p>:teamError?<div className="team-state" role="status"><p>Stylist profiles are temporarily unavailable. Please try again shortly.</p><button className="small-outline" onClick={()=>window.location.reload()}>Try again</button></div>:stylists.length===0?<div className="team-state"><p>Stylist profiles are being added. The salon team can publish profiles from the team manager.</p><Link className="button button-purple" href="/login?callbackUrl=%2Fadmin%23team">Salon team sign in <ArrowRight size={15}/></Link></div>:<div className="team-grid">{stylists.map((person, i) => <article className="team-card" key={person.id}><div className={`team-portrait portrait-${i % 3}${person.image?" has-photo":""}`} ><PublicPhoto src={person.image} alt={person.name} sizes="(max-width: 700px) 100vw, 33vw" /><div className="portrait-blob"/><div className="portrait-person"><div className="portrait-hair"/><div className="portrait-face"/><div className="portrait-body"/></div><span className="portrait-index">0{i + 1}</span></div><div className="team-card-copy"><div><h3><Link href={`/stylists/${person.id}`}>{person.name}</Link></h3><p>{person.bio || "Here to make your day a little brighter."}</p><Link className="profile-link" href={`/stylists/${person.id}`}>Meet {person.name.split(" ")[0]} <ArrowRight size={13}/></Link></div><Link className="team-book-link" href={`/book?stylist=${person.id}`} aria-label={`Book with ${person.name}`}><ArrowUpRight size={18}/></Link></div></article>)}</div>}</section>

    <section id="visit" className="visit-section"><div className="visit-photo"><div className="visit-door"><div className="door-window"/><div className="door-knob"/></div><div className="visit-plant"><i/><i/><i/><i/></div><span className="visit-photo-caption">A LITTLE CORNER OF {salon?.name?.toUpperCase() ?? "BOOKWISE"}</span></div><div className="visit-copy"><div className="eyebrow"><span className="eyebrow-line"/> COME ON IN</div><h2>Take the scenic<br/><em>route to us.</em></h2><p>We’re ready when you are. Come a few minutes early, make yourself at home, and settle in.</p><div className="visit-detail"><span className="visit-icon">01</span><div><b>Find us</b><span>{salon?.address || "Address coming soon"}</span></div></div>{salon?.phone&&<div className="visit-detail"><span className="visit-icon">02</span><div><b>Call us</b><a href={`tel:${salon.phone.replace(/[^+\d]/g, "")}`}>{salon.phone}</a></div></div>}{salon?.email&&<div className="visit-detail"><span className="visit-icon">03</span><div><b>Email us</b><a href={`mailto:${salon.email}`}>{salon.email}</a></div></div>}<div className="visit-detail"><span className="visit-icon">04</span><div><b>Typical hours</b><span>{postedHours.length ? postedHours.join(" · ") : "Check live availability when booking"}</span></div></div><Link className="button button-dark" href="/book">Come see us <ArrowUpRight size={17}/></Link></div></section>

    <section className="cta-section"><span className="cta-star">✳</span><div className="eyebrow"><span className="eyebrow-line"/> YOU DESERVE A MOMENT</div><h2>Make room for<br/><em>feeling good.</em></h2><p>Your chair is waiting. Find a time that works for you.</p><Link className="button button-light" href="/book">Book your visit <ArrowUpRight size={17}/></Link><span className="cta-scribble">see you soon :)</span></section>
  </>;
}
