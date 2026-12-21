import Link from "next/link";
export default function ForbiddenPage() {
  return <section className="not-found-page section-wrap"><div className="eyebrow">403 · ACCESS RESTRICTED</div><h1>This area is <em>private.</em></h1><p>Sign in with an account that has access, or return to your dashboard.</p><Link className="button button-purple" href="/login">Sign in</Link> <Link className="button button-quiet" href="/dashboard">Dashboard</Link></section>;
}
