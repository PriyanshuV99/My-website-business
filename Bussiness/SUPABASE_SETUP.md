# Supabase setup

The storefront submits order requests and customer feedback to Supabase. It does not collect payment details or process payments. After checkout, customers see a confirmation message and the team follows up within 24 hours. The online tracking interface is currently disabled.

## 1. Create the tables

Create a Supabase project, open its SQL Editor, and run [`supabase/schema.sql`](./supabase/schema.sql). Run it again for an existing installation to add the currency and tracking fields; existing order records remain in place and receive the initial `request_received` status. Row-level security lets visitors insert order requests and feedback, but does not let the public read, update, or delete customer records.

Review orders and feedback from the authenticated Supabase dashboard. The browser does not need, and must never contain, a `service_role` or secret key.

## 2. Configure the storefront

In Supabase project settings, copy the **Project URL** (or use the project reference) and the **publishable key** (or legacy `anon` key). Set them in [`supabase-config.js`](./supabase-config.js):

```js
window.MJ_SUPABASE_CONFIG = Object.freeze({
  projectUrl: "https://YOUR_PROJECT_ID.supabase.co",
  publishableKey: "YOUR_PUBLIC_PUBLISHABLE_KEY",
});
```

The publishable key is intended for browser use; the database policies are the access control. Never put a secret/service-role key in this file.

## 3. Optional order-tracking backend

The storefront currently does not expose order tracking. The Edge Function and schema fields below are retained for a future tracking interface. If enabled later, the Orders page should look up an order by ID and checkout phone through this function; do not query the orders table directly from the browser or add a public `SELECT` policy.

Deploy [`supabase/functions/track-order/index.ts`](./supabase/functions/track-order/index.ts) as `track-order`:

```powershell
supabase functions deploy track-order --project-ref YOUR_PROJECT_ID
```

The function must have `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` available in its server-side environment. Supabase supplies these to its Edge Function runtime; never place the service-role key in the website or commit it to source control. The function uses this credential only on the server to perform a narrowly selected order lookup, then returns tracking-safe fields after matching the normalized phone number.

The deployment uses `verify_jwt = false` for this public customer lookup. Keep the function's ID-and-phone verification in place, use the storefront's publishable key for gateway access, and do not expose service-role credentials. New order IDs use cryptographically random bytes; older valid Maya Jewellers order IDs continue to work.

Deploying this optional backend alone does not add tracking to the website.

### Updating an order

After confirming an order, staff can update its row from the authenticated Supabase dashboard. Set `order_status` to one of `confirmed`, `preparing`, `shipped`, `delivered`, or `cancelled`; enter `estimated_delivery` as a date; and optionally fill in `tracking_carrier`, `tracking_number`, and an HTTPS `tracking_url`. The database updates `status_updated_at` automatically when these fields change. Customer tracking displays the status and delivery information without exposing name, email, phone, or address.

## What is stored

- `orders`: customer name, email, phone, delivery address, INR currency, item estimates, gold weights/purity, total, order status, optional delivery/tracking details, and submission time.
- `customer_feedback`: 1–5 rating, comment, optional name/email, and submission time.

The Orders page displays the checkout confirmation and keeps order summaries in the current browser. Only the authenticated Supabase dashboard can read or update full customer records.

The homepage and individual product pages use GoldPrice.Earth's India 24K spot quote in INR per gram; the homepage also shows Gold-API's silver spot quote converted using the INR/USD value returned with the India quote. These are reference prices, not local retail or IBJA rates. Product estimates apply the 916 gold purity factor, 12% making charge, and 18% GST; stone value and other charges are excluded. The product pages use the same local shopping bag as the homepage. Checkout submits the estimate as an order request for manual confirmation. It does not take payment, and displayed prices/items must be confirmed by the store before fulfillment. Anonymous insert policies can receive spam; add server-side rate limiting and bot protection before a high-traffic production launch.
