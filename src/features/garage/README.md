# Garage

## Listings

Run `pnpm garage:setup` once, then `pnpm dev`. Open `/garage/admin` locally
and use the password in `.local-data/garage/.local-admin-password`. Running
setup again preserves existing credentials. Sessions expire after 12 hours
or when the dev server restarts.

The editor writes to `src/features/garage/products.json` and places uploaded
photos in `public/garage/photos/`. Prices use paise. Keep product IDs stable
so visitors can return to their saved boxes. Only available items appear in
the public grid. Deleting a listing leaves its photo on disk.

Review the changes, commit the catalog and new photos, then push to publish.
The deployed site uses the catalog from that build. The editor is local only.

## Request emails

Set these server variables in the Vercel production environment and redeploy.

| Variable | Purpose |
| --- | --- |
| `RESEND_API_KEY` | Resend key with sending permission |
| `GARAGE_NOTIFY_EMAIL` | Owner's inbox for requests |
| `GARAGE_NOTIFY_FROM` | Sender on a domain verified in Resend. The default test sender can only reach the Resend account owner. |

The server checks availability and prices against the published catalog.
It sends contact details, notes, items, total and a reference by email.
Email is the only request record. The site stores no buyer details.
The browser clears the box after Resend accepts the message. If sending
fails, the visitor can retry. Retries use the request ID as the Resend
idempotency key. Each server instance allows six submissions per IP per hour.

Local development validates the form without sending email or clearing the
box. Vercel preview deployments do not accept requests.

## Checks

Run `pnpm garage:typecheck` and `pnpm garage:test` for the editor and request API.
The tests use a temporary catalog and mock email delivery.

The browser check creates a listing. Use a separate catalog for the dev
server and the check. With the normal dev server stopped, run the following.

```sh
export GARAGE_LOCAL_DIR="$(mktemp -d)"
echo "$GARAGE_LOCAL_DIR"
pnpm run garage:setup -- --seed
pnpm dev
```

In another terminal, use the same temporary directory.

```sh
GARAGE_LOCAL_DIR=/path/to/temp-directory pnpm run garage:test:browser
```
