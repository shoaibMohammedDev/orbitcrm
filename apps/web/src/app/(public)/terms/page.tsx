import type { Metadata } from "next";

import { LegalPage } from "@/features/marketing/components/legal-page";

export const metadata: Metadata = {
  title: "Terms of service (draft)",
  description: "Draft terms of service for OrbitCRM. Not yet a binding agreement.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/terms" },
};

const sections = [
  {
    title: "Draft pending legal review",
    body: [
      "These are substantive draft terms, not a binding agreement. They have not been reviewed by counsel and create no rights or obligations for either party. A reviewed version will replace them before the service is offered to customers.",
      "Effective date: [PLACEHOLDER — to be inserted after legal review]. Until then, this draft has no effective date.",
    ],
  },
  {
    title: "Parties and scope",
    body: [
      "The reviewed terms are intended to govern use of the OrbitCRM website and service by a workspace-owning customer and its authorized members. The customer is responsible for its members' use of the workspace.",
      "The precise allocation of responsibilities between OrbitCRM and the customer, including which party acts as controller for particular data, is a draft and must be confirmed by counsel.",
    ],
  },
  {
    title: "Accounts and workspaces",
    body: [
      "Eligibility criteria, account security responsibilities, workspace ownership, member roles, and the handling of an owner or member leaving are to be defined in the reviewed agreement.",
      "Users are responsible for safeguarding their credentials and for notifying us of suspected unauthorized access. Detailed obligations and notice periods are not yet specified in this draft.",
    ],
  },
  {
    title: "Acceptable use",
    body: [
      "Customers will be responsible for lawful use of the workspace and for ensuring they have the rights required to store the customer records they add.",
      "Prohibited uses, enforcement steps, and suspension conditions will be defined in the published terms. Nothing here is an exhaustive list or a committed enforcement policy.",
    ],
  },
  {
    title: "Customer data",
    body: [
      "Records entered into a workspace remain the responsibility of the customer. The reviewed agreement will set out how OrbitCRM processes that data on the customer's behalf, including the roles described in the draft privacy notice at /privacy.",
      "No data processing agreement is in place today, and no commitments about data location, subprocessors, or retention are made by this draft.",
    ],
  },
  {
    title: "Fees and billing",
    body: [
      "No fees are charged during the preview stage, and no payment method is collected. Plan tiers, billing cadence, taxes, refunds, and cancellation will be published before paid onboarding.",
      "This draft does not offer a price, discount, or billing commitment of any kind.",
    ],
  },
  {
    title: "Availability, changes, and liability",
    body: [
      "Service levels, maintenance windows, change-notification practices, disclaimers, and liability limits will be drafted and reviewed before launch.",
      "No availability guarantee, warranty, or liability cap is promised in this draft, and no such term should be inferred from it.",
    ],
  },
  {
    title: "Privacy",
    body: [
      "The draft privacy notice at /privacy describes the personal data the service is designed to process and the topics a published notice will cover. It is also subject to legal review.",
    ],
  },
  {
    title: "Governing law and disputes",
    body: [
      "The governing law, venue, and dispute-resolution process are to be decided and confirmed by counsel. This draft makes no election on those points.",
    ],
  },
  {
    title: "Changes to these terms",
    body: [
      "The reviewed agreement will carry an effective date and will describe how changes are communicated. Material changes will be published before they take effect.",
      "Until a reviewed version is published, this draft is an outline only and is not an offer, warranty, or commitment.",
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
