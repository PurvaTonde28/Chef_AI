/**
 * FavoritesPage - User's favorited recipes
 */

import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Heart, ChefHat, Clock } from 'lucide-react'
import { historyAPI, getErrorMessage } from '../services/api'
import { useRecipe } from '../context/RecipeContext'
import { Spinner, EmptyState, Badge } from '../components/ui/index'
import toast from 'react-hot-toast'

export default function FavoritesPage() {
  const [favorites, setFavorites] = useState([])
  const [loading, setLoading] = useState(true)
  const { loadRecipe } = useRecipe()
  const navigate = useNavigate()

  useEffect(() => {
    historyAPI.getFavorites()
      .then(res => setFavorites(res.data || []))
      .catch(err => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false))
  }, [])

  const handleCook = (item) => {
    loadRecipe(item.recipe_data)
    navigate('/cook')
  }

  const handleUnfavorite = async (e, item) => {
    e.stopPropagation()
    try {
      await historyAPI.toggleFavorite(item.recipe_id, item.recipe_data)
      setFavorites(prev => prev.filter(f => f.id !== item.id))
      toast.success('Removed from favorites')
    } catch {
      toast.error('Could not update favorites')
    }
  }

  if (loading) return (
    <div className="flex justify-center py-20"><Spinner size={32} /></div>
  )

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center">
          <Heart size={20} className="text-red-400" />
        </div>
        <div>
          <h1 className="font-display text-3xl font-bold text-charcoal">Favorites</h1>
          <p className="text-sm text-charcoal/50">{favorites.length} saved recipes</p>
        </div>
      </div>

      {favorites.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No favorites yet"
          description="Tap the heart icon on any recipe to save it here."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {favorites.map((item, i) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              onClick={() => handleCook(item)}
              className="card p-5 cursor-pointer hover:shadow-card-hover transition-shadow"
            >
              <div className="flex items-start justify-between mb-2">
                <p className="font-display font-semibold text-charcoal leading-snug flex-1 pr-2">
                  {item.recipe_title}
                </p>
                <button
                  onClick={e => handleUnfavorite(e, item)}
                  className="text-red-400 hover:text-red-500 transition-colors"
                >
                  <Heart size={16} fill="currentColor" />
                </button>
              </div>
              {item.recipe_data && (
                <div className="flex items-center gap-2 text-xs text-charcoal/40">
                  <Clock size={10} />
                  {item.recipe_data.total_time_minutes} min
                  {item.recipe_data.difficulty && (
                    <Badge className="text-xs">{item.recipe_data.difficulty}</Badge>
                  )}
                </div>
              )}
              <p className="mt-3 text-xs text-brand-500 font-medium">Cook again →</p>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}
