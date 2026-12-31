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
const REQUIRED = ['GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN', 'GMAIL_USER', 'MAIL_FROM', 'ORDER_NOTIFY_EMAIL']

export const missingMailConfig = () => REQUIRED.filter((key) => !process.env[key])

/**
 * Send mail through the Gmail API using a server-side OAuth refresh token.
 * The refresh token is kept in Vercel environment variables; it is never sent
 * to the browser or included in logs.
 */
export async function sendMail(message: SendMailOptions) {
  const clientId = process.env.GMAIL_CLIENT_ID
  const clientSecret = process.env.GMAIL_CLIENT_SECRET
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN
  const sender = process.env.GMAIL_USER
  if (!clientId || !clientSecret || !refreshToken || !sender) throw new Error('Gmail API is not configured')

  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
    signal: AbortSignal.timeout(8000),
  })
  if (!tokenResponse.ok) {
    const oauthError = await tokenResponse.json().catch(() => ({})) as { error?: string; error_description?: string }
    throw new Error(`Google OAuth token request failed (${tokenResponse.status}): ${oauthError.error ?? 'unknown'} — ${oauthError.error_description ?? 'No description'}`)
  }
  const token = (await tokenResponse.json()) as { access_token?: string }
  if (!token.access_token) throw new Error('Google OAuth did not return an access token')

  // Nodemailer is used only to safely compose MIME (including PDF attachments).
  // The message is submitted to Gmail over HTTPS, not SMTP.
  const composer = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'unix' })
  const compiled = await composer.sendMail({ from: process.env.MAIL_FROM, ...message })
  let rawMessage: Buffer
  if (Buffer.isBuffer(compiled.message)) {
    rawMessage = compiled.message
  } else if (typeof compiled.message === 'string') {
    rawMessage = Buffer.from(compiled.message)
  } else {
    const chunks: Buffer[] = []
    for await (const chunk of compiled.message as AsyncIterable<Buffer | string>) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    }
    rawMessage = Buffer.concat(chunks)
  }
  const raw = rawMessage.toString('base64url')

  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok) throw new Error(`Gmail API send failed (${response.status})`)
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
