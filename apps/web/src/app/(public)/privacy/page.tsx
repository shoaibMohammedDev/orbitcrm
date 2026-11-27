import type { Metadata } from "next";

import { LegalPage } from "@/features/marketing/components/legal-page";

export const metadata: Metadata = {
  title: "Privacy policy (draft)",
  description: "Draft privacy notice for OrbitCRM. Not yet a binding policy.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/privacy" },
};

const sections = [
  {
    title: "Draft pending legal review",
    body: [
      "This is a substantive policy draft, not a binding privacy notice. It has not been reviewed by counsel and creates no rights or obligations. A reviewed version will replace it before the service is offered to customers.",
      "Effective date: [PLACEHOLDER — to be inserted after legal review]. Until then, this page has no effective date.",
    ],
  },
  {
    title: "Who we are and our roles",
    body: [
      "OrbitCRM operates this website and the CRM service. For account, authentication, service-security and website-enquiry data, we act as the controller — we decide why and how that data is processed.",
      "Where a workspace customer enters personal data about its own leads, contacts or deals into the service, that customer is the controller and OrbitCRM acts as its processor, handling the data on the customer's instructions. This role allocation is a draft and must be confirmed by counsel.",
    ],
  },
  {
    title: "Information we process",
    body: [
      "Account and profile details: name, email address, avatar URL, and a salted password hash. The raw password is never stored.",
      "Session and security data: IP address, user agent, and a one-way hash of the session token. The raw token is not stored.",
      "Workspace administration data: membership and role records, and invitation email addresses with a hash of the invitation token.",
      "Workspace customer records: the lead, contact and deal fields that users choose to enter, such as names, email addresses, phone numbers, company details and deal information.",
      "Operational data: audit event metadata about actions in a workspace, and the content of messages sent through the public contact form. Do not include sensitive personal data or customer records in a contact message.",
    ],
  },
  {
    title: "Purposes and legal bases",
    body: [
      "We use the information above to provide and authenticate access to the service, administer workspaces and memberships, maintain security and an audit trail, respond to support and contact enquiries, and produce aggregate reporting within a workspace.",
      "The legal basis for each purpose, including where consent or legitimate interests are relied on, is to be confirmed by counsel and will be stated in the reviewed notice. We do not state a legal basis in this draft.",
    ],
  },
  {
    title: "Retention and deletion",
    body: [
      "Retention periods are to be decided. The reviewed notice will set out how long each category of data is kept, how account data is distinguished from records owned by a workspace, and how backups are handled.",
      "No retention period, deletion workflow, or backup schedule is committed in this draft, and none should be inferred from it.",
    ],
  },
  {
    title: "Processors and subprocessors",
    body: [
      "The service relies on a PostgreSQL database host, a Redis host for caching and throttling, Google Identity for OAuth sign-in, and an SMTP provider for transactional email. A final list of processors, their locations, and safeguards for international transfers will be published with the reviewed notice.",
      "No data processing agreements or completed subprocessor list exist yet; the categories above are indicative only.",
    ],
  },
  {
    title: "Your rights",
    body: [
      "Depending on where you live, you may have rights to access, correct, delete, or restrict processing of your personal data, to receive a portable copy, and to object to certain processing. Where a workspace customer controls the data, requests may need to be directed to that customer.",
      "A verified request process and a dedicated contact channel will be published with the reviewed notice. Neither is available today.",
    ],
  },
  {
    title: "Changes to this policy",
    body: [
      "We may update this notice as the service and the legal review progress. The reviewed version will carry an effective date, and material changes will be communicated before they take effect.",
      "Until that version is published, this draft is the only statement available and should not be relied upon as a privacy policy.",
    ],
  },
  {
    title: "Contact",
    body: [
      "For questions about this draft or about data handling, contact security@orbitcrm.example (PLACEHOLDER — replace with a monitored address before publication). Do not send sensitive personal data or customer records to this address.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      description="Draft outline of the topics the published privacy policy will cover. It is not yet a binding policy."
      eyebrow="Privacy"
      sections={sections}
      title="Privacy policy (draft)"
    />
  );
}
