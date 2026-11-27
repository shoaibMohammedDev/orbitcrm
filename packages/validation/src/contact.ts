import { z } from "zod";

export const contactSchema = z.object({
  // Free-text company name from the contact form, not a CRM company identifier.
  company: z.string().trim().max(200).optional(),
  email: z.string().trim().toLowerCase().email().max(320),
  message: z.string().trim().min(10).max(4000),
  name: z.string().trim().min(1).max(200),
  topic: z.enum(["contact", "pricing"]),
});

export type ContactSchemaInput = z.infer<typeof contactSchema>;
