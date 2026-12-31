# Kalaaकृति: REAL DIAMOND website

A scroll-driven 3D product film, an eight-step tutorial and purchase links for the REAL DIAMOND card game.

React, TypeScript, Vite, three.js and GSAP.

```
npm install
npm run dev        # pages only, http://localhost:5173
npm test
npm run typecheck
npm run build      # typecheck, then dist/
```

## Buying

1. Every Buy button opens the order form at `/order`.
2. The form checks the name, mobile number, email, PIN code, address, city and state, in the browser and again on the server. The PIN code must belong to the chosen state.
3. An invoice is made as a PDF (`server/invoice.ts`). The seller gets it with the buyer's details, and the buyer gets it with the payment link.
4. During the launch offer, the buyer pays through Razorpay Checkout embedded in the order form; the server confirms the payment from Razorpay's signed webhook before sending the paid invoice.

**Email must be set up before launch.** Without it the site cannot save an order, so it refuses to place one. The Razorpay link, price and offer end date are in `shared/offer.ts`.

An order can have at most 50 (`MAX_QUANTITY` in `shared/offer.ts`). Above that, the form asks the buyer to call Moksh.

## Hosting on Vercel

Import the repo in Vercel. `vercel.json` sets the rest. Then:

1. Configure Gmail API OAuth as described below, add the environment variables and redeploy.
2. In Firewall, add a rate limit rule for `/api/order`, for example 5 requests a minute per IP address. Without it, a script could flood the inbox.

## Layout

- `src/scene/world.ts`: the 3D table, lights and game pieces, built from the real artwork
- `src/scene/film.ts`: every camera move and reveal, as one timeline. Shots come in pairs, wide screen and phone
- `src/scene/scenes.ts`: how long each scene lasts
- `src/components/howto/`: the tutorial's interactive demos
- `src/pages/`: home, how to play, order, policies
- `shared/`: price, payment link, PIN code zones and order validation, used by both browser and server
- `api/order.ts`: takes an order, emails the seller and customer
- `api/razorpay-webhook.ts`: emails both once Razorpay confirms a payment

## Transactional email (Resend)

Order and payment emails are sent through the Resend HTTPS API. No SMTP, Gmail OAuth, or Gmail App Password is used.

1. In Resend, verify the sending domain `kalaakruti.com` and publish the DNS records shown for that domain at the DNS provider.
2. Create a Resend API key with **sending access** restricted to `kalaakruti.com`.
3. Add these Vercel environment variables to **Production, Preview and Development** as appropriate, then redeploy:
   - `RESEND_API_KEY`: the Resend API key (secret; never commit it).
   - `MAIL_FROM`: a verified sender, e.g. `Kalaaकृति <orders@kalaakruti.com>`.
   - `ORDER_NOTIFY_EMAIL`: the seller inbox that receives new orders.
4. Send a test order using Razorpay test mode and verify that the seller and customer each receive the PDF invoice.

The server returns a generic error if email is not configured. Provider errors and customer addresses are not returned to the browser or written to logs. Paid-order email sends use Resend idempotency keys to reduce duplicate messages if Razorpay retries a webhook.


## Turning on Razorpay checkout inside the order form

This replaces the Razorpay page and confirms payments automatically.

1. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` in Vercel for the intended environment. Keep the secret values private.
2. In Razorpay, enable automatic capture and configure a webhook for `payment.captured` at `https://YOUR-SITE/api/razorpay-webhook`, using the exact same webhook secret as `RAZORPAY_WEBHOOK_SECRET`.
3. Test the complete checkout and webhook flow with Razorpay test keys first. Switch to live keys only after verifying successful capture, invoice emails and refund handling.

Online payment stops when the launch offer ends (31 January 2027), because the delivery charge after that is not decided. Orders then go back to email. Change `shared/offer.ts` once it is.

There is no database or admin order console yet. Order details are sent to the seller inbox and paid transactions appear in Razorpay. For production operations, add a persistent database with unique Razorpay payment IDs, webhook event records, fulfilment status and an authenticated admin view. Resend idempotency limits duplicate emails but does not replace durable order storage.

## Without 3D

Visitors who prefer reduced motion, or whose device has no WebGL 2, get `still-*.webp`: pictures of the same scenes. Retake them if the scenes change.

## Artwork

`walnut` and `leather` are generated surfaces.

`public/assets` holds crops of the supplied product photos and rulebook art, straightened and colour-corrected. The originals are not in this repo. `card-gyan`, `noble-1` and `card-example` had small rulebook annotations or overlaps painted out.
