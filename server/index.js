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
  generateUniqueSwapQuestion,
} from '../src/data/questionBank.js';
import { readDb, writeDb } from './storage.js';
import { aiGenerateQuestion, aiRephraseQuestion, isGeminiConfigured } from './ai.js';
import {
  extractTextFromUpload,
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
  const { subject, unit, marks, difficulty, text } = req.body || {};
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
    return res.status(409).json({
      error: `Too similar (${Math.round(highestSim * 100)}%) to an existing question: "${similarTo}"`,
    });
  }

  const newQuestion = {
    id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    subject: subject.trim(),
    unit: unit.trim(),
    marks: Number(marks) || 2,
    difficulty: difficulty || 'Medium',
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
      return res.json({
        mode: 'syllabus',
        fileName: req.file.originalname,
        subject: parsed.subject,
        units: parsed.units,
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
        used: false,
        createdAt: new Date().toISOString(),
      };
      db.questionBank.unshift(newQ);
      added.push(newQ);
    }

    if (added.length > 0) {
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

// List saved papers
app.get('/api/papers', (_req, res) => {
  const db = readDb();
  res.json({ papers: db.papers });
});

// Generate a balanced paper & save as draft
app.post('/api/papers/generate', async (req, res) => {
  const { subject, units, difficulty, totalMarks, templateId, collegeName, duration, sections } =
    req.body || {};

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

  const questions = generateBalancedPaper({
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
    for (let i = 0; i < questions.length; i += 1) {
      if (questions[i].source === 'AI Generated') {
        const aiResult = await aiGenerateQuestion({
          subject: subject.trim(),
          unit: questions[i].unit,
          marks: questions[i].marks,
          difficulty: questions[i].difficulty,
        });
        if (aiResult) {
          questions[i].text = aiResult.text;
          questions[i].source = 'Gemini AI';
        }
      }
    }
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
    instructions: template.instructions,
    questions,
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

// Update draft paper (teacher edits / approvals / swaps)
app.patch('/api/papers/:id', (req, res) => {
  const db = readDb();
  const idx = db.papers.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Paper not found.' });
  }

  const { questions, collegeName } = req.body || {};
  if (Array.isArray(questions)) {
    db.papers[idx].questions = questions;
  }
  if (typeof collegeName === 'string' && collegeName.trim()) {
    db.papers[idx].collegeName = collegeName.trim();
  }
  db.papers[idx].updatedAt = new Date().toISOString();
  writeDb(db);

  return res.json({ paper: db.papers[idx] });
});

// Swap a question (or its internal choice alternative) with a guaranteed different, non-repeating question
app.post('/api/papers/:id/swap', async (req, res) => {
  const db = readDb();
  const paper = db.papers.find((p) => p.id === req.params.id);
  if (!paper) {
    return res.status(404).json({ error: 'Paper not found.' });
  }

  const { questionId, seenTexts = [], isAlternative = false } = req.body || {};
  const qIndex = paper.questions.findIndex((q) => q.id === questionId);
  if (qIndex === -1) {
    return res.status(404).json({ error: 'Question not found in paper.' });
  }

  const mainQ = paper.questions[qIndex];
  const target = isAlternative && mainQ.alternative ? mainQ.alternative : mainQ;
  const allPaperTexts = paper.questions.flatMap((q) =>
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
    paper.questions[qIndex] = {
      ...mainQ,
      reviewed: false,
      alternative: { ...replacement, source: replacement.source.replace(' (Swapped)', ' (Choice)') },
    };
  } else {
    paper.questions[qIndex] = {
      ...replacement,
      alternative: mainQ.alternative,
    };
  }
  writeDb(db);

  return res.json({
    paper,
    question: isAlternative ? paper.questions[qIndex].alternative : paper.questions[qIndex],
  });
});

// Rephrase a single question (or its internal choice alternative) on a paper
app.post('/api/papers/:id/rephrase', async (req, res) => {
  const db = readDb();
  const paper = db.papers.find((p) => p.id === req.params.id);
  if (!paper) {
    return res.status(404).json({ error: 'Paper not found.' });
  }

  const { questionId, isAlternative = false } = req.body || {};
  const qIndex = paper.questions.findIndex((q) => q.id === questionId);
  if (qIndex === -1) {
    return res.status(404).json({ error: 'Question not found in paper.' });
  }

  const mainQ = paper.questions[qIndex];
  const target = isAlternative && mainQ.alternative ? mainQ.alternative : mainQ;
  const rephrased = await aiRephraseQuestion({
    text: target.text,
    marks: target.marks,
    difficulty: target.difficulty,
    subject: paper.subject,
    unit: target.unit,
  });

  if (isAlternative && mainQ.alternative) {
    paper.questions[qIndex] = {
      ...mainQ,
      reviewed: false,
      alternative: {
        ...mainQ.alternative,
        text: rephrased.text,
        source: rephrased.engine === 'gemini-api' ? 'Gemini Rephrased' : 'AI Rephrased',
      },
    };
  } else {
    paper.questions[qIndex] = {
      ...mainQ,
      text: rephrased.text,
      source: rephrased.engine === 'gemini-api' ? 'Gemini Rephrased' : 'AI Rephrased',
      reviewed: false,
    };
  }
  writeDb(db);

  return res.json({ paper, question: paper.questions[qIndex] });
});

// Finalize paper & mark its bank questions (including choice alternatives) as used
app.post('/api/papers/:id/finalize', (req, res) => {
  const db = readDb();
  const paper = db.papers.find((p) => p.id === req.params.id);
  if (!paper) {
    return res.status(404).json({ error: 'Paper not found.' });
  }

  const usedIds = new Set(
    paper.questions.flatMap((q) => (q.alternative ? [q.id, q.alternative.id] : [q.id]))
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

// Serve built frontend in production
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`PaperGen AI server running on http://localhost:${PORT}`);
});
