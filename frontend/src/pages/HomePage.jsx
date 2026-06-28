/**
 * HomePage - Landing page with hero section and feature highlights
 */

import React from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ChefHat, Mic, Globe, Refrigerator, Youtube,
  Camera, Carrot, Sparkles, ArrowRight, Star
} from 'lucide-react'
import { Button } from '../components/ui/index'

const FEATURES = [
  { icon: ChefHat, title: 'Recipe by Name', desc: 'Type any dish and get a full recipe instantly', color: 'brand' },
  { icon: Carrot, title: 'From Ingredients', desc: 'Tell us what you have, get the best recipe', color: 'forest' },
  { icon: Youtube, title: 'YouTube to Recipe', desc: 'Paste a YouTube cooking video URL', color: 'brand' },
  { icon: Camera, title: 'Food Image Scan', desc: 'Photo of a dish → full recipe', color: 'forest' },
  { icon: Mic, title: 'Voice-Guided Cooking', desc: 'Hands-free step-by-step audio guidance', color: 'brand' },
  { icon: Globe, title: 'Multilingual', desc: 'English, Hindi & Marathi support', color: 'forest' },
  { icon: Refrigerator, title: 'Smart Fridge', desc: 'Scan your fridge for recipe ideas', color: 'brand' },
  { icon: Sparkles, title: 'AI-Powered', desc: 'Powered by Google Gemini 1.5 Flash', color: 'forest' },
]

const TESTIMONIALS = [
  { name: 'Priya M.', text: 'Finally an app that works in Marathi! My mom loves it.', stars: 5 },
  { name: 'Rahul S.', text: 'The YouTube-to-recipe feature is genius. Saved me so much time.', stars: 5 },
  { name: 'Anjali K.', text: 'Voice cooking mode is perfect — no more touching my phone with dirty hands!', stars: 5 },
]

export default function HomePage() {
  const navigate = useNavigate()

  return (
    <div className="overflow-hidden">
      {/* Hero */}
      <section className="relative pt-16 pb-24 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center gap-2 bg-brand-50 border border-brand-100 rounded-full px-4 py-1.5 mb-6">
              <Sparkles size={14} className="text-brand-500" />
              <span className="text-xs font-medium text-brand-600">Powered by Gemini AI</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold text-charcoal leading-tight mb-6">
              Your AI{' '}
              <span className="text-gradient">Cooking Assistant</span>
              <br />that actually helps
            </h1>

            <p className="text-lg text-charcoal/60 max-w-2xl mx-auto mb-8 leading-relaxed">
              Generate recipes from a name, ingredients, YouTube videos, or food photos.
              Then cook hands-free with voice guidance in English, Hindi, or Marathi.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button size="xl" onClick={() => navigate('/generate')}>
                <Sparkles size={20} />
                Generate a Recipe
              </Button>
              <Button variant="secondary" size="xl" onClick={() => navigate('/smart-fridge')}>
                <Refrigerator size={20} />
                Scan My Fridge
              </Button>
            </div>
          </motion.div>

          {/* Decorative element */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3, duration: 0.6 }}
            className="mt-16 relative"
          >
            <div className="bg-gradient-to-br from-brand-50 to-forest-50 rounded-3xl p-8 border border-brand-100/50 shadow-warm-lg max-w-2xl mx-auto">
              <div className="grid grid-cols-3 gap-4 text-center">
                {[
                  { value: '5', label: 'Input Modes' },
                  { value: '3', label: 'Languages' },
                  { value: '∞', label: 'Recipes' },
                ].map(({ value, label }) => (
                  <div key={label}>
                    <p className="font-display text-4xl font-bold text-gradient">{value}</p>
                    <p className="text-sm text-charcoal/50 mt-1">{label}</p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section className="py-16 px-4 bg-white/50">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-display text-3xl font-bold text-charcoal">Everything you need to cook smarter</h2>
            <p className="text-charcoal/50 mt-2">All the tools, zero the frustration</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURES.map(({ icon: Icon, title, desc, color }, i) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.07, duration: 0.4 }}
                className="card p-5 hover:shadow-card-hover transition-shadow"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3
                                 ${color === 'brand' ? 'bg-brand-50' : 'bg-forest-50'}`}>
                  <Icon size={20} className={color === 'brand' ? 'text-brand-500' : 'text-forest-500'} />
                </div>
                <h3 className="font-display font-semibold text-charcoal text-sm mb-1">{title}</h3>
                <p className="text-xs text-charcoal/50 leading-relaxed">{desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-16 px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="font-display text-3xl font-bold text-charcoal text-center mb-10">Loved by home cooks</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {TESTIMONIALS.map(({ name, text, stars }) => (
              <div key={name} className="card p-5">
                <div className="flex gap-0.5 mb-3">
                  {Array.from({ length: stars }).map((_, i) => (
                    <Star key={i} size={14} className="text-brand-400 fill-brand-400" />
                  ))}
                </div>
                <p className="text-sm text-charcoal/70 leading-relaxed mb-3">"{text}"</p>
                <p className="text-xs font-semibold text-charcoal/50">— {name}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 px-4">
        <div className="max-w-2xl mx-auto text-center">
          <div className="bg-gradient-to-br from-brand-500 to-brand-700 rounded-3xl p-10 text-white shadow-warm-lg">
            <h2 className="font-display text-3xl font-bold mb-3">Ready to cook smarter?</h2>
            <p className="text-white/80 mb-6">Generate your first AI recipe for free — no signup needed.</p>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => navigate('/generate')}
              className="bg-white text-brand-600 hover:bg-brand-50"
            >
              Get Started Free <ArrowRight size={18} />
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
