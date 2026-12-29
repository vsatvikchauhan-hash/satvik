import { MAX_QUANTITY } from './offer.ts'
import { STATES, statesForPin } from './places.ts'

export interface Order {
  name: string
  phone: string
  email: string
  pincode: string
  house: string
  area: string
  /** May be empty. */
  landmark: string
  city: string
  state: string
  quantity: number
}

export type OrderErrors = Partial<Record<keyof Order, string>>
export type OrderValidation = { ok: true; order: Order } | { ok: false; errors: OrderErrors }

// Includes CR/LF and the Unicode line separators: blocks mail header injection.
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/
// No commas or angle brackets, so one field can never become several recipients.
const EMAIL = /^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\]+\.[^\s@<>(),;:"[\]\\]+$/
// The invoice font and courier labels need Latin letters.
const LATIN = /^[\u0020-\u007e\u00a0-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d]*$/
const ENGLISH = 'Please write this in English letters.'
// These fields are mailed to an address nobody has verified, so they must not carry links.
const LINK = /https?:|www\./i

// Misspelt Gmail addresses are the commonest way a confirmation gets lost.
const GMAIL_TYPO = /@(?:g(?:mial|mal|amil|nail|mil|mai|maill|mali)\.\w+|gmail\.(?!com$).+)$/i

export const MAX_REACHED = `Maximum reached: ${MAX_QUANTITY} per order. To order more, contact Moksh on +91 63802 50985.`

export const addressLines = (o: Order): string[] =>
  [o.house, o.area, o.landmark && `Near ${o.landmark}`, `${o.city}, ${o.state} ${o.pincode}`].filter(Boolean)

export function validateOrder(input: unknown): OrderValidation {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
  const text = (key: string) => (typeof raw[key] === 'string' ? (raw[key] as string).normalize('NFKC').replace(/[\u200b-\u200f\ufeff]/g, '').trim() : '')
  const errors: OrderErrors = {}

  const line = (key: 'house' | 'area' | 'landmark', min: number, max: number, message: string) => {
    const value = text(key)
    if (value.length < min || value.length > max || CONTROL.test(value) || LINK.test(value)) errors[key] = message
    else if (!LATIN.test(value)) errors[key] = ENGLISH
    return value
  }

  // Checked in the order the form shows them, so the first error is the first one on screen.
  const name = text('name')
  if (name.length > 80 || CONTROL.test(name) || LINK.test(name) || !/\p{L}.*\p{L}/u.test(name)) errors.name = 'Enter your full name (up to 80 characters).'
  else if (!LATIN.test(name)) errors.name = ENGLISH

  const phone = /^(?:\+?91|0)?([6-9]\d{9})$/.exec(text('phone').replace(/[\s()-]/g, ''))?.[1] ?? ''
  if (!phone || /^(\d)\1+$/.test(phone)) errors.phone = 'Enter a 10-digit Indian mobile number.'

  const email = text('email')
  if (email.length > 254 || CONTROL.test(email) || !EMAIL.test(email)) errors.email = 'Enter a valid email address, like name@gmail.com.'
  else if (!LATIN.test(email)) errors.email = ENGLISH
  else if (GMAIL_TYPO.test(email)) errors.email = 'Check the spelling. Gmail addresses end in @gmail.com.'

  const pincode = text('pincode')
  const pinStates = /^[1-9]\d{5}$/.test(pincode) ? statesForPin(pincode) : []
  if (!/^[1-9]\d{5}$/.test(pincode)) errors.pincode = 'Enter a 6-digit PIN code.'
  else if (!pinStates.length) errors.pincode = 'No place in India has this PIN code. Please check it.'

  const house = line('house', 1, 100, 'Enter your house or flat number and building (up to 100 characters).')
  const area = line('area', 3, 120, 'Enter your street and area (up to 120 characters).')
  const landmark = line('landmark', 0, 80, 'Keep the landmark under 80 characters.')

  const city = text('city')
  if (!/^\p{L}[\p{L}\p{M} .'()-]{1,59}$/u.test(city)) errors.city = 'Enter your town or city.'
  else if (!LATIN.test(city)) errors.city = ENGLISH

  const state = text('state')
  if (!STATES.includes(state)) errors.state = 'Choose your state.'
  else if (pinStates.length && !pinStates.includes(state)) errors.state = `PIN code ${pincode} is not in ${state}. Check both.`

  const quantity = typeof raw.quantity === 'number' ? raw.quantity : /^\d+$/.test(text('quantity')) ? Number(text('quantity')) : NaN
  if (quantity > MAX_QUANTITY) errors.quantity = MAX_REACHED
  else if (!Number.isInteger(quantity) || quantity < 1) errors.quantity = `Enter a quantity from 1 to ${MAX_QUANTITY}.`

  return Object.keys(errors).length
    ? { ok: false, errors }
    : { ok: true, order: { name, phone, email, pincode, house, area, landmark, city, state, quantity } }
}
