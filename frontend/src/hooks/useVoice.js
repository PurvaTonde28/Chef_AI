/**
 * useVoice - Rewritten with multilingual fix
 *
 * Root cause of Hindi/Marathi silence:
 * - Windows does not ship hi-IN or mr-IN voices by default
 * - Browser finds no matching voice → speaks nothing (silent fail)
 *
 * Fix:
 * - Detect available voices on device
 * - If exact language voice missing → fall back to English voice
 * - Warn user in UI when fallback is active
 * - Still send correct lang text to Gemini for translation
 */

import { useState, useRef, useCallback, useEffect } from 'react'

const LANG_MAP = {
  en: 'en-US',
  hi: 'hi-IN',
  mr: 'mr-IN',
}

// Fallback chain: if hi-IN not found, try these in order
const LANG_FALLBACK = {
  'hi-IN': ['hi', 'en-IN', 'en-US', 'en-GB', 'en'],
  'mr-IN': ['mr', 'hi-IN', 'hi', 'en-IN', 'en-US', 'en'],
  'en-US': ['en-GB', 'en-IN', 'en'],
}

function getBestVoice(langCode) {
  const voices = window.speechSynthesis.getVoices()
  if (!voices.length) return null

  // Try exact match first
  let voice = voices.find(v => v.lang === langCode)
  if (voice) return voice

  // Try fallback chain
  const fallbacks = LANG_FALLBACK[langCode] || ['en-US', 'en']
  for (const fb of fallbacks) {
    voice = voices.find(v => v.lang === fb) ||
            voices.find(v => v.lang.startsWith(fb.split('-')[0]))
    if (voice) return voice
  }

  // Last resort: any English voice
  return voices.find(v => v.lang.startsWith('en')) || voices[0]
}

export function useVoice({ onCommand, onTranscript } = {}) {
  const [isListening, setIsListening] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [isSupported, setIsSupported] = useState(false)
  const [availableVoices, setAvailableVoices] = useState([])
  const [voiceWarning, setVoiceWarning] = useState('') // shown in UI

  const recognitionRef = useRef(null)
  const onCommandRef = useRef(onCommand)
  const onTranscriptRef = useRef(onTranscript)
  const speakingRef = useRef(false)

  useEffect(() => { onCommandRef.current = onCommand }, [onCommand])
  useEffect(() => { onTranscriptRef.current = onTranscript }, [onTranscript])

  useEffect(() => {
    const hasSTT = 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window
    const hasTTS = 'speechSynthesis' in window
    setIsSupported(hasSTT && hasTTS)

    if (hasTTS) {
      const loadVoices = () => {
        const v = window.speechSynthesis.getVoices()
        if (v.length > 0) setAvailableVoices(v)
      }
      loadVoices()
      window.speechSynthesis.onvoiceschanged = loadVoices
    }
  }, [])

  /**
   * speak() - Plays text aloud with best available voice
   * Falls back to English voice if target language voice not installed
   * Returns Promise that resolves when done
   */
  const speak = useCallback((text, lang = 'en') => {
    return new Promise((resolve) => {
      if (!text || !('speechSynthesis' in window)) { resolve(); return }

      window.speechSynthesis.cancel()
      speakingRef.current = false
      setVoiceWarning('')

      setTimeout(() => {
        const utterance = new SpeechSynthesisUtterance(text)
        const targetLangCode = LANG_MAP[lang] || 'en-US'
        utterance.lang = targetLangCode
        utterance.rate = 0.88
        utterance.pitch = 1.0
        utterance.volume = 1.0

        const voice = getBestVoice(targetLangCode)
        if (voice) {
          utterance.voice = voice
          // Warn if we're using a fallback voice
          if (lang !== 'en' && !voice.lang.startsWith(lang) && !voice.lang.includes(lang === 'hi' ? 'hi' : 'mr')) {
            setVoiceWarning(`⚠️ No ${lang === 'hi' ? 'Hindi' : 'Marathi'} voice on this device. Speaking in English. To fix: install a Hindi/Marathi voice in Windows Settings → Time & Language → Speech.`)
          }
        }

        utterance.onstart = () => { speakingRef.current = true; setIsSpeaking(true) }

        const keepAlive = setInterval(() => {
          if (!speakingRef.current) { clearInterval(keepAlive); return }
          window.speechSynthesis.pause()
          window.speechSynthesis.resume()
        }, 10000)

        const done = () => {
          clearInterval(keepAlive)
          speakingRef.current = false
          setIsSpeaking(false)
          resolve()
        }

        utterance.onend = done
        utterance.onerror = (e) => {
          console.warn('TTS error:', e.error)
          done()
        }

        window.speechSynthesis.speak(utterance)
      }, 150)
    })
  }, [])

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel()
    speakingRef.current = false
    setIsSpeaking(false)
  }, [])

  const startListening = useCallback((lang = 'en') => {
    if (!isSupported) return
    if (recognitionRef.current) {
      try { recognitionRef.current.stop() } catch {}
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    const recognition = new SpeechRecognition()

    // For Hindi/Marathi STT — Chrome supports it if language pack is installed
    // Fall back to en-US if not
    recognition.lang = LANG_MAP[lang] || 'en-US'
    recognition.continuous = false
    recognition.interimResults = false
    recognition.maxAlternatives = 1

    recognition.onstart = () => setIsListening(true)

    recognition.onend = () => {
      setIsListening(false)
      recognitionRef.current = null
    }

    recognition.onerror = (e) => {
      // language-not-supported → silently fall back to en-US and retry
      if (e.error === 'language-not-supported' && lang !== 'en') {
        console.warn(`STT: ${lang} not supported, falling back to en-US`)
        recognition.lang = 'en-US'
        try { recognition.start() } catch {}
        return
      }
      console.warn('STT error:', e.error)
      setIsListening(false)
      recognitionRef.current = null
    }

    recognition.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript || ''
      if (!text.trim()) return
      setTranscript(text)

      const lower = text.toLowerCase().trim()
      let command = null
      if (/\b(next|अगला|पुढे|next step)\b/.test(lower)) command = 'next'
      else if (/\b(repeat|again|दोबारा|पुन्हा)\b/.test(lower)) command = 'repeat'
      else if (/\b(pause|stop speaking|रुको|थांब)\b/.test(lower)) command = 'pause'
      else if (/\b(exit|quit|done cooking|stop|बंद)\b/.test(lower)) command = 'stop'
      else if (/\b(timer|start timer|टाइमर|वेळ)\b/.test(lower)) command = 'timer'

      if (command && onCommandRef.current) {
        onCommandRef.current(command, text)
      } else if (onTranscriptRef.current) {
        onTranscriptRef.current(text, true)
      }
    }

    recognitionRef.current = recognition
    try { recognition.start() } catch (e) { console.warn('STT start error:', e) }
  }, [isSupported])

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop() } catch {}
      recognitionRef.current = null
    }
    setIsListening(false)
  }, [])

  // Check if a specific language voice is available
  const hasVoiceForLang = useCallback((lang) => {
    const code = LANG_MAP[lang] || 'en-US'
    return availableVoices.some(v => v.lang.startsWith(lang))
  }, [availableVoices])

  useEffect(() => {
    return () => { stopListening(); stopSpeaking() }
  }, [])

  return {
    isSupported,
    isListening,
    isSpeaking,
    transcript,
    availableVoices,
    voiceWarning,
    hasVoiceForLang,
    speak,
    stopSpeaking,
    startListening,
    stopListening,
  }
}
