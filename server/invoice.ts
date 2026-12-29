import { PDFDocument, StandardFonts, rgb, type PDFFont } from '@cantoo/pdf-lib'
import { PAY_URL, PRODUCT_NAME } from '../shared/offer.ts'
import { addressLines } from '../shared/order.ts'
import { LOGO_PNG } from './logo.ts'
import type { OrderDetails } from './mail.ts'

const INK = rgb(0.14, 0.14, 0.14)
const WINE = rgb(0.345, 0.114, 0.169)
const GOLD = rgb(0.7, 0.58, 0.35)
const LEFT = 56
const RIGHT = 539

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines = ['']
  for (const word of text.split(' ')) {
    const joined = lines.at(-1) ? `${lines.at(-1)} ${word}` : word
    if (font.widthOfTextAtSize(joined, size) <= width) { lines[lines.length - 1] = joined; continue }
    if (lines.at(-1)) lines.push('')
    for (const letter of word) {
      if (font.widthOfTextAtSize(lines.at(-1) + letter, size) > width) lines.push('')
      lines[lines.length - 1] += letter
    }
  }
  return lines
}

/** The built-in PDF fonts have no rupee sign, so amounts read "Rs." */
export async function invoicePdf(o: OrderDetails, now: Date): Promise<Buffer> {
  const pdf = await PDFDocument.create()
  // Until the delivery charge is known, the total is not final.
  const title = o.freeDelivery ? 'Invoice' : 'Proforma invoice'
  pdf.setTitle(`${title} ${o.reference}`)
  const page = pdf.addPage([595, 842])
  const plain = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const serif = await pdf.embedFont(StandardFonts.TimesRoman)
  const put = (text: string, x: number, y: number, { font = plain, size = 10.5, color = INK } = {}) => page.drawText(text, { x, y, font, size, color })
  const putRight = (text: string, x: number, y: number, style: { font?: PDFFont; size?: number; color?: typeof INK } = {}) =>
    put(text, x - (style.font ?? plain).widthOfTextAtSize(text, style.size ?? 10.5), y, style)
  const rule = (y: number, thickness = 0.8) => page.drawLine({ start: { x: LEFT, y }, end: { x: RIGHT, y }, thickness, color: GOLD })
  const rupees = (n: number) => `Rs. ${n.toLocaleString('en-IN')}`

  page.drawImage(await pdf.embedPng(LOGO_PNG), { x: LEFT, y: 726, width: 64, height: 64 })
  putRight(title, RIGHT, 756, { font: serif, size: 32, color: WINE })
  putRight(o.reference, RIGHT, 734, { font: bold })
  rule(706, 1.5)

  put('From', LEFT, 680, { font: bold, color: WINE })
  ;['Kalaakruti', 'Moksh, +91 63802 50985', 'Rajesh, +91 94423 27131', 'kalaakruti27@gmail.com'].forEach((line, i) => put(line, LEFT, 663 - i * 15))
  put('Date', LEFT, 590, { font: bold, color: WINE })
  put(now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }), LEFT, 573)

  put('Deliver to', 310, 680, { font: bold, color: WINE })
  let y = 663
  for (const line of [o.name, ...addressLines(o), `Phone ${o.phone}`, o.email].flatMap((l) => wrap(l, plain, 10.5, RIGHT - 310))) {
    put(line, 310, y)
    y -= 15
  }

  y = Math.min(y, 555) - 30
  put('Item', LEFT, y, { font: bold, color: WINE })
  putRight('Price', 350, y, { font: bold, color: WINE })
  putRight('Quantity', 430, y, { font: bold, color: WINE })
  putRight('Amount', RIGHT, y, { font: bold, color: WINE })
  rule(y - 9)
  put(PRODUCT_NAME, LEFT, y - 28)
  putRight(rupees(o.total / o.quantity), 350, y - 28)
  putRight(String(o.quantity), 430, y - 28)
  putRight(rupees(o.total), RIGHT, y - 28)
  put('Delivery', LEFT, y - 50)
  putRight(o.freeDelivery ? 'Free' : 'To be confirmed', RIGHT, y - 50)
  rule(y - 64)
  put(o.freeDelivery ? 'Total' : 'Total before delivery', LEFT, y - 88, { font: bold, size: 14 })
  putRight(rupees(o.total), RIGHT, y - 88, { font: bold, size: 14 })

  y -= 130
  put(o.paymentId ? 'Paid' : 'Payment due', LEFT, y, { font: bold, size: 12, color: WINE })
  const note = o.paymentId
    ? [`Received on Razorpay. Payment ID ${o.paymentId}`]
    : o.freeDelivery
      ? [`Pay ${rupees(o.total)} on Razorpay:`, PAY_URL]
      : ['Moksh will contact you with the delivery charge and arrange payment.']
  note.forEach((line, i) => put(line, LEFT, y - 18 - i * 15))
  put('Thank you for your order.', LEFT, 64, { font: serif, size: 13, color: WINE })

  return Buffer.from(await pdf.save())
}
