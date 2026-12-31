import { createHmac, timingSafeEqual } from 'node:crypto'
import { validateOrder } from '../shared/order.ts'
import { customerEmail, invoiceFile, missingMailConfig, sellerEmail, sendMail } from '../server/mail.ts'
import { NOTES_SOURCE, razorpay } from '../server/razorpay.ts'

interface WebhookEvent {
  event?: string
  payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number; currency?: string; status?: string } } }
}

const reply = (status: number, body: object) => Response.json(body, { status })

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET
  const missing = missingMailConfig()
  if (!secret || !process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET || missing.length) {
    console.error('webhook: Razorpay or mail configuration is missing')
    return reply(503, { error: 'Not configured.' })
  }

  const raw = Buffer.from(await request.arrayBuffer())
  const expected = Buffer.from(createHmac('sha256', secret).update(raw).digest('hex'))
  const received = Buffer.from(request.headers.get('x-razorpay-signature') ?? '')
  if (received.length !== expected.length || !timingSafeEqual(received, expected))
    return reply(401, { error: 'Invalid signature.' })

  let event: WebhookEvent
  try {
    event = JSON.parse(raw.toString('utf8')) ?? {}
  } catch {
    return reply(400, { error: 'Invalid JSON.' })
  }

  const payment = event.payload?.payment?.entity
  if (event.event !== 'payment.captured' || !payment?.id || !payment.order_id) return reply(200, { ignored: true })

  try {
    const order = await razorpay(`orders/${encodeURIComponent(payment.order_id)}`)
    if (order.id !== payment.order_id || order.notes?.source !== NOTES_SOURCE) return reply(200, { ignored: true })

    const details = validateOrder(order.notes)
    if (!details.ok || payment.status !== 'captured' || payment.amount !== order.amount || payment.currency !== order.currency || order.currency !== 'INR' || !order.notes.reference) {
      // A retry cannot fix this, so acknowledge it and leave it for a person to check.
      console.error(`webhook: payment ${payment.id} does not match its order; check it in the Razorpay dashboard`)
      return reply(200, { ignored: true })
    }

    const paid = {
      ...details.order,
      reference: order.notes.reference,
      total: order.amount / 100,
      freeDelivery: true, // Razorpay orders are only created while delivery is free.
      paymentId: payment.id,
    }
    // Resend idempotency keys suppress duplicate delivery when Razorpay retries
    // the same captured-payment webhook. A database is still needed for durable order state.
    const attachments = [await invoiceFile(paid)]
    await sendMail({ ...sellerEmail(paid), attachments }, { idempotencyKey: `razorpay-paid-seller-${payment.id}` })
    try {
      await sendMail({ ...customerEmail(paid), attachments }, { idempotencyKey: `razorpay-paid-customer-${payment.id}` })
    } catch (error) {
      // Return a retryable failure. The seller email is idempotent, so it will
      // not be duplicated while Resend retries the customer's confirmation.
      console.error(`webhook: payment ${payment.id} customer email failed (${(error as { code?: string }).code ?? 'unknown'})`)
      throw error
    }
  } catch (error) {
    console.error(`webhook: payment ${payment.id} failed (${(error as { code?: string }).code ?? 'error'})`)
    return reply(500, { error: 'Try again.' })
  }
  return reply(200, { ok: true })
}
