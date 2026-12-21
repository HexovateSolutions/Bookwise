"use client";

import Image from "next/image";
import { useState } from "react";
import { safeHttpsUrl } from "@/lib/request-security";
import { isSalonImage, salonImages } from "@/lib/salon-imagery";

type Props = { src?: string | null; fallbackSrc?: string; fallbackAlt?: string; fallbackLabel?: string; alt: string; sizes: string };

function Photo({ src, fallbackSrc, fallbackAlt, fallbackLabel, alt, sizes }: Props) {
  const [failed, setFailed] = useState(false);
  const preferred = src && (isSalonImage(src) || safeHttpsUrl(src)) ? src : null;
  const image = failed ? fallbackSrc : preferred ?? fallbackSrc;
  if (!image || (!isSalonImage(image) && !safeHttpsUrl(image))) return null;
  const showingFallback = !preferred || failed;
  return <>
    <Image className={image === salonImages.facial ? "public-photo public-photo-facial" : "public-photo"} src={image} alt={showingFallback ? fallbackAlt ?? alt : alt} fill sizes={sizes} loading="lazy"
      onError={() => { if (image !== fallbackSrc) setFailed(true); }} />
    {showingFallback && fallbackLabel && <span className="portrait-index">{fallbackLabel}</span>}
  </>;
}

export function PublicPhoto(props: Props) {
  return <Photo key={props.src ?? props.fallbackSrc ?? ""} {...props} />;
}
