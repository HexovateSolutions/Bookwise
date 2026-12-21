"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, Check, LoaderCircle, Scissors, ShieldCheck } from "lucide-react";
import { demoServices, demoStylists } from "@/lib/demo-data";
import { signInToBookHref } from "@/lib/booking-links";

type Service = typeof demoServices[number];
type Stylist = typeof demoStylists[number];
type Slot = { start: string; end: string; availableStylists: { id: string; name: string }[] };
const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
const money = (price: number | string) => `$${Number(price).toFixed(0)}`;
const labelTime = (value: string, timezone = "America/Los_Angeles") => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: timezone }).format(new Date(value));

function BookingFlow() {
  const search = useSearchParams();
  const [services, setServices] = useState<Service[]>([]);
  const [stylists, setStylists] = useState<Stylist[]>([]);
  const [serviceId, setServiceId] = useState(search.get("service") ?? "");
  const [stylistId, setStylistId] = useState(search.get("stylist") ?? "");
  const [date, setDate] = useState("");
  const [minDate, setMinDate] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [chosen, setChosen] = useState<Slot | null>(null);
  const [note, setNote] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [timezone, setTimezone] = useState("America/Los_Angeles");
  const [loading, setLoading] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [confirmation, setConfirmation] = useState<{ reference: string; service: string; start: string; stylist: string } | null>(null);
  const rescheduleId = search.get("reschedule");
  const service = services.find((entry) => entry.id === serviceId);
  
  useEffect(() => {
    Promise.all([fetch("/api/services"), fetch("/api/stylists"), fetch("/api/auth/session"), fetch("/api/salon")]).then(async ([serviceResponse, stylistResponse, sessionResponse, salonResponse]) => {
      if (!serviceResponse.ok || !stylistResponse.ok || !sessionResponse.ok || !salonResponse.ok) throw new Error("Booking information could not be loaded. Please try again.");
      const [s, t, session, salon] = await Promise.all([serviceResponse.json(), stylistResponse.json(), sessionResponse.json(), salonResponse.json()]);
      setServices(Array.isArray(s.services) ? s.services : []);
      setStylists(Array.isArray(t.stylists) ? t.stylists : []);
      setAuthenticated(session?.user?.role === "CUSTOMER");
      const today=dateKey(new Date());setMinDate(today);setLoading(true);setDate((current)=>current||dateKey(new Date(Date.now()+86400000)));
      if (salon.salon?.timezone) setTimezone(salon.salon.timezone);
    }).catch((error)=>{setServices([]);setStylists([]);setMessage(error instanceof Error ? error.message : "Booking information could not be loaded. Please try again.");}).finally(()=>setCatalogLoading(false));
  }, []);
  useEffect(() => {
    if (!rescheduleId) return;
    fetch(`/api/bookings/${rescheduleId}`).then(async (r)=>{const d=await r.json();if(!r.ok)throw new Error(d.error?.message??"Could not open this appointment.");return d.appointment;}).then((appointment)=>{setServiceId(appointment.serviceId);setStylistId(appointment.stylistId??"");}).catch((error)=>setMessage(error instanceof Error?error.message:"Could not open this appointment."));
  }, [rescheduleId]);
  useEffect(() => {
    if (!serviceId || !date) return;
    let done = false;
    const params = new URLSearchParams({ serviceId, date }); if (stylistId && !stylistId.startsWith("demo-")) params.set("stylistId", stylistId);
    fetch(`/api/availability?${params}`).then(async (r)=>{const data=await r.json();if(!r.ok) throw new Error(data.error?.message ?? "Could not load appointment times.");return data;}).then((data)=>{if(!done)setSlots(data.slots ?? []);}).catch((error)=>{if(!done){setSlots([]);setMessage(error.message);}}).finally(()=>{if(!done)setLoading(false);});
    return ()=>{done=true;};
  }, [serviceId,date,stylistId]);
  async function book() {
    if (!service || !chosen) return;
    setSubmitting(true);setMessage("");
    try {
      const response = await fetch(rescheduleId?`/api/bookings/${rescheduleId}`:"/api/bookings", { method:rescheduleId?"PATCH":"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(rescheduleId?{action:"reschedule",start:chosen.start}:{serviceId, start:chosen.start, stylistId:stylistId||chosen.availableStylists[0]?.id, note}) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Booking could not be completed.");
      setConfirmation({reference:data.appointment.reference,service:service.name,start:data.appointment.startsAt,stylist:data.appointment.stylist?.name ?? chosen.availableStylists.find((s)=>s.id===data.appointment.stylistId)?.name ?? chosen.availableStylists[0]?.name ?? "Your stylist"});
    } catch (error) {setMessage(error instanceof Error?error.message:"Booking could not be completed.");}
    finally {setSubmitting(false);}
  }
  if (confirmation) return <section className="booking-confirmed"><span className="success-icon"><Check size={26}/></span><div className="eyebrow"><span className="eyebrow-line"/> YOUR MOMENT IS BOOKED</div><h1>It&apos;s a date,<br/><em>{confirmation.stylist}.</em></h1><p>We’ll be ready for you. Your appointment details are right here.</p><div className="confirmation-card"><span>BOOKING REFERENCE</span><b>{confirmation.reference}</b><div className="confirmation-row"><span>Service</span><strong>{confirmation.service}</strong></div><div className="confirmation-row"><span>When</span><strong>{new Intl.DateTimeFormat("en-US",{dateStyle:"full",timeStyle:"short",timeZone:timezone}).format(new Date(confirmation.start))}</strong></div><div className="confirmation-row"><span>Payment</span><strong>Pay at salon</strong></div><div className="confirmation-row"><span>Status</span><strong>Confirmed</strong></div></div><Link className="button button-dark" href="/dashboard">View my bookings <ArrowRight size={16}/></Link></section>;
  return <section className="booking-page section-wrap"><Link className="back-link" href="/"><ArrowLeft size={15}/> Back to BookWise</Link><div className="booking-title"><div className="eyebrow"><span className="eyebrow-line"/> YOUR TIME, YOUR WAY</div><h1>Find your <em>moment.</em></h1><p>Choose your service and we’ll find a time that feels right.</p></div><div className="booking-layout"><div className="booking-form">
    <div className="booking-step"><div className="step-number">01</div><div className="step-body"><div className="step-heading"><h2>Choose a service</h2><span>What sounds good?</span></div>{catalogLoading?<p className="helper-copy"><LoaderCircle className="spin" size={15}/> Loading services…</p>:services.length===0?<p className="helper-copy">No services are currently available. Please contact the salon.</p>:<div className="booking-service-list">{services.map((item,i)=><button type="button" key={item.id} aria-pressed={serviceId===item.id} className={`booking-service ${serviceId===item.id?"selected":""}`} onClick={()=>{setServiceId(item.id);setChosen(null);setSlots([]);setMessage("");}}><span className={`service-dot dot-${i%4}`}><Scissors size={16}/></span><span className="booking-service-copy"><b>{item.name}</b><small>{item.category} · {item.durationMinutes} min</small></span><span className="booking-service-price">{money(item.price)}{item.priceEstimate?" +":""}</span><span className="radio-indicator">{serviceId===item.id&&<Check size={12}/>}</span></button>)}</div>}</div></div>
    <div className="booking-step"><div className="step-number">02</div><div className="step-body"><div className="step-heading"><h2>Who would you like?</h2><span>Either is lovely.</span></div><select aria-label="Choose a stylist" className="field-select" value={stylistId} onChange={(e)=>{setStylistId(e.target.value);setChosen(null);setSlots([]);setMessage("");}}><option value="">First available</option>{stylists.filter((s)=>!s.id.startsWith("demo-")||!serviceId||s.services.some((item)=>item.serviceId===serviceId)).map((person)=><option value={person.id} key={person.id}>{person.name}</option>)}</select></div></div>
    <div className="booking-step"><div className="step-number">03</div><div className="step-body"><div className="step-heading"><h2>Pick a date & time</h2><span>We’ll hold your spot when you book.</span></div><label className="field-label" htmlFor="booking-date">Appointment date</label><div className="date-field"><CalendarDays size={17}/><input id="booking-date" type="date" min={minDate} value={date} onChange={(e)=>{setDate(e.target.value);setChosen(null);setSlots([]);setMessage("");}}/></div>{!serviceId&&<p className="helper-copy">Choose a service first to see available times.</p>}{loading&&<p className="helper-copy"><LoaderCircle className="spin" size={15}/> Finding open times…</p>}{!loading&&serviceId&&slots.length===0&&!message&&<p className="helper-copy">No open times on this day. Try another date.</p>}{message&&<p className="form-message" role="alert">{message}</p>}{slots.length>0&&<div className="time-slots" role="group" aria-label="Available appointment times">{slots.map((slot)=><button key={slot.start} type="button" aria-pressed={chosen?.start===slot.start} className={`time-slot ${chosen?.start===slot.start?"picked":""}`} onClick={()=>setChosen(slot)}>{labelTime(slot.start,timezone)}</button>)}</div>}</div></div>
    {!rescheduleId&&<div className="booking-step"><div className="step-number">04</div><div className="step-body"><div className="step-heading"><h2>Anything we should know?</h2><span>Optional</span></div><label className="field-label" htmlFor="booking-note">A note for your stylist</label><textarea id="booking-note" maxLength={500} rows={3} placeholder="A little about what you have in mind…" value={note} onChange={(e)=>setNote(e.target.value)}/><small className="character-count">{note.length}/500</small></div></div>}
    {message&&<p className="form-message" role="alert">{message}</p>}
    </div><aside className="booking-summary"><div className="summary-top"><span className="summary-icon"><CalendarDays size={19}/></span><span>{rescheduleId?"RESCHEDULE YOUR VISIT":"YOUR VISIT"}</span></div><h3>A little something<br/><em>to look forward to.</em></h3>{service?<><div className="summary-line"><span>Service</span><b>{service.name}</b></div><div className="summary-line"><span>Duration</span><b>{service.durationMinutes} min</b></div><div className="summary-line"><span>With</span><b>{stylistId?stylists.find((s)=>s.id===stylistId)?.name??"Your choice":"First available"}</b></div><div className="summary-line"><span>When</span><b>{chosen?`${new Intl.DateTimeFormat("en-US",{weekday:"short",month:"short",day:"numeric",timeZone:timezone}).format(new Date(chosen.start))} · ${labelTime(chosen.start,timezone)}`:"Choose a time"}</b></div><div className="summary-total"><span>Estimated total</span><b>{money(service.price)}{service.priceEstimate?" +":""}</b></div><p className="summary-payment">Payment is due at the salon.<br/>Nothing is charged when you book.</p>{authenticated?<button className="button button-purple summary-submit" disabled={!chosen||submitting} onClick={book}>{submitting?<><LoaderCircle className="spin" size={16}/> Saving…</>:<>{rescheduleId?"Confirm new time":"Confirm booking"} <ArrowRight size={16}/></>}</button>:<><Link className="button button-purple summary-submit" href={signInToBookHref({serviceId,stylistId:stylistId||undefined,rescheduleId})}>Sign in to book <ArrowRight size={16}/></Link><p className="sign-in-hint">You can choose your date and time after signing in.</p></>}<div className="summary-secure"><ShieldCheck size={14}/> Your details stay private.</div></>:<div className="summary-placeholder"><span>Choose a service to build<br/>your appointment.</span><span className="summary-sparkle">✳</span></div>}</aside></div></section>;
}

export default function BookPage() { return <Suspense fallback={<div className="loading-page"><LoaderCircle className="spin"/> Preparing your booking…</div>}><BookingFlow/></Suspense>; }
