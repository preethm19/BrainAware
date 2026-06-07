import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Navbar from './Navbar.jsx'
import HardwareStatusBar from './HardwareStatusBar.jsx'
import FloatingParticles from './FloatingParticles.jsx'
import { startEEGStream } from '../hooks/useEEGStream.js'

export default function Layout() {
  const location = useLocation()

  useEffect(() => {
    startEEGStream()
  }, [])

  return (
    <div className="relative min-h-screen">
      <FloatingParticles />
      <Navbar />
      <main key={location.pathname} className="page-morph relative z-10 pt-24 pb-28">
        <Outlet />
      </main>
      <HardwareStatusBar />
    </div>
  )
}
