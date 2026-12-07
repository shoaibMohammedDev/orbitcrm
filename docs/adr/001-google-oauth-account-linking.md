# ADR: Explicit Google OAuth Account Linking

**Status:** Accepted

**Decision:** OrbitCRM does not automatically link Google identities to existing user accounts based solely on matching email addresses.

## Context

Automatic OAuth account linking can introduce account-takeover risks when identity ownership and email verification are not sufficiently established.

## Decision

Google authentication and account linking are separate operations.

- Existing Google identities can authenticate normally.
- Unknown Google identities cannot automatically claim existing accounts.
- Existing users must authenticate first and explicitly initiate Google account linking.
- Linking requires verified Google identity and matching email ownership.
- Database uniqueness constraints enforce provider identity ownership.

## Consequences

**Positive**
- Prevents implicit identity linking.
- Maintains clear authentication boundaries.
- Reduces account-takeover risk from email collisions.

**Trade-offs**
- Users must authenticate using their existing method before connecting Google.
- First-time Google registration requires a separate, explicitly designed workflow.

## Future considerations

- Add explicit Google registration intent if required.
- Implement connected-account management.
- Provide clear frontend guidance for account-linking errors.
- Maintain comprehensive OAuth state, replay, and concurrency tests.
