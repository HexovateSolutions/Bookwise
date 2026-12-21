"use client";
import Link from "next/link";
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <section className="not-found-page section-wrap" role="alert"><div className="eyebrow">SOMETHING WENT WRONG</div><h1>Let’s try <em>again.</em></h1><p>We couldn’t load this page. Check your connection and try again.</p><button className="button button-purple" onClick={reset}>Try again</button> <Link className="button button-quiet" href="/">Back to home</Link></section>;
}
