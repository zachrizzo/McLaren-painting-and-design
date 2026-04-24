import { z } from "zod";

// ─────────────────────────────────────────────────────────────────────────────
// Shared Zod schemas for API route validation
// ─────────────────────────────────────────────────────────────────────────────

export const QuoteRequestSchema = z.object({
  // Honeypot — must be empty. Bots usually fill this.
  website: z.string().max(0).optional(),

  jobType: z.enum(["interior", "exterior", "commercial", "repair", "deck"]),
  addressLine: z.string().min(3).max(200).optional(),
  city: z.string().max(80).optional(),
  state: z.string().length(2).optional(),
  zip: z.string().regex(/^\d{5}$/).optional(),
  sqft: z.number().int().positive().optional(),
  rooms: z.array(z.any()).optional(),
  surfaces: z.array(z.any()).optional(),
  addOns: z.record(z.boolean()).optional(),
  condition: z.number().int().min(1).max(5).optional(),
  photos: z.array(z.string().url()).max(12).optional(),

  firstName: z.string().min(1).max(80),
  lastName: z.string().max(80).optional(),
  email: z.string().email(),
  phone: z.string().min(7).max(30),
  preferredWindow: z.string().max(80).optional(),

  quoteLow: z.number().nonnegative().optional(),
  quoteMid: z.number().nonnegative().optional(),
  quoteHigh: z.number().nonnegative().optional(),
  quoteHours: z.number().int().nonnegative().optional(),
  quoteDays: z.number().int().nonnegative().optional(),

  notes: z.string().max(2000).optional(),
  utm: z.record(z.string()).optional(),
  referer: z.string().max(500).optional(),
  userAgent: z.string().max(500).optional(),
});
export type QuoteRequest = z.infer<typeof QuoteRequestSchema>;

export const ContactRequestSchema = z.object({
  website: z.string().max(0).optional(),
  name: z.string().min(1).max(120),
  email: z.string().email(),
  phone: z.string().max(30).optional(),
  message: z.string().min(5).max(2000),
  referer: z.string().max(500).optional(),
  userAgent: z.string().max(500).optional(),
});
export type ContactRequest = z.infer<typeof ContactRequestSchema>;
