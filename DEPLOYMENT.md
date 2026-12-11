# Deploy ResQ Kenya to Render and Supabase

## 1. Create the Supabase project

1. Create a PostgreSQL project in Supabase.
2. Open **Project Settings → Database**.
3. Copy the **connection pooling** URI for `DATABASE_URL`.
4. Copy the **direct connection** URI for `DIRECT_DATABASE_URL`.
5. Replace `[YOUR-PASSWORD]` in both URIs with the database password.

Recommended Supabase format:

```text
DATABASE_URL=postgresql://postgres.dnxccqxurczkserjvqxh:[PASSWORD]@aws-1-eu-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true
DIRECT_DATABASE_URL=postgresql://postgres.dnxccqxurczkserjvqxh:[PASSWORD]@aws-1-eu-west-1.pooler.supabase.com:5432/postgres
```

These are the project-provided pooler endpoints for the `eu-west-1` Supabase project. `DATABASE_URL` uses transaction pooling for runtime requests; `DIRECT_DATABASE_URL` uses session pooling for Prisma schema changes. Keep the password in Render secrets only.

## 2. Push the repository

Push this project to GitHub. Render can use `render.yaml` for the web service.

## 3. Create the Render service

In Render:

1. Select **New → Blueprint**.
2. Connect the GitHub repository.
3. Render reads `render.yaml`.
4. Enter the Supabase database values when prompted.

Set these environment variables:

```text
DATABASE_URL=<Supabase pooled connection URI>
DIRECT_DATABASE_URL=<Supabase direct connection URI>
JWT_SECRET=<long randomly generated secret>
CLIENT_ORIGIN=https://<your-render-service>.onrender.com
VITE_API_URL=
VITE_GOOGLE_MAPS_API_KEY=<optional browser-restricted Google key>
RESEND_API_KEY=<Resend API key>
EMAIL_FROM=ResQ Kenya <accounts@your-verified-domain.example>
PUBLIC_APP_URL=https://resq-kenya.onrender.com
NODE_ENV=production
```

Do not commit real database passwords or API keys.

## Password reset email

Password recovery uses Resend. Verify the sender domain in Resend, then set `RESEND_API_KEY` and `EMAIL_FROM` in Render. Reset links are single-use and expire after 30 minutes. The Prisma schema must be applied so the `PasswordResetToken` table exists.

## 4. Build and migration behavior

The build command is:

```sh
npm install && npm run db:generate && npm run build
```

The start command is:

```sh
npm start
```

After the Render service has the correct Supabase connection variables, apply the schema from the Render Shell:

```sh
npm run deploy:migrate
```

The Express server serves the React `dist` directory and the `/api` endpoints from one HTTPS origin.

## 5. Verify deployment

After deployment, open:

```text
https://<your-render-service>.onrender.com/api/health
https://<your-render-service>.onrender.com/
```

A healthy database response should show `database: configured`.

## Password reset

Password reset emails use Resend. Verify a sender domain in Resend and configure `RESEND_API_KEY`, `EMAIL_FROM`, and `PUBLIC_APP_URL` in Render. Recovery responses are generic to avoid confirming whether an email belongs to an account. Reset tokens are stored hashed, expire after 30 minutes, and are single-use. The Supabase schema must include `PasswordResetToken` for reset completion.

## 6. Google Maps

Add `VITE_GOOGLE_MAPS_API_KEY` only if Maps JavaScript API is enabled. Restrict the browser key to:

```text
https://<your-render-service>.onrender.com/*
http://localhost:5173/*
```

The key must be a browser key. Never place a server service-account key in `VITE_*` variables.

## 7. Render free-tier behavior

Free web services may sleep after inactivity. The first request can take longer to respond. For a production emergency product, use a persistent paid instance and a database/service tier that is not suspended.
