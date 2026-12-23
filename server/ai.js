import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { rephraseQuestionText } from '../src/data/questionBank.js';

// Load .env if present (Node 20.12+/22+/26 built-in)
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile(envPath);
  } catch {
    // Ignore malformed .env
  }
}

const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

// Simple in-memory deduplication cache for identical recent AI requests (30s TTL)
const recentRequests = new Map();

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
}

async function callGeminiRaw(
  promptOrContents,
  { json = false, maxOutputTokens = 512, systemInstruction = '' } = {}
) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      reason: 'unconfigured',
      error: 'GEMINI_API_KEY is not set in environment or .env.',
    };
  }

  const contents = Array.isArray(promptOrContents)
    ? promptOrContents
    : [{ role: 'user', parts: [{ text: String(promptOrContents) }] }];

  const cacheKey = crypto
    .createHash('sha256')
    .update(JSON.stringify({ json, systemInstruction, contents }))
    .digest('hex');

  const cached = recentRequests.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.promise;
  }

  const execPromise = (async () => {
    try {
      const generationConfig = { temperature: 0.5, maxOutputTokens };
      if (json) {
        generationConfig.responseMimeType = 'application/json';
      }

      const body = { contents, generationConfig };
      if (systemInstruction) {
        body.systemInstruction = { parts: [{ text: systemInstruction }] };
      }

      const response = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (response.status === 429) {
        return {
          ok: false,
          reason: 'quota',
          error: 'Gemini API quota exceeded (HTTP 429). Please try again shortly.',
        };
      }

      if (!response.ok) {
        return {
          ok: false,
          reason: 'api_error',
          error: `Gemini API returned HTTP ${response.status}.`,
        };
      }

      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!text) {
        return { ok: false, reason: 'empty', error: 'Gemini returned an empty response.' };
      }

      if (json) {
        try {
          return { ok: true, data: JSON.parse(text), engine: 'gemini-api' };
        } catch {
          return { ok: false, reason: 'invalid_json', error: 'Gemini returned invalid JSON.' };
        }
      }

      return { ok: true, text, engine: 'gemini-api' };
    } catch (err) {
      return {
        ok: false,
        reason: 'network',
        error: err?.message || 'Network error while contacting Gemini API.',
      };
    }
  })();

  recentRequests.set(cacheKey, {
    expiresAt: Date.now() + 30_000,
    promise: execPromise,
  });

  return execPromise;
}

export async function aiExtractSyllabus(rawText) {
  if (!isGeminiConfigured()) return null;
  const prompt = `Extract ONLY what is explicitly present in this syllabus text. Never invent missing units or topics.
Return strict JSON: { "subject": string, "units": [{ "unit": string, "subtopics": string[], "learningOutcomes": string[] }] }.
Syllabus text:\n${rawText.slice(0, 8000)}`;

  const res = await callGeminiRaw(prompt, { json: true, maxOutputTokens: 1024 });
  if (res.ok && res.data && Array.isArray(res.data.units)) {
    return res.data;
  }
  return null;
}

export async function aiRephraseQuestion({ text, marks, difficulty, subject, unit }) {
  if (isGeminiConfigured()) {
    const prompt = `Rephrase this university exam question for "${subject}" (Unit: "${unit}", Marks: ${marks}, Difficulty: ${difficulty}). Keep the exact academic meaning and return ONLY the rephrased question text without numbering or quotes:\n\n${text}`;
    const res = await callGeminiRaw(prompt, { maxOutputTokens: 256 });
    if (res.ok && res.text) {
      return { text: res.text, engine: 'gemini-api' };
    }
  }

  return {
    text: rephraseQuestionText(text, marks, difficulty),
    engine: 'hybrid-local',
  };
}

export async function aiGenerateQuestion({
  subject,
  unit,
  marks,
  difficulty,
  questionType = 'Descriptive',
  bloomLevel = 'Understand',
  teacherInstructions = '',
}) {
  if (!isGeminiConfigured()) return null;

  const prompt = `Write ONE original university exam question in strict JSON: {"text": string, "answerKey": string}.
Subject: "${subject}"
Unit: "${unit}"
Marks: ${marks}
Difficulty: ${difficulty}
Question Type: ${questionType}
Bloom's Taxonomy Level: ${bloomLevel}
${teacherInstructions ? `Teacher Instructions: ${teacherInstructions}` : ''}`;

  const res = await callGeminiRaw(prompt, { json: true, maxOutputTokens: 350 });
  if (res.ok && res.data?.text) {
    return {
      text: String(res.data.text).trim(),
      answerKey: res.data.answerKey ? String(res.data.answerKey).trim() : '',
      engine: 'gemini-api',
    };
  }
  return null;
}

export async function aiParseBlueprint(instruction, availableUnits = []) {
  if (!isGeminiConfigured()) return null;

  const prompt = `Convert this teacher exam instruction into a structured JSON blueprint. Never silently ignore requested marks or units.
Instruction: "${instruction}"
Available units: ${JSON.stringify(availableUnits)}
Return strict JSON:
{
  "subject": string,
  "totalMarks": number,
  "difficulty": "Easy" | "Medium" | "Hard" | "Mixed",
  "units": string[],
  "sections": [{ "name": "A"|"B"|"C"|"D", "questionCount": number, "answerAny": number, "marksPerQuestion": number, "questionType": string, "withChoice": boolean }]
}`;

  const res = await callGeminiRaw(prompt, { json: true, maxOutputTokens: 600 });
  if (res.ok && res.data && Array.isArray(res.data.sections)) {
    return { blueprint: res.data, engine: 'gemini-api' };
  }
  return null;
}
