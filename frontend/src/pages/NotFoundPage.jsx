import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ChefHat } from 'lucide-react'
import { Button } from '../components/ui/index'

export default function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 text-center">
      <div className="w-20 h-20 bg-brand-50 rounded-2xl flex items-center justify-center mb-6">
        <ChefHat size={36} className="text-brand-400" />
      </div>
      <h1 className="font-display text-5xl font-bold text-charcoal mb-2">404</h1>
      <p className="text-charcoal/50 mb-6">This page got overcooked and doesn't exist.</p>
      <Button onClick={() => navigate('/')}>Back to Home</Button>
    </div>
  )
}
