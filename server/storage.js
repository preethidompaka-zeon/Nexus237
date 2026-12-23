import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_QUESTION_BANK } from '../src/data/questionBank.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.VERCEL ? '/tmp' : __dirname;
const DB_PATH = path.join(DATA_DIR, 'papergen-db.json');
const TMP_PATH = path.join(DATA_DIR, 'papergen-db.json.tmp');

function createSeedData() {
  return {
    questionBank: INITIAL_QUESTION_BANK.map((q) => ({
      ...q,
      createdAt: new Date().toISOString(),
    })),
    papers: [],
    stats: { duplicatesBlocked: 0 },
  };
}

export function readDb() {
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedData();
    writeDb(seed);
    return seed;
  }

  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      questionBank: Array.isArray(parsed.questionBank) ? parsed.questionBank : [],
      papers: Array.isArray(parsed.papers) ? parsed.papers : [],
      stats:
        parsed.stats && typeof parsed.stats === 'object'
          ? { duplicatesBlocked: Number(parsed.stats.duplicatesBlocked) || 0 }
          : { duplicatesBlocked: 0 },
    };
  } catch {
    const seed = createSeedData();
    writeDb(seed);
    return seed;
  }
}

/**
 * Atomic JSON persistence via temp file + rename to prevent partial writes.
 */
export function writeDb(data) {
  fs.writeFileSync(TMP_PATH, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(TMP_PATH, DB_PATH);
}
