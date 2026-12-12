const SYSTEM_PROMPT = `You are ContentCraft AI, a careful content marketing assistant. Be useful, clear, and specific. Never invent sources, factual statistics, search volumes, or competition data. If evidence is unavailable, state that it is unavailable. Return only valid JSON matching the requested shape.`;

export async function askAI(prompt, { json = true } = {}) {
  const provider = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
  const model = provider === 'openai'
    ? process.env.OPENAI_MODEL || 'gpt-4o-mini'
    : process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const key = provider === 'openai' ? process.env.OPENAI_API_KEY : process.env.GEMINI_API_KEY;
  if (!['openai', 'gemini'].includes(provider)) throw new Error('Unsupported AI_PROVIDER. Choose "gemini" or "openai".');
  if (!key) throw new Error(`The ${provider === 'openai' ? 'OPENAI_API_KEY' : 'GEMINI_API_KEY'} server setting is missing.`);

  const fullPrompt = `${SYSTEM_PROMPT}\n\n${prompt}`;
  let response;
  if (provider === 'openai') {
    response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: fullPrompt }],
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      }),
    });
  } else {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: fullPrompt }] }],
        generationConfig: { responseMimeType: json ? 'application/json' : 'text/plain', temperature: 0.65 },
      }),
    });
  }
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`AI provider returned ${response.status}: ${body.slice(0, 300)}`);
  }
  const payload = await response.json();
  const text = provider === 'openai'
    ? payload.choices?.[0]?.message?.content
    : payload.candidates?.[0]?.content?.parts?.map(part => part.text).join('');
  if (!text) throw new Error('AI provider returned an empty response.');
  if (!json) return text;
  try {
    return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim());
  } catch {
    throw new Error('AI provider returned invalid structured data. Please try again.');
  }
}

export function withTimeout(promise, milliseconds = 30000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('The request timed out. Please try again.')), milliseconds)),
  ]);
}
