import { del, get, list, put } from '@vercel/blob'
import { randomUUID } from 'node:crypto'

export interface StoredOrder {
  name: string
  phone: string
  email: string
  pincode: string
  house: string
  area: string
  landmark: string
  city: string
  state: string
  quantity: number
  reference: string
  total: number
  freeDelivery: boolean
  status: 'awaiting_payment' | 'paid' | 'awaiting_delivery_quote'
  paymentId?: string
  razorpayOrderId?: string
  createdAt: string
  updatedAt: string
  paidAt?: string
  sellerEmailSent?: boolean
  customerEmailSent?: boolean
}

const pathFor = (reference: string) => `orders/${reference}.json`
const blobToken = () => {
  const token = process.env.BLOB_READ_WRITE_TOKEN
  if (!token) throw new Error('Preview Blob token is not configured')
  return token
}

export async function upsertOrder(update: StoredOrder): Promise<StoredOrder> {
  const pathname = pathFor(update.reference)
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await get(pathname, { access: 'private', useCache: false, token: blobToken() })
    const previous = current?.statusCode === 200 && current.stream
      ? JSON.parse(await new Response(current.stream).text()) as StoredOrder
      : null
    const next: StoredOrder = {
      ...(previous ?? update),
      ...update,
      createdAt: previous?.createdAt ?? update.createdAt,
      updatedAt: new Date().toISOString(),
    }
    try {
      await put(pathname, JSON.stringify(next), {
        access: 'private',
        token: blobToken(),
        contentType: 'application/json',
        ...(current ? { allowOverwrite: true, ifMatch: current.blob.etag } : {}),
      })
      return next
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      const e = error as { name?: string; status?: number; statusCode?: number }
      const retryable = /precondition|already exists|conflict/i.test(message) || e.name === 'BlobPreconditionFailedError' || e.status === 412 || e.statusCode === 412
      if (attempt === 4 || !retryable) throw error
    }
  }
  throw new Error('Could not save order after concurrent updates')
}

export async function listOrders(): Promise<StoredOrder[]> {
  const blobs = []
  let cursor: string | undefined
  do {
    const page = await list({ prefix: 'orders/', limit: 1000, token: blobToken(), ...(cursor ? { cursor } : {}) })
    blobs.push(...page.blobs)
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)

  const records = await Promise.all(blobs.map(async (blob) => {
    const result = await get(blob.pathname, { access: 'private', useCache: false, token: blobToken() })
    if (!result?.stream) return null
    try {
      return JSON.parse(await new Response(result.stream).text()) as StoredOrder
    } catch {
      console.error('orders: skipped an unreadable order record')
      return null
    }
  }))
  return records.filter((order): order is StoredOrder => !!order)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function testOrderStorage(): Promise<void> {
  const pathname = `diagnostics/${randomUUID()}.txt`
  const token = blobToken()
  await put(pathname, 'Kalaakruti private order storage check', { access: 'private', token, contentType: 'text/plain' })
  try {
    const result = await get(pathname, { access: 'private', token, useCache: false })
    if (!result?.stream || await new Response(result.stream).text() !== 'Kalaakruti private order storage check') {
      throw new Error('Private Blob read-back did not match the test data')
    }
  } finally {
    await del(pathname, { token })
  }
}
