import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { initializeApp, cert, applicationDefault, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { askAI, withTimeout } from './ai.js';

const app = express();
const port = Number(process.env.PORT || 3001);
app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(',') || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));

function firebaseAdmin() {
  if (getApps().length) return getAuth();
  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const options = serviceAccount
    ? { credential: cert(JSON.parse(serviceAccount)), projectId: process.env.FIREBASE_PROJECT_ID }
    : { credential: applicationDefault(), projectId: process.env.FIREBASE_PROJECT_ID };
  initializeApp(options);
  return getAuth();
}

async function requireAuth(req, res, next) {
  const token = req.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Sign in to use this feature.' });
  try {
    req.user = await firebaseAdmin().verifyIdToken(token);
    next();
  } catch {
    res.status(401).json({ error: 'Your session is invalid or expired. Please sign in again.' });
  }
}

function text(value, field, max = 12000) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${field} is required.`);
  if (value.length > max) throw new Error(`${field} must be ${max.toLocaleString()} characters or fewer.`);
  return value.trim();
}
function optional(value, max = 300) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}
function endpoint(handler) {
  return async (req, res) => {
    try {
      const result = await withTimeout(handler(req));
      res.json(result);
    } catch (error) {
      const message = error?.message || 'The request could not be completed.';
      const status = /required|characters or fewer|unsupported/i.test(message) ? 400 : /missing/i.test(message) ? 503 : 502;
      console.error(`[${req.path}] ${message}`);
      res.status(status).json({ error: message });
    }
  };
}

app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'ContentCraft AI API' }));

app.post('/api/generate', requireAuth, endpoint(async ({ body }) => {
  const topic = text(body.topic, 'Topic', 500);
  const format = optional(body.format, 60) || 'Blog article';
  const tone = optional(body.tone, 60) || 'Professional';
  const length = optional(body.length, 30) || 'Medium';
  const audience = optional(body.audience, 250) || 'General readers';
  return askAI(`Create a complete ${format} about "${topic}". Tone: ${tone}. Length: ${length}. Target audience: ${audience}.
Return JSON: {"title":string,"content":string,"metaDescription":string,"outline":[string],"keywords":[string]}.
Use markdown headings inside content. Do not claim to have researched sources. Avoid unsupported precise statistics.`);
}));

app.post('/api/keywords', requireAuth, endpoint(async ({ body }) => {
  const topic = text(body.topic, 'Topic', 500);
  return askAI(`Develop a keyword research brief for: "${topic}".
Return JSON: {"primaryKeyword":string,"secondaryKeywords":[string],"longTailKeywords":[string],"intentGroups":[{"intent":"Informational|Commercial|Transactional|Navigational","keywords":[string]}],"relatedPhrases":[string],"dataNote":string}.
Do not include search-volume numbers, keyword difficulty scores, or competition metrics. In dataNote explain that these are AI suggestions, not measured search data.`);
}));

app.post('/api/seo', requireAuth, endpoint(async ({ body }) => {
  const content = text(body.content, 'Content', 12000);
  const keyword = optional(body.keyword, 200);
  return askAI(`Analyze this content for useful on-page SEO improvements. Target keyword: "${keyword || 'infer from the text'}".
Return JSON: {"score":number,"title":string,"metaDescription":string,"slug":string,"keywordPlacement":[{"location":string,"status":"Good|Improve","suggestion":string}],"headings":[{"level":"H1|H2|H3","text":string}],"internalLinks":[string],"externalLinks":[string],"faqs":[{"question":string,"answer":string}],"recommendations":[string],"scoreNote":string}.
Score from 0 to 100 as a heuristic, not a Google ranking prediction. Do not fabricate URLs; link suggestions should describe topics or source types, not made-up URLs.
Content:\n${content}`);
}));

app.post('/api/research', requireAuth, endpoint(async ({ body }) => {
  const topic = text(body.topic, 'Topic', 500);
  if (!process.env.TAVILY_API_KEY) throw new Error('Research search is not configured. Add TAVILY_API_KEY on the server to retrieve verifiable web sources.');
  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ api_key: process.env.TAVILY_API_KEY, query: topic, search_depth: 'advanced', max_results: 6, include_answer: false }),
  });
  if (!response.ok) throw new Error(`Web search returned ${response.status}.`);
  const search = await response.json();
  const sources = (search.results || []).map(result => ({
    title: result.title || 'Untitled source',
    url: result.url,
    excerpt: (result.content || '').slice(0, 1600),
    publishedDate: result.published_date || null,
  })).filter(source => source.url);
  if (!sources.length) throw new Error('Web search did not return verifiable sources for this topic.');
  const summary = await askAI(`Research the topic "${topic}" using ONLY the supplied search results below. Cite claims by source number [1], [2]. Clearly flag claims needing verification and never invent facts, dates, or figures.
Return JSON: {"summary":string,"keyFacts":[{"claim":string,"sourceNumbers":[number]}],"cautions":[string],"sources":[{"number":number,"title":string,"url":string}]}.
Search results:\n${JSON.stringify(sources)}`);
  return { ...summary, sources };
}));

app.post('/api/repurpose', requireAuth, endpoint(async ({ body }) => {
  const content = text(body.content, 'Source content', 12000);
  const format = optional(body.format, 100);
  if (!format) throw new Error('Choose a format.');
  return askAI(`Repurpose this source content as ${format}. Preserve the core ideas, adapt the length and style to the destination, and do not add unsupported factual claims.
Return JSON: {"title":string,"content":string,"notes":string}.
Source content:\n${content}`);
}));

app.post('/api/review', requireAuth, endpoint(async ({ body }) => {
  const content = text(body.content, 'Content', 12000);
  const audience = optional(body.audience, 250) || 'General readers';
  return askAI(`Review the content for grammar, readability, repetition, unsupported claims, and fit for the target audience (${audience}). Do not claim plagiarism/originality detection unless a real service was run.
Return JSON: {"readability":"Easy|Moderate|Advanced","audienceFit":number,"repetitivePhrases":[string],"unsupportedClaims":[string],"grammarNotes":[string],"improvements":[string],"originalityNote":"Originality was not checked against external sources."}.
Content:\n${content}`);
}));

const distPath = resolve(process.cwd(), 'dist');
if (existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (_req, res) => res.sendFile(resolve(distPath, 'index.html')));
}

app.listen(port, () => console.log(`ContentCraft API listening on http://localhost:${port}`));
