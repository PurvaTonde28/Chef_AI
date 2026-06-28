/**
 * Layout - Persistent app shell with top navbar
 */

import React, { useState } from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import {
  ChefHat, UtensilsCrossed, History, Heart,
  Refrigerator, User, LogOut, Menu, X, Sparkles
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

const navItems = [
  { to: '/generate', icon: Sparkles, label: 'Generate' },
  { to: '/smart-fridge', icon: Refrigerator, label: 'Smart Fridge' },
  { to: '/history', icon: History, label: 'History' },
  { to: '/favorites', icon: Heart, label: 'Favorites' },
]

export default function Layout() {
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-50 glass border-b border-brand-100/50">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          {/* Logo */}
          <NavLink to="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center
                            group-hover:bg-brand-600 transition-colors">
              <ChefHat size={18} className="text-white" />
            </div>
            <span className="font-display font-bold text-xl text-charcoal">
              Chef<span className="text-gradient">AI</span>
            </span>
          </NavLink>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-body font-medium
                   transition-all duration-200
                   ${isActive
                     ? 'bg-brand-50 text-brand-600'
                     : 'text-charcoal/70 hover:text-charcoal hover:bg-brand-50/50'
                   }`
                }
              >
                <Icon size={16} />
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Auth area */}
          <div className="hidden md:flex items-center gap-2">
            {isAuthenticated ? (
              <>
                <NavLink to="/profile" className="btn-ghost text-sm flex items-center gap-1.5">
                  <User size={16} />
                  {user?.full_name?.split(' ')[0] || 'Profile'}
                </NavLink>
                <button onClick={handleLogout} className="btn-ghost text-sm flex items-center gap-1.5">
                  <LogOut size={16} />
                  Logout
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className="btn-ghost text-sm">Sign In</NavLink>
                <NavLink to="/register" className="btn-primary text-sm py-2">Get Started</NavLink>
              </>
            )}
          </div>

          {/* Mobile menu toggle */}
          <button
            className="md:hidden p-2 rounded-lg hover:bg-brand-50"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Mobile Nav Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="md:hidden overflow-hidden border-t border-brand-100/50 bg-cream"
            >
              <div className="px-4 py-3 flex flex-col gap-1">
                {navItems.map(({ to, icon: Icon, label }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium
                       ${isActive ? 'bg-brand-50 text-brand-600' : 'text-charcoal/70'}`
                    }
                  >
                    <Icon size={16} />
                    {label}
                  </NavLink>
                ))}
                <div className="border-t border-brand-100 mt-2 pt-2">
                  {isAuthenticated ? (
                    <>
                      <NavLink to="/profile" onClick={() => setMobileOpen(false)}
                        className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm">
                        <User size={16} /> Profile
                      </NavLink>
                      <button onClick={() => { handleLogout(); setMobileOpen(false) }}
                        className="w-full text-left flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm text-brand-600">
                        <LogOut size={16} /> Logout
                      </button>
                    </>
                  ) : (
                    <div className="flex gap-2">
                      <NavLink to="/login" onClick={() => setMobileOpen(false)}
                        className="btn-secondary text-sm py-2 flex-1 text-center">Sign In</NavLink>
                      <NavLink to="/register" onClick={() => setMobileOpen(false)}
                        className="btn-primary text-sm py-2 flex-1 text-center">Register</NavLink>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Page content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-brand-100/50 py-6 mt-12">
        <div className="max-w-6xl mx-auto px-4 text-center">
          <p className="text-sm text-charcoal/40 font-body">
            ChefAI · Powered by Gemini AI · Cook smarter, not harder
          </p>
        </div>
      </footer>
    </div>
  )
}
