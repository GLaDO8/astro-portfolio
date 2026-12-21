# Garage

Garage is part of the Astro site at `/garage`. Its server and UI live here, with
thin routes under `src/pages/garage` and `src/pages/api/garage`. The storefront
and admin use the portfolio's shared layout, fonts, and color tokens.

## Local preview

From the repository root:

```sh
pnpm install
pnpm run garage:setup -- --seed
pnpm dev
```

Open `http://localhost:4321/garage`. The admin page is at `/garage/admin`.
Local data, photos, and credentials live in the ignored `.local-data/garage/`
directory. The generated password is in `.local-data/garage/.local-admin-password`.
Setup preserves existing credentials and data. Omit `--seed` for an empty catalog.
Stop the Astro dev server before running setup so PGlite has a single process.

If upgrading a checkout that already has Garage data, stop the old Garage dev
server, then move the contents of `apps/garage/.local-data/` and the files
`apps/garage/.env.local` and `apps/garage/.local-admin-password` into
`.local-data/garage/`. Keep the existing files if that destination already has data.

## Vercel deployment

Use the portfolio's existing Vercel project. Astro prerenders the portfolio and
Garage page shells. The Vercel adapter runs the Garage API on demand.

Connect Neon Postgres and a public Vercel Blob store. Use separate databases or
Neon branches and separate Blob stores for Preview and Production.

| Server variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Garage’s pooled Postgres connection |
| `BLOB_READ_WRITE_TOKEN` | Garage’s public Blob store token |
| `ADMIN_PASSWORD_HASH` | Generated password hash |

Generate the password hash in a terminal with:

```sh
node src/features/garage/server/admin-password.mjs
```

New hashes use 600,000 PBKDF2-SHA256 iterations. Existing 100,000-iteration
hashes still work. To upgrade, generate a fresh hash, replace `ADMIN_PASSWORD_HASH`
in the deployment environment and redeploy. This signs out existing sessions.

The first migration creates the isolated `garage` schema. After verifying the
target database, provide its direct connection as `DATABASE_URL_UNPOOLED`
and run:

```sh
node src/features/garage/server/migrate.mjs --remote --confirm garage
```

Reapply the migration to existing databases before deploying the notes field.
It adds `garage.requests.notes` and leaves previous requests with empty notes.

## Admin and requests

- Login uses a salted password hash and a 12-hour HttpOnly, Secure, SameSite session cookie.
  Sign out revokes the session. Changing the hash also invalidates existing sessions.
- Listings include title, price or free, description, category, brand, original HTTPS link,
  optional photo, and availability. Draft, reserved, and gone listings are hidden from visitors.
- Uploads accept single-frame JPG, PNG or WebP images up to 4 MiB and 50 megapixels.
  The server corrects orientation, removes metadata and stores a WebP up to 1,600 pixels
  on its longest side. Anyone with the link can view it, even for drafts or abandoned
  uploads. Older uploads remain unchanged.
- The listings page loads a count of new requests. Opening the private inbox fetches
  buyer details for up to 25 requests at a time. Closing a request keeps the record.
- A request requires a name and an email address or WhatsApp number. The inbox link adds
  +91 for local Indian mobile numbers. The Bangalore checkbox sets the city. Unchecking it
  requires a city name.
- Requests snapshot current prices and reject unavailable products in one database statement.
  A request does not reserve a product or collect payment. Confirm the handover with the buyer.
- The private inbox supports new, contacted, and closed states. There are no automatic email or
  WhatsApp notifications; use the contact links in the inbox to reply.
- The browser stores only selected product IDs and titles. It does not save buyer contact details.
- Public submissions and login attempts are rate limited in Postgres. Mutations require the
  same origin. There is no public endpoint for buyer details.

## Checks

```sh
pnpm run garage:typecheck
pnpm run garage:test
pnpm run verify:content
```

The API tests use an in-memory PGlite instance. The browser check creates a
synthetic request and listing, so give it an isolated catalog. Run setup and
the dev server with the same temporary directory:

```sh
export GARAGE_LOCAL_DIR="$(mktemp -d)"
pnpm run garage:setup -- --seed
pnpm dev
```

From another terminal, use that directory for the browser check:

```sh
GARAGE_LOCAL_DIR=/path/to/temp-directory pnpm run garage:test:browser
```
