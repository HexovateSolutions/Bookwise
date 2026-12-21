"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AdminSlotPicker } from "@/components/admin-slot-picker";
import { AdminUsers } from "@/components/admin-users";
import { localDateKey } from "@/lib/scheduling";

type Choice = { id: string; name: string };
type Booking = {
  id: string; reference: string; startsAt: string; endsAt: string; status: string; paymentStatus: string;
  quotedPrice: string | number; customerNote?: string | null; cancellationReason?: string | null;
  customer: Choice & { email: string; phone?: string | null }; stylist: Choice | null; service: Choice;
};
type History = { id: string; action: string; createdAt: string; actor?: { name: string } | null; details?: Record<string, unknown> | null };
type Filters = { q: string; stylist: string; service: string; status: string; from: string; to: string };
const empty: Filters = { q: "", stylist: "", service: "", status: "", from: "", to: "" };
const statuses = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"];
const label = (s: string) => s.toLowerCase().replaceAll("_", " ");
function shift(day: string, amount: number) {
  const d = new Date(day + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + amount); return d.toISOString().slice(0, 10);
}
async function api(path: string, method = "GET", body?: unknown) {
  const response = await fetch(path, { method, ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || "The request could not be completed.");
  return data;
}

export function AdminOperations({ initialView }: { initialView: "list" | "users" }) {
  const [mode, setMode] = useState<"list" | "day" | "week" | "users">(initialView);
  const [draft, setDraft] = useState<Filters>(empty);
  const [filters, setFilters] = useState<Filters>(empty);
  const [page, setPage] = useState(1);
  const [day, setDay] = useState("");
  const [timezone, setTimezone] = useState("America/Los_Angeles");
  const [summary, setSummary] = useState({ today: 0, upcoming: 0, cancelled: 0 });
  const [rows, setRows] = useState<Booking[]>([]);
  const [total, setTotal] = useState(0);
  const [stylists, setStylists] = useState<Choice[]>([]);
  const [services, setServices] = useState<Array<Choice & { active: boolean }>>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [history, setHistory] = useState<History[]>([]);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [move, setMove] = useState(false);
  const [start, setStart] = useState("");
  const [walkIn, setWalkIn] = useState(false);
  const [customer, setCustomer] = useState<Choice | null>(null);
  const [customerQuery, setCustomerQuery] = useState("");
  const [customers, setCustomers] = useState<Choice[]>([]);
  const [walkService, setWalkService] = useState("");
  const [walkStylist, setWalkStylist] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    Promise.all([api("/api/admin/stylists"), api("/api/admin/services")]).then(([t, s]) => {
      setStylists(t.stylists.filter((x: Choice & { active?: boolean }) => x.active !== false));
      setServices(s.services);
    }).catch(e => setError(e.message));
  }, []);

  useEffect(() => {
    if ((mode === "day" || mode === "week") && !day) return;
    const params = new URLSearchParams({ page: String(page), size: mode === "list" || mode === "users" ? "25" : "100" });
    const f = mode === "list" || mode === "users" ? filters : { ...filters, from: day, to: mode === "week" ? shift(day, 6) : day };
    for (const [key, value] of Object.entries(f)) if (value) params.set(key, value);
    let live = true;
    api("/api/admin/bookings?" + params).then(data => {
      if (!live) return;
      setRows(data.appointments); setTotal(data.total); setSummary(data.summary); setTimezone(data.timezone);
      if (!day) setDay(data.today);
    }).catch(e => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [mode, filters, page, day, refresh]);

  const loadDetail = useCallback(async (id: string) => {
    const data = await api("/api/bookings/" + encodeURIComponent(id));
    setSelected(data.appointment); setHistory(data.history || []); setReason(""); setMove(false); setStart("");
  }, []);
  async function view(id: string) {
    setError(""); setNotice(""); setBusy(true);
    try { await loadDetail(id); setWalkIn(false); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load booking."); }
    finally { setBusy(false); }
  }
  async function change(action: string, extra: Record<string, string>) {
    if (!selected) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await api("/api/bookings/" + selected.id, "PATCH", { action, ...extra });
      await loadDetail(selected.id); setRefresh(x => x + 1); setNotice("Booking updated.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update booking."); }
    finally { setBusy(false); }
  }
  async function findCustomers(event: FormEvent) {
    event.preventDefault(); setError("");
    try {
      const data = await api("/api/admin/users?role=CUSTOMER&q=" + encodeURIComponent(customerQuery));
      setCustomers(data.users.filter((u: { active: boolean }) => u.active));
      if (!data.users.length) setNotice("No matching customers.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not find customers."); }
  }
  function beginWalkIn(id = "", name = "") {
    setMode("list"); setSelected(null); setWalkIn(true); setCustomer(id ? { id, name } : null);
    setStart(""); setError(""); setNotice(""); setWalkService(""); setWalkStylist(""); setNote("");
  }
  async function createWalkIn(event: FormEvent) {
    event.preventDefault();
    if (!customer || !walkService || !start) return;
    setBusy(true); setError("");
    try {
      const data = await api("/api/admin/bookings", "POST", { customerId: customer.id, serviceId: walkService, start, ...(walkStylist ? { stylistId: walkStylist } : {}), note });
      setWalkIn(false); setRefresh(x => x + 1); setNotice("Booking created."); await loadDetail(data.appointment.id);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create booking."); }
    finally { setBusy(false); }
  }
  function applyFilters(event: FormEvent) { event.preventDefault(); setFilters({ ...draft }); setPage(1); setError(""); }
  function switchMode(next: typeof mode) {
    setMode(next); setPage(1); setSelected(null); setWalkIn(false); setError(""); setNotice("");
  }
  const format = (value: string) => new Intl.DateTimeFormat("en-US", { timeZone: timezone, dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
  const active = selected && ["PENDING", "CONFIRMED"].includes(selected.status);
  return <main className="admin-page section-wrap admin-operations">
    <Link href="/admin" className="back-link">Salon settings</Link>
    <div className="admin-heading"><div><div className="eyebrow">SALON OPERATIONS</div><h1>Booking <em>desk.</em></h1><p>Manage appointments and customer access.</p></div></div>
    <div className="admin-ops-summary">{Object.entries(summary).map(([key, count]) => <div key={key}><span>{label(key)}</span><strong>{count}</strong></div>)}</div>
    <nav className="admin-nav">{(["list", "day", "week", "users"] as const).map(m => <button key={m} aria-pressed={mode === m} onClick={() => switchMode(m)}>{m === "list" ? "Appointments" : m === "users" ? "Users" : label(m) + " calendar"}</button>)}
      <button onClick={() => beginWalkIn()}>New walk-in / phone booking</button></nav>
    {error && <p className="form-message" role="alert">{error}</p>}
    {notice && <p className="notice-banner" role="status">{notice}</p>}
    {mode === "users" ? <AdminUsers onCustomer={beginWalkIn} /> : <section className="admin-panel">
      <form className="admin-ops-filters" onSubmit={applyFilters}>
        <label>Search name, email or reference<input className="text-input" value={draft.q} onChange={e => setDraft({ ...draft, q: e.target.value })} /></label>
        <label>Stylist<select className="field-select" value={draft.stylist} onChange={e => setDraft({ ...draft, stylist: e.target.value })}><option value="">All</option>{stylists.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>Service<select className="field-select" value={draft.service} onChange={e => setDraft({ ...draft, service: e.target.value })}><option value="">All</option>{services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>Status<select className="field-select" value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value })}><option value="">All</option>{statuses.map(s => <option key={s} value={s}>{label(s)}</option>)}</select></label>
        {mode === "list" && <><label>From<input className="text-input" type="date" value={draft.from} onChange={e => setDraft({ ...draft, from: e.target.value })} /></label>
          <label>Through<input className="text-input" type="date" value={draft.to} onChange={e => setDraft({ ...draft, to: e.target.value })} /></label></>}
        <button className="button button-purple">Apply filters</button><button type="button" onClick={() => { setDraft(empty); setFilters(empty); setPage(1); }}>Clear</button>
      </form>
      {(mode === "day" || mode === "week") && <div className="admin-pagination"><button onClick={() => { setDay(shift(day, mode === "week" ? -7 : -1)); setPage(1); }}>Previous</button>
        <label>Calendar start <input type="date" value={day} onChange={e => { if (e.target.value) { setDay(e.target.value); setPage(1); } }} /></label>
        <button onClick={() => { setDay(shift(day, mode === "week" ? 7 : 1)); setPage(1); }}>Next</button></div>}
      {!rows.length ? <p>No matching bookings.</p> : mode === "list" ? <div className="admin-ops-table"><table><thead><tr><th>Customer</th><th>Service</th><th>Stylist</th><th>Date and time</th><th>Status</th><th>Payment</th><th>Details</th></tr></thead>
        <tbody>{rows.map(b => <tr key={b.id}><td>{b.customer.name}<br />{b.customer.email}</td><td>{b.service.name}</td><td>{b.stylist?.name || "Unassigned"}</td><td>{format(b.startsAt)}</td><td>{label(b.status)}</td><td>{label(b.paymentStatus)}</td><td><button disabled={busy} onClick={() => view(b.id)}>View</button></td></tr>)}</tbody></table></div>
        : <div className="admin-calendar">{Array.from({ length: mode === "week" ? 7 : 1 }, (_, i) => shift(day, i)).map(date => <section key={date}><h3>{date}</h3>
          {Array.from(new Set(rows.filter(b => localDateKey(new Date(b.startsAt), timezone) === date).map(b => b.stylist?.name || "Unassigned"))).map(name => <div key={name}><b>{name}</b>
            {rows.filter(b => localDateKey(new Date(b.startsAt), timezone) === date && (b.stylist?.name || "Unassigned") === name).map(b => <button key={b.id} onClick={() => view(b.id)}>{format(b.startsAt)} · {b.customer.name} · {b.service.name}</button>)}</div>)}</section>)}</div>}
      <div className="admin-pagination"><button disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button> Page {page} of {Math.max(1, Math.ceil(total / (mode === "list" ? 25 : 100)))}
        <button disabled={page * (mode === "list" ? 25 : 100) >= total} onClick={() => setPage(p => p + 1)}>Next</button></div>
    </section>}
    {selected && <section className="admin-panel admin-booking-detail"><h2>Booking {selected.reference}</h2>
      <p>{selected.customer.name} · {selected.customer.email} · {selected.customer.phone || "No phone"}</p>
      <p>{selected.service.name} · {selected.stylist?.name || "Unassigned"} · {format(selected.startsAt)} · {label(selected.status)} · {label(selected.paymentStatus)}</p>
      <p>Note: {selected.customerNote || "None"} · Cancellation reason: {selected.cancellationReason || "None"}</p>
      {selected.status === "PENDING" && <button disabled={busy} onClick={() => change("status", { status: "CONFIRMED" })}>Confirm</button>}
      {selected.status === "CONFIRMED" && <><button disabled={busy} onClick={() => change("status", { status: "COMPLETED" })}>Complete</button><button disabled={busy} onClick={() => change("status", { status: "NO_SHOW" })}>No show</button></>}
      {active && <><form onSubmit={e => { e.preventDefault(); if (reason.trim()) void change("cancel", { reason }); }}>
        <label>Cancellation reason<input className="text-input" required maxLength={300} value={reason} onChange={e => setReason(e.target.value)} /></label><button disabled={busy}>Cancel booking</button></form>
        <button onClick={() => { setMove(!move); setStart(""); }}>Reschedule</button></>}
      {move && <div><AdminSlotPicker serviceId={selected.service.id} stylistId={selected.stylist?.id || ""} timezone={timezone} onSelect={setStart} />
        <button disabled={!start || busy} onClick={() => change("reschedule", { start })}>Save new time</button></div>}
      <button disabled={busy} onClick={() => change("payment", { paymentStatus: selected.paymentStatus === "PAID_AT_SALON" ? "PAYMENT_DUE_AT_SALON" : "PAID_AT_SALON" })}>Mark {selected.paymentStatus === "PAID_AT_SALON" ? "payment due" : "paid at salon"}</button>
      <h3>Activity history</h3><ul>{history.map(h => <li key={h.id}>{format(h.createdAt)} · {h.actor?.name || "System"} · {label(h.action)}
        {h.details && Object.entries(h.details).map(([key, value]) => <div key={key}>{label(key)} · {typeof value === "object" ? JSON.stringify(value) : String(value)}</div>)}
      </li>)}</ul>
      <button onClick={() => setSelected(null)}>Close details</button>
    </section>}
    {walkIn && <section className="admin-panel"><h2>New walk-in or phone booking</h2>
      <form onSubmit={findCustomers}><label>Find customer<input className="text-input" value={customerQuery} onChange={e => setCustomerQuery(e.target.value)} /></label><button>Search</button></form>
      {customers.map(c => <button key={c.id} onClick={() => setCustomer(c)}>{c.name}</button>)}
      {customer && <p>Selected customer · {customer.name}</p>}
      <form onSubmit={createWalkIn}>
        <label>Service<select required value={walkService} onChange={e => { setWalkService(e.target.value); setStart(""); }}><option value="">Choose service</option>{services.filter(s => s.active).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>Stylist<select value={walkStylist} onChange={e => { setWalkStylist(e.target.value); setStart(""); }}><option value="">Any available</option>{stylists.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <AdminSlotPicker serviceId={walkService} stylistId={walkStylist} timezone={timezone} onSelect={setStart} walkIn />
        <label>Booking note<input className="text-input" maxLength={500} value={note} onChange={e => setNote(e.target.value)} /></label>
        <button className="button button-purple" disabled={!customer || !start || busy}>Create booking</button>
      </form><button onClick={() => setWalkIn(false)}>Close</button>
    </section>}
  </main>;
}
