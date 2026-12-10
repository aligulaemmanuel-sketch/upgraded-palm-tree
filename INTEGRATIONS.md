# ResQ Kenya Integration Specification

## Safety boundary

ResQ is a prototype until ambulance providers, dispatch authorities, and medical reviewers approve live operations. The UI must never claim that responders were contacted or that an ambulance was assigned without responder acknowledgement.

## Phase 1: Authentication and reporting

- Argon2id password hashing
- One-hour JWT sessions
- Role-based access for USER, RESPONDER, DISPATCHER, and ADMIN
- MFA required for RESPONDER, DISPATCHER, and ADMIN accounts
- GPS sharing only after consent
- Audit log for incident creation and status changes
- Data retention and deletion jobs for expired incidents and location history

## Google Maps Platform

Required environment variables:

- `GOOGLE_MAPS_API_KEY`
- Restrict the key by API and application origin
- Use Maps JavaScript API for the public map
- Use Places API for approved facilities
- Use Routes API for road distance and ETA
- Use street-distance values only after routing succeeds
- Offline clients must label straight-line estimates as approximate

## SMS: Africa's Talking

Required environment variables:

- `AFRICASTALKING_USERNAME`
- `AFRICASTALKING_API_KEY`
- `AFRICASTALKING_SENDER_ID`

SMS fallback must open the device messaging composer or use an approved provider integration. A PWA cannot silently guarantee SMS delivery.

## Push notifications: Firebase Cloud Messaging

- Store explicit notification consent per user
- Use least-privilege service credentials on the backend
- Never include full medical history or live location in notification text
- Route users to an authenticated incident detail view

## Socket.IO

- Authenticate every socket connection
- Join role-specific incident rooms
- Emit only location/status fields permitted for the assignment
- Reject responder room joins without an assigned dispatch

## Storage

Use S3-compatible storage or Cloudinary for reviewed first-aid media. Encrypt sensitive data at rest and in transit. Keep provider licence documents and medical reviews access controlled.

## National dispatch

Do not assume SHA 922 exposes a public API. Establish written authorisation and obtain technical documentation before any integration. If no API exists, the platform must provide call shortcuts and structured handoff rather than claiming dispatch capability.

## Provider verification

Before a provider appears as available, require:

- Written provider verification
- Vehicle and responder authorisation
- Live vehicle availability feed or dispatcher acknowledgement
- Coverage area and operating hours
- Privacy and data-sharing agreement
- Rates, liability, and escalation procedures

## Kenya data protection

Before production:

- Record lawful basis and consent
- Complete a privacy impact assessment
- Minimise location and medical data collection
- Define retention and deletion schedules
- Support access, correction, and deletion requests
- Apply extra safeguards to child accounts
- Maintain dispatch and security audit logs
- Complete independent security testing

## Official resources

- Kenya Ministry of Health: https://health.go.ke/
- Communications Authority of Kenya: https://www.ca.go.ke/
- Office of the Data Protection Commissioner: https://www.odpc.go.ke/
- Google Maps Platform: https://developers.google.com/maps
- Africa's Talking: https://africastalking.com/
- St John Ambulance Kenya: https://stjohnkenya.org/
