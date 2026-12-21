import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import PublicFooter from "@/components/public-footer";
import TeamNavLink from "@/components/team-nav-link";
import { OfflineNotice } from "@/components/offline-notice";
import "./styles.css";
import "./accessibility.css";
import "./photography.css";

export const metadata: Metadata = {
  title: { default: "BookWise Salon — a little time for yourself", template: "%s · BookWise Salon" },
  description: "Thoughtful salon services, easy appointment booking, and a little more room in your day.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <header className="site-header">
      <Link className="wordmark" href="/" aria-label="BookWise Salon home"><span className="wordmark-icon"><CalendarDays size={19} /></span><span>bookwise<span className="wordmark-dot">.</span></span></Link>
      <nav className="main-nav" aria-label="Main navigation">
        <Link href="/#services">Services</Link><TeamNavLink /><Link href="/#visit">Visit</Link>
      </nav>
      <div className="header-actions"><Link className="text-link account-link" href="/login">Sign in</Link><Link className="button button-dark button-small" href="/book">Book a visit <span aria-hidden="true">↗</span></Link></div>
    </header>
    <OfflineNotice />
    <main id="main-content">{children}</main>
    <PublicFooter />
  </body></html>;
}
