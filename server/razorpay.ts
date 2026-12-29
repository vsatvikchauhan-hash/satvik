export const NOTES_SOURCE = 'kalak-shop'

export interface RazorpayOrder {
  id: string
  amount: number
  currency: string
  notes?: Record<string, string>
}

export async function razorpay(path: string, body?: unknown): Promise<RazorpayOrder> {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64')
  const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error(`Razorpay HTTP ${response.status}`)
  return (await response.json()) as RazorpayOrder
}
