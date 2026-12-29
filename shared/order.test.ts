import { describe, expect, it } from 'vitest'
import { isLaunchOffer, quote } from './offer'
import { validateOrder } from './order'

const good = {
  name: ' Asha ',
  email: 'asha@example.com',
  phone: '+91 98765 43210',
  pincode: '625001',
  house: '12',
  area: 'Car Street',
  landmark: '',
  city: 'Madurai',
  state: 'Tamil Nadu',
  quantity: 2,
}
const errorsFor = (patch: object) => {
  const result = validateOrder({ ...good, ...patch })
  return result.ok ? [] : Object.keys(result.errors)
}

describe('validateOrder', () => {
  it('trims and normalises', () => {
    expect(validateOrder(good)).toEqual({
      ok: true,
      order: { ...good, name: 'Asha', phone: '9876543210' },
    })
    expect(errorsFor({ phone: '09876543210', quantity: '50' })).toEqual([])
    for (const phone of ['919876543210', '98765-43210', '+91-98765 43210']) expect(errorsFor({ phone })).toEqual([])
  })

  it.each([
    ['name', ''],
    ['name', 'a'.repeat(81)],
    ['name', 'Asha\r\nBcc: x@example.com'],
    ['email', 'asha@example'],
    ['email', 'a@example.com,b@example.com'],
    ['email', 'a@example.com\nBcc: b@example.com'],
    ['phone', '12345 67890'],
    ['phone', '987654321'],
    ['name', '12345'],
    ['name', 'आशा जैन'],
    ['name', 'Win at www.example.com'],
    ['area', 'கார் தெரு'],
    ['email', 'asha@gmial.com'],
    ['email', 'asha@gmail.con'],
    ['phone', '9999999999'],
    ['house', ''],
    ['house', 'a'.repeat(101)],
    ['area', 'ab'],
    ['area', 'Street\u0000'],
    ['landmark', 'a'.repeat(81)],
    ['city', '625001'],
    ['state', ''],
    ['state', 'Kerala'],
    ['pincode', '290001'],
    ['pincode', '012345'],
    ['pincode', '12345'],
    ['quantity', 0],
    ['quantity', 51],
    ['quantity', '1000'],
    ['quantity', 1.5],
    ['quantity', true],
  ])('rejects a bad %s: %j', (field, value) => {
    expect(errorsFor({ [field]: value })).toEqual([field])
  })

  it('accepts real addresses across India', () => {
    for (const [pincode, state] of [['110001', 'Delhi'], ['160017', 'Chandigarh'], ['248001', 'Uttarakhand'], ['403001', 'Goa'], ['500001', 'Telangana'],
      ['605001', 'Puducherry'], ['673310', 'Puducherry'], ['682555', 'Lakshadweep'], ['737101', 'Sikkim'], ['744101', 'Andaman and Nicobar Islands'],
      ['793001', 'Meghalaya'], ['834001', 'Jharkhand'], ['194101', 'Ladakh'], ['396210', 'Dadra and Nagar Haveli and Daman and Diu']])
      expect(errorsFor({ pincode, state })).toEqual([])
    expect(errorsFor({ email: 'asha@gmail.com', landmark: 'Meenakshi Temple', house: '4/2-B, Sri Illam' })).toEqual([])
  })

  it('sends bigger orders to Moksh', () => {
    expect(validateOrder({ ...good, quantity: 51 })).toMatchObject({ errors: { quantity: expect.stringContaining('Moksh on +91 63802 50985') } })
  })

  it('reports every field for non-objects', () => {
    for (const input of [null, 'x', 5]) expect(validateOrder(input)).toMatchObject({ ok: false })
  })
})

describe('launch offer', () => {
  it('runs through 31 January 2027 IST, inclusive', () => {
    expect(isLaunchOffer(new Date('2027-01-31T18:29:59Z'))).toBe(true)
    expect(isLaunchOffer(new Date('2027-01-31T18:30:00Z'))).toBe(false)
  })

  it('quotes in rupees', () => {
    expect(quote(3, new Date('2027-01-01'))).toEqual({ unitPrice: 200, total: 600, freeDelivery: true })
    expect(quote(3, new Date('2027-02-01'))).toEqual({ unitPrice: 250, total: 750, freeDelivery: false })
  })
})
