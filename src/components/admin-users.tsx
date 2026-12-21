"use client";

import { FormEvent, useEffect, useState } from "react";

type User = { id: string; name: string; email: string; phone?: string | null; role: string; active: boolean };

export function AdminUsers({ onCustomer }: { onCustomer: (id: string, name: string) => void }) {
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [users, setUsers] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ q, page: String(page), ...(role ? { role } : {}) });
    fetch("/api/admin/users?" + params, { signal: controller.signal }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || "Could not load accounts.");
      setUsers(data.users); setTotal(data.total); setError("");
    }).catch(e => { if (!controller.signal.aborted) setError(e.message || "Could not load accounts."); });
    return () => controller.abort();
  }, [q, role, page, refresh]);
  function searchUsers(event: FormEvent) { event.preventDefault(); setPage(1); setQ(search); }
  async function toggle(user: User) {
    if (!window.confirm((user.active ? "Deactivate " : "Reactivate ") + user.name + "? Booking history will be retained.")) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: user.id, active: !user.active }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || "Could not update account.");
      setRefresh(x => x + 1);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update account."); }
    finally { setBusy(false); }
  }
  async function create(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/admin/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, phone }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || "Could not create customer.");
      setCreating(false); setName(""); setEmail(""); setPhone(""); setRefresh(x => x + 1);
      onCustomer(data.user.id, data.user.name);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create customer."); }
    finally { setBusy(false); }
  }
  return <section className="admin-panel">
    <h2>Customers and stylists</h2>
    <button onClick={() => setCreating(!creating)}>Add customer</button>
    {creating && <form className="admin-ops-filters" onSubmit={create}>
      <label>Name<input className="text-input" required minLength={2} maxLength={80} value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Email<input className="text-input" type="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label>Phone<input className="text-input" maxLength={30} value={phone} onChange={e => setPhone(e.target.value)} /></label>
      <button className="button button-purple" disabled={busy}>Create and book</button>
      <p>Customers can set their password through the password reset link when email is configured.</p>
    </form>}
    <form className="admin-ops-filters" onSubmit={searchUsers}>
      <label>Search name or email<input className="text-input" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <label>Role<select className="field-select" value={role} onChange={e => { setRole(e.target.value); setPage(1); }}><option value="">All</option><option value="CUSTOMER">Customers</option><option value="STYLIST">Stylists</option></select></label>
      <button className="button button-purple">Search</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {users.length === 0 && <p>No matching accounts.</p>}
    <div className="admin-ops-table"><table><thead><tr><th>Name</th><th>Contact</th><th>Role</th><th>Access</th><th>Actions</th></tr></thead>
      <tbody>{users.map(user => <tr key={user.id}><td>{user.name}</td><td>{user.email}<br />{user.phone}</td><td>{user.role}</td><td>{user.active ? "Active" : "Inactive"}</td><td>
        {user.role === "CUSTOMER" && user.active && <button onClick={() => onCustomer(user.id, user.name)}>Book</button>}
        <button disabled={busy} onClick={() => toggle(user)}>{user.active ? "Deactivate" : "Reactivate"}</button>
      </td></tr>)}</tbody></table></div>
    <div className="admin-pagination"><button disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button> Page {page} of {Math.max(1, Math.ceil(total / 25))}
      <button disabled={page * 25 >= total} onClick={() => setPage(p => p + 1)}>Next</button></div>
  </section>;
}
