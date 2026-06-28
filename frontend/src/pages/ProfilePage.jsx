/**
 * ProfilePage - View and update user preferences
 */

import React, { useState } from 'react'
import { User, Globe, Leaf, LogOut } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { authAPI, getErrorMessage } from '../services/api'
import { Button, Input, Select } from '../components/ui/index'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'

const LANGUAGES = [
  { value: 'en', label: '🇺🇸 English' },
  { value: 'hi', label: '🇮🇳 Hindi' },
  { value: 'mr', label: '🇮🇳 Marathi' },
]

const DIETARY = [
  { value: 'none', label: 'No Restriction' },
  { value: 'vegetarian', label: '🥕 Vegetarian' },
  { value: 'vegan', label: '🌱 Vegan' },
  { value: 'gluten_free', label: '🌾 Gluten Free' },
  { value: 'dairy_free', label: '🥛 Dairy Free' },
]

export default function ProfilePage() {
  const { user, logout, updateUser } = useAuth()
  const navigate = useNavigate()

  const [fullName, setFullName] = useState(user?.full_name || '')
  const [language, setLanguage] = useState(user?.preferred_language || 'en')
  const [dietary, setDietary] = useState(user?.dietary_preference || 'none')
  const [loading, setLoading] = useState(false)

  const handleSave = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await authAPI.updateProfile({
        full_name: fullName,
        preferred_language: language,
        dietary_preference: dietary,
      })
      updateUser(res.data)
      toast.success('Profile updated!')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 bg-brand-50 rounded-xl flex items-center justify-center">
          <User size={20} className="text-brand-500" />
        </div>
        <h1 className="font-display text-3xl font-bold text-charcoal">Profile</h1>
      </div>

      <div className="card p-6 mb-4">
        <form onSubmit={handleSave} className="space-y-5">
          <Input
            label="Full Name"
            value={fullName}
            onChange={e => setFullName(e.target.value)}
          />
          <div className="p-3 bg-brand-50 rounded-xl">
            <p className="text-xs text-charcoal/50 mb-0.5">Email</p>
            <p className="text-sm font-medium text-charcoal">{user?.email}</p>
          </div>
          <Select
            label="Preferred Language"
            options={LANGUAGES}
            value={language}
            onChange={e => setLanguage(e.target.value)}
          />
          <Select
            label="Default Dietary Filter"
            options={DIETARY}
            value={dietary}
            onChange={e => setDietary(e.target.value)}
          />
          <Button type="submit" loading={loading} className="w-full">
            Save Preferences
          </Button>
        </form>
      </div>

      <button
        onClick={handleLogout}
        className="w-full flex items-center justify-center gap-2 p-3 rounded-xl
                   border border-red-200 text-red-500 hover:bg-red-50 transition-colors text-sm font-medium"
      >
        <LogOut size={16} /> Sign Out
      </button>
    </div>
  )
}
