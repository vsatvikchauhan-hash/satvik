import nodemailer, { type SendMailOptions } from 'nodemailer'
import { BRAND_NAME, PAY_URL, PRODUCT_NAME } from '../shared/offer.ts'
import { invoicePdf } from './invoice.ts'
import { addressLines, type Order } from '../shared/order.ts'

export interface OrderDetails extends Order {
  reference: string
  total: number
  freeDelivery: boolean
  /** Set only once Razorpay has captured the payment. */
  paymentId?: string
}

const SUPPORT = 'Questions? Reply to this email, or call Moksh on +91 63802 50985.'
const REQUIRED = ['RESEND_API_KEY', 'MAIL_FROM', 'ORDER_NOTIFY_EMAIL']

export const missingMailConfig = () => REQUIRED.filter((key) => !process.env[key])

/**
 * Send transactional mail through Resend's HTTPS API. Nodemailer is used
 * only for its safe address formatting/types; no SMTP connection is opened.
 * The API key remains server-side in Vercel.
 */
const mailbox = (value: NonNullable<SendMailOptions['to']> | NonNullable<SendMailOptions['replyTo']>) => {
  const one = (entry: string | { name?: string; address: string }) =>
    typeof entry === 'string' ? entry : entry.name ? `${entry.name} <${entry.address}>` : entry.address
  return Array.isArray(value) ? value.map(one) : one(value as string | { name?: string; address: string })
}

export async function sendMail(message: SendMailOptions, options: { idempotencyKey?: string } = {}) {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.MAIL_FROM
  if (!apiKey || !from) throw new Error('Resend is not configured')

  const attachments = (message.attachments ?? []).map((attachment) => {
    const content = attachment.content
    if (!Buffer.isBuffer(content) && typeof content !== 'string')
      throw new Error('Unsupported email attachment content')
    return {
      filename: attachment.filename ?? 'attachment',
      content: Buffer.isBuffer(content) ? content.toString('base64') : Buffer.from(content).toString('base64'),
      content_type: attachment.contentType ?? 'application/octet-stream',
    }
  })
  const headers: Record<string, string> = {}
  if (message.messageId) headers['Message-ID'] = message.messageId
  if (message.headers && !Array.isArray(message.headers)) Object.assign(headers, message.headers)

  const payload = {
    from,
    to: mailbox(message.to!),
    ...(message.replyTo ? { reply_to: mailbox(message.replyTo) } : {}),
    subject: message.subject ?? '(no subject)',
    ...(message.text ? { text: message.text } : {}),
    ...(message.html ? { html: message.html } : {}),
    ...(attachments.length ? { attachments } : {}),
    ...(Object.keys(headers).length ? { headers } : {}),
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}),
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error(`Resend email request failed (${response.status})`)
  const result = (await response.json()) as { id?: string }
  if (!result.id) throw new Error('Resend did not return an email ID')
  return result
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Until the delivery charge is known there is no final amount to pay. */
const canPay = (o: OrderDetails) => o.freeDelivery && !o.paymentId

/** Anyone can type any email address into the form, so what they typed goes in the invoice, never in the message itself. */
function rows(o: OrderDetails, typed: boolean): [string, string][] {
  return [
    ['Order number', o.reference],
    ['Product', PRODUCT_NAME],
    ['Quantity', String(o.quantity)],
    [o.freeDelivery ? 'Total' : 'Total before delivery', `₹${o.total}`],
    ['Delivery', o.freeDelivery ? 'Free' : 'Charge to be confirmed by the team before dispatch'],
    ...(typed
      ? ([
          ['Name', o.name],
          ['Email', o.email],
          ['Phone', o.phone],
          ['Address', addressLines(o).join('\n')],
        ] as [string, string][])
      : []),
    ...(o.paymentId ? [['Payment ID', o.paymentId] as [string, string]] : []),
    ...(!typed && canPay(o) ? [['Pay on Razorpay', PAY_URL] as [string, string]] : []),
  ]
}

function body(heading: string, intro: string, o: OrderDetails, footer: string, typed = true) {
  const text = [heading, intro, rows(o, typed).map(([k, v]) => `${k}: ${v}`).join('\n'), footer, BRAND_NAME].join('\n\n')
  const cells = rows(o, typed)
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 16px 8px 0;border-bottom:1px solid #B39459;vertical-align:top;color:#581D2B">${escapeHtml(k)}</td>` +
        `<td style="padding:8px 0;border-bottom:1px solid #B39459">${escapeHtml(v).replace(/\n/g, '<br>')}</td></tr>`,
    )
    .join('')
  const html =
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3EBDD;color:#242323;font-family:Arial,sans-serif;font-size:15px;line-height:1.5"><tr><td align="center" style="padding:24px">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;text-align:left">` +
    `<tr><td style="background:#581D2B;color:#F3EBDD;padding:20px 24px;border-bottom:4px solid #B39459;font-family:Georgia,serif;font-size:22px">${escapeHtml(heading)}</td></tr>` +
    `<tr><td style="padding:20px 24px"><p>${escapeHtml(intro)}</p>` +
    `<table width="100%" cellpadding="0" cellspacing="0">${cells}</table>` +
    `<p>${escapeHtml(footer)}</p><p style="color:#581D2B">${escapeHtml(BRAND_NAME)}</p></td></tr></table></td></tr></table>`
  return { text, html }
}

export const invoiceFile = async (o: OrderDetails) => ({
  filename: `Invoice ${o.reference}.pdf`,
  content: await invoicePdf(o, new Date()),
  contentType: 'application/pdf',
})

export function sellerEmail(o: OrderDetails): SendMailOptions {
  const heading = o.paymentId ? 'Paid order' : 'New order placed'
  const intro = o.paymentId
    ? 'Razorpay has captured the payment for this order. The attached invoice is also going to the customer.'
    : canPay(o)
      ? `${o.name} placed this order. The attached invoice is also going to ${o.email}, asking for ₹${o.total} on your Razorpay page. Check that the payment has arrived before you dispatch.`
      : `${o.name} placed this order. The attached invoice is also going to ${o.email}. Contact the customer with the delivery charge to arrange payment.`
  return {
    to: process.env.ORDER_NOTIFY_EMAIL,
    replyTo: { name: o.name, address: o.email },
    subject: `${heading}: ${o.name}, ₹${o.total} (${o.reference})`,
    ...body(heading, intro, o, 'Reply to this email to reach the customer.'),
  }
}

export function customerEmail(o: OrderDetails): SendMailOptions {
  const heading = o.paymentId ? 'Order confirmed, payment received' : 'Order placed, your invoice'
  const intro = o.paymentId
    ? `Thank you. We have received your payment and your order for the ${PRODUCT_NAME} is confirmed. Your invoice is attached.`
    : canPay(o)
      ? `Thank you for ordering the ${PRODUCT_NAME}. Your invoice is attached. If you have not paid yet, pay ₹${o.total} on Razorpay with the link below. We confirm your order once the payment arrives.`
      : `Thank you for ordering the ${PRODUCT_NAME}. Your invoice is attached. No payment has been taken yet. Our team will contact you with the delivery charge and arrange payment.`
  return {
    to: o.email,
    replyTo: process.env.ORDER_NOTIFY_EMAIL,
    subject: `${heading} (${o.reference}): ${PRODUCT_NAME}`,
    ...body(heading, intro, o, SUPPORT, !!o.paymentId),
  }
}
