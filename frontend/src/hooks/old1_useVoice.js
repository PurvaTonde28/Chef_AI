/**
 * useVoice - Web Speech API hook
 *
 * Provides:
 * - speak(text, lang): Text-to-speech
 * - startListening(lang): Speech recognition
 * - stopListening(): Stop recognition
 * - transcript: Current recognized text
 * - isListening, isSpeaking: State flags
 *
 * Voice commands recognized:
 *   next / अगला / पुढे
 *   repeat / दोबारा / पुन्हा
 *   pause / रुको / थांब
 *   stop / बंद करो / थांबव
 *   timer / टाइमर
 *   substitute / बदलें / बदल
 */

import { useState, useRef, useCallback, useEffect } from 'react'

const LANG_MAP = {
  en: 'en-US',
  hi: 'hi-IN',
  mr: 'mr-IN',
}

// Voice commands mapped to intents
const COMMAND_PATTERNS = {
  next:       [/\b(next|अगला|पुढे|next step)\b/i],
  repeat:     [/\b(repeat|again|दोबारा|फिर से|पुन्हा)\b/i],
  pause:      [/\b(pause|रुको|थांब|wait)\b/i],
  stop:       [/\b(stop|done|finish|बंद|थांबव)\b/i],
  timer:      [/\b(timer|set timer|टाइमर|वेळ)\b/i],
  substitute: [/\b(substitute|replace|बदलें|बदल)\b/i],
}

export function useVoice({ onCommand } = {}) {
  const [isListening, setIsListening] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [isSupported, setIsSupported] = useState(false)

  const recognitionRef = useRef(null)
  const synthRef = useRef(window.speechSynthesis)
  const onCommandRef = useRef(onCommand)

  useEffect(() => {
    onCommandRef.current = onCommand
  }, [onCommand])

  // Check browser support
  useEffect(() => {
    const hasSTT = 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window
    const hasTTS = 'speechSynthesis' in window
    setIsSupported(hasSTT && hasTTS)
  }, [])

  /**
   * Text-to-Speech: speak text in the given language
   */
  const speak = useCallback((text, lang = 'en') => {
    if (!('speechSynthesis' in window) || !text) return

    // Cancel any current speech
    synthRef.current.cancel()

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = LANG_MAP[lang] || 'en-US'
    utterance.rate = 0.9
    utterance.pitch = 1
    utterance.volume = 1

    utterance.onstart = () => setIsSpeaking(true)
    utterance.onend = () => setIsSpeaking(false)
    utterance.onerror = () => setIsSpeaking(false)

    // Workaround: Chrome bug where voices may not be loaded yet
    const trySpeak = () => {
      const voices = synthRef.current.getVoices()
      if (voices.length > 0) {
        // Pick a voice matching language
        const langCode = LANG_MAP[lang] || 'en-US'
        const match = voices.find(v => v.lang === langCode) ||
                      voices.find(v => v.lang.startsWith(lang)) ||
                      voices[0]
        if (match) utterance.voice = match
        synthRef.current.speak(utterance)
      } else {
        // Voices not ready, wait and retry
        setTimeout(trySpeak, 100)
      }
    }
    trySpeak()
  }, [])

  /**
   * Stop any current speech
   */
  const stopSpeaking = useCallback(() => {
    synthRef.current?.cancel()
    setIsSpeaking(false)
  }, [])

  /**
   * Detect voice command intent from transcript text
   */
  const detectCommand = useCallback((text) => {
    for (const [command, patterns] of Object.entries(COMMAND_PATTERNS)) {
      if (patterns.some(p => p.test(text))) {
        return command
      }
    }
    return null
  }, [])

  /**
   * Start speech recognition
   */
  const startListening = useCallback((lang = 'en') => {
    if (!isSupported) return

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const recognition = new SpeechRecognition()

    recognition.lang = LANG_MAP[lang] || 'en-US'
    recognition.continuous = true
    recognition.interimResults = true
    recognition.maxAlternatives = 1

    recognition.onstart = () => setIsListening(true)
    recognition.onend = () => {
      setIsListening(false)
      recognitionRef.current = null
    }
    recognition.onerror = (e) => {
      console.warn('Speech recognition error:', e.error)
      setIsListening(false)
    }

    recognition.onresult = (event) => {
      let finalTranscript = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript
        }
      }

      if (finalTranscript) {
        setTranscript(finalTranscript)
        const command = detectCommand(finalTranscript)
        if (command && onCommandRef.current) {
          onCommandRef.current(command, finalTranscript)
        }
      }
    }

    recognitionRef.current = recognition
    recognition.start()
  }, [isSupported, detectCommand])

  /**
   * Stop speech recognition
   */
  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      recognitionRef.current = null
    }
    setIsListening(false)
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopListening()
      stopSpeaking()
    }
  }, [stopListening, stopSpeaking])

  return {
    isSupported,
    isListening,
    isSpeaking,
    transcript,
    speak,
    stopSpeaking,
    startListening,
    stopListening,
    detectCommand,
  }
}
