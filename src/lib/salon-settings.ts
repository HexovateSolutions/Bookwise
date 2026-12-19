import { z } from "zod";

export const salonSettingsInput = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  timezone: z.string().trim().min(1).max(80).refine((value) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, "Use an IANA timezone such as Asia/Karachi.").optional(),
  currency: z.string().trim().length(3).optional(),
  address: z.string().trim().max(300).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email().max(254).optional(),
  bookingLeadMinutes: z.number().int().min(0).max(10080).optional(),
  bookingWindowDays: z.number().int().min(1).max(365).optional(),
  cancellationHours: z.number().int().min(0).max(720).optional(),
  slotIntervalMinutes: z.number().int().min(5).max(60).optional(),
  bufferMinutes: z.number().int().min(0).max(120).optional(),
  manualApproval: z.boolean().optional(),
  cancellationPolicy: z.string().trim().max(1000).optional(),
});
