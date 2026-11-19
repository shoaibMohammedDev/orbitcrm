import { LegalPage } from "@/features/marketing/components/legal-page";

const sections = [
  {
    title: "Current status",
    body: [
      "OrbitCRM is in a frontend preview stage. Accounts, workspaces, billing, and customer records are not yet processed by a production service.",
      "The preview forms on this site do not transmit or store submissions. Do not enter personal, confidential, or sensitive information.",
    ],
  },
  {
    title: "Information the product will process",
    body: [
      "When the service becomes available, it is expected to process account details (such as name and email address), workspace membership and role data, customer records entered by customers, and technical data required to operate the service.",
      "The final policy will identify each category, its purpose, and its legal basis where required.",
    ],
  },
  {
    title: "How information will be used",
    body: [
      "The intended purposes are providing the workspace, authenticating users, maintaining security, supporting customers, and producing aggregate reporting for the workspace.",
      "The final policy will describe any additional uses and the choices available to customers.",
    ],
  },
  {
    title: "Retention and deletion",
    body: [
      "Retention periods, deletion workflows, and backup handling will be documented before customer onboarding. They will distinguish between account data and records owned by a workspace.",
    ],
  },
  {
    title: "Processors and transfers",
    body: [
      "The production service is expected to rely on infrastructure and service providers. The final policy will list relevant processor categories, locations, and safeguards for international transfers.",
    ],
  },
  {
    title: "Your rights",
    body: [
      "Depending on location, individuals may have rights to access, correct, delete, or restrict processing of their personal data, and to object to certain processing.",
      "A verified request process and a dedicated contact channel will be published with the final policy.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      description="An outline of the privacy topics the published policy will cover. It is not yet a policy and describes no current production data practices."
      eyebrow="Privacy"
      sections={sections}
      title="Privacy policy outline"
    />
  );
}
