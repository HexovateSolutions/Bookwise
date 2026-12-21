"use client";
import { PublicPhoto } from "@/components/public-photo";

import Link from "next/link";
import { stylistDetailImage } from "@/lib/salon-imagery";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Clock3, LoaderCircle, Scissors } from "lucide-react";
import { demoServices, demoStylists } from "@/lib/demo-data";
import { formatPublicPrice, salonHoursSummary } from "@/lib/public-catalog";

type Stylist = typeof demoStylists[number];
type Service = typeof demoServices[number];

export default function StylistProfilePage() {
  const params = useParams<{ id: string }>();
  const [stylist, setStylist] = useState<Stylist | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [currency, setCurrency] = useState("USD");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/stylists"), fetch("/api/services"), fetch("/api/salon")]).then(async ([stylistResponse, serviceResponse, salonResponse]) => {
      if (!stylistResponse.ok || !serviceResponse.ok || !salonResponse.ok) throw new Error("Team details unavailable");
      const [stylistData, serviceData, salonData] = await Promise.all([stylistResponse.json(), serviceResponse.json(), salonResponse.json()]);
      if (!active) return;
      setStylist((Array.isArray(stylistData.stylists) ? stylistData.stylists : []).find((person: Stylist) => person.id === params.id) ?? null);
      setServices(Array.isArray(serviceData.services) ? serviceData.services : []);
      setCurrency(salonData.salon?.currency ?? "USD");
    }).catch(() => { if (active) setFailed(true); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [params.id]);

  if (loading) return <div className="loading-page"><LoaderCircle className="spin"/> Meeting the team…</div>;
  if (failed || !stylist) return <section className="not-found-page section-wrap"><div className="eyebrow"><span className="eyebrow-line"/> OUR PEOPLE</div><h1>{failed ? "The team page is " : "That stylist "}<em>{failed ? "temporarily unavailable." : "isn’t here."}</em></h1><Link className="button button-purple" href="/#team">Back to the team <ArrowRight size={16}/></Link></section>;

  const offerings = services.filter((service) => stylist.services.some((item) => item.serviceId === service.id));
  const hours = salonHoursSummary([stylist]);
  return <section className="stylist-profile-page section-wrap">
    <Link className="back-link" href="/#team"><ArrowLeft size={15}/> Back to the team</Link>
    <div className="stylist-profile-hero">
      <div className="team-portrait portrait-0 has-photo" ><PublicPhoto src={stylist.image} fallbackSrc={stylistDetailImage(stylist.services.map(s => s.serviceId), services)} alt={stylist.name} fallbackAlt="Salon service imagery" fallbackLabel="Service imagery" sizes="(max-width: 700px) 100vw, 45vw" /><div className="portrait-blob"/><div className="portrait-person"><div className="portrait-hair"/><div className="portrait-face"/><div className="portrait-body"/></div></div>
      <div className="stylist-profile-copy"><div className="eyebrow"><span className="eyebrow-line"/> GOOD PEOPLE, GOOD HANDS</div><h1>{stylist.name.split(" ").slice(0, -1).join(" ")} <em>{stylist.name.split(" ").at(-1)}.</em></h1><p>{stylist.bio || "Here to make your day a little brighter. Tell us what you have in mind and we’ll find the right service for you."}</p><div className="stylist-profile-hours"><Clock3 size={16}/><span>{hours.length ? hours.join(" · ") : "Ask us about this stylist’s schedule"}</span></div><Link className="button button-purple" href={`/book?stylist=${stylist.id}`}>Find a time with {stylist.name.split(" ")[0]} <ArrowRight size={16}/></Link></div>
    </div>
    <div className="stylist-offerings"><div><span className="panel-kicker">THE SERVICES</span><h2>A few ways to<br/><em>feel like you.</em></h2><p>These are the services {stylist.name.split(" ")[0]} offers. Select one to see what’s included and choose a time.</p></div><div className="stylist-offering-list">{offerings.map((service) => <article key={service.id}><Link href={`/services/${service.slug}`}><span className="service-mini"><Scissors size={15}/></span><span><b>{service.name}</b><small>{service.category} · {service.durationMinutes} min</small></span><strong>{service.priceEstimate ? "From " : ""}{formatPublicPrice(service.price, currency)}{service.priceEstimate ? "+" : ""}</strong></Link><Link className="stylist-book-link" href={`/book?service=${service.id}&stylist=${stylist.id}`}>Book this service</Link></article>)}{offerings.length === 0 && <p className="helper-copy">Services for this stylist will appear here once the salon assigns them.</p>}</div></div>
  </section>;
}
