import { Link } from 'react-router'
import './Form.css'

export function Policies() {
  return (
    <>
      <div className="page-band dark"><h1>Delivery, returns and privacy</h1></div>
      <div className="section prose">
        <h2>Delivery</h2>
        <p>Delivery is free on orders placed until 31 January 2027. After that, the charge depends on your location, and we confirm it with you before dispatch.</p>
        <h2>Returns and refunds</h2>
        <p>Call <a href="tel:+916380250985">Moksh on +91 63802 50985</a> or <a href="tel:+919442327131">Rajesh on +91 94423 27131</a> for help with a return or refund. The Kalaaकृति team reviews each request.</p>
        <h2>Privacy</h2>
        <p>When you order, we ask for your name, mobile number, email and delivery address. They are emailed to the Kalaaकृति team, who use them only to prepare, confirm and deliver your order. You then pay on Razorpay, which handles your payment under its own privacy policy. This website does not use advertising or analytics cookies.</p>
      </div>
    </>
  )
}

export function NotFound() {
  return (
    <div className="page-band page-full dark">
      <h1>This page is not on the table</h1>
      <p><Link className="btn" to="/">Back to the homepage</Link></p>
    </div>
  )
}
