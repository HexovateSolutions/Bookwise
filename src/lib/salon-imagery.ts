const directory = "/images/salon/";

export const salonImages = {
  hero: directory + "salon-mirror.webp",
  interior: directory + "salon-interior.webp",
  cut: directory + "signature-cut.webp",
  color: directory + "gloss-and-tone.webp",
  facial: directory + "renewal-facial.webp",
  nails: directory + "classic-manicure.webp",
  makeup: directory + "event-makeup.webp",
  styling: directory + "hair-styling.webp",
} as const;

const assets = new Set<string>(Object.values(salonImages));
export const isSalonImage = (src: string) => assets.has(src);

export function serviceImage(slug: string, category: string): string {
  const bySlug: Record<string, string> = {
    "signature-cut": salonImages.cut,
    "gloss-and-tone": salonImages.color,
    "renewal-facial": salonImages.facial,
    "classic-manicure": salonImages.nails,
    "event-makeup": salonImages.makeup,
  };
  const byCategory: Record<string, string> = {
    HAIR: salonImages.cut, SKIN: salonImages.facial, NAILS: salonImages.nails, MAKEUP: salonImages.makeup,
  };
  return bySlug[slug] ?? byCategory[category] ?? salonImages.interior;
}

export function stylistDetailImage(serviceIds: string[], services: Array<{ id: string; slug: string; category: string }>): string {
  const service = services.find(item => serviceIds.includes(item.id));
  return service ? serviceImage(service.slug, service.category) : salonImages.styling;
}
