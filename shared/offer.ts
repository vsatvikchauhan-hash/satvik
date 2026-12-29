export const PRODUCT_NAME = 'REAL DIAMOND card game'
export const BRAND_NAME = 'Kalaaकृति'
/** The seller's own Razorpay page. The buyer types the amount there. */
export const PAY_URL = 'https://razorpay.me/@sangeetha5565'
export const MRP = 250
export const LAUNCH_PRICE = 200
export const MAX_QUANTITY = 50
export const LAUNCH_OFFER_ENDS = new Date('2027-01-31T23:59:59.999+05:30')

export const isLaunchOffer = (now: Date): boolean => now <= LAUNCH_OFFER_ENDS

/** Rupees. When freeDelivery is false, total excludes a delivery charge the team confirms later. */
export function quote(qty: number, now: Date) {
  const launch = isLaunchOffer(now)
  const unitPrice = launch ? LAUNCH_PRICE : MRP
  return { unitPrice, total: unitPrice * qty, freeDelivery: launch }
}
