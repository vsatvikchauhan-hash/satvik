import { timingSafeEqual } from 'node:crypto'
import { missingMailConfig, sendMail } from '../server/mail.ts'

const json = (status: number, body: Record<string, unknown>) =>
  Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })

export async function POST(request: Request): Promise<Response> {
  const expected = process.env.EMAIL_TEST_TOKEN
  const supplied = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? ''

  if (!expected) return json(503, { error: 'Email test is not enabled.' })

  const expectedBytes = Buffer.from(expected)
  const suppliedBytes = Buffer.from(supplied)
  if (
    !supplied ||
    expectedBytes.length !== suppliedBytes.length ||
    !timingSafeEqual(expectedBytes, suppliedBytes)
  ) {
    return json(401, { error: 'Unauthorized.' })
  }

  const missing = missingMailConfig()
  const recipient = process.env.ORDER_NOTIFY_EMAIL
  if (missing.length || !recipient) {
    return json(503, { error: 'Email configuration is incomplete.' })
  }

  try {
    await sendMail({
      to: recipient,
      subject: 'Kalaakruti — email delivery test',
      text: 'This is a test message from your Kalaakruti website. Gmail authentication and sending are working. No customer order or payment was created.',
      html: '<p>This is a test message from your <strong>Kalaakruti</strong> website.</p><p>Gmail authentication and sending are working. No customer order or payment was created.</p>',
    })
    return json(200, { success: true, message: 'Test email accepted by Gmail.', recipient })
  } catch (error) {
    const code = (error as { code?: string }).code ?? 'unknown'
    console.error(`email test failed (${code})`)
    return json(502, { error: 'Gmail could not send the test email. Check the deployment logs for the safe error code.' })
  }
}
