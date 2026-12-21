"use client";

import { useEffect, useState } from "react";

type Slot = { start: string; end: string; availableStylists: { id: string; name: string }[] };

export function AdminSlotPicker({ serviceId, stylistId, timezone, onSelect, walkIn = false }: {
  serviceId: string; stylistId: string; timezone: string; onSelect: (start: string) => void; walkIn?: boolean;
}) {
  const [date, setDate] = useState("");
  const [result, setResult] = useState<{ key: string; slots: Slot[]; error?: string } | null>(null);
  const [selected, setSelected] = useState("");
  const key = [serviceId, stylistId, date].join("|");
  const current = result?.key === key ? result : null;
  const slots = current?.slots ?? [];
  const message = !date || !serviceId ? "Choose a service and date to see available times."
    : !current ? "Loading available times…" : current.error || (!slots.length ? "No available times on this date." : "");
  useEffect(() => {
    if (!date || !serviceId) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ serviceId, date, ...(stylistId ? { stylistId } : {}), ...(walkIn ? { walkIn: "1" } : {}) });
    fetch("/api/availability?" + params, { signal: controller.signal }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || "Could not load times.");
      setResult({ key, slots: data.slots || [] });
    }).catch(error => { if (!controller.signal.aborted) setResult({ key, slots: [], error: error instanceof Error ? error.message : "Could not load times." }); });
    return () => controller.abort();
  }, [date, serviceId, stylistId, key, walkIn]);
  const format = (value: string) => new Intl.DateTimeFormat("en-US", { timeZone: timezone, hour: "numeric", minute: "2-digit" }).format(new Date(value));
  return <div className="admin-slot-picker">
    <label>Date in {timezone}<input className="text-input" type="date" value={date} onChange={e => { setDate(e.target.value); setSelected(""); onSelect(""); }} /></label>
    {message && <p role="status">{message}</p>}
    <div className="admin-slot-options">{slots.map(slot => <button type="button" key={slot.start} aria-pressed={selected === key + "|" + slot.start}
      onClick={() => { setSelected(key + "|" + slot.start); onSelect(slot.start); }}>{format(slot.start)}</button>)}</div>
  </div>;
}
