/**
 * GeneratePage - Recipe generation with all 5 input modes
 */

import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import { recipeAPI, getErrorMessage } from '../services/api'
import { useRecipe } from '../context/RecipeContext'
import RecipeInputForm from '../components/cooking/RecipeInputForm'
import RecipeCard from '../components/cooking/RecipeCard'
import { Spinner } from '../components/ui/index'

export default function GeneratePage() {
  const [loading, setLoading] = useState(false)
  const [recipe, setRecipe] = useState(null)
  const { loadRecipe } = useRecipe()
  const navigate = useNavigate()

  const handleSubmit = async ({ type, data }) => {
    setLoading(true)
    setRecipe(null)

    try {
      let res
      switch (type) {
        case 'name':
          res = await recipeAPI.byName(data)
          break
        case 'ingredients':
          res = await recipeAPI.byIngredients(data)
          break
        case 'youtube':
          res = await recipeAPI.byYouTube(data)
          break
        case 'search':
          res = await recipeAPI.bySearch(data)
          break
        case 'image':
          res = await recipeAPI.byImage(
            data.file, data.servings, data.language, data.dietary_filter
          )
          break
        default:
          throw new Error('Unknown input type')
      }

      const generatedRecipe = res.data
      setRecipe(generatedRecipe)
      loadRecipe(generatedRecipe)
      toast.success(`🍳 Recipe generated: ${generatedRecipe.title}`)

      // Scroll to recipe
      setTimeout(() => {
        document.getElementById('recipe-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 100)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const handleStartCooking = () => {
    navigate('/cook')
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold text-charcoal mb-1">Generate a Recipe</h1>
        <p className="text-charcoal/50 text-sm">Choose your input method and let AI do the rest</p>
      </div>

      <RecipeInputForm onSubmit={handleSubmit} loading={loading} />

      {/* Loading state */}
      <AnimatePresence>
        {loading && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-8 flex flex-col items-center py-12 gap-4"
          >
            <Spinner size={36} />
            <p className="text-charcoal/50 font-body text-sm animate-pulse">
              Gemini is crafting your recipe...
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Recipe result */}
      <AnimatePresence>
        {recipe && !loading && (
          <motion.div
            id="recipe-result"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-8"
          >
            <RecipeCard recipe={recipe} onStartCooking={handleStartCooking} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
