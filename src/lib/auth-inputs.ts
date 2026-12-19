import { z } from "zod";

export const authPolicy = {
  sessionMaxAgeSeconds: 8 * 60 * 60,
  loginAttempts: 10,
  loginWindowSeconds: 15 * 60,
  registrationAttempts: 6,
  registrationWindowSeconds: 60 * 60,
  resetIpAttempts: 15,
  resetEmailAttempts: 4,
  resetWindowSeconds: 60 * 60,
  resetCompletionAttempts: 10,
  resetTokenLifetimeMs: 30 * 60_000,
} as const;

const emailInput = z.string().trim().email().max(254).transform((email) => email.toLowerCase());

export const registrationInput = z.object({
  name: z.string().trim().min(2).max(80),
  email: emailInput,
  password: z.string().min(10).max(128),
  phone: z.string().trim().max(30).optional(),
});

export const passwordResetRequestInput = z.object({ email: emailInput });

export const passwordResetCompleteInput = z.object({
  token: z.string().min(32).max(128),
  password: z.string().min(10).max(128),
});
