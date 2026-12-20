"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";

export function StylistNav() {
  return <nav className="stylist-nav" aria-label="Stylist workspace">
    <Link href="/dashboard">Dashboard</Link>
    <Link href="/dashboard#appointments">Appointments</Link>
    <Link href="/stylist#services">My Services</Link>
    <Link href="/stylist#availability">Availability</Link>
    <Link href="/stylist#profile">Profile</Link>
    <button onClick={() => signOut({ callbackUrl: "/" })}>Logout</button>
  </nav>;
}
