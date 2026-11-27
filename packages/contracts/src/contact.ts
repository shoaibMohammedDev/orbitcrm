export interface ContactInput {
  // Free-text company name from the contact form, not a CRM company identifier.
  company?: string | undefined;
  email: string;
  message: string;
  name: string;
  topic: "contact" | "pricing";
}
