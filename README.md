# Kidsnami

Next.js storefront for Uganda. SWR refreshes the catalog and manages the browser-local bag and wishlist. Drizzle uses Supabase Postgres on the server only.

## Run locally

1. Use Node.js 22.18+ and run `npm ci`.
2. In `.env`, set `host`, `port`, `database`, `user` and `DB_PASSWORD` from Supabase's Connect panel. Use the session pooler on IPv4 networks. Keep credentials server-only. TLS uses the [Supabase public root CA](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt).
3. Run `npm run db:setup` with the Supabase database owner. This creates the private `kidsnami` schema and seeds missing products without resetting stock or prices. No schema exposure through the Data API is needed.
4. Run `npm run dev` and open http://localhost:3000. Use `npm run lint` and `npm run build` before deploying.

## Accounts and administration

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` before building. Enable Supabase email/password auth with confirmation. In **Authentication → URL Configuration**, set Site URL to `https://kidsstore-three.vercel.app` and add `https://kidsstore-three.vercel.app/account` and `http://localhost:3000/account` to Redirect URLs. Signup confirmation opens the deployed account page even when registration starts locally. Password recovery returns to the requesting site. Keep `{{ .ConfirmationURL }}` in the confirmation email template.

1. Create a customer account at `/account` and confirm the email. Guest checkout remains available. Only orders placed while signed in appear in that customer's history.
2. From a trusted terminal run `npm run admin:grant` and enter the verified email. Only grant access to store operators. The first signup is **not** automatically an admin.
3. Open `/admin` and sign in. To revoke access, remove the corresponding user ID from `kidsnami.admins`. Server handlers check membership for every admin request.

## Operations

- Overview: delivered sales are all-time order totals including delivery fees, not a payment reconciliation. Pending orders await confirmation. Stock alerts include published items with five or fewer units, including sold-out items. Select a metric to open the corresponding filtered records.
- Products: add, edit or archive listings. Use direct HTTPS photo URLs or bundled public image paths. Stock is shared across sizes. The [sample catalog](lib/catalog.mts) is only used for initial seeding.
- Store settings: manage categories, banners, delivery fees, contacts and WhatsApp numbers. Use comma-separated international numbers with `+`. The first is used for chat and optional order-reference handoff. No automatic messages are sent.
- Orders: update delivery status. Checkout deducts inventory; cancellation restores it. Delivered and cancelled orders are final.
- Before public launch, confirm sample products, delivery coverage, pricing and stock. Restrict production database access, set a retention policy for customer data, and configure checkout rate limits at the hosting layer.

## Photography

Photos sourced under the [Unsplash License](https://unsplash.com/license): [hero](https://unsplash.com/photos/BayzMQkraW4), [toys](https://unsplash.com/photos/qBrF1yu5Wys), [clothing](https://unsplash.com/photos/TXvCcWl3nEI), [books](https://unsplash.com/photos/UQwLxRKr_5c), [accessories](https://unsplash.com/photos/JZ51o_-UOY8), [shoes](https://unsplash.com/photos/pSZE6uxqyLs), [baby](https://unsplash.com/photos/p0hDztR46cw). Confirm any necessary model or brand releases before commercial publication.
