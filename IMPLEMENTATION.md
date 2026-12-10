# ResQ Kenya Implementation Status

## Implemented

- React, TypeScript, Tailwind CSS, Framer Motion, and Lucide frontend
- Public emergency dashboard and SOS preview
- Nearby facilities and emergency number views
- First-aid category view
- Express API and Socket.IO server
- Prisma PostgreSQL schema for users, incidents, dispatch, responders, providers, hospitals, tracking, notifications, geography, guides, and audits
- Argon2id password hashing
- JWT sessions
- Role-based API authorization
- GPS consent fields and incident ownership
- Incident status update endpoint for dispatcher and administrator roles
- Audit event endpoint for dispatcher and administrator roles
- IndexedDB offline incident queue
- PWA manifest and service-worker cache
- Demo incident creation and status workflow

## Remaining production work

1. Configure PostgreSQL and run migrations.
2. Add an authenticated login/register UI and session storage policy.
3. Implement MFA enrollment and verification for privileged accounts.
4. Encrypt MFA secrets and sensitive medical fields at the application or database layer.
5. Create dispatcher and responder assignment screens using authenticated API access.
6. Add Google Maps keys and real facility/route data.
7. Contract and verify ambulance providers.
8. Integrate an approved SMS provider and consent-based emergency-contact notifications.
9. Configure Firebase Cloud Messaging and device subscriptions.
10. Establish 922/government integration through formal authorisation.
11. Review first-aid content with qualified medical professionals.
12. Complete privacy, retention, children's-data, threat, and penetration reviews.
13. Replace demo incident storage with PostgreSQL before public deployment.

## Status workflow

SOS received → Pending dispatch → Ambulance assigned → Responding → Arrived → Patient handed over → Closed

No UI or API response may mark a responder as assigned until an authorised assignment exists in the database.
