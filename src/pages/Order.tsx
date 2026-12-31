import { type FocusEvent, type FormEvent, useEffect, useRef, useState } from 'react'
import { MAX_QUANTITY, MRP, PAY_URL, quote } from '../../shared/offer'
import { addressLines, type Order as Details, MAX_REACHED, type OrderErrors, validateOrder } from '../../shared/order'
import { STATES, statesForPin } from '../../shared/places'
import './Form.css'

type OrderResponse = {
  mode: 'email' | 'razorpay'
  reference: string
  total: number
  freeDelivery: boolean
  customerEmailSent?: boolean
  keyId?: string
  razorpayOrderId?: string
}
type Done = OrderResponse & { details: Details }
type RazorpayWindow = Window & { Razorpay?: new (options: object) => { open(): void } }

const TRY_AGAIN = 'We could not send your order. Please try again, or call Moksh on +91 63802 50985.'

function loadCheckout() {
  return new Promise<void>((resolve, reject) => {
    if ((window as RazorpayWindow).Razorpay) return resolve()
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve()
    script.onerror = () => { script.remove(); reject(new TypeError('Checkout failed to load')) }
    document.head.append(script)
  })
}

export function Order() {
  const [quantityText, setQuantityText] = useState('1')
  const [errors, setErrors] = useState<OrderErrors>({})
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<Done | null>(null)
  const form = useRef<HTMLFormElement>(null)
  const result = useRef<HTMLHeadingElement>(null)
  const typed = Number(quantityText)
  const quantity = Number.isInteger(typed) && typed >= 1 && typed <= MAX_QUANTITY ? typed : null
  const price = quote(quantity ?? 1, new Date())

  useEffect(() => {
    if (!done) return
    window.scrollTo(0, 0)
    result.current?.focus({ preventScroll: true })
  }, [done])

  function showErrors(next: OrderErrors) {
    setErrors(next)
    const first = Object.keys(next)[0]
    form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
  }

  function changeQuantity(next: number) {
    if (next > MAX_QUANTITY) return setErrors((now) => ({ ...now, quantity: MAX_REACHED }))
    setQuantityText(String(Math.max(1, next)))
    setErrors((now) => ({ ...now, quantity: undefined }))
  }

  /** Check a field as the buyer leaves it. Empty ones wait until they place the order. */
  function checkField(event: FocusEvent<HTMLFormElement>) {
    const { name, value } = event.target as unknown as HTMLInputElement
    if (!value) return
    const input = Object.fromEntries(new FormData(event.currentTarget))
    const checked = validateOrder(input)
    const found = checked.ok ? {} : checked.errors
    const names = name === 'pincode' && input.state ? ['pincode', 'state'] : [name]
    setErrors((now) => ({ ...now, ...Object.fromEntries(names.map((n) => [n, found[n as keyof OrderErrors]])) }))
  }

  function edit(event: FormEvent<HTMLFormElement>) {
    const { name, value } = event.target as HTMLInputElement
    setErrors((now) => ({ ...now, [name]: name === 'quantity' && Number(value) > MAX_QUANTITY ? MAX_REACHED : undefined, ...(name === 'pincode' && { state: undefined }) }))
    const state = event.currentTarget.elements.namedItem('state') as HTMLSelectElement
    const states = name === 'pincode' && value.length === 6 ? statesForPin(value) : []
    if (states.length === 1 && !state.value) state.value = states[0]
  }

  async function pay(order: OrderResponse, details: Details) {
    await loadCheckout()
    const Checkout = (window as RazorpayWindow).Razorpay!
    new Checkout({
      key: order.keyId,
      order_id: order.razorpayOrderId,
      name: 'Kalaaकृति',
      description: 'REAL DIAMOND card game',
      prefill: { name: details.name, email: details.email, contact: `+91${details.phone}` },
      theme: { color: '#581D2B' },
      handler: () => setDone({ ...order, details }),
      modal: {
        ondismiss: () => {
          setBusy(false)
          setProblem('Payment was not completed, so no order was placed. You can try again.')
        },
      },
    }).open()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const input = Object.fromEntries(new FormData(event.currentTarget))
    const checked = validateOrder(input)
    setProblem('')
    if (!checked.ok) return showErrors(checked.errors)
    setErrors({})
    setBusy(true)
    try {
      const response = await fetch('/api/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...checked.order, kx_note: input.kx_note }),
      })
      if (response.status === 429) throw new Error('Too many attempts. Please wait a minute and try again.')
      const body = await response.json().catch(() => { throw new Error(TRY_AGAIN) })
      if (body.errors) { showErrors(body.errors); setBusy(false); return }
      if (!response.ok || !body.reference) throw new Error(body.error ?? TRY_AGAIN)
      if (body.mode === 'razorpay') return await pay(body, checked.order)
      setDone({ ...body, details: checked.order })
    } catch (error) {
      setBusy(false)
      setProblem(error instanceof TypeError || !(error instanceof Error) ? TRY_AGAIN : error.message)
    }
  }

  if (done) {
    const paid = done.mode === 'razorpay'
    const toPay = !paid && done.freeDelivery
    return (
      <div className="page-band page-full dark">
        <h1 ref={result} tabIndex={-1}>{paid ? 'Payment submitted' : toPay ? 'Order placed. One step left' : 'We have your order'}</h1>
        {toPay && (
          <>
            <p className="lede">Pay ₹{done.total} on Razorpay to confirm it. Enter ₹{done.total} as the amount there.</p>
            <p><a className="btn btn-solid" href={PAY_URL} target="_blank" rel="noreferrer">Pay ₹{done.total} on Razorpay<span className="sr"> (opens in a new tab)</span></a></p>
          </>
        )}
        {!paid && !toPay && <p className="lede">You have not paid yet. The team will contact you with the delivery charge and arrange payment.</p>}
        <p>
          {paid
            ? `Your payment is being verified by Razorpay. We will email ${done.details.email} once the payment is confirmed.`
            : done.customerEmailSent === false
              ? 'The Kalaaकृति team has your order, but we could not email your invoice. Please keep the order number below.'
              : `We have emailed your invoice to ${done.details.email}. Check your spam folder if you do not see it.`}
        </p>
        <dl className="receipt">
          <div><dt>Order number</dt><dd>{done.reference}</dd></div>
          <div><dt>Total</dt><dd>₹{done.total}{done.freeDelivery ? ', free delivery' : ' plus delivery'}</dd></div>
          <div><dt>Delivering to</dt><dd>{[done.details.name, ...addressLines(done.details)].map((l) => <span key={l}>{l}</span>)}</dd></div>
        </dl>
      </div>
    )
  }

  const field = (name: keyof OrderErrors) => ({
    name,
    id: name,
    required: true,
    'aria-invalid': !!errors[name],
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
  })
  const error = (name: keyof OrderErrors) => errors[name] && <p className="field-error" id={`${name}-error`}>{errors[name]}</p>

  return (
    <>
      <div className="page-band dark">
        <h1>Bring REAL DIAMOND home</h1>
      </div>
      <div className="section order">
        <form ref={form} onSubmit={submit} onInput={edit} onBlur={checkField} noValidate>
          <h2>Contact details</h2>
          <div className="field"><label htmlFor="name">Full name</label><input {...field('name')} autoComplete="name" maxLength={80} />{error('name')}</div>
          <div className="field-pair">
            <div className="field"><label htmlFor="phone">Mobile number</label><input {...field('phone')} type="tel" autoComplete="tel" placeholder="10 digits" maxLength={16} />{error('phone')}</div>
            <div className="field"><label htmlFor="email">Email</label><input {...field('email')} type="email" autoComplete="email" placeholder="name@gmail.com" maxLength={254} />{error('email')}</div>
          </div>
          <h2>Delivery address</h2>
          <div className="field"><label htmlFor="pincode">PIN code</label><input {...field('pincode')} className="short" inputMode="numeric" autoComplete="postal-code" placeholder="6 digits" maxLength={6} />{error('pincode')}</div>
          <div className="field"><label htmlFor="house">Flat, house number, building</label><input {...field('house')} autoComplete="address-line1" maxLength={100} />{error('house')}</div>
          <div className="field"><label htmlFor="area">Street, area, village</label><input {...field('area')} autoComplete="address-line2" maxLength={120} />{error('area')}</div>
          <div className="field"><label htmlFor="landmark">Landmark (optional)</label><input {...field('landmark')} required={false} autoComplete="off" maxLength={80} />{error('landmark')}</div>
          <div className="field-pair">
            <div className="field"><label htmlFor="city">Town or city</label><input {...field('city')} autoComplete="address-level2" maxLength={60} />{error('city')}</div>
            <div className="field">
              <label htmlFor="state">State</label>
              <select {...field('state')} autoComplete="address-level1" defaultValue="">
                <option value="" disabled>Choose a state</option>
                {STATES.map((s) => <option key={s}>{s}</option>)}
              </select>
              {error('state')}
            </div>
          </div>
          <div className="field">
              <label htmlFor="quantity">Quantity</label>
              <div className="quantity">
                <button type="button" aria-label="One fewer" onClick={() => changeQuantity((typed || 1) - 1)}>−</button>
                <input {...field('quantity')} inputMode="numeric" autoComplete="off" maxLength={4} value={quantityText} onChange={(e) => setQuantityText(e.target.value)} />
                <button type="button" aria-label="One more" onClick={() => changeQuantity((typed || 0) + 1)}>+</button>
              </div>
              <div aria-live="polite">
                {error('quantity')}
                {errors.quantity === MAX_REACHED && <a className="call" href="tel:+916380250985">Call Moksh</a>}
              </div>
          </div>
          <div className="trap" aria-hidden="true"><label>Leave this empty<input name="kx_note" tabIndex={-1} autoComplete="off" /></label></div>
          <p className="problem" role="alert">{problem}</p>
          <button className="btn btn-ink" disabled={busy}>{busy ? 'Placing your order' : 'Place order'}</button>
          <p className="quiet">{price.freeDelivery && quantity ? `You pay ₹${price.total} on Razorpay, and we email your invoice. ` : 'We email your invoice. '}We use these details only to prepare, confirm and deliver your order.</p>
        </form>
        <aside aria-label="Order summary">
          <img src="/assets/set-photo.webp" alt="The REAL DIAMOND box with its two packs of cards and bag of tokens" width="1200" height="1000" />
          <dl className="receipt" aria-live="polite">
            <div><dt>REAL DIAMOND card game</dt><dd>₹{price.unitPrice}{price.freeDelivery && <> <s>₹{MRP}</s></>}</dd></div>
            <div><dt>Quantity</dt><dd>{quantity ?? '–'}</dd></div>
            <div><dt>Delivery</dt><dd>{price.freeDelivery ? 'Free' : 'Confirmed before dispatch'}</dd></div>
            <div className="receipt-total"><dt>Total</dt><dd>{quantity ? `₹${price.total}` : '–'}</dd></div>
          </dl>
          {price.freeDelivery && <p className="quiet">Launch price and free delivery until 31 January 2027.</p>}
        </aside>
      </div>
    </>
  )
}
