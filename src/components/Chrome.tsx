import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { quote } from '../../shared/offer'
import { EMAIL, ENQUIRY_URL } from '../content'

export function Wordmark() {
  return (
    <span className="wordmark">
      Kalaa<span lang="hi">कृति</span>
    </span>
  )
}

export const priceNow = () => quote(1, new Date())

export function BuyLink({ className = 'btn btn-solid', children = `Buy now, ₹${priceNow().unitPrice}` }: { className?: string; children?: string }) {
  return <Link className={className} to="/order">{children}</Link>
}

export function Header() {
  const { pathname } = useLocation()
  return (
    <header className={`site-header ${['/', '/how-to-play'].includes(pathname) ? '' : 'stays'}`}>
      <Link to="/" className="brand" aria-label="Kalaaकृति home">
        <img src="/assets/logo.webp" alt="" width="52" height="52" />
      </Link>
      <nav aria-label="Main">
        <NavLink to="/how-to-play">How to play</NavLink>
        {pathname !== '/order' && <BuyLink className="nav-buy" />}
      </nav>
    </header>
  )
}

/** Phone purchase bar. It steps aside while a scene shows its own Buy button. */
export function BuyBar() {
  const { pathname } = useLocation()
  const [away, setAway] = useState(false)
  const { unitPrice, freeDelivery } = priceNow()

  useEffect(() => {
    setAway(false)
    const inView = new Set<Element>()
    const seen = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? inView.add(e.target) : inView.delete(e.target)))
      setAway(inView.size > 0)
    }, { rootMargin: '-50% 0px -49% 0px' })
    // lazy pages mount after this effect, so look again once they have
    const id = window.setTimeout(() => document.querySelectorAll('[data-buys]').forEach((el) => seen.observe(el)), 400)
    return () => { window.clearTimeout(id); seen.disconnect() }
  }, [pathname])

  if (pathname === '/order') return null

  return (
    <div className="buy-bar" inert={away}>
      <p><strong>₹{unitPrice}</strong>{freeDelivery && ' Free delivery'}</p>
      <BuyLink>Buy now</BuyLink>
    </div>
  )
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div>
        <p className="footer-mark"><Wordmark /></p>
        <p>Games rooted in culture. Made for meaningful moments.</p>
        <p className="quiet">REAL DIAMOND is produced by Madhukar Krupa and Kalaaकृति.</p>
      </div>
      <nav aria-label="Footer">
        <Link to="/how-to-play">How to play</Link>
        <BuyLink className="">Buy REAL DIAMOND</BuyLink>
        <Link to="/policies">Delivery, returns and privacy</Link>
      </nav>
      <address>
        <a href={ENQUIRY_URL}>{EMAIL}</a>
        <a href="tel:+916380250985">Moksh, +91 63802 50985</a>
        <a href="tel:+919442327131">Rajesh, +91 94423 27131</a>
        <a href="https://www.instagram.com/kal_aakruti/" target="_blank" rel="noreferrer">Instagram, @kal_aakruti</a>
      </address>
    </footer>
  )
}
