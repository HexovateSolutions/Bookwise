"use client";

import { FormEvent, useEffect, useState } from "react";

type Profile = { name: string; bio: string | null; image: string | null; services: Array<{ service: { id: string; name: string; active: boolean } }> };

export function StylistProfilePanel() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bio, setBio] = useState("");
  const [image, setImage] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch("/api/me/profile").then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || "Could not load your profile.");
      setProfile(data.profile);
      setBio(data.profile.bio || "");
      setImage(data.profile.image || "");
    }).catch(e => setError(e instanceof Error ? e.message : "Could not load your profile."));
  }, []);
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/me/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bio, image }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || "Could not save your profile.");
      setBio(data.profile.bio || ""); setImage(data.profile.image || ""); setNotice("Your profile is saved.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save your profile."); }
    finally { setBusy(false); }
  }
  return <>
    {error && <p className="form-message" role="alert">{error}</p>}
    {notice && <p className="notice-banner" role="status">{notice}</p>}
    <section className="admin-panel" id="services"><span className="panel-kicker">YOUR SERVICES</span><h2>Assigned services</h2>
      {profile ? profile.services.length ? <ul>{profile.services.map(({ service }) => <li key={service.id}>{service.name}{!service.active && " (inactive)"}</li>)}</ul> : <p>No services have been assigned yet.</p> : <p>Loading services…</p>}
    </section>
    <section className="admin-panel" id="profile"><span className="panel-kicker">YOUR PROFILE</span><h2>Bio and photo</h2>
      <form className="admin-form" onSubmit={save}>
        <label>Bio <textarea className="text-input" maxLength={600} value={bio} onChange={e => setBio(e.target.value)} /></label>
        <label>Photo URL <input className="text-input" type="url" maxLength={1000} placeholder="https://" value={image} onChange={e => setImage(e.target.value)} /></label>
        <button className="button button-purple" disabled={busy || !profile}>Save profile</button>
      </form>
    </section>
  </>;
}
