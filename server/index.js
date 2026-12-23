import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import {
  PAPER_TEMPLATES,
  computeSimilarity,
  generateBalancedPaper,
  generatePaperSets,
  generateUniqueSwapQuestion,
  inferBloomLevel,
} from '../src/data/questionBank.js';
import { readDb, writeDb } from './storage.js';
import {
  aiExtractSyllabus,
  aiGenerateQuestion,
  aiParseBlueprint,
  aiRephraseQuestion,
  isGeminiConfigured,
} from './ai.js';
import { authenticateDemoUser, listDemoRoles, verifyToken } from './auth.js';
import {
  analyzeSyllabusIntelligence,
  extractTextFromUpload,
  parseBlueprintFromText,
  parseQuestionsFromUpload,
  parseSyllabusText,
} from './uploadParser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT) || 5000;

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Security headers & lightweight rate limiting
const rateBucket = new Map();
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  const ip = req.ip || 'local';
  const now = Date.now();
  const entry = rateBucket.get(ip) || { count: 0, resetAt: now + 60_000 };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + 60_000;
  }
  entry.count += 1;
  rateBucket.set(ip, entry);
  if (entry.count > 180) {
    return res.status(429).json({ error: 'Too many requests. Please slow down.' });
  }

  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    req.user = verifyToken(authHeader.slice(7));
  }
  return next();
});

// Role-based auth endpoints
app.get('/api/auth/roles', (_req, res) => {
  res.json({ roles: listDemoRoles() });
});

app.post('/api/auth/login', (req, res) => {
  const { email } = req.body || {};
  const result = authenticateDemoUser(email);
  if (!result) {
    return res.status(401).json({ error: 'Invalid account email.' });
  }
  return res.json(result);
});

// Health & capabilities
app.get('/api/health', (_req, res) => {
  const db = readDb();
  const unused = db.questionBank.filter((q) => !q.used).length;
  res.json({
    ok: true,
    aiMode: isGeminiConfigured() ? 'gemini-api' : 'hybrid-local',
    totalQuestions: db.questionBank.length,
    unusedQuestions: unused,
    savedPapers: db.papers.length,
  });
});

// List question bank
app.get('/api/questions', (req, res) => {
  const db = readDb();
  const subjectFilter = String(req.query.subject || '').trim().toLowerCase();
  const items = subjectFilter
    ? db.questionBank.filter((q) => q.subject.toLowerCase().includes(subjectFilter))
    : db.questionBank;
  res.json({ questions: items });
});

// Add question to bank with similarity check
app.post('/api/questions', (req, res) => {
  const { subject, unit, marks, difficulty, text, bloomLevel } = req.body || {};
  if (!subject?.trim() || !unit?.trim() || !text?.trim()) {
    return res.status(400).json({ error: 'Subject, unit, and question text are required.' });
  }

  const db = readDb();
  const cleanText = text.trim();

  // Check similarity against existing questions
  let highestSim = 0;
  let similarTo = null;
  for (const existing of db.questionBank) {
    const sim = computeSimilarity(cleanText, existing.text);
    if (sim > highestSim) {
      highestSim = sim;
      similarTo = existing.text;
    }
  }

  if (highestSim >= 0.75) {
    db.stats.duplicatesBlocked = (db.stats.duplicatesBlocked || 0) + 1;
    writeDb(db);
    return res.status(409).json({
      error: `Too similar (${Math.round(highestSim * 100)}%) to an existing question: "${similarTo}"`,
    });
  }

  const diff = difficulty || 'Medium';
  const newQuestion = {
    id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    subject: subject.trim(),
    unit: unit.trim(),
    marks: Number(marks) || 2,
    difficulty: diff,
    bloomLevel: bloomLevel || inferBloomLevel(cleanText, diff),
    text: cleanText,
    used: false,
    createdAt: new Date().toISOString(),
  };

  db.questionBank.unshift(newQuestion);
  writeDb(db);
  return res.status(201).json({ question: newQuestion });
});

// Reset used flags
app.post('/api/questions/reset-used', (_req, res) => {
  const db = readDb();
  db.questionBank = db.questionBank.map((q) => ({ ...q, used: false }));
  writeDb(db);
  res.json({ questions: db.questionBank });
});

// Upload syllabus or question bank (.pdf, .txt, .md, .csv, .json)
app.post('/api/upload', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please select a file to upload.' });
  }

  const mode = req.body?.mode === 'question-bank' ? 'question-bank' : 'syllabus';

  try {
    const { ext, text } = await extractTextFromUpload(req.file);
    if (!text.trim()) {
      return res.status(400).json({ error: 'Could not extract readable text from this file.' });
    }

    if (mode === 'syllabus') {
      const parsed = parseSyllabusText(text, req.file.originalname);
      const aiSyllabus = await aiExtractSyllabus(text);
      if (aiSyllabus && Array.isArray(aiSyllabus.units) && aiSyllabus.units.length > 0) {
        const extractedNames = aiSyllabus.units.map((u) => u.unit).filter(Boolean);
        return res.json({
          mode: 'syllabus',
          fileName: req.file.originalname,
          subject: aiSyllabus.subject || parsed.subject,
          units: extractedNames,
          analysis: {
            subject: aiSyllabus.subject || parsed.subject,
            totalUnits: aiSyllabus.units.length,
            recommendedDifficulty: aiSyllabus.units.length >= 4 ? 'Mixed' : 'Medium',
            unitDetails: aiSyllabus.units.map((u, idx) => ({
              unit: u.unit,
              co: `CO${(idx % 6) + 1}`,
              weightagePct: Math.floor(100 / aiSyllabus.units.length),
              suggestedBloom: ['Remember / Understand', 'Apply', 'Analyze', 'Evaluate / Create'][idx % 4],
              subtopics: u.subtopics || [],
              learningOutcomes: u.learningOutcomes || [],
            })),
          },
          engine: 'gemini-api',
        });
      }
      return res.json({
        mode: 'syllabus',
        fileName: req.file.originalname,
        subject: parsed.subject,
        units: parsed.units,
        analysis: parsed.analysis,
        engine: 'rule-parser',
      });
    }

    const db = readDb();
    const candidates = parseQuestionsFromUpload({
      ext,
      rawText: text,
      defaultSubject: req.body?.subject || 'General',
      defaultUnit: req.body?.unit || 'Unit 1',
      defaultMarks: req.body?.marks || 2,
      defaultDifficulty: req.body?.difficulty || 'Medium',
    });

    const added = [];
    let skippedDuplicates = 0;

    for (const item of candidates) {
      const isDuplicate = db.questionBank.some(
        (existing) => computeSimilarity(item.text, existing.text) >= 0.75
      );
      if (isDuplicate) {
        skippedDuplicates += 1;
        continue;
      }
      const newQ = {
        id: `up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...item,
        bloomLevel: item.bloomLevel || inferBloomLevel(item.text, item.difficulty),
        used: false,
        createdAt: new Date().toISOString(),
      };
      db.questionBank.unshift(newQ);
      added.push(newQ);
    }

    if (added.length > 0 || skippedDuplicates > 0) {
      db.stats.duplicatesBlocked = (db.stats.duplicatesBlocked || 0) + skippedDuplicates;
      writeDb(db);
    }

    return res.status(201).json({
      mode: 'question-bank',
      fileName: req.file.originalname,
      addedCount: added.length,
      skippedDuplicates,
      questions: db.questionBank,
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to process uploaded file.' });
  }
});

// Delete a question
app.delete('/api/questions/:id', (req, res) => {
  const db = readDb();
  const before = db.questionBank.length;
  db.questionBank = db.questionBank.filter((q) => q.id !== req.params.id);
  if (db.questionBank.length === before) {
    return res.status(404).json({ error: 'Question not found.' });
  }
  writeDb(db);
  return res.json({ deleted: true, id: req.params.id });
});

// Analyze typed/pasted syllabus text or units
app.post('/api/syllabus/analyze', (req, res) => {
  const { subject = '', rawText = '', units = [] } = req.body || {};
  const analysis = analyzeSyllabusIntelligence(rawText, units, subject.trim());
  return res.json({ analysis });
});

// Natural-language Exam Blueprint Assistant
app.post('/api/blueprint/parse', async (req, res) => {
  const { instruction = '', units = [] } = req.body || {};
  if (!String(instruction).trim()) {
    return res.status(400).json({ error: 'Please enter a blueprint instruction.' });
  }
  const aiResult = await aiParseBlueprint(instruction, units);
  if (aiResult) {
    return res.json(aiResult);
  }
  const blueprint = parseBlueprintFromText(instruction, units);
  return res.json({ blueprint, engine: 'rule-parser' });
});

// List saved papers
app.get('/api/papers', (_req, res) => {
  const db = readDb();
  res.json({ papers: db.papers });
});

// Generate a balanced paper (1, 2, or 3 sets: A, B, C) & save as draft
app.post('/api/papers/generate', async (req, res) => {
  const {
    subject,
    units,
    difficulty,
    totalMarks,
    templateId,
    collegeName,
    department = '',
    semester = '',
    paperCode = '',
    examDate = '',
    duration,
    sections,
    setCount = 1,
    teacherInstructions = '',
  } = req.body || {};

  if (!subject?.trim() || !Array.isArray(units) || units.length === 0) {
    return res.status(400).json({ error: 'Subject and at least one unit are required.' });
  }

  const db = readDb();
  const template = PAPER_TEMPLATES.find((t) => t.id === templateId) || PAPER_TEMPLATES[0];

  const normalizedSections = Array.isArray(sections)
    ? sections.map((s) => {
        const qCount = Math.max(1, Number(s.questionCount) || 1);
        const ansAny = Math.max(1, Number(s.answerAny) || qCount);
        return {
          ...s,
          questionCount: qCount,
          answerAny: ansAny,
          marksPerQuestion: Math.max(1, Number(s.marksPerQuestion) || 2),
        };
      })
    : [];

  for (const sec of normalizedSections) {
    if (sec.answerAny > sec.questionCount) {
      return res.status(400).json({
        error: `In Section ${sec.name}, "Answer Any" (${sec.answerAny}) cannot be greater than "Total Questions" (${sec.questionCount}).`,
      });
    }
  }

  const computedTotal =
    normalizedSections.length > 0
      ? normalizedSections.reduce(
          (sum, s) => sum + s.answerAny * s.marksPerQuestion,
          0
        )
      : Number(totalMarks) || 50;

  const sets = generatePaperSets({
    setCount,
    subject: subject.trim(),
    units,
    difficulty: difficulty || 'Mixed',
    totalMarks: computedTotal,
    templateId: template.id,
    questionBank: db.questionBank,
    sections: normalizedSections,
  });

  // Optionally upgrade synthetic questions via Gemini when GEMINI_API_KEY is set
  if (isGeminiConfigured()) {
    for (const setKey of Object.keys(sets)) {
      const list = sets[setKey];
      for (let i = 0; i < list.length; i += 1) {
        if (list[i].source === 'AI Generated') {
          const secMeta = normalizedSections.find((s) => s.name === list[i].section);
          const aiResult = await aiGenerateQuestion({
            subject: subject.trim(),
            unit: list[i].unit,
            marks: list[i].marks,
            difficulty: list[i].difficulty,
            questionType: secMeta?.questionType || 'Descriptive',
            bloomLevel: list[i].bloomLevel,
            teacherInstructions,
          });
          if (aiResult) {
            list[i].text = aiResult.text;
            if (aiResult.answerKey) list[i].answerKey = aiResult.answerKey;
            list[i].source = 'Gemini AI';
          }
        }
      }
    }
  }

  // Compute Set Comparison Report when multiple sets exist
  let setComparison = null;
  const setKeys = Object.keys(sets);
  if (setKeys.length > 1) {
    const setsA = new Set(sets.A.map((q) => q.text));
    const perSet = setKeys.map((k) => {
      const list = sets[k];
      const overlapWithA =
        k === 'A' ? list.length : list.filter((q) => setsA.has(q.text)).length;
      return {
        set: k,
        questionCount: list.length,
        totalMarks: computedTotal,
        uniqueUnits: new Set(list.map((q) => q.unit)).size,
        bloomLevels: new Set(list.map((q) => q.bloomLevel)).size,
        overlapWithSetA: k === 'A' ? 0 : Math.round((overlapWithA / Math.max(1, list.length)) * 100),
      };
    });
    setComparison = perSet;
  }

  const paper = {
    id: `paper-${Date.now()}`,
    subject: subject.trim(),
    units,
    difficulty: difficulty || 'Mixed',
    totalMarks: computedTotal,
    sections: normalizedSections,
    duration: duration || '2 hours',
    templateId: template.id,
    examTitle: template.examTitle,
    collegeName: collegeName?.trim() || template.defaultCollege,
    department: String(department).trim(),
    semester: String(semester).trim(),
    paperCode: String(paperCode).trim(),
    examDate: String(examDate).trim(),
    instructions: template.instructions,
    questions: sets.A,
    sets,
    setComparison,
    teacherInstructions: String(teacherInstructions).trim(),
    version: 1,
    versions: [
      {
        version: 1,
        note: 'Initial generation',
        savedAt: new Date().toISOString(),
        questions: sets.A,
      },
    ],
    status: 'draft',
    createdAt: new Date().toISOString(),
  };

  db.papers.unshift(paper);
  if (db.papers.length > 30) {
    db.papers = db.papers.slice(0, 30);
  }
  writeDb(db);

  return res.status(201).json({
    paper,
    aiMode: isGeminiConfigured() ? 'gemini-api' : 'hybrid-local',
  });
});

// Update draft paper (teacher edits / approvals / swaps) & record version snapshot
app.patch('/api/papers/:id', (req, res) => {
  const db = readDb();
  const idx = db.papers.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Paper not found.' });
  }

  const { questions, collegeName, setLabel = 'A', versionNote } = req.body || {};
  if (Array.isArray(questions)) {
    if (db.papers[idx].sets && db.papers[idx].sets[setLabel]) {
      db.papers[idx].sets[setLabel] = questions;
    }
    if (setLabel === 'A' || !db.papers[idx].sets) {
      db.papers[idx].questions = questions;
    }
    const nextVersion = (db.papers[idx].version || 1) + 1;
    db.papers[idx].version = nextVersion;
    const history = Array.isArray(db.papers[idx].versions) ? db.papers[idx].versions : [];
    history.unshift({
      version: nextVersion,
      note: versionNote || `Updated Set ${setLabel}`,
      savedAt: new Date().toISOString(),
      questions: JSON.parse(JSON.stringify(questions)),
    });
    db.papers[idx].versions = history.slice(0, 10);
  }
  if (typeof collegeName === 'string' && collegeName.trim()) {
    db.papers[idx].collegeName = collegeName.trim();
  }
  db.papers[idx].updatedAt = new Date().toISOString();
  writeDb(db);

  return res.json({ paper: db.papers[idx] });
});

// Restore a previous paper version
app.post('/api/papers/:id/restore', (req, res) => {
  const db = readDb();
  const paper = db.papers.find((p) => p.id === req.params.id);
  if (!paper) {
    return res.status(404).json({ error: 'Paper not found.' });
  }
  const { version } = req.body || {};
  const snapshot = (paper.versions || []).find((v) => v.version === Number(version));
  if (!snapshot) {
    return res.status(404).json({ error: 'Version not found.' });
  }
  const restoredQuestions = JSON.parse(JSON.stringify(snapshot.questions));
  paper.questions = restoredQuestions;
  if (paper.sets) paper.sets.A = restoredQuestions;
  const nextVersion = (paper.version || 1) + 1;
  paper.version = nextVersion;
  paper.versions.unshift({
    version: nextVersion,
    note: `Restored from v${snapshot.version}`,
    savedAt: new Date().toISOString(),
    questions: restoredQuestions,
  });
  paper.versions = paper.versions.slice(0, 10);
  writeDb(db);
  return res.json({ paper });
});

// Academic Analytics summary (100% real data from db.json)
app.get('/api/analytics', (_req, res) => {
  const db = readDb();
  const bank = db.questionBank;
  const papers = db.papers;

  const bySubject = {};
  const byDifficulty = { Easy: 0, Medium: 0, Hard: 0 };
  const byBloom = {};

  for (const q of bank) {
    bySubject[q.subject] = (bySubject[q.subject] || 0) + 1;
    if (byDifficulty[q.difficulty] !== undefined) byDifficulty[q.difficulty] += 1;
    const bloom = q.bloomLevel || inferBloomLevel(q.text, q.difficulty);
    byBloom[bloom] = (byBloom[bloom] || 0) + 1;
  }

  let totalPaperQuestions = 0;
  let approvedPaperQuestions = 0;
  for (const p of papers) {
    for (const q of p.questions || []) {
      totalPaperQuestions += 1;
      if (q.reviewed) approvedPaperQuestions += 1;
    }
  }

  res.json({
    totalQuestions: bank.length,
    freshQuestions: bank.filter((q) => !q.used).length,
    usedQuestions: bank.filter((q) => q.used).length,
    duplicatesBlocked: db.stats?.duplicatesBlocked || 0,
    totalPapers: papers.length,
    finalizedPapers: papers.filter((p) => p.status === 'finalized').length,
    approvalStats: {
      approved: approvedPaperQuestions,
      pending: Math.max(0, totalPaperQuestions - approvedPaperQuestions),
      total: totalPaperQuestions,
    },
    bySubject,
    byDifficulty,
    byBloom,
  });
});

// Swap a question (or its internal choice alternative) with a guaranteed different, non-repeating question
app.post('/api/papers/:id/swap', async (req, res) => {
  const db = readDb();
  const paper = db.papers.find((p) => p.id === req.params.id);
  if (!paper) {
    return res.status(404).json({ error: 'Paper not found.' });
  }

  const { questionId, seenTexts = [], isAlternative = false, setLabel = 'A' } = req.body || {};
  const targetList = (paper.sets && paper.sets[setLabel]) || paper.questions;
  const qIndex = targetList.findIndex((q) => q.id === questionId);
  if (qIndex === -1) {
    return res.status(404).json({ error: 'Question not found in paper.' });
  }

  const mainQ = targetList[qIndex];
  const target = isAlternative && mainQ.alternative ? mainQ.alternative : mainQ;
  const allPaperTexts = targetList.flatMap((q) =>
    q.alternative ? [q.text, q.alternative.text] : [q.text]
  );
  const allSeen = [
    ...new Set([...seenTexts, ...allPaperTexts, ...(paper.swappedHistory || [])]),
  ];

  let replacement = generateUniqueSwapQuestion({
    subject: paper.subject,
    targetQ: target,
    seenTexts: allSeen,
    questionBank: db.questionBank,
  });

  if (replacement.source.startsWith('AI Generated') && isGeminiConfigured()) {
    const aiResult = await aiGenerateQuestion({
      subject: paper.subject,
      unit: target.unit,
      marks: target.marks,
      difficulty: target.difficulty,
    });
    if (
      aiResult &&
      allSeen.every((t) => computeSimilarity(t, aiResult.text) < 0.55 && t !== aiResult.text)
    ) {
      replacement = {
        ...replacement,
        text: aiResult.text,
        source: 'Gemini AI (Swapped)',
      };
    }
  }

  paper.swappedHistory = [...new Set([...(paper.swappedHistory || []), target.text])];
  if (isAlternative && mainQ.alternative) {
    targetList[qIndex] = {
      ...mainQ,
      reviewed: false,
      alternative: { ...replacement, source: replacement.source.replace(' (Swapped)', ' (Choice)') },
    };
  } else {
    targetList[qIndex] = {
      ...replacement,
      alternative: mainQ.alternative,
    };
  }
  if (setLabel === 'A' || !paper.sets) {
    paper.questions = targetList;
  }
  writeDb(db);

  return res.json({
    paper,
    question: isAlternative ? targetList[qIndex].alternative : targetList[qIndex],
  });
});

// Rephrase a single question (or its internal choice alternative) on a paper
app.post('/api/papers/:id/rephrase', async (req, res) => {
  const db = readDb();
  const paper = db.papers.find((p) => p.id === req.params.id);
  if (!paper) {
    return res.status(404).json({ error: 'Paper not found.' });
  }

  const { questionId, isAlternative = false, setLabel = 'A' } = req.body || {};
  const targetList = (paper.sets && paper.sets[setLabel]) || paper.questions;
  const qIndex = targetList.findIndex((q) => q.id === questionId);
  if (qIndex === -1) {
    return res.status(404).json({ error: 'Question not found in paper.' });
  }

  const mainQ = targetList[qIndex];
  const target = isAlternative && mainQ.alternative ? mainQ.alternative : mainQ;
  const rephrased = await aiRephraseQuestion({
    text: target.text,
    marks: target.marks,
    difficulty: target.difficulty,
    subject: paper.subject,
    unit: target.unit,
  });

  if (isAlternative && mainQ.alternative) {
    targetList[qIndex] = {
      ...mainQ,
      reviewed: false,
      alternative: {
        ...mainQ.alternative,
        text: rephrased.text,
        bloomLevel: inferBloomLevel(rephrased.text, mainQ.alternative.difficulty),
        source: rephrased.engine === 'gemini-api' ? 'Gemini Rephrased' : 'AI Rephrased',
      },
    };
  } else {
    targetList[qIndex] = {
      ...mainQ,
      text: rephrased.text,
      bloomLevel: inferBloomLevel(rephrased.text, mainQ.difficulty),
      source: rephrased.engine === 'gemini-api' ? 'Gemini Rephrased' : 'AI Rephrased',
      reviewed: false,
    };
  }
  if (setLabel === 'A' || !paper.sets) {
    paper.questions = targetList;
  }
  writeDb(db);

  return res.json({ paper, question: targetList[qIndex] });
});

// Finalize paper & mark its bank questions (across all sets, including choice alternatives) as used
app.post('/api/papers/:id/finalize', (req, res) => {
  const db = readDb();
  const paper = db.papers.find((p) => p.id === req.params.id);
  if (!paper) {
    return res.status(404).json({ error: 'Paper not found.' });
  }

  const allQuestions = paper.sets
    ? Object.values(paper.sets).flat()
    : paper.questions;

  const usedIds = new Set(
    allQuestions.flatMap((q) => (q.alternative ? [q.id, q.alternative.id] : [q.id]))
  );
  db.questionBank = db.questionBank.map((q) =>
    usedIds.has(q.id) ? { ...q, used: true } : q
  );

  paper.status = 'finalized';
  paper.finalizedAt = new Date().toISOString();
  writeDb(db);

  return res.json({
    paper,
    questions: db.questionBank,
  });
});

// Serve built frontend in standalone production (not needed on Vercel static CDN)
if (!process.env.VERCEL && fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`PaperGen AI server running on http://localhost:${PORT}`);
  });
}

export default app;
