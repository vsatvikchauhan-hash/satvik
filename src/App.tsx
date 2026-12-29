import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router'
import { BuyBar, Footer, Header } from './components/Chrome'
import { Home } from './pages/Home'

const HowToPlay = lazy(() => import('./pages/HowToPlay').then((m) => ({ default: m.HowToPlay })))
const Order = lazy(() => import('./pages/Order').then((m) => ({ default: m.Order })))
const Policies = lazy(() => import('./pages/Policies').then((m) => ({ default: m.Policies })))
const NotFound = lazy(() => import('./pages/Policies').then((m) => ({ default: m.NotFound })))

const TITLES: Record<string, string> = {
  '/': 'Kalaaकृति | REAL DIAMOND card game',
  '/how-to-play': 'How to play REAL DIAMOND | Kalaaकृति',
  '/order': 'Order REAL DIAMOND | Kalaaकृति',
  '/policies': 'Delivery, returns and privacy | Kalaaकृति',
}

function RouteEffects() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    document.title = TITLES[pathname] ?? 'Page not found | Kalaaकृति'
  }, [pathname])
  return null
}

export function App() {
  return (
    <BrowserRouter>
      <RouteEffects />
      <a className="skip" href="#main">Skip to content</a>
      <Header />
      <main id="main">
        <Suspense fallback={<div className="route-loading" role="status">Loading</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/how-to-play" element={<HowToPlay />} />
            <Route path="/order" element={<Order />} />
            <Route path="/policies" element={<Policies />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
      <BuyBar />
    </BrowserRouter>
  )
}
