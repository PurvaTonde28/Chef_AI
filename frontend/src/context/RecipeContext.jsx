/**
 * Recipe Context
 * Holds the active recipe, current step index, and cooking session state.
 * Shared between RecipeView, VoiceGuide, and CookingMode.
 */

import React, { createContext, useContext, useState, useCallback } from 'react'

const RecipeContext = createContext(null)

export function RecipeProvider({ children }) {
  const [currentRecipe, setCurrentRecipe] = useState(null)
  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  const [isCooking, setIsCooking] = useState(false)
  const [completedSteps, setCompletedSteps] = useState(new Set())
  const [servingsMultiplier, setServingsMultiplier] = useState(1)

  const loadRecipe = useCallback((recipe) => {
    setCurrentRecipe(recipe)
    setCurrentStepIndex(0)
    setIsCooking(false)
    setCompletedSteps(new Set())
    setServingsMultiplier(1)
  }, [])

  const startCooking = useCallback(() => {
    setIsCooking(true)
    setCurrentStepIndex(0)
  }, [])

  const stopCooking = useCallback(() => {
    setIsCooking(false)
  }, [])

  const nextStep = useCallback(() => {
    if (!currentRecipe) return
    setCompletedSteps(prev => new Set([...prev, currentStepIndex]))
    setCurrentStepIndex(prev =>
      Math.min(prev + 1, currentRecipe.steps.length - 1)
    )
  }, [currentRecipe, currentStepIndex])

  const prevStep = useCallback(() => {
    setCurrentStepIndex(prev => Math.max(prev - 1, 0))
  }, [])

  const goToStep = useCallback((index) => {
    if (!currentRecipe) return
    if (index >= 0 && index < currentRecipe.steps.length) {
      setCurrentStepIndex(index)
    }
  }, [currentRecipe])

  const markStepDone = useCallback((index) => {
    setCompletedSteps(prev => new Set([...prev, index]))
  }, [])

  const value = {
    currentRecipe,
    currentStepIndex,
    isCooking,
    completedSteps,
    servingsMultiplier,
    loadRecipe,
    startCooking,
    stopCooking,
    nextStep,
    prevStep,
    goToStep,
    markStepDone,
    setServingsMultiplier,
    totalSteps: currentRecipe?.steps?.length || 0,
    isLastStep: currentRecipe
      ? currentStepIndex === currentRecipe.steps.length - 1
      : false,
    isFirstStep: currentStepIndex === 0,
    progressPercent: currentRecipe
      ? Math.round((completedSteps.size / currentRecipe.steps.length) * 100)
      : 0,
  }

  return <RecipeContext.Provider value={value}>{children}</RecipeContext.Provider>
}

export function useRecipe() {
  const ctx = useContext(RecipeContext)
  if (!ctx) throw new Error('useRecipe must be used inside RecipeProvider')
  return ctx
}
