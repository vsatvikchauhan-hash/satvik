import { createHmac } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { POST as order } from '../api/order.ts'
import { POST as webhook } from '../api/razorpay-webhook.ts'

const send = vi.hoisted(() => vi.fn())
vi.mock('nodemailer', () => ({ default: { createTransport: () => ({ sendMail: send }) } }))
const fetchMock = vi.fn()

const good = {
  name: 'Asha <b>"R"</b>',
  email: 'asha@example.com',
  phone: '9876543210',
  pincode: '625001',
  house: '12',
  area: '<script>alert(1)</script> Street',
  landmark: '',
  city: 'Madurai',
  state: 'Tamil Nadu',
  quantity: 2,
}

const post = (body: unknown) =>
  order(new Request('http://x/api/order', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }))

const enableRazorpay = () => {
  vi.stubEnv('RAZORPAY_KEY_ID', 'key_id')
  vi.stubEnv('RAZORPAY_KEY_SECRET', 'key_secret')
  vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', 'hook_secret')
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-10T00:00:00Z') })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal('fetch', fetchMock)
  for (const key of ['GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN', 'GMAIL_USER', 'MAIL_FROM']) vi.stubEnv(key, 'test')
  vi.stubEnv('ORDER_NOTIFY_EMAIL', 'seller@example.com')
  for (const key of ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET']) vi.stubEnv(key, '')
  send.mockReset().mockResolvedValue({ message: Buffer.from('mime-message') })
  fetchMock.mockReset().mockImplementation(async (input) => {
    const url = String(input)
    if (url.includes('oauth2.googleapis.com/token')) return Response.json({ access_token: 'test-access-token' })
    if (url.includes('gmail.googleapis.com')) return Response.json({ id: 'sent-message' })
    return Response.json({})
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('order', () => {
  it('email mode sends seller then customer, ignoring a client price', async () => {
    const response = await post({ ...good, total: 1, unitPrice: 1 })
    expect(response.status).toBe(200)
    const data = await response.json()
    expect(data).toEqual({
      mode: 'email',
      reference: expect.stringMatching(/^KAL-[2-9A-HJKMNP-Z]{6}$/),
      total: 400,
      freeDelivery: true,
    })
    const [seller, customer] = send.mock.calls.map(([mail]) => mail)
    expect(seller).toMatchObject({ to: 'seller@example.com', replyTo: { address: good.email } })
    expect(customer).toMatchObject({ to: good.email, replyTo: 'seller@example.com' })
    expect(customer.subject).toContain('Order placed, your invoice')
    expect(customer.text).toContain('https://razorpay.me/@sangeetha5565')
    expect(seller.text).toContain('Madurai, Tamil Nadu 625001')
    expect(customer.text).toContain('REAL DIAMOND card game')
    expect(customer.text).toContain('+91 63802 50985')
    expect(customer.text).toContain('₹400')
    for (const mail of [seller, customer]) {
      expect(mail.attachments[0]).toMatchObject({ filename: `Invoice ${data.reference}.pdf`, contentType: 'application/pdf' })
      expect(mail.attachments[0].content.subarray(0, 5).toString()).toBe('%PDF-')
    }
    for (const typed of [good.name, good.area, good.phone]) expect(customer.text + customer.html).not.toContain(typed)
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('gmail.googleapis.com'))).toBe(true)
  })

  it('escapes user values in the seller HTML', async () => {
    await post(good)
    const seller = send.mock.calls[0][0]
    expect(seller.html).not.toMatch(/<script>|<b>/)
    expect(seller.html).toContain('&#60;script&#62;')
  })

  it('uses email mode after the offer even with Razorpay keys', async () => {
    enableRazorpay()
    vi.setSystemTime(new Date('2027-02-01T00:00:00+05:30'))
    expect(await (await post(good)).json()).toMatchObject({ mode: 'email', total: 500, freeDelivery: false })
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('gmail.googleapis.com'))).toBe(true)
    // the delivery charge is unknown by then, so nobody is asked to pay yet
    expect(send.mock.calls[1][0].text).not.toContain('razorpay.me')
  })

  it('makes an invoice from the longest details the form accepts', async () => {
    const long = { ...good, name: 'Ñ'.repeat(80), house: 'W'.repeat(100), area: 'W’s – '.repeat(20), landmark: 'W'.repeat(80), quantity: 50 }
    expect((await post(long)).status).toBe(200)
  })

  it('returns 502 and sends no customer mail when the seller mail fails', async () => {
    send.mockRejectedValueOnce(new Error('down'))
    const response = await post(good)
    expect(response.status).toBe(502)
    expect(await response.json()).toEqual({ error: expect.any(String) })
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('flags a failed customer mail without logging personal data', async () => {
    send.mockResolvedValueOnce({ message: Buffer.from('mime-message') }).mockRejectedValueOnce(new Error(`rejected ${good.email}`))
    const response = await post(good)
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ mode: 'email', customerEmailSent: false })
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(good.email)
  })

  it('accepts a honeypot submission and sends nothing', async () => {
    enableRazorpay()
    const response = await post({ ...good, kx_note: 'http://spam' })
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ mode: 'email', total: 400 })
    expect(send).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('razorpay mode creates the order in paise and sends no mail', async () => {
    enableRazorpay()
    fetchMock.mockResolvedValue(Response.json({ id: 'order_1' }))
    expect(await (await post(good)).json()).toEqual({
      mode: 'razorpay',
      reference: expect.any(String),
      total: 400,
      freeDelivery: true,
      keyId: 'key_id',
      razorpayOrderId: 'order_1',
    })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.razorpay.com/v1/orders')
    expect(init.signal).toBeInstanceOf(AbortSignal)
    const sent = JSON.parse(init.body)
    expect(sent).toMatchObject({ amount: 40000, currency: 'INR', notes: { source: 'kalak-shop', quantity: '2' } })
    expect(sent.receipt).toBe(sent.notes.reference)
    expect(send).not.toHaveBeenCalled()
  })

  it('returns 502 when Razorpay fails', async () => {
    enableRazorpay()
    fetchMock.mockResolvedValue(new Response('', { status: 500 }))
    expect((await post(good)).status).toBe(502)
  })

  it('returns typed errors at the boundary', async () => {
    expect((await post('{')).status).toBe(400)
    const invalid = await post({ ...good, pincode: '1' })
    expect(invalid.status).toBe(400)
    expect(await invalid.json()).toEqual({ errors: { pincode: expect.any(String) } })
    vi.stubEnv('GMAIL_REFRESH_TOKEN', '')
    expect((await post(good)).status).toBe(503)
    expect(send).not.toHaveBeenCalled()
  })
})

describe('razorpay webhook', () => {
  const event = {
    event: 'payment.captured',
    payload: { payment: { entity: { id: 'pay_1', order_id: 'order_1', amount: 40000, currency: 'INR' } } },
  }
  const stored = {
    id: 'order_1',
    amount: 40000,
    currency: 'INR',
    notes: { ...good, quantity: '2', source: 'kalak-shop', reference: 'KAL-ABCDEF' },
  }

  const hook = (body: object = event, signature?: string | null) => {
    const raw = JSON.stringify(body, null, 2)
    const signed = signature === undefined ? createHmac('sha256', 'hook_secret').update(raw).digest('hex') : signature
    const headers: Record<string, string> = signed === null ? {} : { 'x-razorpay-signature': signed }
    return webhook(new Request('http://x/api/razorpay-webhook', { method: 'POST', body: raw, headers }))
  }

  beforeEach(() => {
    enableRazorpay()
    fetchMock.mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/v1/orders/')) return Response.json(stored)
      if (url.includes('oauth2.googleapis.com/token')) return Response.json({ access_token: 'test-access-token' })
      if (url.includes('gmail.googleapis.com')) return Response.json({ id: 'sent-message' })
      return Response.json({})
    })
  })

  it('sends both emails with fixed Message-IDs', async () => {
    expect((await hook()).status).toBe(200)
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.razorpay.com/v1/orders/order_1')
    const [seller, customer] = send.mock.calls.map(([mail]) => mail)
    expect(seller.subject).toContain('Paid order')
    expect(seller.messageId).toBe('<seller.pay_1@kalak.order>')
    expect(customer.subject).toContain('Order confirmed, payment received')
    expect(customer.messageId).toBe('<customer.pay_1@kalak.order>')
  })

  it.each([null, '', 'bad', '0'.repeat(64)])('rejects signature %j', async (signature) => {
    expect((await hook(event, signature)).status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(send).not.toHaveBeenCalled()
  })

  it('acknowledges other events', async () => {
    expect((await hook({ ...event, event: 'payment.failed' })).status).toBe(200)
    expect(send).not.toHaveBeenCalled()
  })

  it.each([{ amount: 100 }, { currency: 'USD' }])('ignores a mismatched payment %j', async (patch) => {
    const entity = { ...event.payload.payment.entity, ...patch }
    expect((await hook({ ...event, payload: { payment: { entity } } })).status).toBe(200)
    expect(send).not.toHaveBeenCalled()
  })

  it('ignores orders we did not create', async () => {
    fetchMock.mockImplementation(async () => Response.json({ ...stored, notes: [] }))
    expect((await hook()).status).toBe(200)
    expect(send).not.toHaveBeenCalled()
  })

  it('returns 500 so Razorpay retries when mail fails', async () => {
    send.mockRejectedValue(new Error('down'))
    expect((await hook()).status).toBe(500)
  })

  it('does not ask for a retry when only the customer mail fails', async () => {
    send.mockResolvedValueOnce({ message: Buffer.from('mime-message') }).mockRejectedValueOnce(new Error('bad address'))
    expect((await hook()).status).toBe(200)
    expect(send).toHaveBeenCalledTimes(2)
  })
})
