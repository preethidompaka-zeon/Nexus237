import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_QUESTION_BANK } from '../src/data/questionBank.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'db.json');

function createSeedData() {
  return {
    questionBank: INITIAL_QUESTION_BANK.map((q) => ({
      ...q,
      createdAt: new Date().toISOString(),
    })),
    papers: [],
  };
}

export function readDb() {
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedData();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }

  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      questionBank: Array.isArray(parsed.questionBank) ? parsed.questionBank : [],
      papers: Array.isArray(parsed.papers) ? parsed.papers : [],
    };
  } catch {
    const seed = createSeedData();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
}

export function writeDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}
