import { randomInt } from 'node:crypto'
import { quote } from '../shared/offer.ts'
import { validateOrder } from '../shared/order.ts'
import { customerEmail, invoiceFile, missingMailConfig, sellerEmail, sendMail } from '../server/mail.ts'
import { NOTES_SOURCE, razorpay } from '../server/razorpay.ts'
import { upsertOrder } from '../server/orders.ts'

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const newReference = () => 'KAL-' + Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')
const fail = (status: number, error: string) => Response.json({ error }, { status })
const UNAVAILABLE = 'We could not take your order just now. Please try again, or call +91 63802 50985.'

export async function POST(request: Request): Promise<Response> {
  let input: unknown
  try {
    input = await request.json()
  } catch {
    return fail(400, 'Invalid JSON.')
  }

  const now = new Date()
  const result = validateOrder(input)
  const reference = newReference()

  if ((input as { kx_note?: unknown } | null)?.kx_note) {
    console.warn(`order ${reference}: dropped, hidden field was filled in`)
    const { total, freeDelivery } = quote(result.ok ? result.order.quantity : 1, now)
    return Response.json({ mode: 'email', reference, total, freeDelivery })
  }
  if (!result.ok) return Response.json({ errors: result.errors }, { status: 400 })

  const { total, freeDelivery } = quote(result.order.quantity, now)
  const order = { ...result.order, reference, total, freeDelivery }
  const keyId = process.env.RAZORPAY_KEY_ID

  // After the launch offer the delivery charge is unknown, so no online payment.
  if (freeDelivery && keyId && process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_WEBHOOK_SECRET) {
    try {
      const created = await razorpay('orders', {
        amount: total * 100,
        currency: 'INR',
        receipt: reference,
        notes: { source: NOTES_SOURCE, reference, ...result.order, quantity: String(order.quantity) },
      })
      try {
        await upsertOrder({ ...order, status: 'awaiting_payment', razorpayOrderId: created.id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
      } catch (storageError) {
        console.error('order ' + reference + ': could not save order (' + (storageError as Error).name + ')')
        return fail(503, UNAVAILABLE)
      }
      return Response.json({ mode: 'razorpay', reference, total, freeDelivery, keyId, razorpayOrderId: created.id })
    } catch (error) {
      console.error(`order ${reference}: Razorpay order failed: ${(error as Error).message}`)
      return fail(502, UNAVAILABLE)
    }
  }

  try {
    await upsertOrder({ ...order, status: freeDelivery ? 'awaiting_payment' : 'awaiting_delivery_quote', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
  } catch (storageError) {
    console.error('order ' + reference + ': could not save order (' + (storageError as Error).name + ')')
    return fail(503, UNAVAILABLE)
  }

  const missing = missingMailConfig()
  if (missing.length) {
    console.error(`order ${reference}: saved, but email configuration is missing: ${missing.join(', ')}`)
    return fail(503, UNAVAILABLE)
  }

  // Mail errors can quote addresses, so only the error code is logged.
  let attachments
  try {
    attachments = [await invoiceFile(order)]
    await sendMail({ ...sellerEmail(order), attachments })
    await upsertOrder({ ...order, status: freeDelivery ? 'awaiting_payment' : 'awaiting_delivery_quote', sellerEmailSent: true, createdAt: '', updatedAt: '' })
  } catch (error) {
    console.error(`order ${reference}: invoice or seller email failed (${(error as { code?: string }).code ?? 'unknown'})`)
    await upsertOrder({ ...order, status: freeDelivery ? 'awaiting_payment' : 'awaiting_delivery_quote', sellerEmailSent: false, createdAt: '', updatedAt: '' }).catch(() => {})
    return fail(502, UNAVAILABLE)
  }

  const response = { mode: 'email', reference, total, freeDelivery }
  try {
    await sendMail({ ...customerEmail(order), attachments })
    await upsertOrder({ ...order, status: freeDelivery ? 'awaiting_payment' : 'awaiting_delivery_quote', customerEmailSent: true, createdAt: '', updatedAt: '' })
  } catch (error) {
    console.error(`order ${reference}: customer email failed (${(error as { code?: string }).code ?? 'unknown'})`)
    await upsertOrder({ ...order, status: freeDelivery ? 'awaiting_payment' : 'awaiting_delivery_quote', customerEmailSent: false, createdAt: '', updatedAt: '' }).catch(() => {})
    return Response.json({ ...response, customerEmailSent: false })
  }
  return Response.json(response)
}
