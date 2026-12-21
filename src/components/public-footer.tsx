"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Mail, MapPin, Phone } from "lucide-react";

type Salon = { name?: string; address?: string; phone?: string; email?: string };

export default function PublicFooter() {
  const [salon, setSalon] = useState<Salon | null>(null);
  useEffect(() => {
    fetch("/api/salon").then(async (response) => {
      if (!response.ok) throw new Error("Salon details unavailable");
      const data = await response.json();
      setSalon(data.salon ?? null);
    }).catch(() => setSalon(null));
  }, []);
  const phoneHref = salon?.phone?.replace(/[^+\d]/g, "");
  const addressHref = salon?.address ? `https://maps.google.com/?q=${encodeURIComponent(salon.address)}` : "";

  return <footer className="site-footer">
    <div className="footer-main">
      <div><Link className="wordmark footer-mark" href="/"><span className="wordmark-icon"><CalendarDays size={18} /></span><span>bookwise<span className="wordmark-dot">.</span></span></Link><p>Good hair days start here.<br />Take a little time for you.</p></div>
      <div className="footer-contact" role="group" aria-label="Salon contact details">
        {salon?.address && <a href={addressHref} target="_blank" rel="noreferrer"><MapPin size={15} /> {salon.address}</a>}
        {salon?.phone && <a href={`tel:${phoneHref}`}><Phone size={15} /> {salon.phone}</a>}
        {salon?.email && <a href={`mailto:${salon.email}`}><Mail size={15} /> {salon.email}</a>}
        {!salon?.address && !salon?.phone && !salon?.email && <span>Salon contact details are being updated.</span>}
      </div>
      <div className="footer-links"><Link href="/#services">Services</Link><Link href="/#team">Meet the team</Link><Link href="/book">Book an appointment</Link><Link href="/dashboard">My bookings</Link><Link href="/policies">Privacy and policies</Link></div>
    </div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} {salon?.name || "BookWise Salon"}</span><span>Made for your moment.</span></div>
  </footer>;
}
