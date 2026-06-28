/**
 * VoiceGuide - Interactive cooking mode with voice navigation
 *
 * Features:
 * - Auto-reads each step aloud (TTS)
 * - Listens for voice commands: next, repeat, pause, stop, timer, substitute
 * - Shows step timer if duration is specified
 * - Visual waveform when listening
 * - Language-aware TTS
 */

import React, { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Mic, MicOff, Volume2, VolumeX, ChevronLeft, ChevronRight,
  Timer, RefreshCw, CheckCircle2, X, Play, Pause
} from 'lucide-react'
import { useRecipe } from '../../context/RecipeContext'
import { useVoice } from '../../hooks/useVoice'
import { useTimer } from '../../hooks/useTimer'
import { Button, ProgressBar } from '../ui/index'
import toast from 'react-hot-toast'

const COMMAND_HINTS = {
  en: ['Say "next" to continue', '"repeat" to replay', '"pause" to pause', '"timer" for timer'],
  hi: ['"अगला" - अगला कदम', '"दोबारा" - दोहराएं', '"रुको" - रुकें'],
  mr: ['"पुढे" - पुढील', '"पुन्हा" - परत', '"थांब" - थांबा'],
}

export default function VoiceGuide({ onExit }) {
  const {
    currentRecipe, currentStepIndex,
    nextStep, prevStep, isLastStep, isFirstStep,
    totalSteps, completedSteps, progressPercent, markStepDone
  } = useRecipe()

  const [autoSpeak, setAutoSpeak] = useState(true)
  const [isPaused, setIsPaused] = useState(false)
  const [showTimer, setShowTimer] = useState(false)

  const currentStep = currentRecipe?.steps?.[currentStepIndex]
  const lang = currentRecipe?.language || 'en'
  const stepDurationSeconds = (currentStep?.duration_minutes || 0) * 60

  const timer = useTimer(stepDurationSeconds)

  // Handle voice commands
  const handleVoiceCommand = useCallback((command) => {
    switch (command) {
      case 'next':
        if (!isLastStep) { nextStep(); toast('➡️ Next step', { duration: 1500 }) }
        break
      case 'repeat':
        if (autoSpeak && currentStep) speak(currentStep.instruction, lang)
        toast('🔁 Repeating step', { duration: 1500 })
        break
      case 'pause':
        setIsPaused(p => !p)
        stopSpeaking()
        toast('⏸️ Paused', { duration: 1500 })
        break
      case 'stop':
        onExit()
        break
      case 'timer':
        if (stepDurationSeconds > 0) {
          setShowTimer(true)
          timer.start(stepDurationSeconds)
          toast(`⏱️ Timer set: ${currentStep.duration_minutes} min`, { duration: 2000 })
        } else {
          toast('No timer for this step', { duration: 2000 })
        }
        break
      case 'substitute':
        toast('Open substitutions panel', { duration: 2000 })
        break
    }
  }, [isLastStep, nextStep, currentStep, lang, autoSpeak, stepDurationSeconds, timer, onExit])

  const { isListening, isSpeaking, isSupported, speak, stopSpeaking, startListening, stopListening, transcript } =
    useVoice({ onCommand: handleVoiceCommand })

  // Auto-speak when step changes
  useEffect(() => {
    if (autoSpeak && currentStep && !isPaused) {
      // Small delay so UI renders first
      const t = setTimeout(() => speak(currentStep.instruction, lang), 400)
      return () => clearTimeout(t)
    }
  }, [currentStepIndex, autoSpeak, isPaused])

  // Alert when timer completes
  useEffect(() => {
    if (timer.isComplete) {
      toast.success('⏰ Timer complete!', { duration: 3000 })
      if (autoSpeak) speak('Timer complete!', lang)
    }
  }, [timer.isComplete])

  if (!currentRecipe || !currentStep) return null

  const progress = ((currentStepIndex + 1) / totalSteps) * 100

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-40 bg-charcoal/95 backdrop-blur-sm flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <button onClick={onExit}
            className="p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/10 transition-colors">
            <X size={20} />
          </button>
          <div>
            <p className="text-xs text-white/40 font-body">Now Cooking</p>
            <p className="text-sm font-display font-semibold text-white truncate max-w-[180px]">
              {currentRecipe.title}
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          {/* Auto-speak toggle */}
          <button
            onClick={() => { setAutoSpeak(a => !a); if (isSpeaking) stopSpeaking() }}
            className={`p-2 rounded-xl transition-colors ${autoSpeak ? 'text-brand-400 bg-brand-400/20' : 'text-white/40 hover:text-white/70'}`}
            title={autoSpeak ? 'Mute voice' : 'Enable voice'}
          >
            {autoSpeak ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>

          {/* Mic toggle */}
          {isSupported && (
            <button
              onClick={() => isListening ? stopListening() : startListening(lang)}
              className={`p-2 rounded-xl transition-colors ${isListening ? 'text-brand-400 bg-brand-400/20' : 'text-white/40 hover:text-white/70'}`}
              title={isListening ? 'Stop listening' : 'Start voice commands'}
            >
              {isListening ? <Mic size={18} /> : <MicOff size={18} />}
            </button>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div className="px-4 py-2">
        <div className="flex justify-between text-xs text-white/40 mb-1">
          <span>Step {currentStepIndex + 1} of {totalSteps}</span>
          <span>{Math.round(progress)}% complete</span>
        </div>
        <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-brand-500 rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-y-auto px-4 pb-4">
        <div className="max-w-lg mx-auto">
          {/* Voice listening indicator */}
          <AnimatePresence>
            {isListening && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4 p-3 bg-brand-500/20 border border-brand-500/30 rounded-xl
                           flex items-center gap-3"
              >
                <div className="flex gap-0.5 items-end h-6">
                  {[1,2,3,4,5].map(i => (
                    <div key={i} className="waveform-bar" style={{ animationDelay: `${i * 0.1}s` }} />
                  ))}
                </div>
                <div>
                  <p className="text-brand-300 text-xs font-medium">Listening for commands...</p>
                  {transcript && <p className="text-white/50 text-xs mt-0.5">"{transcript}"</p>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Step card */}
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStepIndex}
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -40 }}
              transition={{ duration: 0.3 }}
              className="bg-white/5 border border-white/10 rounded-2xl p-6 mb-4"
            >
              {/* Step number */}
              <div className="flex items-center gap-2 mb-4">
                <div className="w-10 h-10 rounded-full bg-brand-500 flex items-center justify-center
                               text-white font-display font-bold text-lg">
                  {currentStepIndex + 1}
                </div>
                <div>
                  <p className="text-white/40 text-xs">Current Step</p>
                  {currentStep.duration_minutes && (
                    <p className="text-brand-400 text-xs flex items-center gap-1">
                      <Timer size={10} /> {currentStep.duration_minutes} min
                    </p>
                  )}
                </div>
                {/* Speak button */}
                <button
                  onClick={() => isSpeaking ? stopSpeaking() : speak(currentStep.instruction, lang)}
                  className="ml-auto p-2 rounded-xl text-white/50 hover:text-white hover:bg-white/10 transition-colors"
                >
                  {isSpeaking ? <Pause size={16} /> : <Play size={16} />}
                </button>
              </div>

              <p className="text-white text-lg leading-relaxed font-body">
                {currentStep.instruction}
              </p>

              {currentStep.tips && (
                <div className="mt-4 p-3 bg-forest-500/20 border border-forest-500/20 rounded-xl">
                  <p className="text-forest-300 text-sm">💡 {currentStep.tips}</p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Timer */}
          <AnimatePresence>
            {showTimer && stepDurationSeconds > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white/5 border border-white/10 rounded-2xl p-4 mb-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-white/50 text-xs mb-1">Step Timer</p>
                    <p className={`text-3xl font-mono font-bold ${timer.isComplete ? 'text-forest-400' : 'text-white'}`}>
                      {timer.formattedTime}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => timer.isRunning ? timer.pause() : timer.start()}
                      className="p-2 rounded-xl bg-brand-500/20 text-brand-400 hover:bg-brand-500/30"
                    >
                      {timer.isRunning ? <Pause size={18} /> : <Play size={18} />}
                    </button>
                    <button
                      onClick={() => timer.reset(stepDurationSeconds)}
                      className="p-2 rounded-xl bg-white/10 text-white/50 hover:bg-white/20"
                    >
                      <RefreshCw size={18} />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Voice command hints */}
          {isSupported && (
            <div className="mb-4">
              <p className="text-white/30 text-xs mb-2">Voice Commands:</p>
              <div className="flex flex-wrap gap-1.5">
                {(COMMAND_HINTS[lang] || COMMAND_HINTS.en).map((hint, i) => (
                  <span key={i} className="text-xs px-2 py-1 bg-white/5 rounded-lg text-white/40 font-mono">
                    {hint}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Completed steps */}
          {completedSteps.size > 0 && (
            <div className="mb-4">
              <p className="text-white/30 text-xs mb-2">Completed:</p>
              <div className="flex flex-wrap gap-1">
                {[...completedSteps].sort().map(idx => (
                  <span key={idx} className="w-7 h-7 rounded-full bg-forest-500/20 text-forest-400
                                             flex items-center justify-center text-xs font-medium">
                    <CheckCircle2 size={14} />
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Navigation footer */}
      <div className="border-t border-white/10 p-4">
        <div className="max-w-lg mx-auto flex gap-3">
          <Button
            variant="secondary"
            onClick={prevStep}
            disabled={isFirstStep}
            className="flex-1 bg-white/10 border-white/20 text-white hover:bg-white/20"
          >
            <ChevronLeft size={18} /> Prev
          </Button>

          {currentStep.duration_minutes && (
            <button
              onClick={() => { setShowTimer(true); timer.start(stepDurationSeconds) }}
              className="px-4 py-2.5 rounded-xl bg-brand-500/20 border border-brand-500/30
                         text-brand-400 text-sm font-medium flex items-center gap-1.5"
            >
              <Timer size={16} /> Timer
            </button>
          )}

          {isLastStep ? (
            <Button
              variant="forest"
              onClick={() => { markStepDone(currentStepIndex); onExit() }}
              className="flex-1"
            >
              <CheckCircle2 size={18} /> Done!
            </Button>
          ) : (
            <Button
              onClick={() => { markStepDone(currentStepIndex); nextStep() }}
              className="flex-1"
            >
              Next <ChevronRight size={18} />
            </Button>
          )}
        </div>
      </div>
    </motion.div>
  )
}
