import { rephraseQuestionText } from '../src/data/questionBank.js';

const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

async function callGemini(prompt) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const response = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 256 },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const data = await response.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
}

export async function aiRephraseQuestion({ text, marks, difficulty, subject, unit }) {
  if (isGeminiConfigured()) {
    try {
      const prompt = `Rephrase this university exam question for "${subject}" (Unit: "${unit}", Marks: ${marks}, Difficulty: ${difficulty}). Keep the exact academic meaning and return ONLY the rephrased question text without numbering or quotes:\n\n${text}`;
      const result = await callGemini(prompt);
      if (result) {
        return { text: result, engine: 'gemini-api' };
      }
    } catch {
      // Fall back to deterministic rephraser
    }
  }

  return {
    text: rephraseQuestionText(text, marks, difficulty),
    engine: 'hybrid-local',
  };
}

export async function aiGenerateQuestion({ subject, unit, marks, difficulty }) {
  if (isGeminiConfigured()) {
    try {
      const prompt = `Write ONE clear university exam question for subject "${subject}", unit "${unit}", worth ${marks} marks at ${difficulty} difficulty. Return ONLY the question text without numbering or markdown.`;
      const result = await callGemini(prompt);
      if (result) {
        return { text: result, engine: 'gemini-api' };
      }
    } catch {
      // Fall back to local generator
    }
  }
  return null;
}
