# ChefAI — AI-Powered Multimodal Cooking Assistant

A full-stack production-ready web app that generates recipes from text, ingredients, YouTube videos, food images, and voice search — with hands-free voice-guided cooking in English, Hindi, and Marathi.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite + TailwindCSS |
| Backend | FastAPI + Python 3.11+ |
| AI | Google Gemini 1.5 Flash |
| Voice | Browser Web Speech API |
| Database | Supabase (PostgreSQL) |
| Auth | JWT (python-jose + bcrypt) |
| Hosting FE | Vercel |
| Hosting BE | Render |

---

## Project Structure

```
cooking-assistant/
├── backend/
│   ├── app/
│   │   ├── api/          # Route handlers (recipes, auth, voice, ingredients, history)
│   │   ├── core/         # Config, Gemini manager, JWT, cache
│   │   ├── models/       # Pydantic models
│   │   ├── services/     # Business logic
│   │   └── utils/        # DB client, YouTube, prompts
│   ├── main.py
│   ├── requirements.txt
│   ├── render.yaml
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/   # UI, layout, cooking, voice
│   │   ├── context/      # Auth + Recipe context
│   │   ├── hooks/        # useVoice, useTimer
│   │   ├── pages/        # All page components
│   │   └── services/     # Axios API calls
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── vercel.json
└── supabase_schema.sql
```

---

## Prerequisites

- Node.js 18+
- Python 3.11+
- Git
- A free Google AI Studio account (for Gemini API keys)
- A free Supabase account

---

## Step 1 — Get Free Gemini API Keys

1. Go to https://aistudio.google.com
2. Click **Get API Key** → **Create API key**
3. Create 2–3 keys for rotation (free tier: 15 req/min per key)
4. Copy the keys — you'll need them in `.env`

---

## Step 2 — Set Up Supabase

1. Go to https://supabase.com → **New Project**
2. Name it `cooking-assistant`, set a DB password, choose a region
3. Wait ~2 minutes for provisioning
4. Go to **SQL Editor** → paste the entire contents of `supabase_schema.sql` → **Run**
5. Go to **Settings** → **API** → copy:
   - `Project URL` → `SUPABASE_URL`
   - `anon/public key` → `SUPABASE_KEY`
   - `service_role key` → `SUPABASE_SERVICE_KEY` *(keep secret!)*

---

## Step 3 — Backend Local Setup

```bash
# Navigate to backend
cd cooking-assistant/backend

# Create virtual environment
python -m venv venv

# Activate it
# macOS/Linux:
source venv/bin/activate
# Windows:
venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Copy env file and fill in your values
cp .env.example .env
```

Edit `backend/.env`:
```env
GEMINI_API_KEY_1=AIza...your_key_1
GEMINI_API_KEY_2=AIza...your_key_2
GEMINI_API_KEY_3=AIza...your_key_3

SUPABASE_URL=https://yourproject.supabase.co
SUPABASE_KEY=eyJ...anon_key
SUPABASE_SERVICE_KEY=eyJ...service_role_key

JWT_SECRET=run_this_to_generate: openssl rand -hex 32

ALLOWED_ORIGINS=http://localhost:5173
```

---

## Step 4 — Run Backend

```bash
cd cooking-assistant/backend

# Make sure venv is activated
source venv/bin/activate   # or venv\Scripts\activate on Windows

# Start the server
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

You should see:
```
✅ Gemini manager initialized with 3 API key(s)
INFO:     Uvicorn running on http://0.0.0.0:8000
```

Test it: http://localhost:8000/health
Interactive docs: http://localhost:8000/docs

---

## Step 5 — Frontend Local Setup

```bash
# Open a NEW terminal
cd cooking-assistant/frontend

# Install dependencies
npm install

# Copy env file
cp .env.example .env
```

Edit `frontend/.env`:
```env
VITE_API_URL=http://localhost:8000
```

---

## Step 6 — Run Frontend

```bash
cd cooking-assistant/frontend

npm run dev
```

Open: http://localhost:5173

---

## Step 7 — Test the App Locally

1. Open http://localhost:5173
2. Go to **Generate** → type a recipe name → click **Generate Recipe**
3. Click **Start Cooking** to enter voice-guided cooking mode
4. Try voice commands: say "next", "repeat", "pause"
5. Test **Smart Fridge**: add ingredients, click Find Recipes
6. Register an account to save history and favorites

---

## Deployment — Backend on Render

1. Push your code to GitHub:
   ```bash
   git init
   git add .
   git commit -m "initial commit"
   git remote add origin https://github.com/YOUR_USERNAME/cooking-assistant.git
   git push -u origin main
   ```

2. Go to https://render.com → **New** → **Web Service**
3. Connect your GitHub repo
4. Set:
   - **Root Directory**: `backend`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - **Instance Type**: Free

5. Add Environment Variables in Render dashboard:
   ```
   GEMINI_API_KEY_1    = your_key
   GEMINI_API_KEY_2    = your_key
   GEMINI_API_KEY_3    = your_key
   SUPABASE_URL        = https://...supabase.co
   SUPABASE_KEY        = eyJ...
   SUPABASE_SERVICE_KEY = eyJ...
   JWT_SECRET          = your_generated_secret
   ALLOWED_ORIGINS     = https://your-app.vercel.app
   APP_ENV             = production
   DEBUG               = false
   ```

6. Click **Deploy** — wait ~3 minutes
7. Note your Render URL: `https://cooking-assistant-api.onrender.com`

---

## Deployment — Frontend on Vercel

1. Go to https://vercel.com → **Add New Project**
2. Import your GitHub repo
3. Set:
   - **Root Directory**: `frontend`
   - **Framework Preset**: Vite
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`

4. Add Environment Variable:
   ```
   VITE_API_URL = https://cooking-assistant-api.onrender.com
   ```

5. Click **Deploy** — done in ~1 minute
6. Your app is live at: `https://your-app.vercel.app`

7. **Update Render** `ALLOWED_ORIGINS` to include your Vercel URL:
   ```
   ALLOWED_ORIGINS = https://your-app.vercel.app
   ```

---

## API Testing

Using curl or http://localhost:8000/docs:

```bash
# Health check
curl http://localhost:8000/health

# Generate recipe by name
curl -X POST http://localhost:8000/api/recipes/by-name \
  -H "Content-Type: application/json" \
  -d '{"recipe_name": "Butter Chicken", "servings": 4, "language": "en", "dietary_filter": "none"}'

# Generate from ingredients
curl -X POST http://localhost:8000/api/recipes/by-ingredients \
  -H "Content-Type: application/json" \
  -d '{"ingredients": ["chicken", "tomato", "onion", "garlic"], "servings": 2}'

# Generate from YouTube URL
curl -X POST http://localhost:8000/api/recipes/by-youtube \
  -H "Content-Type: application/json" \
  -d '{"youtube_url": "https://www.youtube.com/watch?v=example", "servings": 4}'

# Smart fridge
curl -X POST http://localhost:8000/api/ingredients/smart-fridge \
  -H "Content-Type: application/json" \
  -d '{"ingredients": ["eggs", "cheese", "tomato", "onion"], "language": "en"}'

# Register user
curl -X POST http://localhost:8000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com", "password": "password123", "full_name": "Test User"}'

# Login
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "test@example.com", "password": "password123"}'
```

---

## Environment Variables Summary

### Backend (`backend/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `GEMINI_API_KEY_1` | ✅ | First Gemini API key |
| `GEMINI_API_KEY_2` | Optional | Second key for rotation |
| `GEMINI_API_KEY_3` | Optional | Third key for rotation |
| `SUPABASE_URL` | ✅ | Supabase project URL |
| `SUPABASE_KEY` | ✅ | Supabase anon key |
| `SUPABASE_SERVICE_KEY` | ✅ | Supabase service role key |
| `JWT_SECRET` | ✅ | Random 32-byte hex string |
| `ALLOWED_ORIGINS` | ✅ | Comma-separated CORS origins |

### Frontend (`frontend/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_API_URL` | ✅ | Backend URL |

---

## Gemini API Rotation Logic

- Up to 3 API keys supported
- Keys rotate round-robin on each request
- On `ResourceExhausted` (429): key enters 1-hour cooldown
- On repeated errors (3+): key enters 5-minute cooldown
- Exponential backoff retry (up to 4 attempts) for transient errors
- Falls through to next available key automatically

---

## Voice Commands

| Language | Command | Action |
|----------|---------|--------|
| English | "next" | Go to next step |
| Hindi | "अगला" | Go to next step |
| Marathi | "पुढे" | Go to next step |
| English | "repeat" | Re-read current step |
| Hindi | "दोबारा" | Re-read current step |
| English | "pause" | Pause/resume |
| English | "timer" | Start step timer |
| English | "stop" | Exit cooking mode |

---

## Future Scalability

1. **Redis caching** — Replace in-memory cache with Redis for multi-instance deployments
2. **Image CDN** — Store food images in Supabase Storage or Cloudinary
3. **Recipe rating** — Add 1-5 star ratings per recipe
4. **Meal planning** — Weekly meal planner with shopping list export
5. **Nutrition API** — Integrate Nutritionix or USDA API for precise nutrition data
6. **Social sharing** — Share recipes via link with OG preview
7. **PWA** — Add service worker for offline step access
8. **More languages** — Tamil, Telugu, Bengali, Gujarati
9. **Vector search** — Semantic recipe search with pgvector in Supabase
10. **Subscription tier** — Stripe integration for premium features (advanced nutrition, meal plans)
