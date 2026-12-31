import { createHmac, timingSafeEqual } from 'node:crypto'

/** Verify Razorpay's HMAC-SHA256 signature against the exact raw request bytes. */
export function verifyWebhookSignature(raw: Buffer, signature: string, secret: string): boolean {
  if (!signature || !secret) return false
  const expected = Buffer.from(createHmac('sha256', secret).update(raw).digest('hex'))
  const received = Buffer.from(signature)
  return received.length === expected.length && timingSafeEqual(received, expected)
}
