/**
 * RecipeInputForm
 * Tabbed form supporting all 5 recipe generation modes:
 * 1. Recipe Name
 * 2. Ingredients
 * 3. YouTube URL
 * 4. Food Image
 * 5. Video Search Query
 */

import React, { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ChefHat, Carrot, Youtube, Camera, Search,
  Plus, X, Upload, Loader2
} from 'lucide-react'
import { Button, Input, Select, Textarea } from '../ui/index'

const TABS = [
  { id: 'name', label: 'Recipe Name', icon: ChefHat },
  { id: 'ingredients', label: 'Ingredients', icon: Carrot },
  { id: 'youtube', label: 'YouTube', icon: Youtube },
  { id: 'image', label: 'Food Image', icon: Camera },
  { id: 'search', label: 'Search', icon: Search },
]

const LANGUAGES = [
  { value: 'en', label: '🇺🇸 English' },
  { value: 'hi', label: '🇮🇳 Hindi' },
  { value: 'mr', label: '🇮🇳 Marathi' },
]

const DIETARY_FILTERS = [
  { value: 'none', label: 'No Restriction' },
  { value: 'vegetarian', label: '🥕 Vegetarian' },
  { value: 'vegan', label: '🌱 Vegan' },
  { value: 'gluten_free', label: '🌾 Gluten Free' },
  { value: 'dairy_free', label: '🥛 Dairy Free' },
  { value: 'low_calorie', label: '⚡ Low Calorie' },
  { value: 'keto', label: '🥑 Keto' },
]

const SERVINGS_OPTIONS = [1, 2, 3, 4, 5, 6, 8, 10, 12].map(n => ({
  value: String(n), label: `${n} serving${n > 1 ? 's' : ''}`
}))

export default function RecipeInputForm({ onSubmit, loading }) {
  const [activeTab, setActiveTab] = useState('name')
  const [language, setLanguage] = useState('en')
  const [servings, setServings] = useState('4')
  const [dietary, setDietary] = useState('none')
  const [simplify, setSimplify] = useState(false)

  // Tab-specific state
  const [recipeName, setRecipeName] = useState('')
  const [ingredients, setIngredients] = useState([''])
  const [youtubeUrl, setYoutubeUrl] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)

  const fileInputRef = useRef(null)

  // Ingredient list management
  const addIngredient = () => setIngredients(prev => [...prev, ''])
  const removeIngredient = (i) => setIngredients(prev => prev.filter((_, idx) => idx !== i))
  const updateIngredient = (i, val) =>
    setIngredients(prev => prev.map((item, idx) => idx === i ? val : item))

  const handleImageChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      setImageFile(file)
      const reader = new FileReader()
      reader.onload = (ev) => setImagePreview(ev.target.result)
      reader.readAsDataURL(file)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const common = {
      language,
      servings: parseInt(servings),
      dietary_filter: dietary,
      simplify_for_beginner: simplify,
    }

    switch (activeTab) {
      case 'name':
        if (!recipeName.trim()) return
        onSubmit({ type: 'name', data: { recipe_name: recipeName.trim(), ...common } })
        break
      case 'ingredients': {
        const clean = ingredients.filter(i => i.trim())
        if (!clean.length) return
        onSubmit({ type: 'ingredients', data: { ingredients: clean, ...common } })
        break
      }
      case 'youtube':
        if (!youtubeUrl.trim()) return
        onSubmit({ type: 'youtube', data: { youtube_url: youtubeUrl.trim(), ...common } })
        break
      case 'search':
        if (!searchQuery.trim()) return
        onSubmit({ type: 'search', data: { search_query: searchQuery.trim(), ...common } })
        break
      case 'image':
        if (!imageFile) return
        onSubmit({ type: 'image', data: { file: imageFile, ...common } })
        break
    }
  }

  return (
    <div className="card p-0 overflow-hidden">
      {/* Tab Headers */}
      <div className="flex border-b border-brand-100 overflow-x-auto scrollbar-hide">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-1.5 px-4 py-3.5 text-sm font-medium whitespace-nowrap
                        border-b-2 transition-all duration-200
                        ${activeTab === id
                          ? 'border-brand-500 text-brand-600 bg-brand-50/50'
                          : 'border-transparent text-charcoal/50 hover:text-charcoal hover:bg-brand-50/30'
                        }`}
          >
            <Icon size={15} />
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="p-5">
        {/* Tab Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="mb-5"
          >
            {activeTab === 'name' && (
              <Input
                label="What would you like to cook?"
                placeholder="e.g. Butter Chicken, Spaghetti Carbonara, Vegan Tacos..."
                value={recipeName}
                onChange={e => setRecipeName(e.target.value)}
                required
              />
            )}

            {activeTab === 'ingredients' && (
              <div>
                <label className="block text-sm font-medium text-charcoal/70 mb-2">
                  What ingredients do you have?
                </label>
                <div className="space-y-2">
                  {ingredients.map((ing, i) => (
                    <div key={i} className="flex gap-2">
                      <input
                        className="input-field"
                        placeholder={`Ingredient ${i + 1}...`}
                        value={ing}
                        onChange={e => updateIngredient(i, e.target.value)}
                      />
                      {ingredients.length > 1 && (
                        <button type="button" onClick={() => removeIngredient(i)}
                          className="p-2.5 rounded-xl border border-brand-200 hover:bg-red-50 hover:border-red-200 text-charcoal/40 hover:text-red-400 transition-colors">
                          <X size={16} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button type="button" onClick={addIngredient}
                  className="mt-2 flex items-center gap-1.5 text-sm text-brand-500 hover:text-brand-600 font-medium">
                  <Plus size={15} /> Add ingredient
                </button>
              </div>
            )}

            {activeTab === 'youtube' && (
              <Input
                label="YouTube cooking video URL"
                placeholder="https://www.youtube.com/watch?v=..."
                value={youtubeUrl}
                onChange={e => setYoutubeUrl(e.target.value)}
                type="url"
                required
              />
            )}

            {activeTab === 'search' && (
              <Input
                label="What are you looking for?"
                placeholder="e.g. 30-minute healthy dinner, authentic biryani, quick breakfast..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                required
              />
            )}

            {activeTab === 'image' && (
              <div>
                <label className="block text-sm font-medium text-charcoal/70 mb-2">
                  Upload a photo of the dish
                </label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer
                              transition-all duration-200
                              ${imagePreview
                                ? 'border-brand-300 bg-brand-50/30'
                                : 'border-brand-200 hover:border-brand-400 hover:bg-brand-50/30'
                              }`}
                >
                  {imagePreview ? (
                    <div className="relative">
                      <img src={imagePreview} alt="Preview" className="max-h-48 mx-auto rounded-lg object-contain" />
                      <button
                        type="button"
                        onClick={e => { e.stopPropagation(); setImageFile(null); setImagePreview(null) }}
                        className="absolute top-2 right-2 bg-white rounded-full p-1 shadow-card"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <Upload size={24} className="mx-auto text-brand-400 mb-2" />
                      <p className="text-sm text-charcoal/50">Click to upload or drag & drop</p>
                      <p className="text-xs text-charcoal/30 mt-1">JPEG, PNG, WebP up to 10MB</p>
                    </>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Common Options */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
          <Select
            label="Language"
            options={LANGUAGES}
            value={language}
            onChange={e => setLanguage(e.target.value)}
          />
          <Select
            label="Servings"
            options={SERVINGS_OPTIONS}
            value={servings}
            onChange={e => setServings(e.target.value)}
          />
          <Select
            label="Dietary Filter"
            options={DIETARY_FILTERS}
            value={dietary}
            onChange={e => setDietary(e.target.value)}
            className="col-span-2 sm:col-span-1"
          />
        </div>

        {/* Beginner mode toggle */}
        <label className="flex items-center gap-2 mb-5 cursor-pointer select-none">
          <div
            onClick={() => setSimplify(!simplify)}
            className={`w-10 h-5 rounded-full transition-colors duration-200 relative
                        ${simplify ? 'bg-brand-500' : 'bg-brand-100'}`}
          >
            <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all duration-200
                            ${simplify ? 'left-5' : 'left-0.5'}`} />
          </div>
          <span className="text-sm text-charcoal/70">
            Simplify for beginners
          </span>
        </label>

        <Button type="submit" loading={loading} className="w-full" size="lg">
          {loading ? 'Generating Recipe...' : '✨ Generate Recipe'}
        </Button>
      </form>
    </div>
  )
}
