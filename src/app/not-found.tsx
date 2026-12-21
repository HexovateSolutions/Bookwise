import Link from "next/link";
export default function NotFound() {
  return <section className="not-found-page section-wrap"><div className="eyebrow">404 · PAGE NOT FOUND</div><h1>That page <em>isn’t here.</em></h1><p>The link may have changed. You can return to the salon homepage.</p><Link className="button button-purple" href="/">Back to home</Link></section>;
}
