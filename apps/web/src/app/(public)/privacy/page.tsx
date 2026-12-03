import type { Metadata } from "next";

import { LegalPage } from "@/features/marketing/components/legal-page";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How OrbitCRM collects, uses, shares, and retains personal data.",
  alternates: { canonical: "/privacy" },
};

const sections = [
  {
    title: "Who we are and how to contact us",
    body: [
      "OrbitCRM operates the OrbitCRM website and CRM service (the Service). This notice explains how we handle personal data when you visit the website, create an account, use a workspace, or contact us.",
      "For privacy questions or requests, email shoaib.dev71@gmail.com. We may ask for information to verify your identity before acting on a request.",
    ],
  },
  {
    title: "Our roles",
    body: [
      "We are the controller for account, authentication, security, service-usage, and website-enquiry data. We decide why and how that data is processed.",
      "When a workspace customer stores personal data about its leads, contacts, deals, or other business records in the Service, that customer is the controller and we act as processor, handling the data on the customer's instructions. This notice mainly covers data for which we are controller. If you are a contact in a customer's workspace, direct requests to that customer; we will help them respond.",
    ],
  },
  {
    title: "Information we collect",
    body: [
      "Account and profile: name, email address, avatar URL, email verification status, and a salted scrypt password hash. We never store your raw password. If you sign in with Google, we receive and store your Google account identifier, linked email address, name, and avatar URL.",
      "Authentication and security: IP address, user agent, sign-in and account activity timestamps, a SHA-256 hash of your session token, session expiry and last-used times, MFA settings with an encrypted TOTP secret and hashed recovery codes, and hashes of password-reset and email-verification tokens. Raw session tokens and raw links are not stored.",
      "Workspace data: workspace name, logo URL and description; membership and role records; invitations including the invitee's email address and a hash of the invitation token; and the CRM records users choose to enter, such as leads, contacts, companies, deals, activities, tasks, notes, custom fields, and imported files.",
      "AI features: if you use the copilot, we process workspace knowledge-base text, CRM snapshots you choose to sync, and the questions you ask to generate embeddings and answers.",
      "Website and communications: the content of messages you send through the contact form (name, email, company, topic, and message). These messages are delivered to our inbox and are not stored in the CRM database. Do not include sensitive personal data or customer records in a contact message.",
      "Technical and usage data: essential cookie data, rate-limit counters, and server or platform logs that record requests, errors, and security events.",
    ],
  },
  {
    title: "How we use data and our legal bases",
    body: [
      "We use data to create and administer accounts, authenticate sign-in, manage workspaces and memberships, deliver the CRM features you request, send transactional emails such as verification, password-reset, and invitation messages, keep the Service secure, prevent abuse, maintain audit trails, troubleshoot problems, and respond to enquiries.",
      "Where you have an account with us, we rely on performance of our contract with you to provide the Service and support. We rely on legitimate interests for security, abuse prevention, audit logging, and service improvement, and to respond to business enquiries. We rely on legal obligations where we must retain or disclose information. Where consent is required for a specific use, we ask for it and you can withdraw it.",
      "We do not sell personal data, use it for advertising, or make decisions about you based solely on automated processing that produce legal or similarly significant effects.",
    ],
  },
  {
    title: "Cookies and sessions",
    body: [
      "We use a single essential cookie named orbitcrm_session to keep you signed in. It is HttpOnly, SameSite=Lax, and Secure in production. A session lasts at most seven days and expires after 12 hours of inactivity. We store only a SHA-256 hash of the token on our systems.",
      "We do not use advertising, analytics, or third-party tracking cookies.",
    ],
  },
  {
    title: "Who we share data with",
    body: [
      "Neon provides our managed PostgreSQL database. Upstash provides managed Redis used for active sessions and rate limiting. Google provides Google Identity for OAuth sign-in and Google Gemini for AI embeddings and chat when you use the copilot. Mailjet delivers transactional emails such as verification links, password resets, and invitations. Vercel hosts the website, and Render hosts the API, worker, and internal AI copilot.",
      "If a workspace configures an integration or webhook, we send the event data you configure to that destination; the operator of that destination controls what happens next.",
      "We may also disclose data to professional advisers, auditors, or authorities where required by law or to protect rights and safety.",
      "Some providers process data in countries other than yours, including the United States. Where required, we rely on the safeguards and data-processing terms offered by those providers.",
    ],
  },
  {
    title: "Retention and deletion",
    body: [
      "We keep account and workspace data while your account or workspace is active. You can export your account data and delete your account from account settings. Deleting an account removes the user record and associated sessions, tokens, memberships, MFA data, and preferences. If you were the sole member of a workspace, that workspace and its records are deleted as well. If other members remain, workspace records stay with the workspace and its remaining owners.",
      "Sessions expire after seven days or 12 hours idle. Revoked and expired session records remain as security audit data until the account is deleted.",
      "Password-reset links expire after 30 minutes, email-verification links after 24 hours, and workspace invitations after seven days. Expired tokens cannot be used; their records are removed when the related account or workspace is deleted.",
      "Audit events are retained while the workspace exists so activity can be reviewed. When you delete an account or workspace, related audit records are deleted with it.",
      "Contact-form messages are delivered by email and kept in our mailbox as long as needed to answer the enquiry. Encrypted database backups, where enabled, are retained for up to 30 days. Server logs are kept only as long as needed for security and troubleshooting, then rotated.",
      "AI knowledge-base text remains until it is deleted or replaced. A synced CRM snapshot is replaced the next time the workspace syncs.",
    ],
  },
  {
    title: "Security",
    body: [
      "We use TLS, salted scrypt password hashing, one-way hashing for session and link tokens, AES-256-GCM encryption for integration and MFA secrets, HttpOnly cookies, session revocation, role-based access controls, audit logging, and workspace isolation. No system is completely secure, so please use a strong, unique password and tell us promptly if you suspect unauthorized access.",
    ],
  },
  {
    title: "Your rights",
    body: [
      "Depending on where you live, including in the EEA, UK, or California, you may have rights to access, correct, delete, or restrict processing of your personal data, receive a copy in a portable format, object to certain processing, and withdraw consent where consent is used. You can export or delete your account from account settings, or email shoaib.dev71@gmail.com to make a request.",
      "We will verify requests and respond within the time required by applicable law. You may use an authorized agent where permitted. If you are unhappy with our response, you may complain to your local data-protection authority.",
      "For personal data controlled by a workspace customer, contact that customer directly; we assist them in handling requests.",
    ],
  },
  {
    title: "Children",
    body: [
      "The Service is not directed to children under 16. We do not knowingly collect personal data from them. If you believe a child has provided data, email us and we will delete it.",
    ],
  },
  {
    title: "Changes to this notice",
    body: [
      "We may update this notice as the Service changes. We will post the new version at /privacy with an updated effective date. For material changes, we will provide a prominent notice on the website before the change takes effect where practicable.",
    ],
  },
  {
    title: "Contact",
    body: [
      "Questions, requests, and complaints about this notice or our data practices: shoaib.dev71@gmail.com.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      description="How OrbitCRM collects, uses, shares, and retains personal data."
      effectiveDate="3 December 2026"
      eyebrow="Privacy"
      sections={sections}
      title="Privacy policy"
    />
  );
}
