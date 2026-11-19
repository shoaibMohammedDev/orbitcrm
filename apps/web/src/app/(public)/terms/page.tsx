import { LegalPage } from "@/features/marketing/components/legal-page";

const sections = [
  {
    title: "Status of this document",
    body: [
      "OrbitCRM is not yet offered as a paid or generally available service. This outline describes the terms that will govern use once a reviewed agreement is published.",
      "Nothing in this placeholder constitutes an offer, warranty, or commitment.",
    ],
  },
  {
    title: "Accounts and workspaces",
    body: [
      "The final terms will describe eligibility, account security responsibilities, workspace ownership, member roles, and what happens when an owner or member leaves.",
    ],
  },
  {
    title: "Acceptable use",
    body: [
      "Customers will be responsible for the lawful use of the workspace and for ensuring they have the rights required to store the customer records they add.",
      "Prohibited uses, enforcement steps, and suspension conditions will be defined in the published terms.",
    ],
  },
  {
    title: "Customer data",
    body: [
      "Records entered into a workspace remain the responsibility of the customer. The final agreement will set out how the service processes that data on the customer's behalf.",
    ],
  },
  {
    title: "Fees and billing",
    body: [
      "No fees are charged during the preview stage, and no payment method is collected. Plan tiers, billing cadence, taxes, refunds, and cancellation will be published before paid onboarding.",
    ],
  },
  {
    title: "Availability, changes, and liability",
    body: [
      "Service levels, maintenance windows, change-notification practices, disclaimers, and liability limits will be drafted and reviewed before launch.",
    ],
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      description="An outline of the topics the published terms of service will cover. It is not yet an agreement and creates no obligations."
      eyebrow="Terms"
      sections={sections}
      title="Terms of service outline"
    />
  );
}
