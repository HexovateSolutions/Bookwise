"use client";

import Link from "next/link";
import type { MouseEvent } from "react";

export default function TeamNavLink() {
  function scrollToTeam(event: MouseEvent<HTMLAnchorElement>) {
    const team = document.getElementById("team");
    if (window.location.pathname === "/" && team) {
      event.preventDefault();
      team.scrollIntoView({ behavior: "smooth" });
    }
  }

  return <Link href="/#team" onClick={scrollToTeam}>Our people</Link>;
}
