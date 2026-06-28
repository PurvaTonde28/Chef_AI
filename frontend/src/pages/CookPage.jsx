/**
 * CookPage - Activates VoiceGuide cooking mode for the current recipe.
 * If no recipe is loaded, prompts user to generate one first.
 */

import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { ChefHat, ArrowLeft } from 'lucide-react'
import { useRecipe } from '../context/RecipeContext'
import VoiceGuide from '../components/voice/VoiceGuide'
import RecipeCard from '../components/cooking/RecipeCard'
import { Button, EmptyState } from '../components/ui/index'

export default function CookPage() {
  const { currentRecipe, startCooking, stopCooking, isCooking } = useRecipe()
  const navigate = useNavigate()
  const [cooking, setCooking] = useState(false)

  if (!currentRecipe) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        <EmptyState
          icon={ChefHat}
          title="No recipe loaded"
          description="Generate a recipe first, then come back here to start the guided cooking experience."
          action={
            <Button onClick={() => navigate('/generate')}>
              Generate a Recipe
            </Button>
          }
        />
      </div>
    )
  }

  const handleStartCooking = () => {
    startCooking()
    setCooking(true)
  }

  const handleExit = () => {
    stopCooking()
    setCooking(false)
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      {/* Back button */}
      <button
        onClick={() => navigate('/generate')}
        className="flex items-center gap-1.5 text-sm text-charcoal/50 hover:text-charcoal mb-6 transition-colors"
      >
        <ArrowLeft size={16} /> Back to Generate
      </button>

      <RecipeCard recipe={currentRecipe} onStartCooking={handleStartCooking} />

      {/* Voice Guide overlay */}
      <AnimatePresence>
        {cooking && <VoiceGuide onExit={handleExit} />}
      </AnimatePresence>
    </div>
  )
}
