/**
 * Shared UI Components
 * Button, Input, Select, Card, Badge, Spinner, EmptyState
 */

import React from 'react'
import { Loader2 } from 'lucide-react'
import { clsx } from 'clsx'

// ---- Button ----

export function Button({
  children, variant = 'primary', size = 'md',
  loading = false, disabled, className, ...props
}) {
  const base = 'inline-flex items-center justify-center gap-2 font-body font-medium rounded-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed'

  const variants = {
    primary: 'bg-brand-500 text-white hover:bg-brand-600 active:bg-brand-700 shadow-warm hover:shadow-warm-lg',
    secondary: 'bg-white text-charcoal border border-brand-200 hover:bg-brand-50 hover:border-brand-300',
    ghost: 'text-charcoal hover:bg-brand-50',
    danger: 'bg-red-500 text-white hover:bg-red-600',
    forest: 'bg-forest-500 text-white hover:bg-forest-600',
  }

  const sizes = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-6 py-3 text-base',
    xl: 'px-8 py-4 text-lg',
  }

  return (
    <button
      disabled={disabled || loading}
      className={clsx(base, variants[variant], sizes[size], className)}
      {...props}
    >
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  )
}

// ---- Input ----

export function Input({ label, error, className, ...props }) {
  return (
    <div className="w-full">
      {label && (
        <label className="block text-sm font-medium text-charcoal/70 mb-1.5">{label}</label>
      )}
      <input
        className={clsx(
          'input-field',
          error && 'border-red-400 focus:ring-red-400',
          className
        )}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  )
}

// ---- Textarea ----

export function Textarea({ label, error, className, ...props }) {
  return (
    <div className="w-full">
      {label && (
        <label className="block text-sm font-medium text-charcoal/70 mb-1.5">{label}</label>
      )}
      <textarea
        className={clsx(
          'input-field resize-none',
          error && 'border-red-400',
          className
        )}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  )
}

// ---- Select ----

export function Select({ label, options, className, ...props }) {
  return (
    <div className="w-full">
      {label && (
        <label className="block text-sm font-medium text-charcoal/70 mb-1.5">{label}</label>
      )}
      <select
        className={clsx(
          'input-field cursor-pointer',
          className
        )}
        {...props}
      >
        {options.map(({ value, label }) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
    </div>
  )
}

// ---- Card ----

export function Card({ children, className, hover, onClick, ...props }) {
  return (
    <div
      className={clsx(
        'card p-5',
        hover && 'card-hover',
        className
      )}
      onClick={onClick}
      {...props}
    >
      {children}
    </div>
  )
}

// ---- Badge ----

export function Badge({ children, variant = 'default', className }) {
  const variants = {
    default: 'tag',
    forest: 'tag-forest',
    blue: 'inline-flex items-center gap-1 bg-blue-50 text-blue-700 text-xs font-medium px-2.5 py-1 rounded-full border border-blue-100',
    red: 'inline-flex items-center gap-1 bg-red-50 text-red-700 text-xs font-medium px-2.5 py-1 rounded-full border border-red-100',
  }
  return (
    <span className={clsx(variants[variant], className)}>{children}</span>
  )
}

// ---- Spinner ----

export function Spinner({ size = 20, className }) {
  return <Loader2 size={size} className={clsx('animate-spin text-brand-500', className)} />
}

// ---- EmptyState ----

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      {Icon && (
        <div className="w-16 h-16 bg-brand-50 rounded-2xl flex items-center justify-center mb-4">
          <Icon size={28} className="text-brand-400" />
        </div>
      )}
      <h3 className="font-display text-lg font-semibold text-charcoal mb-1">{title}</h3>
      {description && <p className="text-sm text-charcoal/50 max-w-xs mb-4">{description}</p>}
      {action}
    </div>
  )
}

// ---- SectionHeader ----

export function SectionHeader({ title, subtitle, action }) {
  return (
    <div className="flex items-start justify-between mb-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-charcoal">{title}</h2>
        {subtitle && <p className="text-sm text-charcoal/50 mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

// ---- ProgressBar ----

export function ProgressBar({ value, max = 100, className }) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100))
  return (
    <div className={clsx('h-2 bg-brand-100 rounded-full overflow-hidden', className)}>
      <div
        className="h-full bg-brand-500 rounded-full transition-all duration-500"
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}

// ---- Modal ----

export function Modal({ isOpen, onClose, title, children }) {
  if (!isOpen) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-charcoal/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto animate-slide-up">
        {title && (
          <div className="flex items-center justify-between p-5 border-b border-brand-100">
            <h3 className="font-display text-lg font-bold">{title}</h3>
            <button onClick={onClose} className="p-1 rounded-lg hover:bg-brand-50 text-charcoal/50">✕</button>
          </div>
        )}
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}
