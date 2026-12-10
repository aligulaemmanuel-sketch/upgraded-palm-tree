# Deploy ResQ Kenya to Render and Supabase

## 1. Create the Supabase project

1. Create a PostgreSQL project in Supabase.
2. Open **Project Settings → Database**.
3. Copy the **connection pooling** URI for `DATABASE_URL`.
4. Copy the **direct connection** URI for `DIRECT_DATABASE_URL`.
5. Replace `[YOUR-PASSWORD]` in both URIs with the database password.

Recommended Supabase format:

```text
DATABASE_URL=postgresql://postgres:[PASSWORD]@[PROJECT-REF].pooler.supabase.com:6543/postgres?pgbouncer=true&schema=public
DIRECT_DATABASE_URL=postgresql://postgres:[PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres?schema=public
```

Use IPv6/direct connection credentials according to Supabase's current project settings. If the pooler URL does not work, use the project-provided Session pooler URI.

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
NODE_ENV=production
```

Do not commit real database passwords or API keys.

## 4. Build and migration behavior

The initial Supabase schema is applied manually or through a one-off Render migration job. The build command is:

```sh
npm install && npm run db:generate && npm run build && npm run deploy:migrate
```

The start command is:

```sh
npm start
```

The Express server serves the React `dist` directory and the `/api` endpoints from one HTTPS origin.

## 5. Verify deployment

After deployment, open:

```text
https://<your-render-service>.onrender.com/api/health
https://<your-render-service>.onrender.com/
```

A healthy database response should show `database: configured`.

## 6. Google Maps

Add `VITE_GOOGLE_MAPS_API_KEY` only if Maps JavaScript API is enabled. Restrict the browser key to:

```text
https://<your-render-service>.onrender.com/*
http://localhost:5173/*
```

The key must be a browser key. Never place a server service-account key in `VITE_*` variables.

## 7. Render free-tier behavior

Free web services may sleep after inactivity. The first request can take longer to respond. For a production emergency product, use a persistent paid instance and a database/service tier that is not suspended.
