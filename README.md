# ContentCraft AI

A full-stack content studio for AI-assisted drafting, keyword ideation, on-page SEO review, source-backed research, content repurposing, and editorial planning.

## Architecture

- **Client:** React 18 + Vite, responsive custom CSS, Firebase Authentication and Firestore.
- **API:** Express; verifies Firebase ID tokens before invoking AI or search providers.
- **AI:** Server-side provider adapter supports Gemini (default) or OpenAI. Provider keys are never sent to the browser.
- **Research:** Tavily live search with source URLs returned alongside summaries. Research is unavailable until a server-side `TAVILY_API_KEY` is configured.
- **Storage:** Firestore collections: `users`, `user_profiles`, `generated_content`, `keyword_research`, `seo_reports`, `research_sources`, `content_calendar`, `content_templates`, and `activity_logs`. Application records include an `ownerUid`; `firestore.rules` restricts access to the matching signed-in Firebase UID.

The SEO score is a directional content heuristic, not a ranking prediction. Keyword ideas are not search-volume or competition measurements. Search performance and analytics remain unpopulated until real Google integrations are implemented and connected. The reviewer does not claim to check plagiarism/originality.

## Local setup

1. Create a Firebase project and register a web app. Enable **Email/Password** and **Google** under Authentication → Sign-in method, and create a Firestore database. Add your production hostname to Authentication → Settings → Authorized domains before using Google sign-in there.
2. Copy `.env.example` to `.env`. Fill in the Firebase web app values as `VITE_FIREBASE_*`. These are Firebase client configuration values, not admin credentials.
3. Configure the server:
   - Set `FIREBASE_PROJECT_ID`.
   - Provide server Application Default Credentials, or set `FIREBASE_SERVICE_ACCOUNT_JSON` to the service-account JSON encoded as one line. Keep this value private.
   - Set `AI_PROVIDER=gemini` and `GEMINI_API_KEY`, or use `AI_PROVIDER=openai` and `OPENAI_API_KEY`.
   - Set `TAVILY_API_KEY` to enable real web research. Other tools do not require it.
4. Publish `firestore.rules` to the Firebase project (Firebase Console → Firestore → Rules, or Firebase CLI).
5. Install and start:

   ```sh
   npm install
   npm run dev
   ```

   Vite runs at `http://localhost:5173`; the Express API runs at `http://localhost:3001`.

The sign-in screen’s **Forgot password?** action uses Firebase’s built-in password reset email, which contains a secure reset link rather than a numeric code. Configure its sender and message under Firebase Console → Authentication → Templates → Password reset. The app uses a generic confirmation message to avoid revealing whether an email address has an account.

## Production

Set the environment variables in the hosting provider, build the client with `npm run build`, and start the API with `npm start`. The Express server serves `dist/` when it exists. Set `CLIENT_ORIGIN` to the deployed client origin(s). Deploy `firestore.rules` to Firebase as part of the release.

## Available API routes

All feature routes require `Authorization: Bearer <Firebase ID token>`.

- `POST /api/generate` — create an editable content draft.
- `POST /api/keywords` — suggest primary, secondary, long-tail, and intent-grouped keywords without invented metrics.
- `POST /api/seo` — review a draft and return title, meta, slug, structure, FAQs, and recommendations.
- `POST /api/research` — search via Tavily and synthesize only retrieved source material.
- `POST /api/repurpose` — adapt provided content to another format.
- `POST /api/review` — review readability, repetition, claims, grammar, and audience fit.
- `GET /api/health` — service health.

Content saving, editing, and deletion use the authenticated browser's Firestore session. Publishing is intentionally not automated; calendar entries are planning records only.
