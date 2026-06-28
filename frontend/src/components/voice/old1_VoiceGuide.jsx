/**
 * VoiceGuide - Fixed version
 * Fixes:
 * 1. Auto-speak no longer overrides manual pause
 * 2. Mic stops while TTS is speaking (prevents echo/feedback loop)
 * 3. Mic only listens when user explicitly turns it on
 * 4. TTS and STT never run at the same time
 */

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Mic, MicOff, Volume2, VolumeX, ChevronLeft, ChevronRight,
  Timer, RefreshCw, CheckCircle2, X, Play, Pause
} from 'lucide-react'
import { useRecipe } from '../../context/RecipeContext'
import { useVoice } from '../../hooks/useVoice'
import { useTimer } from '../../hooks/useTimer'
import toast from 'react-hot-toast'

const COMMAND_HINTS = {
  en: ['"next"', '"repeat"', '"pause"', '"timer"', '"stop"'],
  hi: ['"अगला"', '"दोबारा"', '"रुको"', '"टाइमर"'],
  mr: ['"पुढे"', '"पुन्हा"', '"थांब"', '"वेळ"'],
}

export default function VoiceGuide({ onExit }) {
  const {
    currentRecipe, currentStepIndex,
    nextStep, prevStep, isLastStep, isFirstStep,
    totalSteps, completedSteps, markStepDone
  } = useRecipe()

  // userPaused = user explicitly hit pause, don't auto-speak
  const [userPaused, setUserPaused] = useState(false)
  // micEnabled = user explicitly turned mic ON
  const [micEnabled, setMicEnabled] = useState(false)
  const [showTimer, setShowTimer] = useState(false)

  // Track last step index that was spoken, to prevent re-speaking same step
  const lastSpokenStep = useRef(-1)

  const currentStep = currentRecipe?.steps?.[currentStepIndex]
  const lang = currentRecipe?.language || 'en'
  const stepDurationSeconds = (currentStep?.duration_minutes || 0) * 60
  const timer = useTimer(stepDurationSeconds)

  const handleVoiceCommand = useCallback((command) => {
    switch (command) {
      case 'next':
        if (!isLastStep) {
          nextStep()
          toast('➡️ Next step', { duration: 1500 })
        } else {
          toast('✅ Already on last step', { duration: 1500 })
        }
        break
      case 'repeat':
        // Force re-speak by resetting lastSpokenStep
        lastSpokenStep.current = -1
        toast('🔁 Repeating', { duration: 1000 })
        break
      case 'pause':
        setUserPaused(p => !p)
        toast('⏸️ Toggled pause', { duration: 1000 })
        break
      case 'stop':
        onExit()
        break
      case 'timer':
        if (stepDurationSeconds > 0) {
          setShowTimer(true)
          timer.start(stepDurationSeconds)
          toast(`⏱️ Timer: ${currentStep?.duration_minutes} min`, { duration: 2000 })
        } else {
          toast('No timer for this step', { duration: 2000 })
        }
        break
    }
  }, [isLastStep, nextStep, currentStep, stepDurationSeconds, timer, onExit])

  const {
    isListening, isSpeaking, isSupported,
    speak, stopSpeaking, startListening, stopListening, transcript
  } = useVoice({ onCommand: handleVoiceCommand })

  // ── AUTO-SPEAK: only fires when step changes AND user hasn't paused
  // Stops mic first to prevent echo, restarts mic after speaking
  useEffect(() => {
    if (!currentStep) return
    if (userPaused) return
    // Only speak if this step hasn't been spoken yet
    if (lastSpokenStep.current === currentStepIndex) return

    lastSpokenStep.current = currentStepIndex

    // Stop mic while speaking to prevent echo
    if (isListening) stopListening()

    const t = setTimeout(() => {
      speak(currentStep.instruction, lang)
    }, 400)

    return () => clearTimeout(t)
  }, [currentStepIndex]) // Only depends on step index, NOT on userPaused/isListening

  // ── After TTS finishes, restart mic if user had it on
  useEffect(() => {
    if (!isSpeaking && micEnabled && !isListening) {
      // Small delay so mic doesn't catch speaker tail
      const t = setTimeout(() => {
        startListening(lang)
      }, 800)
      return () => clearTimeout(t)
    }
  }, [isSpeaking])

  // Timer complete
  useEffect(() => {
    if (timer.isComplete) {
      toast.success('⏰ Timer complete!', { duration: 3000 })
    }
  }, [timer.isComplete])

  // ── Toggle mic ON/OFF (user action)
  const toggleMic = () => {
    if (isListening) {
      stopListening()
      setMicEnabled(false)
      toast('🎤 Microphone OFF', { duration: 1200 })
    } else {
      // Don't start mic while TTS is playing
      if (isSpeaking) {
        stopSpeaking()
        setTimeout(() => {
          startListening(lang)
          setMicEnabled(true)
          toast('🎤 Listening — say "next", "repeat", "pause"', { duration: 3000 })
        }, 600)
      } else {
        startListening(lang)
        setMicEnabled(true)
        toast('🎤 Listening — say "next", "repeat", "pause"', { duration: 3000 })
      }
    }
  }

  // ── Manual speak/pause button
  const handleSpeakToggle = () => {
    if (isSpeaking) {
      stopSpeaking()
      setUserPaused(true)
    } else {
      setUserPaused(false)
      lastSpokenStep.current = -1
      // Stop mic before speaking
      if (isListening) stopListening()
      speak(currentStep.instruction, lang)
    }
  }

  const progress = ((currentStepIndex + 1) / totalSteps) * 100

  if (!currentRecipe || !currentStep) return null

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col"
         style={{ background: '#0f0e0c' }}>

      {/* ── HEADER ── */}
      <div style={{ background: '#1c1a17', borderBottom: '1px solid rgba(255,255,255,0.1)' }}
           className="flex items-center justify-between px-4 py-3 flex-shrink-0">

        <button onClick={onExit}
          style={{ background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 10, padding: '8px 14px' }}
          className="text-white text-sm font-medium flex items-center gap-2">
          <X size={16} /> Exit
        </button>

        <div className="text-center flex-1 px-4">
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11 }}>Now Cooking</p>
          <p style={{ color: 'white', fontSize: 14, fontWeight: 600 }}
             className="truncate max-w-[180px] mx-auto">
            {currentRecipe.title}
          </p>
        </div>

        {/* Speak/Pause toggle for current step */}
        <button onClick={handleSpeakToggle}
          style={{
            background: isSpeaking ? 'rgba(226,117,30,0.25)' : 'rgba(255,255,255,0.08)',
            border: 'none', borderRadius: 10, padding: '8px 10px'
          }}
          title={isSpeaking ? 'Stop speaking' : 'Read step aloud'}>
          {isSpeaking
            ? <Pause size={18} color="#e2751e" />
            : <Play size={18} color="rgba(255,255,255,0.6)" />}
        </button>
      </div>

      {/* ── PROGRESS ── */}
      <div style={{ background: '#1c1a17', padding: '8px 16px 12px' }} className="flex-shrink-0">
        <div className="flex justify-between mb-1.5" style={{ color: 'rgba(255,255,255,0.35)', fontSize: 12 }}>
          <span>Step {currentStepIndex + 1} of {totalSteps}</span>
          <span>{Math.round(progress)}% done</span>
        </div>
        <div style={{ height: 4, background: 'rgba(255,255,255,0.1)', borderRadius: 4, overflow: 'hidden' }}>
          <motion.div
            style={{ height: '100%', background: '#e2751e', borderRadius: 4 }}
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>
      </div>

      {/* ── SCROLLABLE CONTENT ── */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="max-w-lg mx-auto space-y-4">

          {/* Speaking indicator */}
          {isSpeaking && (
            <div style={{ background: 'rgba(226,117,30,0.1)', border: '1px solid rgba(226,117,30,0.3)',
                          borderRadius: 12, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="flex gap-0.5 items-end" style={{ height: 20 }}>
                {[1,2,3,4,5].map(i => (
                  <div key={i} className="waveform-bar"
                       style={{ animationDelay: `${i * 0.1}s`, background: '#e2751e', height: 8 }} />
                ))}
              </div>
              <p style={{ color: '#fdba74', fontSize: 13 }}>
                🔊 Reading step aloud... mic is OFF to prevent echo
              </p>
            </div>
          )}

          {/* ── STEP CARD ── */}
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStepIndex}
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -40 }}
              transition={{ duration: 0.25 }}
              style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)',
                       borderRadius: 20, padding: 24 }}
            >
              <div className="flex items-center gap-3 mb-4">
                <div style={{ width: 42, height: 42, borderRadius: '50%', background: '#e2751e',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              fontSize: 18, fontWeight: 700, color: 'white', flexShrink: 0 }}>
                  {currentStepIndex + 1}
                </div>
                <div className="flex-1">
                  <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11 }}>Current Step</p>
                  {currentStep.duration_minutes && (
                    <p style={{ color: '#e2751e', fontSize: 12 }}>⏱ {currentStep.duration_minutes} min</p>
                  )}
                </div>
              </div>

              <p style={{ color: 'white', fontSize: 17, lineHeight: 1.7 }}>
                {currentStep.instruction}
              </p>

              {currentStep.tips && (
                <div style={{ marginTop: 16, padding: 14,
                              background: 'rgba(58,154,58,0.2)', border: '1px solid rgba(58,154,58,0.3)', borderRadius: 12 }}>
                  <p style={{ color: '#86efac', fontSize: 14 }}>💡 {currentStep.tips}</p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Mic listening status + transcript */}
          <AnimatePresence>
            {isListening && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                style={{ background: 'rgba(226,117,30,0.15)', border: '1px solid rgba(226,117,30,0.4)',
                         borderRadius: 16, padding: '14px 18px' }}
              >
                <div className="flex items-center gap-3">
                  <div className="flex gap-0.5 items-end" style={{ height: 24 }}>
                    {[1,2,3,4,5].map(i => (
                      <div key={i} className="waveform-bar"
                           style={{ animationDelay: `${i * 0.1}s`, background: '#e2751e' }} />
                    ))}
                  </div>
                  <div>
                    <p style={{ color: '#fdba74', fontSize: 13, fontWeight: 600 }}>
                      🎤 Listening... speak now
                    </p>
                    {transcript && (
                      <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: 2 }}>
                        Heard: "{transcript}"
                      </p>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Timer */}
          <AnimatePresence>
            {showTimer && stepDurationSeconds > 0 && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)',
                         borderRadius: 16, padding: 20 }}>
                <div className="flex items-center justify-between">
                  <div>
                    <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12, marginBottom: 4 }}>Step Timer</p>
                    <p style={{ fontSize: 36, fontFamily: 'monospace', fontWeight: 700,
                                color: timer.isComplete ? '#86efac' : 'white' }}>
                      {timer.formattedTime}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => timer.isRunning ? timer.pause() : timer.start()}
                      style={{ background: 'rgba(226,117,30,0.2)', border: 'none', borderRadius: 10, padding: '10px 12px' }}>
                      {timer.isRunning ? <Pause size={18} color="#e2751e" /> : <Play size={18} color="#e2751e" />}
                    </button>
                    <button onClick={() => timer.reset(stepDurationSeconds)}
                      style={{ background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 10, padding: '10px 12px' }}>
                      <RefreshCw size={18} color="rgba(255,255,255,0.5)" />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Voice command hints */}
          <div style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.03)',
                        border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14 }}>
            <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: 11, marginBottom: 8 }}>
              {isSupported ? 'VOICE COMMANDS — tap the mic button, then speak:' : 'Voice not supported — use the buttons below'}
            </p>
            <div className="flex flex-wrap gap-2">
              {(COMMAND_HINTS[lang] || COMMAND_HINTS.en).map((hint, i) => (
                <span key={i} style={{ fontSize: 12, padding: '4px 10px', background: 'rgba(255,255,255,0.07)',
                                       borderRadius: 8, color: 'rgba(255,255,255,0.5)', fontFamily: 'monospace' }}>
                  {hint}
                </span>
              ))}
            </div>
          </div>

        </div>
      </div>

      {/* ── BOTTOM CONTROLS ── */}
      <div style={{ background: '#1c1a17', borderTop: '1px solid rgba(255,255,255,0.1)', padding: 16, flexShrink: 0 }}>
        <div className="max-w-lg mx-auto">

          {/* Big mic button */}
          {isSupported && (
            <>
              <div className="flex justify-center mb-3">
                <button onClick={toggleMic}
                  style={{
                    width: 72, height: 72, borderRadius: '50%', cursor: 'pointer',
                    background: isListening
                      ? 'linear-gradient(135deg, #e2751e, #ac4513)'
                      : 'rgba(255,255,255,0.1)',
                    border: isListening
                      ? '3px solid #e2751e'
                      : '3px solid rgba(255,255,255,0.2)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    transition: 'all 0.2s',
                    boxShadow: isListening ? '0 0 30px rgba(226,117,30,0.5)' : 'none',
                    animation: isListening ? 'voice-pulse 1.2s ease-in-out infinite' : 'none',
                    // Grey out mic while TTS is speaking
                    opacity: isSpeaking ? 0.4 : 1,
                    pointerEvents: isSpeaking ? 'none' : 'auto',
                  }}>
                  {isListening ? <Mic size={28} color="white" /> : <MicOff size={28} color="rgba(255,255,255,0.6)" />}
                </button>
              </div>
              <p className="text-center mb-4" style={{ fontSize: 12,
                color: isSpeaking ? 'rgba(255,165,0,0.6)' : isListening ? '#fdba74' : 'rgba(255,255,255,0.3)' }}>
                {isSpeaking
                  ? '🔊 Speaking... mic disabled to prevent echo'
                  : isListening
                    ? '🔴 Mic ON — speak your command now'
                    : 'Tap mic to give voice commands'}
              </p>
            </>
          )}

          {/* Prev / Timer / Next */}
          <div className="flex gap-3">
            <button onClick={prevStep} disabled={isFirstStep}
              style={{
                flex: 1, padding: 14, borderRadius: 14,
                background: isFirstStep ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.15)',
                color: isFirstStep ? 'rgba(255,255,255,0.2)' : 'white',
                fontWeight: 600, fontSize: 15, cursor: isFirstStep ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
              }}>
              <ChevronLeft size={18} /> Prev
            </button>

            {currentStep.duration_minutes && (
              <button onClick={() => { setShowTimer(true); timer.start(stepDurationSeconds) }}
                style={{
                  padding: '14px 18px', borderRadius: 14,
                  background: 'rgba(226,117,30,0.2)', border: '1px solid rgba(226,117,30,0.4)',
                  color: '#e2751e', fontWeight: 600, fontSize: 14, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 6
                }}>
                <Timer size={16} /> Timer
              </button>
            )}

            {isLastStep ? (
              <button onClick={() => { markStepDone(currentStepIndex); onExit() }}
                style={{
                  flex: 1, padding: 14, borderRadius: 14,
                  background: 'linear-gradient(135deg, #3a9a3a, #236023)',
                  border: 'none', color: 'white', fontWeight: 700, fontSize: 15, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                }}>
                <CheckCircle2 size={18} /> Done!
              </button>
            ) : (
              <button onClick={() => { markStepDone(currentStepIndex); nextStep() }}
                style={{
                  flex: 1, padding: 14, borderRadius: 14,
                  background: 'linear-gradient(135deg, #e2751e, #ac4513)',
                  border: 'none', color: 'white', fontWeight: 700, fontSize: 15, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 6
                }}>
                Next <ChevronRight size={18} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
