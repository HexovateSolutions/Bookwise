export const demoServices = [
  { id: "demo-cut", slug: "signature-cut", name: "Signature cut", category: "HAIR", description: "A considered cut, wash and finish tailored to your hair.", includes: ["Consultation", "Wash and cut", "Blow dry"], durationMinutes: 60, price: 68, priceEstimate: false, active: true },
  { id: "demo-color", slug: "gloss-and-tone", name: "Gloss & tone", category: "HAIR", description: "A soft, dimensional refresh with a glossy finish.", includes: ["Color consultation", "Gloss", "Style"], durationMinutes: 90, price: 112, priceEstimate: true, active: true },
  { id: "demo-facial", slug: "renewal-facial", name: "Renewal facial", category: "SKIN", description: "A restorative facial with a gentle, personalized treatment.", includes: ["Skin consultation", "Cleanse and exfoliation", "Hydrating mask"], durationMinutes: 60, price: 95, priceEstimate: false, active: true },
  { id: "demo-manicure", slug: "classic-manicure", name: "Classic manicure", category: "NAILS", description: "A clean shape, cuticle care and a polished finish.", includes: ["Shape and cuticle care", "Hand massage", "Polish"], durationMinutes: 45, price: 48, priceEstimate: false, active: true },
  { id: "demo-makeup", slug: "event-makeup", name: "Event makeup", category: "MAKEUP", description: "A polished look for your next occasion.", includes: ["Skin prep", "Custom makeup", "Finishing touches"], durationMinutes: 75, price: 88, priceEstimate: true, active: true },
];

export const demoStylists = [
  { id: "demo-stylist-1", name: "Maya Chen", image: null, bio: "Thoughtful cuts and effortless color.", services: [{ serviceId: "demo-cut" }, { serviceId: "demo-color" }], workingHours: [2, 3, 4, 5, 6].map((weekday) => ({ weekday, startMin: 540, endMin: 1020, active: true })) },
  { id: "demo-stylist-2", name: "Amara James", image: null, bio: "Skin-first treatments and quiet rituals.", services: [{ serviceId: "demo-facial" }, { serviceId: "demo-makeup" }], workingHours: [2, 3, 4, 5, 6].map((weekday) => ({ weekday, startMin: 540, endMin: 1020, active: true })) },
  { id: "demo-stylist-3", name: "Sofia Reyes", image: null, bio: "Modern nails with a soft touch.", services: [{ serviceId: "demo-manicure" }], workingHours: [2, 3, 4, 5, 6].map((weekday) => ({ weekday, startMin: 540, endMin: 1020, active: true })) },
];
