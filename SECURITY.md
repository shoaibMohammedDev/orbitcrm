# Security policy

## Supported versions

| Version             | Supported |
| ------------------- | --------- |
| `main` (current)    | Yes       |
| Older branches/tags | No        |

Only the current `main` branch receives security fixes. No released or versioned support
window is defined yet.

## Reporting a vulnerability

Please use GitHub's **private vulnerability reporting** for this repository (Security → Report a
vulnerability). If that channel is unavailable, contact the maintainer privately via the profile
linked from the [project README](README.md). Do not open a public issue for a security problem.
Include the affected component, steps to reproduce, the impact, and any suggested mitigation. The
supporting security model is summarized in the [project README](README.md).

## Response target (proposal, not a promise)

This is a target we intend to work toward, not a contractual commitment: acknowledge a
report within three business days, provide an initial assessment within ten business days,
and share a remediation plan once the issue is confirmed. Timing depends on severity and
available capacity.

## Safe harbor

We will not pursue legal action against a researcher who, in good faith, discovers and
reports a vulnerability in accordance with this policy, avoids privacy violations, does not
degrade or destroy data, and does not access or modify data belonging to others. This
statement is a template and must be reviewed by counsel before it is relied upon.

## Incident response ownership

Incident response is owned by the **Engineering lead / incident-response owner (to be
assigned)**. Until that role is assigned, reports are triaged by the engineering team via
the contact above. Encrypted backup and restore scripts are in `infrastructure/scripts/`.
