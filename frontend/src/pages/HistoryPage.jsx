/**
 * HistoryPage - Shows user's previously generated recipes
 */

import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { History, Clock, ChefHat } from 'lucide-react'
import { historyAPI, getErrorMessage } from '../services/api'
import { useRecipe } from '../context/RecipeContext'
import { Spinner, EmptyState, Badge } from '../components/ui/index'
import toast from 'react-hot-toast'

export default function HistoryPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const { loadRecipe } = useRecipe()
  const navigate = useNavigate()

  useEffect(() => {
    historyAPI.getHistory()
      .then(res => setItems(res.data || []))
      .catch(err => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false))
  }, [])

  const handleOpen = (item) => {
    loadRecipe(item.recipe_data)
    navigate('/cook')
  }

  if (loading) return (
    <div className="flex justify-center py-20"><Spinner size={32} /></div>
  )

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 bg-brand-50 rounded-xl flex items-center justify-center">
          <History size={20} className="text-brand-500" />
        </div>
        <div>
          <h1 className="font-display text-3xl font-bold text-charcoal">Recipe History</h1>
          <p className="text-sm text-charcoal/50">{items.length} recipes generated</p>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={ChefHat}
          title="No history yet"
          description="Generate some recipes and they'll appear here."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item, i) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              onClick={() => handleOpen(item)}
              className="card p-4 cursor-pointer hover:shadow-card-hover transition-shadow"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <p className="font-display font-semibold text-charcoal truncate">
                    {item.recipe_title}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge>{item.source_type?.replace('_', ' ')}</Badge>
                    <span className="text-xs text-charcoal/40 flex items-center gap-1">
                      <Clock size={10} />
                      {new Date(item.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <button className="text-brand-500 text-sm font-medium whitespace-nowrap">
                  Cook again →
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}
