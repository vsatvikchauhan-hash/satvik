import { createHmac } from 'node:crypto'
import { missingMailConfig } from '../server/mail.ts'
import { verifyWebhookSignature } from '../server/webhook-signature.ts'

/** Safe, read-only diagnostics. Intentionally unavailable outside Vercel Preview. */
export async function GET(): Promise<Response> {
  if (process.env.VERCEL_ENV !== 'preview') return new Response(null, { status: 404 })

  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET ?? ''
  const keyId = process.env.RAZORPAY_KEY_ID ?? ''
  const keySecret = process.env.RAZORPAY_KEY_SECRET ?? ''
  const mailMissing = missingMailConfig()

  // Sign a synthetic, non-payment payload locally. No Razorpay request, order,
  // email, or secret value leaves this function.
  const raw = Buffer.from(JSON.stringify({ event: 'diagnostic.signature_self_test' }))
  const syntheticSignature = webhookSecret
    ? createHmac('sha256', webhookSecret).update(raw).digest('hex')
    : ''
  const signatureSelfTest = Boolean(webhookSecret) &&
    verifyWebhookSignature(raw, syntheticSignature, webhookSecret)

  const checks = {
    previewOnly: true,
    webhookSecretConfigured: Boolean(webhookSecret),
    signatureSelfTest,
    razorpayKeyIdConfigured: Boolean(keyId),
    razorpayKeySecretConfigured: Boolean(keySecret),
    razorpayKeyLooksLikeTestMode: keyId.startsWith('rzp_test_'),
    gmailOAuthConfigured: ['GMAIL_USER', 'GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN']
      .every((name) => Boolean(process.env[name])),
    sellerNotificationAddressConfigured: Boolean(process.env.ORDER_NOTIFY_EMAIL),
    mailConfigurationComplete: mailMissing.length === 0,
  }
  const ok = checks.webhookSecretConfigured && checks.signatureSelfTest &&
    checks.razorpayKeyIdConfigured && checks.razorpayKeySecretConfigured && checks.mailConfigurationComplete

  return Response.json({ ok, checks, note: 'Read-only configuration and local signature test. No payment, order, or email was created.' }, {
    status: ok ? 200 : 503,
    headers: { 'Cache-Control': 'no-store, max-age=0' },
  })
}
