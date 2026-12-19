export function signInToBookHref(input: { serviceId: string; stylistId?: string; rescheduleId?: string | null }): string {
  const bookingQuery = new URLSearchParams({ service: input.serviceId });
  if (input.stylistId) bookingQuery.set("stylist", input.stylistId);
  if (input.rescheduleId) bookingQuery.set("reschedule", input.rescheduleId);
  const callbackUrl = `/book?${bookingQuery.toString()}`;
  return `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`;
}
