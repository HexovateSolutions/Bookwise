import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Instagram, MapPin, Phone } from "lucide-react";
import "./styles.css";

export const metadata: Metadata = {
  title: { default: "BookWise Salon — a little time for yourself", template: "%s · BookWise Salon" },
  description: "Thoughtful salon services, easy appointment booking, and a little more room in your day.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>
    <header className="site-header">
      <Link className="wordmark" href="/" aria-label="BookWise Salon home"><span className="wordmark-icon"><CalendarDays size={19} /></span><span>bookwise<span className="wordmark-dot">.</span></span></Link>
      <nav className="main-nav" aria-label="Main navigation">
        <Link href="/#services">Services</Link><Link href="/#team">Our people</Link><Link href="/#visit">Visit</Link>
      </nav>
      <div className="header-actions"><Link className="text-link account-link" href="/login">Sign in</Link><Link className="button button-dark button-small" href="/book">Book a visit <span aria-hidden="true">↗</span></Link></div>
    </header>
    <main>{children}</main>
    <footer className="site-footer" id="visit">
      <div className="footer-main"><div><Link className="wordmark footer-mark" href="/"><span className="wordmark-icon"><CalendarDays size={18} /></span><span>bookwise<span className="wordmark-dot">.</span></span></Link><p>Good hair days start here.<br />Take a little time for you.</p></div><div className="footer-contact"><span><MapPin size={15} /> 128 Willow Lane, Los Angeles</span><span><Phone size={15} /> (555) 014-0128</span><span><Instagram size={15} /> @bookwise.salon</span></div><div className="footer-links"><Link href="/#services">Services</Link><Link href="/book">Book an appointment</Link><Link href="/dashboard">My bookings</Link></div></div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} BookWise Salon</span><span>Made for your moment.</span></div>
    </footer>
  </body></html>;
}
