import { timingSafeEqual } from 'node:crypto'
import { sendMail } from '../server/mail.ts'

/** Temporary, token-protected production email check. Remove after use. */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const supplied = url.searchParams.get('token') ?? ''
  const expected = process.env.EMAIL_TEST_TOKEN ?? ''
  const a = Buffer.from(supplied)
  const b = Buffer.from(expected)
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
  if (!expected || a.length !== b.length || !timingSafeEqual(a, b)) {
    return Response.json({ error: 'Not found' }, { status: 404, headers })
  }
  const recipient = process.env.ORDER_NOTIFY_EMAIL
  if (!recipient || !process.env.MAIL_FROM) {
    return Response.json({ error: 'Email configuration is incomplete' }, { status: 503, headers })
  }
  try {
    await sendMail({
      to: recipient,
      subject: 'Kalaakruti website — email delivery test',
      text: 'This is a test email from the Kalaakruti website. Email delivery is working. No order was created and no payment was taken.',
    })
    return Response.json({ ok: true, message: 'Test email sent. No order or payment was created.' }, { headers })
  } catch (error) {
    console.error('email test failed:', error instanceof Error ? error.message : 'unknown_error')
    return Response.json({ error: 'Test email could not be sent. Check Vercel runtime logs.' }, { status: 502, headers })
  }
}
