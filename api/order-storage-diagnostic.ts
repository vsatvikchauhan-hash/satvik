import { timingSafeEqual } from 'node:crypto'
import { testOrderStorage } from '../server/orders.ts'

function authorized(request: Request): boolean {
  const expected = process.env.ADMIN_ORDERS_TOKEN ?? ''
  const header = request.headers.get('authorization') ?? ''
  const actual = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!expected || !actual) return false
  const a = Buffer.from(actual)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function POST(request: Request): Promise<Response> {
  if (process.env.VERCEL_ENV !== 'preview') return new Response(null, { status: 404 })
  if (!authorized(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    await testOrderStorage()
    return Response.json({ ok: true, message: 'Private Blob write, read and delete succeeded.' }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('order storage diagnostic failed (' + (error as Error).name + ')')
    return Response.json({ ok: false, error: 'Private order storage check failed.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
