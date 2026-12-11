# ResQ Kenya

ResQ Kenya is a responsive emergency response prototype for Kenya. It includes emergency reporting, an offline incident queue, first-aid references, emergency call shortcuts, authentication, role dashboards, county coverage, major-hospital contacts, and provider verification workflows.

> ResQ does not replace emergency services and is not yet a live nationwide dispatch service. Call 112 or 999 for direct emergency assistance.

## Features

- Public emergency dashboard with SOS report flow
- Device GPS consent and optional incident location capture
- Incident photo capture and first-aid reference image capture
- IndexedDB queue for reports created while offline
- Emergency call, hospital, ambulance, and rescue directories
- All 47 Kenyan counties
- Public and role-specific dashboard views:
  - Public user
  - Responder
  - Dispatcher
  - Super administrator
- Hospital and ambulance provider verification queue
- Account setup and sign-in recovery workflow
- Editable medical profile and consent preferences
- Emergency contact manager with verification status
- Authenticated password change
- One-time password reset links (requires Resend sender configuration)
- Argon2id password hashing
- JWT sessions and role-based API authorization
- Prisma/PostgreSQL data model
- Express API and Socket.IO real-time foundation
- PWA manifest and service worker
- Live Open-Meteo weather by selected Kenyan county
- East Africa Time clock and in-app calendar date
- Google Maps JavaScript API with geolocation and markers
- Framer Motion transitions, pulses, hover effects, and modal flips
- Reduced-motion accessibility support

## Technology

- React + TypeScript
- Tailwind CSS integration
- Framer Motion
- Lucide React
- Express
- Socket.IO
- PostgreSQL
- Prisma
- Dexie / IndexedDB
- Argon2id
- JSON Web Tokens
- Zod
- Vite

## Project structure

```text
src/App.tsx                 React application and dashboards
src/offlineDb.ts            IndexedDB incident and image queue
src/data/kenyaCounties.ts   47 Kenya counties
src/data/majorHospitals.ts  Major Kenya hospitals and contacts
api/server.js               Express API, auth, incidents, verification
prisma/schema.prisma        PostgreSQL and Prisma data model
public assets               PWA and static resources
manifest.webmanifest        PWA installation metadata
service-worker.js           Cache and sync foundation
INTEGRATIONS.md             External provider and service specification
IMPLEMENTATION.md           Implementation status and remaining work
```

## Install

Requirements:

- Node.js 20 or newer
- npm
- PostgreSQL for persistent production data

```powershell
npm.cmd install
```

## Run locally

Start the frontend:

```powershell
npm.cmd run dev -- --host 127.0.0.1
```

Start the API:

```powershell
npm.cmd run api:dev
```

Local addresses:

- Frontend: `http://127.0.0.1:5173`
- API health: `http://127.0.0.1:4000/api/health`
- API: `http://127.0.0.1:4000`

## Build

```powershell
npm.cmd run build
npm.cmd run preview
```

## PostgreSQL and Prisma

Copy the environment example:

```powershell
Copy-Item .env.example .env
```

Set `DATABASE_URL` and optional frontend variables in `.env`, then generate the client and migrate:

```powershell
npm.cmd run db:generate
npm.cmd run db:migrate
npm.cmd run db:studio
```

The API currently runs in demo memory when `DATABASE_URL` is not configured. Configure PostgreSQL before storing real users, medical profiles, incidents, provider verification, or dispatch records.

## Demo role accounts

The demo API includes separate test accounts for all dashboards:

| Role | Email | Password |
|---|---|---|
| Public user | `public@resq.test` | `ResQDemo123!` |
| Dispatcher | `dispatcher@resq.test` | `ResQDemo123!` |
| Ambulance responder | `responder@resq.test` | `ResQDemo123!` |
| Super administrator | `admin@resq.test` | `ResQDemo123!` |

Select the matching account type on the sign-in form. Production privileged accounts must be approved and provisioned by an administrator; public registration creates `USER` accounts only.

### Google Maps

Set `VITE_GOOGLE_MAPS_API_KEY` in `.env.local` or `.env`:

```text
VITE_GOOGLE_MAPS_API_KEY=your_browser_restricted_key
VITE_API_URL=http://127.0.0.1:4000
```

In Google Cloud:

- Enable Maps JavaScript API
- Restrict the key to approved localhost and production HTTP referrers
- Enable billing only if required by the selected Google project
- Do not expose server-only credentials through `VITE_*` variables
- Call Routes/Directions APIs through a restricted backend rather than exposing a secret key

Without a key, the app retains its visual preview map and clearly labels it as a preview.

## Deployment

For Render and Supabase PostgreSQL setup, see [DEPLOYMENT.md](DEPLOYMENT.md).

## API endpoints

### Public

- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/recovery`
- `POST /api/incidents`

### Authenticated

- `GET /api/auth/me`
- `PATCH /api/auth/password`
- `GET /api/incidents`
- `GET /api/audit-logs` - Dispatcher or admin
- `PATCH /api/incidents/:id/status` - Dispatcher or admin
- `GET /api/verifications` - Dispatcher or admin
- `POST /api/verifications` - Admin
- `PATCH /api/verifications/:id/status` - Admin

## User roles

- `USER` - Public emergency reporting and personal records
- `RESPONDER` - Accepted assignment and response status
- `DISPATCHER` - Incident and ambulance coordination
- `ADMIN` - Full organization, user, county, provider, content, and audit administration

## Provider verification

Hospital and ambulance records must be independently verified before publication. Verification should include:

- Official registered name
- Public telephone number
- County and physical address
- Operating license or supporting documents
- Emergency coverage area
- Operating hours
- Vehicle and responder records
- Data-sharing and privacy agreement

Never mark a provider as nearest or available based only on office location. Live dispatch requires verified vehicle location and responder availability.

## Security requirements

Before production:

- Set a strong `JWT_SECRET`
- Serve the frontend and API over HTTPS
- Configure secure CORS origins
- Add HTTP-only, short-lived sessions or secure JWT handling
- Implement MFA for dispatcher, responder, and administrator accounts
- Encrypt MFA secrets and sensitive medical fields
- Connect PostgreSQL instead of demo memory
- Set incident and location retention/deletion jobs
- Protect child accounts with additional consent and data safeguards
- Complete a Kenya Data Protection Act compliance review
- Complete independent security and penetration testing
- Enable audit logging in permanent storage

## External integrations

Live integrations require credentials and formal agreements:

- Google Maps Platform
- Africa's Talking SMS
- Firebase Cloud Messaging
- Cloudinary or S3-compatible storage
- Socket.IO providers and dispatch vehicles
- Kenya national dispatch authority and approved providers

See [INTEGRATIONS.md](INTEGRATIONS.md) for the integration specification.

## Emergency safety notice

- SOS reports do not automatically contact responders.
- A PWA cannot silently guarantee SMS delivery.
- A straight-line location estimate is approximate, not road ETA.
- Only verified, acknowledged responders may receive patient details.
- Medical guidance must be reviewed by qualified professionals.
- First aid must not delay calling 112 or 999.

## Official references

- Kenya Ministry of Health: https://health.go.ke/
- Communications Authority of Kenya: https://www.ca.go.ke/
- Office of the Data Protection Commissioner: https://www.odpc.go.ke/
- Google Maps Platform: https://developers.google.com/maps
- Africa's Talking: https://africastalking.com/
- St John Ambulance Kenya: https://stjohnkenya.org/
