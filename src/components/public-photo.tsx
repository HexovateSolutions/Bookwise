import Image from "next/image";
import { safeHttpsUrl } from "@/lib/request-security";

export function PublicPhoto({ src, alt, sizes }: { src?: string | null; alt: string; sizes: string }) {
  if (!src || !safeHttpsUrl(src)) return null;
  return <Image className="public-photo" src={src} alt={alt} fill sizes={sizes} loading="lazy" />;
}
