/**
 * SmartFridgePage - Let users input what's in their fridge
 * and get AI-powered dish suggestions.
 */

import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Refrigerator, Plus, X, Sparkles, Clock, ChefHat, ShoppingCart } from 'lucide-react'
import toast from 'react-hot-toast'
import { ingredientAPI, recipeAPI, getErrorMessage } from '../services/api'
import { useRecipe } from '../context/RecipeContext'
import { Button, Select, Spinner, Badge } from '../components/ui/index'

const LANGUAGES = [
  { value: 'en', label: '🇺🇸 English' },
  { value: 'hi', label: '🇮🇳 Hindi' },
  { value: 'mr', label: '🇮🇳 Marathi' },
]

const DIFFICULTY_COLOR = { Easy: 'forest', Medium: 'default', Hard: 'red' }

// Common pantry items for quick add
const QUICK_ADD = [
  'Rice', 'Onion', 'Tomato', 'Garlic', 'Ginger', 'Potato',
  'Eggs', 'Milk', 'Butter', 'Flour', 'Oil', 'Salt',
  'Chicken', 'Paneer', 'Lentils', 'Spinach', 'Carrot',
]

export default function SmartFridgePage() {
  const [ingredients, setIngredients] = useState([''])
  const [language, setLanguage] = useState('en')
  const [loading, setLoading] = useState(false)
  const [suggestions, setSuggestions] = useState(null)
  const [generatingFor, setGeneratingFor] = useState(null)

  const { loadRecipe } = useRecipe()
  const navigate = useNavigate()

  const addIngredient = () => setIngredients(p => [...p, ''])
  const removeIngredient = (i) => setIngredients(p => p.filter((_, idx) => idx !== i))
  const updateIngredient = (i, val) =>
    setIngredients(p => p.map((item, idx) => idx === i ? val : item))

  const quickAdd = (item) => {
    const clean = ingredients.filter(i => i.trim())
    if (!clean.includes(item)) {
      setIngredients([...clean, item, ''])
    }
  }

  const handleScan = async () => {
    const clean = ingredients.filter(i => i.trim())
    if (!clean.length) {
      toast.error('Add at least one ingredient')
      return
    }
    setLoading(true)
    setSuggestions(null)
    try {
      const res = await ingredientAPI.smartFridge(clean, language)
      setSuggestions(res.data.suggestions || [])
      if (!res.data.suggestions?.length) {
        toast('No suggestions found. Try adding more ingredients.')
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const handleCookThis = async (suggestion) => {
    setGeneratingFor(suggestion.dish_name)
    try {
      const res = await recipeAPI.byName({
        recipe_name: suggestion.dish_name,
        servings: 4,
        language,
        dietary_filter: 'none',
      })
      loadRecipe(res.data)
      toast.success(`Recipe loaded: ${res.data.title}`)
      navigate('/cook')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setGeneratingFor(null)
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-10 h-10 bg-forest-50 rounded-xl flex items-center justify-center">
            <Refrigerator size={20} className="text-forest-500" />
          </div>
          <h1 className="font-display text-3xl font-bold text-charcoal">Smart Fridge</h1>
        </div>
        <p className="text-charcoal/50 text-sm ml-13">
          Tell us what you have — we'll suggest the best dishes to make
        </p>
      </div>

      <div className="card p-5 mb-6">
        {/* Quick add chips */}
        <div className="mb-4">
          <p className="text-xs font-medium text-charcoal/50 mb-2">Quick add:</p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_ADD.map(item => (
              <button
                key={item}
                onClick={() => quickAdd(item)}
                className="text-xs px-2.5 py-1 rounded-full border border-brand-100 bg-brand-50
                           text-brand-600 hover:bg-brand-100 transition-colors"
              >
                + {item}
              </button>
            ))}
          </div>
        </div>

        {/* Ingredient inputs */}
        <div className="space-y-2 mb-3">
          {ingredients.map((ing, i) => (
            <div key={i} className="flex gap-2">
              <input
                className="input-field"
                placeholder={`Ingredient ${i + 1}...`}
                value={ing}
                onChange={e => updateIngredient(i, e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addIngredient()}
              />
              {ingredients.length > 1 && (
                <button onClick={() => removeIngredient(i)}
                  className="p-2.5 rounded-xl border border-brand-100 hover:border-red-200 hover:bg-red-50
                             text-charcoal/30 hover:text-red-400 transition-colors">
                  <X size={16} />
                </button>
              )}
            </div>
          ))}
        </div>

        <button onClick={addIngredient}
          className="flex items-center gap-1.5 text-sm text-brand-500 hover:text-brand-600 font-medium mb-4">
          <Plus size={14} /> Add ingredient
        </button>

        <div className="flex gap-3 items-end">
          <Select
            label="Language"
            options={LANGUAGES}
            value={language}
            onChange={e => setLanguage(e.target.value)}
            className="w-40"
          />
          <Button onClick={handleScan} loading={loading} className="flex-1" size="lg">
            <Sparkles size={18} />
            {loading ? 'Scanning...' : 'Find Recipes'}
          </Button>
        </div>
      </div>

      {/* Loading */}
      <AnimatePresence>
        {loading && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex flex-col items-center py-12 gap-3">
            <Spinner size={32} />
            <p className="text-sm text-charcoal/50 animate-pulse">Finding the best recipes for your ingredients...</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Suggestions */}
      <AnimatePresence>
        {suggestions && !loading && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <h2 className="font-display text-xl font-bold text-charcoal mb-4">
              {suggestions.length} dish{suggestions.length !== 1 ? 'es' : ''} you can make
            </h2>
            <div className="space-y-4">
              {suggestions.map((s, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.08 }}
                  className="card p-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-display font-semibold text-charcoal">{s.dish_name}</h3>
                        <Badge variant={DIFFICULTY_COLOR[s.difficulty] || 'default'}>
                          {s.difficulty}
                        </Badge>
                      </div>
                      <p className="text-sm text-charcoal/60 mb-3">{s.description}</p>

                      <div className="flex flex-wrap gap-3 text-xs text-charcoal/50">
                        <span className="flex items-center gap-1">
                          <Clock size={11} /> {s.time_minutes} min
                        </span>
                        {s.uses_ingredients?.length > 0 && (
                          <span className="flex items-center gap-1">
                            <ChefHat size={11} />
                            Uses: {s.uses_ingredients.slice(0, 3).join(', ')}
                            {s.uses_ingredients.length > 3 && ` +${s.uses_ingredients.length - 3}`}
                          </span>
                        )}
                        {s.missing_ingredients?.length > 0 && (
                          <span className="flex items-center gap-1 text-brand-500">
                            <ShoppingCart size={11} />
                            Need: {s.missing_ingredients.slice(0, 2).join(', ')}
                            {s.missing_ingredients.length > 2 && ` +${s.missing_ingredients.length - 2}`}
                          </span>
                        )}
                      </div>
                    </div>

                    <Button
                      size="sm"
                      variant="secondary"
                      loading={generatingFor === s.dish_name}
                      onClick={() => handleCookThis(s)}
                    >
                      Cook This
                    </Button>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
