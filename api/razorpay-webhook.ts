import { waitUntil } from '@vercel/functions'
import { verifyWebhookSignature } from '../server/webhook-signature.ts'
import { validateOrder } from '../shared/order.ts'
import { customerEmail, invoiceFile, missingMailConfig, sellerEmail, sendMail } from '../server/mail.ts'
import { NOTES_SOURCE, razorpay } from '../server/razorpay.ts'
import { upsertOrder } from '../server/orders.ts'

interface PaymentEntity {
  id?: string
  order_id?: string
  amount?: number
  currency?: string
  status?: string
}

interface WebhookEvent {
  event?: string
  payload?: { payment?: { entity?: PaymentEntity } }
}

const reply = (status: number, body: object) => Response.json(body, { status })

async function processCapturedPayment(payment: PaymentEntity): Promise<void> {
  if (!payment.id || !payment.order_id) return

  try {
    const order = await razorpay(`orders/${encodeURIComponent(payment.order_id)}`)
    if (order.id !== payment.order_id || order.notes?.source !== NOTES_SOURCE) {
      console.warn(`webhook: payment ${payment.id} does not belong to a Kalaakruti order`)
      return
    }

    const details = validateOrder(order.notes)
    if (
      !details.ok ||
      payment.status !== 'captured' ||
      payment.amount !== order.amount ||
      payment.currency !== order.currency ||
      order.currency !== 'INR' ||
      !order.notes.reference
    ) {
      console.error(`webhook: payment ${payment.id} does not match its Razorpay order`)
      return
    }

    const paid = {
      ...details.order,
      reference: order.notes.reference,
      total: order.amount / 100,
      freeDelivery: true,
      paymentId: payment.id,
    }
    const stored = await upsertOrder({
      ...paid,
      status: 'paid',
      razorpayOrderId: order.id,
      paidAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })

    if (stored.sellerEmailSent && stored.customerEmailSent) {
      console.info(`webhook: payment ${payment.id} already saved and notified`)
      return
    }

    const missing = missingMailConfig()
    if (missing.length) {
      console.error(`webhook: payment ${payment.id} saved, but order emails are not configured: ${missing.join(', ')}`)
      await upsertOrder({ ...paid, status: 'paid', razorpayOrderId: order.id, sellerEmailSent: false, customerEmailSent: false, createdAt: '', updatedAt: '' })
      return
    }

    const attachments = [await invoiceFile(paid)]

    // Send both notifications concurrently. SMTP is bounded by server/mail.ts.
    const results = await Promise.allSettled([
      stored.sellerEmailSent ? Promise.resolve() : sendMail({ ...sellerEmail(paid), attachments }),
      stored.customerEmailSent ? Promise.resolve() : sendMail({ ...customerEmail(paid), attachments }),
    ])
    const failed = results.flatMap((result, index) =>
      result.status === 'rejected' ? [index === 0 ? 'seller' : 'customer'] : [],
    )
    await upsertOrder({ ...paid, status: 'paid', razorpayOrderId: order.id, sellerEmailSent: !!stored.sellerEmailSent || results[0].status === 'fulfilled', customerEmailSent: !!stored.customerEmailSent || results[1].status === 'fulfilled', createdAt: '', updatedAt: '' })
    if (failed.length) {
      console.error(`webhook: payment ${payment.id} email delivery failed for ${failed.join(' and ')}`)
      return
    }
    console.info(`webhook: payment ${payment.id} confirmed; seller and customer emails sent`)
  } catch (error) {
    console.error(`webhook: payment ${payment.id} background processing failed (${(error as { code?: string }).code ?? 'error'})`)
  }
}

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET
  if (!secret || !process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    console.error('webhook: Razorpay configuration is missing')
    return reply(503, { error: 'Not configured.' })
  }

  const raw = Buffer.from(await request.arrayBuffer())
  if (!verifyWebhookSignature(raw, request.headers.get('x-razorpay-signature') ?? '', secret))
    return reply(401, { error: 'Invalid signature.' })

  let event: WebhookEvent
  try {
    event = JSON.parse(raw.toString('utf8')) ?? {}
  } catch {
    return reply(400, { error: 'Invalid JSON.' })
  }

  const payment = event.payload?.payment?.entity
  if (event.event !== 'payment.captured' || !payment?.id || !payment.order_id)
    return reply(200, { ignored: true })

  // Acknowledge Razorpay immediately; Vercel keeps this bounded task alive
  // after the response so SMTP latency cannot make the webhook time out.
  waitUntil(processCapturedPayment(payment))
  return reply(200, { received: true })
}
