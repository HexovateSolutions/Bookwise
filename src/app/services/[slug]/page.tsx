"use client";
import { PublicPhoto } from "@/components/public-photo";

import Link from "next/link";
import { serviceImage } from "@/lib/salon-imagery";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Clock3, LoaderCircle, Sparkles } from "lucide-react";
import { demoServices, demoStylists } from "@/lib/demo-data";
import { formatPublicPrice } from "@/lib/public-catalog";

type Service = typeof demoServices[number] & { preparation?: string | null; photoUrl?: string | null };
type Stylist = typeof demoStylists[number];

export default function ServiceDetailPage() {
  const params = useParams<{ slug: string }>();
  const [service, setService] = useState<Service | null>(null);
  const [stylists, setStylists] = useState<Stylist[]>([]);
  const [currency, setCurrency] = useState("USD");
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/services"), fetch("/api/stylists"), fetch("/api/salon")]).then(async ([serviceResponse, stylistResponse, salonResponse]) => {
      if (!serviceResponse.ok || !stylistResponse.ok || !salonResponse.ok) throw new Error("Public details unavailable");
      const [serviceData, stylistData, salonData] = await Promise.all([serviceResponse.json(), stylistResponse.json(), salonResponse.json()]);
      if (!active) return;
      const found = (Array.isArray(serviceData.services) ? serviceData.services : []).find((item: Service) => item.slug === params.slug) ?? null;
      setService(found);
      setStylists(Array.isArray(stylistData.stylists) ? stylistData.stylists : []);
      setCurrency(salonData.salon?.currency ?? "USD");
    }).catch(() => { if (active) { setFailed(true); setService(null); } }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [params.slug]);

  if (loading) return <div className="loading-page"><LoaderCircle className="spin"/> Opening the service menu…</div>;
  if (failed) return <section className="not-found-page section-wrap"><div className="eyebrow"><span className="eyebrow-line"/> SERVICE MENU</div><h1>The menu is <em>temporarily unavailable.</em></h1><Link className="button button-purple" href="/#services">Try the menu again <ArrowRight size={16}/></Link></section>;
  if (!service) return <section className="not-found-page section-wrap"><div className="eyebrow"><span className="eyebrow-line"/> A LITTLE DETOUR</div><h1>That service <em>isn’t here.</em></h1><Link className="button button-purple" href="/#services">Back to services <ArrowRight size={16}/></Link></section>;

  const price = formatPublicPrice(service.price, currency);
  const eligibleStylists = stylists.filter((person) => person.services.some((item) => item.serviceId === service.id));
  return <section className="service-detail-page section-wrap">
    <Link className="back-link" href="/#services"><ArrowLeft size={15}/> Back to the menu</Link>
    <div className="service-detail-hero"><div className="service-detail-copy"><div className="eyebrow"><span className="eyebrow-line"/> {service.category}</div><h1>{service.name.split(" ").slice(0, -1).join(" ")} <em>{service.name.split(" ").at(-1)}.</em></h1><p>{service.description}</p><div className="detail-metas"><span><Clock3 size={15}/>{service.durationMinutes} minutes</span><span>{service.priceEstimate ? `Estimated from ${price}+` : price}</span></div><Link className="button button-purple" href={`/book?service=${service.id}`}>Find a time for this <ArrowRight size={16}/></Link></div><div className="service-detail-art"><PublicPhoto src={service.photoUrl} fallbackSrc={serviceImage(service.slug, service.category)} alt={service.name + " service"} sizes="(max-width: 700px) 100vw, 45vw" /><span className="detail-art-orbit"/><span className="detail-art-symbol">{service.category === "HAIR" ? "✳" : service.category === "SKIN" ? "◉" : service.category === "NAILS" ? "❋" : "✺"}</span><span className="detail-art-note"><Sparkles size={14}/> A MOMENT FOR YOU</span></div></div>
    <div className="service-detail-lower"><div><span className="panel-kicker">A LITTLE MORE ABOUT IT</span><h2>Thoughtful details,<br/><em>from start to finish.</em></h2><p>{service.preparation || "We’ll talk through what you have in mind when you arrive and make sure you feel comfortable every step of the way."}</p></div><div className="includes-card"><span className="panel-kicker">WHAT’S INCLUDED</span>{(service.includes?.length ? service.includes : ["A friendly consultation", "Your chosen service", "A little finishing touch"]).map((item, i) => <div key={item}><span>0{i + 1}</span><b>{item}</b></div>)}</div></div>
    <div className="service-stylists"><div className="eyebrow"><span className="eyebrow-line"/> GOOD HANDS</div><h2>Meet the <em>people.</em></h2><div className="service-stylist-list">{eligibleStylists.map((person) => <article key={person.id}><Link href={`/stylists/${person.id}`}><span className="service-mini stylist-mini">{person.name.slice(0, 1)}</span><span><b>{person.name}</b><small>{person.bio || "Here to make your day a little brighter."}</small></span><ArrowRight size={16}/></Link><Link className="stylist-book-link" href={`/book?service=${service.id}&stylist=${person.id}`}>Book with {person.name.split(" ")[0]}</Link></article>)}{eligibleStylists.length === 0 && <p className="helper-copy">Your salon will update the team for this service soon.</p>}</div></div>
  </section>;
}
