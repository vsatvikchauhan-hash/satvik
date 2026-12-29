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
4. Only then does the buyer get the button to the seller's Razorpay page.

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

## Order email (Gmail API OAuth 2.0)

Email is sent through the Gmail API over HTTPS. No Gmail App Password or SMTP password is used. The server requests only the `gmail.send` scope.

1. In Google Cloud Console, create a project and enable the Gmail API.
2. Configure the Google Auth Platform consent screen. Add the account that owns `GMAIL_USER` as a test user while testing.
3. Create an OAuth client ID of type **Web application**. Add this exact authorized redirect URI: `https://YOUR-SITE/api/gmail-oauth` (replace `YOUR-SITE` with the deployed Vercel hostname).
4. Add the initial OAuth environment variables to Vercel and redeploy.
5. While signed in as the mailbox owner, visit `https://YOUR-SITE/api/gmail-oauth?action=start` and approve the `gmail.send` permission. The callback displays a refresh token once. Add it to Vercel as `GMAIL_REFRESH_TOKEN`; do not share it or commit it.
6. Add the remaining variables and redeploy again.

Required Vercel environment variables:

| Variable | Value |
| --- | --- |
| `GMAIL_CLIENT_ID` | OAuth client ID from Google Cloud |
| `GMAIL_CLIENT_SECRET` | OAuth client secret from Google Cloud |
| `GMAIL_REDIRECT_URI` | `https://YOUR-SITE/api/gmail-oauth` |
| `GMAIL_OAUTH_STATE_SECRET` | A unique, long random secret used to protect the OAuth callback state |
| `GMAIL_USER` | Gmail account authorized to send mail |
| `GMAIL_REFRESH_TOKEN` | Refresh token returned by the one-time authorization flow |
| `MAIL_FROM` | Sender display name and the same Gmail address, e.g. `Kalaakruti <mail@example.com>` |
| `ORDER_NOTIFY_EMAIL` | Inbox that receives new orders |

**Important OAuth testing limitation:** Google says refresh tokens for an External app whose publishing status is Testing expire after seven days when Gmail scopes are requested. For ongoing use, the account owner must review the app publishing/verification requirements in Google Cloud and move it out of Testing as appropriate. Gmail `gmail.send` is a sensitive scope; do not promise uninterrupted production sending until Google has approved or otherwise permitted the app's intended use. See Google's OAuth documentation.

Never commit OAuth client secrets or refresh tokens. Keep them only in Vercel environment variables. The authorization callback displays the refresh token once so the account owner can add it to Vercel; close that page after copying.

## Turning on Razorpay checkout inside the order form

This replaces the Razorpay page and confirms payments automatically.

1. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`. All three are required.
2. In Razorpay, turn on automatic capture and add a webhook for `payment.captured` to `https://YOUR-SITE/api/razorpay-webhook` with the same webhook secret.
3. Test with test keys before using live keys.

Online payment stops when the launch offer ends (31 January 2027), because the delivery charge after that is not decided. Orders then go back to email. Change `shared/offer.ts` once it is.

There is no database. Orders exist in the seller's inbox and, for paid orders, in the Razorpay dashboard.

## Without 3D

Visitors who prefer reduced motion, or whose device has no WebGL 2, get `still-*.webp`: pictures of the same scenes. Retake them if the scenes change.

## Artwork

`walnut` and `leather` are generated surfaces.

`public/assets` holds crops of the supplied product photos and rulebook art, straightened and colour-corrected. The originals are not in this repo. `card-gyan`, `noble-1` and `card-example` had small rulebook annotations or overlaps painted out.

[executed on device: DESKTOP-UTSLJB9 (aaae86a0-7e7a-45b6-b2d3-b8987248735f)]