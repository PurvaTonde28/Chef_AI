/**
 * VoiceGuide - Full conversational AI cooking assistant
 * With multilingual TTS fallback + voice install guidance
 */

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Mic, MicOff, ChevronLeft, ChevronRight,
  Timer, RefreshCw, CheckCircle2, X, Loader2, Volume2, AlertTriangle
} from 'lucide-react'
import { useRecipe } from '../../context/RecipeContext'
import { useVoice } from '../../hooks/useVoice'
import { useTimer } from '../../hooks/useTimer'
import toast from 'react-hot-toast'
import axios from 'axios'

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

async function askGeminiQuestion(question, recipe, currentStepIndex) {
  const currentStep = recipe.steps[currentStepIndex]
  const allIngredients = recipe.ingredients
    .map(i => `${i.amount} ${i.unit || ''} ${i.name}`.trim())
    .join(', ')

  const res = await axios.post(`${BASE_URL}/api/voice/ask`, {
    question,
    recipe_title: recipe.title,
    current_step: currentStep.instruction,
    all_ingredients: allIngredients,
    language: recipe.language || 'en',
  })
  return res.data.answer
}

const LANG_HINTS = {
  en: { next: '"next"', repeat: '"repeat"', timer: '"timer"', stop: '"stop"', ask: 'or ask anything e.g. "substitute butter"' },
  hi: { next: '"अगला"', repeat: '"दोबारा"', timer: '"टाइमर"', stop: '"बंद"', ask: 'या कुछ भी पूछें जैसे "मक्खन की जगह क्या डालूं?"' },
  mr: { next: '"पुढे"', repeat: '"पुन्हा"', timer: '"वेळ"', stop: '"बंद"', ask: 'किंवा काहीही विचारा जसे "लोण्याऐवजी काय वापरू?"' },
}

const LANG_VOICE_INSTALL = {
  hi: 'Hindi voice not found on your device. Go to: Windows Settings → Time & Language → Speech → Add voices → search "Hindi India" → install.',
  mr: 'Marathi voice not found. Go to: Windows Settings → Time & Language → Speech → Add voices → search "Marathi" → install.',
}

export default function VoiceGuide({ onExit }) {
  const {
    currentRecipe, currentStepIndex,
    nextStep, prevStep, isLastStep, isFirstStep,
    totalSteps, markStepDone
  } = useRecipe()

  const [micEnabled, setMicEnabled] = useState(false)
  const [showTimer, setShowTimer] = useState(false)
  const [aiThinking, setAiThinking] = useState(false)
  const [conversationLog, setConversationLog] = useState([])
  const [showVoiceHelp, setShowVoiceHelp] = useState(false)

  const lastSpokenStep = useRef(-1)
  const micEnabledRef = useRef(false)
  const lang = currentRecipe?.language || 'en'
  const currentStep = currentRecipe?.steps?.[currentStepIndex]
  const stepDurationSeconds = (currentStep?.duration_minutes || 0) * 60
  const timer = useTimer(stepDurationSeconds)

  // ── Voice command handler
  const handleCommand = useCallback((command) => {
    switch (command) {
      case 'next':
        if (!isLastStep) nextStep()
        else speak('You are on the last step.', lang)
        break
      case 'repeat':
        lastSpokenStep.current = -1
        speakStep()
        break
      case 'pause':
        stopSpeaking()
        break
      case 'stop':
        stopSpeaking(); stopListening(); onExit()
        break
      case 'timer':
        if (stepDurationSeconds > 0) {
          setShowTimer(true)
          timer.start(stepDurationSeconds)
          speak(`Timer set for ${currentStep?.duration_minutes} minutes.`, lang)
        } else {
          speak('No timer needed for this step.', lang)
        }
        break
    }
  }, [isLastStep, nextStep, currentStep, stepDurationSeconds, lang])

  // ── Free-form question → Gemini → speak answer
  const handleFreeQuestion = useCallback(async (question) => {
    if (!question?.trim() || !currentRecipe) return
    setAiThinking(true)
    setConversationLog(prev => [...prev, { role: 'user', text: question }])
    stopSpeaking()
    stopListening()

    await speak(lang === 'hi' ? 'ठीक है, देखते हैं।' : lang === 'mr' ? 'ठीक आहे, बघतो.' : 'Let me check that for you.', lang)

    try {
      const answer = await askGeminiQuestion(question, currentRecipe, currentStepIndex)
      setConversationLog(prev => [...prev, { role: 'ai', text: answer }])
      setAiThinking(false)
      await speak(answer, lang)
      // Restart mic after answering
      if (micEnabledRef.current) {
        setTimeout(() => startListening(lang), 700)
      }
    } catch (err) {
      setAiThinking(false)
      const errMsg = lang === 'hi' ? 'माफ करें, जवाब नहीं मिला।' : lang === 'mr' ? 'माफ करा, उत्तर मिळाले नाही.' : 'Sorry, could not get an answer.'
      await speak(errMsg, lang)
    }
  }, [currentRecipe, currentStepIndex, lang])

  const handleTranscript = useCallback((text, isFreeForm) => {
    if (isFreeForm) handleFreeQuestion(text)
  }, [handleFreeQuestion])

  const {
    isListening, isSpeaking, isSupported,
    speak, stopSpeaking, startListening, stopListening,
    transcript, voiceWarning, hasVoiceForLang
  } = useVoice({ onCommand: handleCommand, onTranscript: handleTranscript })

  // Show voice install warning once when entering cooking mode
  useEffect(() => {
    if (lang !== 'en' && !hasVoiceForLang(lang)) {
      setShowVoiceHelp(true)
    }
  }, [lang])

  // ── Speak current step
  const speakStep = useCallback(async () => {
    if (!currentStep) return
    stopListening()
    const prefix = lang === 'hi' ? `चरण ${currentStepIndex + 1}. ` : lang === 'mr' ? `पायरी ${currentStepIndex + 1}. ` : `Step ${currentStepIndex + 1}. `
    await speak(prefix + currentStep.instruction, lang)
    if (micEnabledRef.current) {
      setTimeout(() => startListening(lang), 700)
    }
  }, [currentStep, currentStepIndex, lang])

  // ── Auto-speak on step change
  useEffect(() => {
    if (!currentStep) return
    if (lastSpokenStep.current === currentStepIndex) return
    lastSpokenStep.current = currentStepIndex
    const t = setTimeout(() => speakStep(), 500)
    return () => clearTimeout(t)
  }, [currentStepIndex])

  // ── Timer complete
  useEffect(() => {
    if (timer.isComplete) {
      const msg = lang === 'hi' ? 'टाइमर पूरा हुआ!' : lang === 'mr' ? 'वेळ संपली!' : 'Timer complete!'
      speak(msg, lang)
      toast.success('⏰ ' + msg, { duration: 3000 })
    }
  }, [timer.isComplete])

  // ── Toggle mic
  const toggleMic = async () => {
    if (isListening) {
      stopListening()
      setMicEnabled(false)
      micEnabledRef.current = false
    } else {
      if (isSpeaking) { stopSpeaking(); await new Promise(r => setTimeout(r, 600)) }
      startListening(lang)
      setMicEnabled(true)
      micEnabledRef.current = true
      const msg = lang === 'hi' ? '🎤 सुन रहे हैं...' : lang === 'mr' ? '🎤 ऐकत आहे...' : '🎤 Listening — speak a command or ask anything'
      toast(msg, { duration: 2500 })
    }
  }

  const handleNext = async () => {
    stopSpeaking(); stopListening()
    markStepDone(currentStepIndex)
    if (!isLastStep) {
      nextStep()
    } else {
      const msg = lang === 'hi' ? 'बधाई हो! आपका खाना तैयार है। खाने का मज़ा लें!'
        : lang === 'mr' ? 'अभिनंदन! तुमचे जेवण तयार आहे. आनंद घ्या!'
        : 'Congratulations! You have completed all steps. Enjoy your meal!'
      await speak(msg, lang)
      onExit()
    }
  }

  const handlePrev = () => {
    stopSpeaking(); stopListening()
    lastSpokenStep.current = -1
    prevStep()
  }

  const progress = ((currentStepIndex + 1) / totalSteps) * 100
  const hints = LANG_HINTS[lang] || LANG_HINTS.en

  if (!currentRecipe || !currentStep) return null

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col" style={{ background: '#0f0e0c' }}>

      {/* ── HEADER ── */}
      <div style={{ background: '#1c1a17', borderBottom: '1px solid rgba(255,255,255,0.1)' }}
           className="flex items-center justify-between px-4 py-3 flex-shrink-0">
        <button onClick={() => { stopSpeaking(); stopListening(); onExit() }}
          style={{ background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 10,
                   padding: '8px 14px', color: 'white', fontSize: 14, cursor: 'pointer',
                   display: 'flex', alignItems: 'center', gap: 6 }}>
          <X size={16} /> Exit
        </button>
        <div className="text-center flex-1 px-3">
          <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11 }}>Now Cooking</p>
          <p style={{ color: 'white', fontSize: 14, fontWeight: 600 }}
             className="truncate max-w-[200px] mx-auto">{currentRecipe.title}</p>
        </div>
        <button onClick={speakStep}
          title="Read step aloud"
          style={{ background: isSpeaking ? 'rgba(226,117,30,0.25)' : 'rgba(255,255,255,0.08)',
                   border: 'none', borderRadius: 10, padding: '8px 10px', cursor: 'pointer' }}>
          <Volume2 size={18} color={isSpeaking ? '#e2751e' : 'rgba(255,255,255,0.5)'} />
        </button>
      </div>

      {/* ── PROGRESS ── */}
      <div style={{ background: '#1c1a17', padding: '8px 16px 12px' }} className="flex-shrink-0">
        <div className="flex justify-between mb-1.5" style={{ color: 'rgba(255,255,255,0.35)', fontSize: 12 }}>
          <span>Step {currentStepIndex + 1} of {totalSteps}</span>
          <span>{Math.round(progress)}% done</span>
        </div>
        <div style={{ height: 4, background: 'rgba(255,255,255,0.1)', borderRadius: 4, overflow: 'hidden' }}>
          <motion.div style={{ height: '100%', background: '#e2751e', borderRadius: 4 }}
            animate={{ width: `${progress}%` }} transition={{ duration: 0.4 }} />
        </div>
      </div>

      {/* ── SCROLLABLE CONTENT ── */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="max-w-lg mx-auto space-y-4">

          {/* ── VOICE LANGUAGE WARNING ── */}
          <AnimatePresence>
            {showVoiceHelp && voiceWarning && (
              <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                style={{ background: 'rgba(255,165,0,0.12)', border: '1px solid rgba(255,165,0,0.4)',
                         borderRadius: 14, padding: '12px 16px' }}>
                <div className="flex items-start gap-3">
                  <AlertTriangle size={16} color="#fbbf24" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div className="flex-1">
                    <p style={{ color: '#fbbf24', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                      Voice language not installed
                    </p>
                    <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: 12, lineHeight: 1.5 }}>
                      {LANG_VOICE_INSTALL[lang] || voiceWarning}
                    </p>
                    <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12, marginTop: 6 }}>
                      Until installed: steps will be read in English. AI answers are still in {lang === 'hi' ? 'Hindi' : 'Marathi'}.
                    </p>
                  </div>
                  <button onClick={() => setShowVoiceHelp(false)}
                    style={{ color: 'rgba(255,255,255,0.3)', background: 'none', border: 'none',
                             cursor: 'pointer', flexShrink: 0 }}>
                    <X size={14} />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Speaking indicator */}
          {isSpeaking && (
            <div style={{ background: 'rgba(226,117,30,0.12)', border: '1px solid rgba(226,117,30,0.3)',
                          borderRadius: 12, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="flex gap-0.5 items-end" style={{ height: 20 }}>
                {[1,2,3,4,5].map(i => (
                  <div key={i} className="waveform-bar"
                       style={{ animationDelay: `${i*0.1}s`, background: '#e2751e', height: 8 }} />
                ))}
              </div>
              <p style={{ color: '#fdba74', fontSize: 13 }}>🔊 Speaking — mic paused to prevent echo</p>
            </div>
          )}

          {/* AI thinking */}
          {aiThinking && (
            <div style={{ background: 'rgba(58,154,58,0.12)', border: '1px solid rgba(58,154,58,0.3)',
                          borderRadius: 12, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
              <Loader2 size={16} color="#86efac" className="animate-spin" />
              <p style={{ color: '#86efac', fontSize: 13 }}>
                {lang === 'hi' ? '🤔 AI शेफ सोच रहा है...' : lang === 'mr' ? '🤔 AI शेफ विचार करतोय...' : '🤔 AI Chef is thinking...'}
              </p>
            </div>
          )}

          {/* ── STEP CARD ── */}
          <AnimatePresence mode="wait">
            <motion.div key={currentStepIndex}
              initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.25 }}
              style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)',
                       borderRadius: 20, padding: 24 }}>
              <div className="flex items-center gap-3 mb-4">
                <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#e2751e', flexShrink: 0,
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              fontSize: 18, fontWeight: 700, color: 'white' }}>
                  {currentStepIndex + 1}
                </div>
                <div>
                  <p style={{ color: 'rgba(255,255,255,0.35)', fontSize: 11 }}>
                    {lang === 'hi' ? 'वर्तमान चरण' : lang === 'mr' ? 'सध्याची पायरी' : 'Current Step'}
                  </p>
                  {currentStep.duration_minutes && (
                    <p style={{ color: '#e2751e', fontSize: 12 }}>⏱ {currentStep.duration_minutes} min</p>
                  )}
                </div>
              </div>
              <p style={{ color: 'white', fontSize: 17, lineHeight: 1.75 }}>{currentStep.instruction}</p>
              {currentStep.tips && (
                <div style={{ marginTop: 14, padding: 14, background: 'rgba(58,154,58,0.18)',
                              border: '1px solid rgba(58,154,58,0.3)', borderRadius: 12 }}>
                  <p style={{ color: '#86efac', fontSize: 14 }}>💡 {currentStep.tips}</p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          {/* ── CONVERSATION LOG ── */}
          {conversationLog.length > 0 && (
            <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
                          borderRadius: 16, padding: 16 }}>
              <p style={{ color: 'rgba(255,255,255,0.25)', fontSize: 11, marginBottom: 10 }}>
                {lang === 'hi' ? '💬 बातचीत' : lang === 'mr' ? '💬 संवाद' : '💬 CONVERSATION'}
              </p>
              <div className="space-y-3">
                {conversationLog.slice(-4).map((msg, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                    <div style={{
                      maxWidth: '85%', padding: '10px 14px', borderRadius: 14, fontSize: 14, lineHeight: 1.5,
                      background: msg.role === 'user' ? 'rgba(226,117,30,0.25)' : 'rgba(58,154,58,0.2)',
                      color: msg.role === 'user' ? '#fdba74' : '#86efac',
                      border: `1px solid ${msg.role === 'user' ? 'rgba(226,117,30,0.3)' : 'rgba(58,154,58,0.3)'}`,
                    }}>
                      <span style={{ fontSize: 11, opacity: 0.6 }}>
                        {msg.role === 'user' ? (lang === 'hi' ? '🗣 आप' : lang === 'mr' ? '🗣 तुम्ही' : '🗣 You') : '🤖 Chef AI'}
                      </span>
                      <p style={{ marginTop: 4 }}>{msg.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── LISTENING INDICATOR ── */}
          <AnimatePresence>
            {isListening && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                style={{ background: 'rgba(226,117,30,0.15)', border: '1px solid rgba(226,117,30,0.5)',
                         borderRadius: 16, padding: '14px 18px' }}>
                <div className="flex items-center gap-3">
                  <div className="flex gap-0.5 items-end" style={{ height: 24 }}>
                    {[1,2,3,4,5].map(i => (
                      <div key={i} className="waveform-bar"
                           style={{ animationDelay: `${i*0.1}s`, background: '#e2751e' }} />
                    ))}
                  </div>
                  <div>
                    <p style={{ color: '#fdba74', fontSize: 14, fontWeight: 600 }}>
                      {lang === 'hi' ? '🎤 बोलिए...' : lang === 'mr' ? '🎤 बोला...' : '🎤 Listening — speak now'}
                    </p>
                    {transcript && (
                      <p style={{ color: 'rgba(255,255,255,0.55)', fontSize: 12, marginTop: 3, fontStyle: 'italic' }}>
                        "{transcript}"
                      </p>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── TIMER ── */}
          <AnimatePresence>
            {showTimer && stepDurationSeconds > 0 && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                         borderRadius: 16, padding: 20 }}>
                <div className="flex items-center justify-between">
                  <div>
                    <p style={{ color: 'rgba(255,255,255,0.35)', fontSize: 12, marginBottom: 4 }}>
                      {lang === 'hi' ? 'टाइमर' : lang === 'mr' ? 'वेळ' : 'Timer'}
                    </p>
                    <p style={{ fontSize: 40, fontFamily: 'monospace', fontWeight: 700,
                                color: timer.isComplete ? '#86efac' : 'white' }}>
                      {timer.formattedTime}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => timer.isRunning ? timer.pause() : timer.start()}
                      style={{ background: 'rgba(226,117,30,0.2)', border: 'none', borderRadius: 10,
                               padding: '10px 14px', cursor: 'pointer', fontSize: 20, color: '#e2751e' }}>
                      {timer.isRunning ? '⏸' : '▶'}
                    </button>
                    <button onClick={() => timer.reset(stepDurationSeconds)}
                      style={{ background: 'rgba(255,255,255,0.08)', border: 'none', borderRadius: 10,
                               padding: '10px 12px', cursor: 'pointer' }}>
                      <RefreshCw size={18} color="rgba(255,255,255,0.5)" />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── COMMAND HINTS ── */}
          <div style={{ padding: '12px 14px', background: 'rgba(255,255,255,0.03)',
                        border: '1px solid rgba(255,255,255,0.06)', borderRadius: 14 }}>
            <p style={{ color: 'rgba(255,255,255,0.25)', fontSize: 11, marginBottom: 8 }}>
              {isSupported
                ? (lang === 'hi' ? 'आवाज़ कमांड:' : lang === 'mr' ? 'आवाज आदेश:' : 'VOICE COMMANDS:')
                : 'Voice not supported — use buttons below'}
            </p>
            <div className="flex flex-wrap gap-2 mb-2">
              {Object.entries(hints).filter(([k]) => k !== 'ask').map(([k, v]) => (
                <span key={k} style={{ fontSize: 12, padding: '3px 9px', background: 'rgba(255,255,255,0.07)',
                                        borderRadius: 7, color: 'rgba(255,255,255,0.5)', fontFamily: 'monospace' }}>
                  {v}
                </span>
              ))}
            </div>
            <p style={{ fontSize: 12, color: 'rgba(226,117,30,0.7)', fontStyle: 'italic' }}>
              💡 {hints.ask}
            </p>
          </div>

        </div>
      </div>

      {/* ── BOTTOM CONTROLS ── */}
      <div style={{ background: '#1c1a17', borderTop: '1px solid rgba(255,255,255,0.1)',
                    padding: 16, flexShrink: 0 }}>
        <div className="max-w-lg mx-auto">

          {/* BIG MIC BUTTON */}
          {isSupported && (
            <>
              <div className="flex justify-center mb-3">
                <button onClick={toggleMic}
                  disabled={isSpeaking || aiThinking}
                  style={{
                    width: 76, height: 76, borderRadius: '50%', cursor: 'pointer',
                    background: isListening ? 'linear-gradient(135deg, #e2751e, #ac4513)' : 'rgba(255,255,255,0.1)',
                    border: `3px solid ${isListening ? '#e2751e' : 'rgba(255,255,255,0.2)'}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    transition: 'all 0.2s',
                    boxShadow: isListening ? '0 0 32px rgba(226,117,30,0.6)' : 'none',
                    opacity: (isSpeaking || aiThinking) ? 0.35 : 1,
                    pointerEvents: (isSpeaking || aiThinking) ? 'none' : 'auto',
                  }}>
                  {isListening ? <Mic size={30} color="white" /> : <MicOff size={30} color="rgba(255,255,255,0.6)" />}
                </button>
              </div>
              <p className="text-center mb-4" style={{ fontSize: 12,
                color: isSpeaking ? 'rgba(255,165,0,0.55)' : aiThinking ? '#86efac'
                  : isListening ? '#fdba74' : 'rgba(255,255,255,0.28)' }}>
                {isSpeaking
                  ? (lang === 'hi' ? '🔊 बोल रहा है... माइक बंद है' : lang === 'mr' ? '🔊 बोलत आहे... माइक बंद' : '🔊 Speaking — mic off to prevent echo')
                  : aiThinking
                    ? (lang === 'hi' ? '🤖 सोच रहा है...' : lang === 'mr' ? '🤖 विचार करतोय...' : '🤖 AI thinking...')
                  : isListening
                    ? (lang === 'hi' ? '🔴 सुन रहे हैं — बोलिए' : lang === 'mr' ? '🔴 ऐकत आहे — बोला' : '🔴 Listening — speak or ask anything')
                  : (lang === 'hi' ? 'माइक टैप करें' : lang === 'mr' ? 'माइक दाबा' : 'Tap mic to talk')}
              </p>
            </>
          )}

          {/* PREV / TIMER / NEXT */}
          <div className="flex gap-3">
            <button onClick={handlePrev} disabled={isFirstStep}
              style={{
                flex: 1, padding: 14, borderRadius: 14, cursor: isFirstStep ? 'not-allowed' : 'pointer',
                background: isFirstStep ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.12)',
                color: isFirstStep ? 'rgba(255,255,255,0.15)' : 'white',
                fontWeight: 600, fontSize: 15,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
              }}>
              <ChevronLeft size={18} />
              {lang === 'hi' ? 'पिछला' : lang === 'mr' ? 'मागे' : 'Prev'}
            </button>

            {currentStep.duration_minutes && (
              <button onClick={() => { setShowTimer(true); timer.start(stepDurationSeconds) }}
                style={{ padding: '14px 16px', borderRadius: 14, cursor: 'pointer',
                         background: 'rgba(226,117,30,0.18)', border: '1px solid rgba(226,117,30,0.4)',
                         color: '#e2751e', fontWeight: 600, fontSize: 14,
                         display: 'flex', alignItems: 'center', gap: 6 }}>
                <Timer size={16} />
                {lang === 'hi' ? 'टाइमर' : lang === 'mr' ? 'वेळ' : 'Timer'}
              </button>
            )}

            {isLastStep ? (
              <button onClick={handleNext}
                style={{ flex: 1, padding: 14, borderRadius: 14, cursor: 'pointer',
                         background: 'linear-gradient(135deg, #3a9a3a, #236023)',
                         border: 'none', color: 'white', fontWeight: 700, fontSize: 15,
                         display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <CheckCircle2 size={18} />
                {lang === 'hi' ? 'हो गया!' : lang === 'mr' ? 'झाले!' : 'Done!'}
              </button>
            ) : (
              <button onClick={handleNext}
                style={{ flex: 1, padding: 14, borderRadius: 14, cursor: 'pointer',
                         background: 'linear-gradient(135deg, #e2751e, #ac4513)',
                         border: 'none', color: 'white', fontWeight: 700, fontSize: 15,
                         display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                {lang === 'hi' ? 'अगला' : lang === 'mr' ? 'पुढे' : 'Next'}
                <ChevronRight size={18} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
