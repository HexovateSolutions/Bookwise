"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function AdminSummary() {
  const [summary, setSummary] = useState<{ today: number; upcoming: number; cancelled: number } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/bookings?size=1", { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error("Could not load booking totals.");
      const data = await response.json();
      setSummary(data.summary);
    }).catch(e => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Could not load booking totals."); });
    return () => controller.abort();
  }, []);
  if (error) return <p role="alert">{error} <Link href="/admin/bookings">Open booking desk</Link></p>;
  if (!summary) return <p role="status">Loading booking totals…</p>;
  return <div className="admin-ops-summary" role="group" aria-label="Booking totals">
    {Object.entries(summary).map(([key, count]) => <div key={key}><span>{key}</span><strong>{count}</strong></div>)}
  </div>;
}
