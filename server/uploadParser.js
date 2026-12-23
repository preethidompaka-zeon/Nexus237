import { createRequire } from 'node:module';
import mammoth from 'mammoth';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');

export async function extractTextFromUpload(file) {
  const ext = (file.originalname.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf' || file.mimetype === 'application/pdf') {
    const parsed = await pdfParse(file.buffer);
    return { ext, text: parsed.text || '' };
  }
  if (
    ext === 'docx' ||
    file.mimetype ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const parsed = await mammoth.extractRawText({ buffer: file.buffer });
    return { ext, text: parsed.value || '' };
  }
  return { ext, text: file.buffer.toString('utf-8') };
}

function cleanLine(line) {
  return line.replace(/\s+/g, ' ').trim();
}

export function parseSyllabusText(rawText, fallbackName = '') {
  const lines = rawText
    .split(/\r?\n/)
    .map(cleanLine)
    .filter(Boolean);

  let detectedSubject = '';
  const units = [];

  for (const line of lines) {
    const subjectMatch = line.match(/^(?:subject|course(?:\s+name)?|title)\s*[:\-–]\s*(.+)$/i);
    if (subjectMatch && !detectedSubject) {
      detectedSubject = subjectMatch[1].trim();
      continue;
    }

    const unitMatch = line.match(
      /^(?:unit|module|chapter|topic)\s*[-#:]?\s*\d*\s*[:\-–.]?\s*(.+)$/i
    );
    if (unitMatch) {
      const candidate = unitMatch[1].trim();
      if (candidate.length >= 3 && candidate.length <= 120) {
        units.push(candidate);
      }
      continue;
    }

    const numberedHeading = line.match(/^(?:\d+[\.\)]|[IVX]+[\.\)])\s+(.+)$/);
    if (numberedHeading) {
      const candidate = numberedHeading[1].trim();
      if (candidate.length >= 3 && candidate.length <= 100 && !candidate.endsWith('?')) {
        units.push(candidate);
      }
    }
  }

  // If no explicit unit headings were found, fall back to comma-separated or short lines
  if (units.length === 0) {
    for (const line of lines) {
      if (line.includes(',') && line.length < 220) {
        line
          .split(',')
          .map((p) => p.trim())
          .filter((p) => p.length >= 3 && p.length <= 90)
          .forEach((p) => units.push(p));
      } else if (line.length >= 4 && line.length <= 80 && !line.endsWith('?')) {
        units.push(line);
      }
      if (units.length >= 8) break;
    }
  }

  if (!detectedSubject && fallbackName) {
    detectedSubject = fallbackName
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim();
  }

  const uniqueUnits = [...new Set(units)].slice(0, 10);

  return {
    subject: detectedSubject,
    units: uniqueUnits,
    previewText: rawText.slice(0, 500),
    analysis: analyzeSyllabusIntelligence(rawText, uniqueUnits, detectedSubject),
  };
}

/**
 * Extracts structured per-unit intelligence: subtopics, CO mapping, weightage %, and Bloom focus.
 */
export function analyzeSyllabusIntelligence(rawText = '', unitsInput = [], subjectInput = '') {
  const units = (Array.isArray(unitsInput) ? unitsInput : [])
    .map((u) => String(u).trim())
    .filter(Boolean);

  if (units.length === 0 && rawText) {
    const lines = rawText
      .split(/\r?\n|,+/)
      .map((l) => l.trim())
      .filter((l) => l.length >= 3 && l.length <= 100);
    lines.slice(0, 8).forEach((l) => units.push(l));
  }

  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map(cleanLine)
    .filter(Boolean);

  const rawSubtopicMap = new Map();
  let currentUnit = null;

  for (const line of lines) {
    const matchedUnit = units.find((u) => line.toLowerCase().includes(u.toLowerCase()));
    if (matchedUnit) {
      currentUnit = matchedUnit;
      const afterColon = line.split(/[:\-–]/).slice(1).join(':').trim();
      if (afterColon && afterColon.toLowerCase() !== matchedUnit.toLowerCase()) {
        const parts = afterColon
          .split(/[,;•]+/)
          .map((p) => p.trim())
          .filter((p) => p.length >= 2);
        if (parts.length > 0) {
          rawSubtopicMap.set(matchedUnit, [
            ...(rawSubtopicMap.get(matchedUnit) || []),
            ...parts,
          ]);
        }
      }
      continue;
    }

    if (currentUnit && line.length >= 4 && line.length <= 120) {
      const parts = line
        .replace(/^[-*•\d.)]+\s*/, '')
        .split(/[,;]+/)
        .map((p) => p.trim())
        .filter((p) => p.length >= 2 && p.length <= 60);
      if (parts.length > 0) {
        rawSubtopicMap.set(currentUnit, [
          ...(rawSubtopicMap.get(currentUnit) || []),
          ...parts,
        ]);
      }
    }
  }

  const bloomCycle = ['Remember / Understand', 'Apply', 'Analyze', 'Evaluate / Create'];
  const baseWeight = units.length > 0 ? Math.floor(100 / units.length) : 100;
  const remainder = units.length > 0 ? 100 - baseWeight * units.length : 0;

  const unitDetails = units.map((unit, idx) => {
    const extracted = [...new Set(rawSubtopicMap.get(unit) || [])].slice(0, 5);
    const subtopics =
      extracted.length > 0
        ? extracted
        : unit
            .split(/&|and|\//i)
            .map((p) => p.trim())
            .filter(Boolean);
    return {
      unit,
      co: `CO${(idx % 6) + 1}`,
      weightagePct: baseWeight + (idx < remainder ? 1 : 0),
      suggestedBloom: bloomCycle[idx % bloomCycle.length],
      subtopics,
    };
  });

  return {
    subject: subjectInput || 'General',
    totalUnits: unitDetails.length,
    recommendedDifficulty: unitDetails.length >= 4 ? 'Mixed' : 'Medium',
    unitDetails,
  };
}

/**
 * Deterministic natural-language exam blueprint parser (fallback when Gemini key is absent).
 */
export function parseBlueprintFromText(instruction = '', existingUnits = []) {
  const text = String(instruction).trim();
  const marksMatch = text.match(/(\d{2,3})\s*[-\s]?marks?/i);
  const totalMarks = marksMatch ? Math.max(10, Math.min(200, Number(marksMatch[1]))) : 50;

  let difficulty = 'Medium';
  if (/\b(mixed|easy.*hard|easy.*moderate.*difficult)\b/i.test(text)) {
    difficulty = 'Mixed';
  } else if (/\b(hard|difficult|challenging)\b/i.test(text)) {
    difficulty = 'Hard';
  } else if (/\beasy\b/i.test(text)) {
    difficulty = 'Easy';
  }

  let subject = '';
  const subjMatch = text.match(
    /(?:for|mark|marks)\s+([A-Z][A-Za-z&\s]{2,40}?)\s+(?:paper|exam|covering|with)\b/i
  );
  if (subjMatch) {
    subject = subjMatch[1].trim();
  }

  // Build balanced sections summing to exact totalMarks
  const secAMarks = totalMarks >= 40 ? 2 : 1;
  const secACount = Math.min(10, Math.max(2, Math.floor((totalMarks * 0.2) / secAMarks)));
  const secATotal = secACount * secAMarks;
  const remaining = totalMarks - secATotal;

  let secBMarksEach = 10;
  if (remaining % 10 === 0) secBMarksEach = 10;
  else if (remaining % 8 === 0) secBMarksEach = 8;
  else if (remaining % 5 === 0) secBMarksEach = 5;
  else secBMarksEach = Math.max(2, Math.round(remaining / 4));

  const secBCount = Math.max(1, Math.floor(remaining / secBMarksEach));
  const leftover = remaining - secBCount * secBMarksEach;

  const sections = [
    {
      name: 'A',
      enabled: true,
      questionCount: secACount,
      answerAny: secACount,
      marksPerQuestion: secAMarks,
      questionType: /\bmcq\b/i.test(text) ? 'MCQ' : 'Short Answer',
      withChoice: false,
    },
    {
      name: 'B',
      enabled: true,
      questionCount: secBCount,
      answerAny: secBCount,
      marksPerQuestion: secBMarksEach,
      questionType: /\bnumerical\b/i.test(text) ? 'Numerical Problem' : 'Long Answer',
      withChoice: /\bchoice|or\b/i.test(text),
    },
  ];

  if (leftover > 0) {
    sections.push({
      name: 'C',
      enabled: true,
      questionCount: 1,
      answerAny: 1,
      marksPerQuestion: leftover,
      questionType: 'Case-Based',
      withChoice: false,
    });
  }

  return {
    subject,
    totalMarks,
    difficulty,
    units: existingUnits,
    sections,
  };
}

function parseMarksHint(line, defaultMarks) {
  const m = line.match(/[\[(](\d{1,2})\s*(?:m|marks?)[\])]/i);
  if (m) {
    const val = Number(m[1]);
    if (val >= 1 && val <= 20) return val;
  }
  return Number(defaultMarks) || 2;
}

function parseDifficultyHint(line, defaultDifficulty) {
  const m = line.match(/\b(easy|medium|hard)\b/i);
  if (m) {
    const word = m[1].toLowerCase();
    return word.charAt(0).toUpperCase() + word.slice(1);
  }
  return defaultDifficulty || 'Medium';
}

export function parseQuestionsFromUpload({
  ext,
  rawText,
  defaultSubject = 'General',
  defaultUnit = 'Unit 1',
  defaultMarks = 2,
  defaultDifficulty = 'Medium',
}) {
  if (ext === 'json') {
    const parsed = JSON.parse(rawText);
    const arr = Array.isArray(parsed) ? parsed : parsed.questions || [];
    return arr
      .filter((item) => item && typeof item.text === 'string' && item.text.trim())
      .map((item) => ({
        subject: (item.subject || defaultSubject).trim(),
        unit: (item.unit || defaultUnit).trim(),
        marks: Number(item.marks) || Number(defaultMarks) || 2,
        difficulty: item.difficulty || defaultDifficulty || 'Medium',
        text: item.text.trim(),
      }));
  }

  if (ext === 'csv') {
    const rows = rawText
      .split(/\r?\n/)
      .map((r) => r.trim())
      .filter(Boolean);
    const results = [];
    rows.forEach((row, idx) => {
      const cols = row.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      if (idx === 0 && cols.some((c) => /^question|text$/i.test(c))) {
        return; // skip CSV header
      }
      if (cols.length >= 5) {
        results.push({
          subject: cols[0] || defaultSubject,
          unit: cols[1] || defaultUnit,
          marks: Number(cols[2]) || Number(defaultMarks) || 2,
          difficulty: cols[3] || defaultDifficulty || 'Medium',
          text: cols.slice(4).join(', '),
        });
      } else if (cols.length >= 2) {
        results.push({
          subject: defaultSubject,
          unit: cols[0] || defaultUnit,
          marks: Number(defaultMarks) || 2,
          difficulty: defaultDifficulty || 'Medium',
          text: cols.slice(1).join(', '),
        });
      } else if (cols[0]) {
        results.push({
          subject: defaultSubject,
          unit: defaultUnit,
          marks: Number(defaultMarks) || 2,
          difficulty: defaultDifficulty || 'Medium',
          text: cols[0],
        });
      }
    });
    return results.filter((q) => q.text.length >= 6);
  }

  // .txt, .md, .pdf
  const lines = rawText
    .split(/\r?\n/)
    .map(cleanLine)
    .filter(Boolean);

  let currentUnit = defaultUnit;
  const questions = [];

  for (const line of lines) {
    const unitHeading = line.match(/^(?:unit|module|chapter)\s*\d*\s*[:\-–.]\s*(.+)$/i);
    if (unitHeading) {
      currentUnit = unitHeading[1].trim();
      continue;
    }

    const isQuestionLine =
      /^(?:q\.?\s*\d+|\d+[\.\)])\s+/i.test(line) || line.endsWith('?');
    if (!isQuestionLine && lines.length > 10) {
      continue;
    }

    const cleanedText = line
      .replace(/^(?:q\.?\s*\d+|\d+[\.\)]|[-*•])\s+/i, '')
      .replace(/[\[(]\d{1,2}\s*(?:m|marks?)[\])]/gi, '')
      .trim();

    if (cleanedText.length >= 8) {
      questions.push({
        subject: defaultSubject,
        unit: currentUnit,
        marks: parseMarksHint(line, defaultMarks),
        difficulty: parseDifficultyHint(line, defaultDifficulty),
        text: cleanedText,
      });
    }
  }

  return questions;
}
