/**
 * RecipeCard - Displays a generated recipe with full details
 */

import React, { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Clock, Users, ChefHat, Flame, Heart, Share2,
  Minus, Plus, Info, Leaf, AlertCircle
} from 'lucide-react'
import { Badge, Button, Modal } from '../ui/index'
import { historyAPI } from '../../services/api'
import { useAuth } from '../../context/AuthContext'
import toast from 'react-hot-toast'

function NutritionBadge({ label, value, unit }) {
  return (
    <div className="text-center p-3 bg-brand-50 rounded-xl">
      <p className="text-lg font-display font-bold text-brand-600">{value || '–'}</p>
      <p className="text-xs text-charcoal/50 mt-0.5">{unit}</p>
      <p className="text-xs font-medium text-charcoal/70">{label}</p>
    </div>
  )
}

export default function RecipeCard({ recipe, onStartCooking }) {
  const { isAuthenticated } = useAuth()
  const [servingsCount, setServingsCount] = useState(recipe.servings)
  const [isFavorited, setIsFavorited] = useState(false)
  const [showSubModal, setShowSubModal] = useState(false)
  const multiplier = servingsCount / recipe.servings

  const handleFavorite = async () => {
    if (!isAuthenticated) {
      toast.error('Please sign in to save favorites')
      return
    }
    try {
      const res = await historyAPI.toggleFavorite(recipe.id, recipe)
      setIsFavorited(res.data.favorited)
      toast.success(res.data.favorited ? '❤️ Added to favorites' : 'Removed from favorites')
    } catch {
      toast.error('Could not update favorites')
    }
  }

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(
        `Check out this ${recipe.title} recipe I found on ChefAI!`
      )
      toast.success('Recipe info copied to clipboard!')
    } catch {
      toast.error('Could not share')
    }
  }

  const scaleAmount = (amount) => {
    const num = parseFloat(amount)
    if (isNaN(num)) return amount
    const scaled = num * multiplier
    // Nice fractions
    if (scaled === Math.floor(scaled)) return String(scaled)
    return scaled.toFixed(1)
  }

  const difficultyColor = {
    Easy: 'forest', Medium: 'default', Hard: 'red'
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="space-y-5"
    >
      {/* Header */}
      <div className="card p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex flex-wrap gap-2 mb-2">
              {recipe.cuisine_type && <Badge>{recipe.cuisine_type}</Badge>}
              <Badge variant={difficultyColor[recipe.difficulty] || 'default'}>
                {recipe.difficulty}
              </Badge>
              {recipe.tags?.slice(0, 3).map(t => (
                <Badge key={t} variant="forest">{t}</Badge>
              ))}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-charcoal leading-tight">
              {recipe.title}
            </h1>
            <p className="mt-2 text-charcoal/60 text-sm leading-relaxed">{recipe.description}</p>
          </div>
        </div>

        {/* Meta row */}
        <div className="flex flex-wrap gap-4 mt-4 pt-4 border-t border-brand-100">
          <div className="flex items-center gap-1.5 text-sm text-charcoal/60">
            <Clock size={15} className="text-brand-400" />
            <span>Prep: <strong className="text-charcoal">{recipe.prep_time_minutes}m</strong></span>
          </div>
          <div className="flex items-center gap-1.5 text-sm text-charcoal/60">
            <Flame size={15} className="text-brand-400" />
            <span>Cook: <strong className="text-charcoal">{recipe.cook_time_minutes}m</strong></span>
          </div>
          <div className="flex items-center gap-1.5 text-sm text-charcoal/60">
            <Clock size={15} className="text-forest-500" />
            <span>Total: <strong className="text-charcoal">{recipe.total_time_minutes}m</strong></span>
          </div>
          <div className="flex items-center gap-1.5 text-sm text-charcoal/60 ml-auto">
            <Users size={15} className="text-brand-400" />
            <button onClick={() => setServingsCount(s => Math.max(1, s - 1))}
              className="w-6 h-6 rounded-full border border-brand-200 flex items-center justify-center hover:bg-brand-50">
              <Minus size={12} />
            </button>
            <span className="font-semibold text-charcoal w-6 text-center">{servingsCount}</span>
            <button onClick={() => setServingsCount(s => s + 1)}
              className="w-6 h-6 rounded-full border border-brand-200 flex items-center justify-center hover:bg-brand-50">
              <Plus size={12} />
            </button>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex gap-2 mt-4">
          <Button onClick={onStartCooking} className="flex-1" size="lg">
            <ChefHat size={18} />
            Start Cooking
          </Button>
          <button onClick={handleFavorite}
            className={`p-3 rounded-xl border transition-all duration-200
                        ${isFavorited
                          ? 'bg-red-50 border-red-200 text-red-400'
                          : 'border-brand-200 hover:bg-brand-50 text-charcoal/40'
                        }`}>
            <Heart size={18} fill={isFavorited ? 'currentColor' : 'none'} />
          </button>
          <button onClick={handleShare}
            className="p-3 rounded-xl border border-brand-200 hover:bg-brand-50 text-charcoal/40 transition-all">
            <Share2 size={18} />
          </button>
        </div>
      </div>

      {/* Nutrition */}
      {recipe.nutrition && (
        <div className="card p-5">
          <h2 className="font-display text-lg font-semibold mb-3 flex items-center gap-2">
            <Leaf size={18} className="text-forest-500" />
            Nutrition per serving
          </h2>
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
            <NutritionBadge label="Calories" value={recipe.nutrition.calories} unit="kcal" />
            <NutritionBadge label="Protein" value={recipe.nutrition.protein_g} unit="g" />
            <NutritionBadge label="Carbs" value={recipe.nutrition.carbs_g} unit="g" />
            <NutritionBadge label="Fat" value={recipe.nutrition.fat_g} unit="g" />
            <NutritionBadge label="Fiber" value={recipe.nutrition.fiber_g} unit="g" />
          </div>
        </div>
      )}

      {/* Ingredients */}
      <div className="card p-5">
        <h2 className="font-display text-lg font-semibold mb-3">
          Ingredients
          {multiplier !== 1 && (
            <span className="ml-2 text-sm font-body text-brand-500">
              (scaled ×{multiplier.toFixed(1)})
            </span>
          )}
        </h2>
        <ul className="space-y-2">
          {recipe.ingredients.map((ing, i) => (
            <li key={i} className="flex items-start gap-3 py-1.5 border-b border-brand-50 last:border-0">
              <span className="w-2 h-2 rounded-full bg-brand-400 mt-2 flex-shrink-0" />
              <span className="text-sm">
                <strong className="text-charcoal">
                  {scaleAmount(ing.amount)} {ing.unit}
                </strong>{' '}
                <span className="text-charcoal/80">{ing.name}</span>
                {ing.notes && <span className="text-charcoal/40 ml-1 text-xs">({ing.notes})</span>}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Steps */}
      <div className="card p-5">
        <h2 className="font-display text-lg font-semibold mb-4">Instructions</h2>
        <ol className="space-y-4">
          {recipe.steps.map((step, i) => (
            <li key={i} className="flex gap-4">
              <div className="step-number flex-shrink-0">{step.step_number}</div>
              <div className="flex-1 pt-0.5">
                <p className="text-sm text-charcoal/80 leading-relaxed">{step.instruction}</p>
                <div className="flex gap-3 mt-1.5">
                  {step.duration_minutes && (
                    <span className="text-xs text-brand-500 flex items-center gap-1">
                      <Clock size={11} /> {step.duration_minutes} min
                    </span>
                  )}
                  {step.tips && (
                    <span className="text-xs text-forest-600 flex items-center gap-1">
                      <Info size={11} /> {step.tips}
                    </span>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* Substitutions */}
      {recipe.substitutions?.length > 0 && (
        <div className="card p-5">
          <button
            onClick={() => setShowSubModal(true)}
            className="flex items-center gap-2 w-full text-left"
          >
            <AlertCircle size={18} className="text-brand-500" />
            <h2 className="font-display text-lg font-semibold">Ingredient Substitutions</h2>
            <span className="ml-auto text-sm text-brand-500 font-medium">View all →</span>
          </button>
        </div>
      )}

      {/* Tips */}
      {recipe.tips?.length > 0 && (
        <div className="card p-5 bg-forest-50 border-forest-100">
          <h2 className="font-display text-lg font-semibold text-forest-800 mb-3">💡 Chef's Tips</h2>
          <ul className="space-y-2">
            {recipe.tips.map((tip, i) => (
              <li key={i} className="text-sm text-forest-700 flex items-start gap-2">
                <span className="text-forest-400 mt-0.5">•</span>
                {tip}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Substitutions Modal */}
      <Modal
        isOpen={showSubModal}
        onClose={() => setShowSubModal(false)}
        title="Ingredient Substitutions"
      >
        <div className="space-y-4">
          {recipe.substitutions?.map((sub, i) => (
            <div key={i} className="p-3 bg-brand-50 rounded-xl">
              <p className="font-medium text-charcoal text-sm mb-1">{sub.ingredient}</p>
              <div className="flex flex-wrap gap-1.5 mb-1">
                {sub.substitutes.map((s, j) => (
                  <Badge key={j} variant="forest">{s}</Badge>
                ))}
              </div>
              {sub.notes && <p className="text-xs text-charcoal/50">{sub.notes}</p>}
            </div>
          ))}
        </div>
      </Modal>
    </motion.div>
  )
}
