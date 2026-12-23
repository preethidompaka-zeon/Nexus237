export const BLOOM_LEVELS = [
  'Remember',
  'Understand',
  'Apply',
  'Analyze',
  'Evaluate',
  'Create',
];

export const QUESTION_TYPES = [
  'Short Answer',
  'Long Answer',
  'MCQ',
  'Numerical Problem',
  'Programming',
  'Case-Based',
];

const BLOOM_VERB_MAP = {
  Remember: ['define', 'state', 'list', 'name', 'identify', 'recall', 'what is', 'mention'],
  Understand: ['explain', 'describe', 'summarize', 'classify', 'illustrate', 'discuss', 'interpret'],
  Apply: ['solve', 'calculate', 'find', 'demonstrate', 'compute', 'use', 'construct', 'convert', 'trace'],
  Analyze: ['analyze', 'compare', 'contrast', 'differentiate', 'distinguish', 'examine', 'diagnose'],
  Evaluate: ['evaluate', 'justify', 'assess', 'verify', 'prove', 'critically', 'judge'],
  Create: ['design', 'formulate', 'architect', 'develop', 'propose', 'create', 'devise'],
};

/**
 * Infers Bloom's Taxonomy cognitive level from question text and difficulty.
 */
export function inferBloomLevel(text = '', difficulty = 'Medium') {
  const lower = String(text).toLowerCase();
  for (const level of ['Create', 'Evaluate', 'Analyze', 'Apply', 'Understand', 'Remember']) {
    if (BLOOM_VERB_MAP[level].some((verb) => lower.includes(verb))) {
      return level;
    }
  }
  if (difficulty === 'Easy') return 'Remember';
  if (difficulty === 'Hard') return 'Analyze';
  return 'Understand';
}

export const PAPER_TEMPLATES = [
  {
    id: 'university-standard',
    name: 'University Semester Format',
    subtitle: 'Section A (Short - 2M) + Section B (Long - 10M/8M)',
    instructions: [
      'Answer ALL questions from Section A.',
      'Answer ALL questions from Section B with internal choice where applicable.',
      'Figures to the right indicate full marks.',
    ],
    defaultCollege: 'RAGHU INSTITUTE OF TECHNOLOGY',
    examTitle: 'END SEMESTER EXAMINATION',
  },
  {
    id: 'mid-term',
    name: 'Mid-Term Assessment Format',
    subtitle: 'Section A (Short - 2M) + Section B (Medium - 6M/5M)',
    instructions: [
      'All questions are compulsory.',
      'Draw neat diagrams wherever necessary.',
    ],
    defaultCollege: 'RAGHU ENGINEERING COLLEGE',
    examTitle: 'MID-TERM EXAMINATION',
  },
  {
    id: 'unit-test',
    name: 'Quick Unit Test Format',
    subtitle: 'Balanced 2M & 5M questions across all units',
    instructions: [
      'Attempt all questions.',
      'Keep answers concise and to the point.',
    ],
    defaultCollege: 'DEPARTMENT INTERNAL ASSESSMENT',
    examTitle: 'UNIT ASSESSMENT TEST',
  },
];

export const INITIAL_QUESTION_BANK = [
  // Engineering Mathematics
  {
    id: 'em-1',
    subject: 'Engineering Mathematics',
    unit: 'Matrices & Linear Algebra',
    marks: 2,
    difficulty: 'Easy',
    text: 'Define the rank of a matrix and find the rank of the 2x2 identity matrix.',
    used: false,
  },
  {
    id: 'em-2',
    subject: 'Engineering Mathematics',
    unit: 'Matrices & Linear Algebra',
    marks: 2,
    difficulty: 'Medium',
    text: 'State the Cayley-Hamilton theorem for a square matrix.',
    used: false,
  },
  {
    id: 'em-3',
    subject: 'Engineering Mathematics',
    unit: 'Matrices & Linear Algebra',
    marks: 10,
    difficulty: 'Medium',
    text: 'Find the eigenvalues and corresponding eigenvectors of the matrix A = [[2, 1], [1, 2]] and verify Cayley-Hamilton theorem.',
    used: false,
  },
  {
    id: 'em-4',
    subject: 'Engineering Mathematics',
    unit: 'Differential Calculus',
    marks: 2,
    difficulty: 'Easy',
    text: 'State Rolle’s theorem and give its geometric interpretation.',
    used: false,
  },
  {
    id: 'em-5',
    subject: 'Engineering Mathematics',
    unit: 'Differential Calculus',
    marks: 5,
    difficulty: 'Medium',
    text: 'Expand f(x) = e^x cos(x) using Maclaurin’s series up to the term containing x^4.',
    used: false,
  },
  {
    id: 'em-6',
    subject: 'Engineering Mathematics',
    unit: 'Differential Calculus',
    marks: 10,
    difficulty: 'Hard',
    text: 'Find the maxima and minima of f(x, y) = x^3 + y^3 - 3axy using partial derivatives.',
    used: false,
  },
  {
    id: 'em-7',
    subject: 'Engineering Mathematics',
    unit: 'Vector Calculus',
    marks: 2,
    difficulty: 'Easy',
    text: 'Define divergence and curl of a vector point function.',
    used: false,
  },
  {
    id: 'em-8',
    subject: 'Engineering Mathematics',
    unit: 'Vector Calculus',
    marks: 8,
    difficulty: 'Medium',
    text: 'State and verify Green’s theorem in the plane for ∮[(xy + y^2)dx + x^2 dy] around the region bounded by y = x and y = x^2.',
    used: false,
  },
  {
    id: 'em-9',
    subject: 'Engineering Mathematics',
    unit: 'Laplace Transforms',
    marks: 2,
    difficulty: 'Easy',
    text: 'Find the Laplace transform of f(t) = t^2 e^(-3t).',
    used: false,
  },
  {
    id: 'em-10',
    subject: 'Engineering Mathematics',
    unit: 'Laplace Transforms',
    marks: 10,
    difficulty: 'Hard',
    text: 'Solve the differential equation y\'\' + 4y\' + 3y = e^(-t) with y(0) = 1 and y\'(0) = 1 using Laplace transforms.',
    used: false,
  },

  // Data Structures
  {
    id: 'ds-1',
    subject: 'Data Structures',
    unit: 'Arrays & Linked Lists',
    marks: 2,
    difficulty: 'Easy',
    text: 'Compare singly linked lists and arrays in terms of memory allocation and insertion time complexity.',
    used: false,
  },
  {
    id: 'ds-2',
    subject: 'Data Structures',
    unit: 'Arrays & Linked Lists',
    marks: 8,
    difficulty: 'Medium',
    text: 'Write an algorithm to reverse a singly linked list iteratively and analyze its time and space complexity.',
    used: false,
  },
  {
    id: 'ds-3',
    subject: 'Data Structures',
    unit: 'Stacks & Queues',
    marks: 2,
    difficulty: 'Easy',
    text: 'List two real-world applications of a stack data structure.',
    used: false,
  },
  {
    id: 'ds-4',
    subject: 'Data Structures',
    unit: 'Stacks & Queues',
    marks: 10,
    difficulty: 'Medium',
    text: 'Convert the infix expression (A + B) * (C - D) / E into postfix notation using a stack and show each step.',
    used: false,
  },
  {
    id: 'ds-5',
    subject: 'Data Structures',
    unit: 'Trees & Graphs',
    marks: 2,
    difficulty: 'Medium',
    text: 'Differentiate between BFS and DFS graph traversal algorithms.',
    used: false,
  },
  {
    id: 'ds-6',
    subject: 'Data Structures',
    unit: 'Trees & Graphs',
    marks: 10,
    difficulty: 'Hard',
    text: 'Construct an AVL tree by inserting the keys 30, 20, 40, 10, 25, 50, 5 and explain each rotation performed.',
    used: false,
  },
  {
    id: 'ds-7',
    subject: 'Data Structures',
    unit: 'Sorting & Searching',
    marks: 5,
    difficulty: 'Medium',
    text: 'Trace Merge Sort on the array [38, 27, 43, 3, 9, 82, 10] and state its worst-case time complexity.',
    used: false,
  },
];

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'for', 'with', 'on', 'is', 'are', 'by', 'using', 'its', 'that', 'this',
]);

function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

/**
 * Returns Jaccard similarity between 0 and 1 for two question strings.
 */
export function computeSimilarity(textA, textB) {
  const setA = new Set(tokenize(textA));
  const setB = new Set(tokenize(textB));
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = new Set([...setA, ...setB]).size;
  return intersection / union;
}

/**
 * Hybrid AI-style rephrasing helper: keeps core meaning while varying phrasing across multiple clicks.
 */
export function rephraseQuestionText(text, marks, difficulty) {
  const trimmed = text.trim();
  const styles = {
    Easy: [
      { prefix: 'Briefly explain: ', suffix: '' },
      { prefix: 'Define and illustrate: ', suffix: '' },
      { prefix: 'State clearly: ', suffix: '' },
      { prefix: 'In simple terms, describe ', suffix: '.' },
      { prefix: 'Write short notes on: ', suffix: '' },
      { prefix: 'What do you understand by ', suffix: '?' },
    ],
    Medium: [
      { prefix: 'Explain in detail: ', suffix: '' },
      { prefix: 'Analyze and describe: ', suffix: '' },
      { prefix: 'Discuss with a suitable example: ', suffix: '' },
      { prefix: 'Elaborate on the working of ', suffix: '.' },
      { prefix: 'Examine the key aspects of ', suffix: '.' },
      { prefix: 'Illustrate with clear reasoning: ', suffix: '' },
    ],
    Hard: [
      { prefix: 'Critically evaluate and solve: ', suffix: '' },
      { prefix: 'Derive and justify: ', suffix: '' },
      { prefix: 'Design a complete solution for: ', suffix: '' },
      { prefix: 'Prove and analyze the constraints of ', suffix: '.' },
      { prefix: 'Assess the trade-offs and edge cases in ', suffix: '.' },
      { prefix: 'Formulate an advanced approach for: ', suffix: '' },
    ],
  };

  const pool = styles[difficulty] || styles.Medium;

  // Strip any previously added prefix/suffix or trailing (XM) tag
  let cleaned = trimmed.replace(/\s*\(\d+\s*M\)\s*$/i, '').trim();
  let currentIndex = -1;

  for (let i = 0; i < pool.length; i += 1) {
    const { prefix, suffix } = pool[i];
    if (cleaned.startsWith(prefix)) {
      currentIndex = i;
      cleaned = cleaned.slice(prefix.length).trim();
      if (suffix && cleaned.endsWith(suffix)) {
        cleaned = cleaned.slice(0, -suffix.length).trim();
      }
      break;
    }
  }

  cleaned = cleaned.replace(/[.?!]+$/, '').trim();
  const nextStyle = pool[(currentIndex + 1) % pool.length];
  const body = `${cleaned.charAt(0).toLowerCase()}${cleaned.slice(1)}`;
  const ending = nextStyle.suffix || '.';
  return `${nextStyle.prefix}${body}${ending}`;
}

function buildSyntheticQuestion(
  subject,
  unit,
  marks,
  difficulty,
  index,
  excludedTexts = [],
  questionType = 'Short Answer'
) {
  if (questionType === 'MCQ') {
    const mcqVariants = [
      `Which of the following best describes ${unit} in ${subject}? (A) Core principle (B) Boundary case (C) Linear model (D) None of these`,
      `In ${subject}, ${unit} is primarily used to solve which type of problem? (A) Optimization (B) Classification (C) Transformation (D) Verification`,
      `Identify the correct property of ${unit} (${subject}): (A) Always invariant (B) Context-dependent (C) Undefined (D) Constant`,
    ];
    const picked =
      mcqVariants.find((v) => !excludedTexts.includes(v)) ||
      `${mcqVariants[index % mcqVariants.length]} [Q${index + 1}]`;
    return {
      id: `ai-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
      subject,
      unit,
      marks,
      difficulty,
      questionType: 'MCQ',
      bloomLevel: inferBloomLevel(picked, difficulty),
      text: picked,
      used: false,
      source: 'AI Generated',
    };
  }

  if (questionType === 'Programming') {
    const codeText = `Write a clean program or algorithm implementing ${unit} in ${subject}, and analyze its time and space complexity. [Set ${index + 1}]`;
    return {
      id: `ai-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
      subject,
      unit,
      marks,
      difficulty,
      questionType: 'Programming',
      bloomLevel: 'Create',
      text: codeText,
      used: false,
      source: 'AI Generated',
    };
  }

  if (questionType === 'Numerical Problem') {
    const numText = `Solve a numerical problem demonstrating ${unit} in ${subject} showing all intermediate calculation steps. [Case ${index + 1}]`;
    return {
      id: `ai-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
      subject,
      unit,
      marks,
      difficulty,
      questionType: 'Numerical Problem',
      bloomLevel: 'Apply',
      text: numText,
      used: false,
      source: 'AI Generated',
    };
  }

  if (questionType === 'Case-Based') {
    const caseText = `Case Study: A system relies on ${unit} in ${subject}. Analyze the scenario, identify potential bottlenecks, and propose an effective solution. [Case ${index + 1}]`;
    return {
      id: `ai-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
      subject,
      unit,
      marks,
      difficulty,
      questionType: 'Case-Based',
      bloomLevel: 'Analyze',
      text: caseText,
      used: false,
      source: 'AI Generated',
    };
  }
  const bank = {
    2: {
      Easy: [
        `Define the fundamental concept of ${unit} in ${subject} with one example.`,
        `State two key properties or rules of ${unit} in ${subject}.`,
        `List the primary components involved in ${unit} (${subject}).`,
        `What is the main purpose of ${unit} in ${subject}? Give a brief example.`,
        `Write the standard formula or syntax associated with ${unit} in ${subject}.`,
      ],
      Medium: [
        `Differentiate between two key techniques used in ${unit} (${subject}).`,
        `Explain briefly how ${unit} impacts overall performance in ${subject}.`,
        `Identify the conditions required for ${unit} to work effectively in ${subject}.`,
        `Give a real-world use case where ${unit} from ${subject} is applied.`,
        `Summarize the relationship between ${unit} and core ${subject} principles.`,
      ],
      Hard: [
        `Identify a common edge case or limitation in ${unit} and state how to handle it.`,
        `Why can ${unit} fail under boundary conditions in ${subject}? Explain briefly.`,
        `Contrast the worst-case and average-case behavior of ${unit} in ${subject}.`,
        `What trade-off arises when optimizing ${unit} in ${subject}?`,
        `Diagnose a typical pitfall encountered when applying ${unit} (${subject}).`,
      ],
    },
    5: {
      Easy: [
        `Explain the core workflow of ${unit} in ${subject} with a neat diagram.`,
        `Describe the step-by-step procedure of ${unit} in ${subject}.`,
        `Outline the major advantages and limitations of ${unit} in ${subject}.`,
        `Illustrate the basic structure of ${unit} with a labeled example.`,
      ],
      Medium: [
        `Illustrate how ${unit} is applied to solve a practical problem in ${subject}.`,
        `Compare two standard approaches in ${unit} (${subject}) with a comparison table.`,
        `Demonstrate ${unit} using a step-by-step worked numerical or conceptual example.`,
        `Explain how ${unit} integrates with other modules in ${subject}.`,
      ],
      Hard: [
        `Compare the efficiency and trade-offs of approaches used in ${unit}.`,
        `Analyze a challenging scenario in ${unit} and propose an optimized solution.`,
        `Prove or justify a key theorem/property underlying ${unit} in ${subject}.`,
        `Evaluate how constraints affect the design of ${unit} in ${subject}.`,
      ],
    },
    8: {
      Easy: [
        `Describe the architecture and major components of ${unit} in ${subject}.`,
        `Explain the classification, properties, and applications of ${unit} in ${subject}.`,
        `Discuss the foundational principles of ${unit} with clear examples.`,
        `Present a structured overview of ${unit} and its role in ${subject}.`,
      ],
      Medium: [
        `Explain ${unit} step by step with a worked example relevant to ${subject}.`,
        `Compare and contrast the primary methods used in ${unit} with examples.`,
        `Formulate and solve a representative problem based on ${unit} in ${subject}.`,
        `Discuss the implementation challenges and solutions for ${unit} in ${subject}.`,
      ],
      Hard: [
        `Analyze a complex scenario in ${unit} and justify your chosen methodology.`,
        `Derive the governing equations or rules for ${unit} and test them on an example.`,
        `Critically evaluate two competing techniques in ${unit} under strict constraints.`,
        `Design a robust strategy for handling edge cases in ${unit} (${subject}).`,
      ],
    },
    10: {
      Easy: [
        `Discuss the principles, advantages, and applications of ${unit} in ${subject}.`,
        `Explain ${unit} comprehensively with neat diagrams and real-world examples.`,
        `Describe the complete lifecycle and key concepts of ${unit} in ${subject}.`,
        `Detail the standard methods and best practices in ${unit} (${subject}).`,
      ],
      Medium: [
        `Derive or demonstrate the key procedure in ${unit} with a complete example.`,
        `Solve a multi-step problem in ${unit} and interpret the final result.`,
        `Compare three techniques in ${unit} across accuracy, complexity, and use cases.`,
        `Design a structured workflow using ${unit} to solve a ${subject} case study.`,
      ],
      Hard: [
        `Design and evaluate an end-to-end solution involving ${unit} for ${subject}.`,
        `Formulate, prove, and apply the advanced concepts of ${unit} to a novel problem.`,
        `Critically assess the scalability and limitations of ${unit} with a worked proof.`,
        `Architect a fault-tolerant approach for ${unit} in ${subject} and justify every choice.`,
      ],
    },
  };

  const bucket = bank[marks] || bank[5];
  const options = bucket[difficulty] || bucket.Medium;

  // Pick the first option not already excluded/similar
  const freshOption = options.find((opt) =>
    excludedTexts.every((t) => computeSimilarity(t, opt) < 0.55 && t !== opt)
  );

  const baseText =
    freshOption ||
    `${options[index % options.length]} [Set ${Math.floor(index / options.length) + 1}]`;

  return {
    id: `ai-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    subject,
    unit,
    marks,
    difficulty,
    questionType,
    bloomLevel: inferBloomLevel(baseText, difficulty),
    text: baseText,
    used: false,
    source: 'AI Generated',
  };
}

/**
 * Computes mark slots summing exactly to totalMarks while respecting template style.
 */
function buildMarkSlots(totalMarks, unitCount, templateId) {
  const target = Number(totalMarks);
  const slots = [];

  if (templateId === 'unit-test') {
    let remaining = target;
    while (remaining >= 5) {
      if (remaining % 5 === 0 || remaining >= 7) {
        slots.push(5);
        remaining -= 5;
      } else {
        slots.push(2);
        remaining -= 2;
      }
    }
    while (remaining >= 2) {
      slots.push(2);
      remaining -= 2;
    }
    if (remaining === 1 && slots.length > 0) {
      slots[slots.length - 1] += 1;
    }
    return slots;
  }

  // Standard or Mid-Term: Section A (2M short questions) + Section B (long questions)
  const shortCount = Math.max(unitCount, Math.min(5, Math.floor(target * 0.2 / 2) || 2));
  let shortTotal = shortCount * 2;
  if (shortTotal >= target) {
    shortTotal = Math.floor(target / 2);
  }
  const actualShortCount = Math.floor(shortTotal / 2);
  for (let i = 0; i < actualShortCount; i += 1) {
    slots.push(2);
  }

  let remaining = target - actualShortCount * 2;
  const longSize = templateId === 'mid-term' ? 6 : 10;

  while (remaining > 0) {
    if (remaining >= longSize && remaining - longSize !== 1 && remaining - longSize !== 3) {
      slots.push(longSize);
      remaining -= longSize;
    } else if (remaining >= 8 && remaining - 8 !== 1) {
      slots.push(8);
      remaining -= 8;
    } else if (remaining >= 5 && remaining - 5 !== 1) {
      slots.push(5);
      remaining -= 5;
    } else if (remaining >= 4) {
      slots.push(4);
      remaining -= 4;
    } else if (remaining >= 2) {
      slots.push(2);
      remaining -= 2;
    } else {
      slots[slots.length - 1] += remaining;
      remaining = 0;
    }
  }

  return slots;
}

function isSameSubject(bankSubject, inputSubject) {
  const a = String(bankSubject || '').trim().toLowerCase();
  const b = String(inputSubject || '').trim().toLowerCase();
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length < 3 || b.length < 3) return false;
  return a.includes(b) || b.includes(a);
}

/**
 * Generates a balanced question paper:
 * 1. Filters out used questions & checks similarity (< 0.55)
 * 2. Guarantees every unit appears at least once
 * 3. Ensures total marks match exactly
 */
export function generateBalancedPaper({
  subject,
  units,
  difficulty,
  totalMarks,
  templateId,
  questionBank,
  sections,
}) {
  const cleanUnits = units.length > 0 ? units : ['Unit 1: Core Concepts'];

  let slotAssignments = [];
  if (Array.isArray(sections) && sections.length > 0) {
    let unitCursor = 0;
    sections.forEach((sec) => {
      const count = Math.max(1, Number(sec.questionCount) || 1);
      const marksEach = Math.max(1, Number(sec.marksPerQuestion) || 2);
      const withChoice = Boolean(sec.withChoice);
      const questionType = sec.questionType || (marksEach <= 2 ? 'Short Answer' : 'Long Answer');
      for (let i = 0; i < count; i += 1) {
        slotAssignments.push({
          marks: marksEach,
          unit: cleanUnits[unitCursor % cleanUnits.length],
          section: sec.name,
          withChoice,
          questionType,
        });
        unitCursor += 1;
      }
    });
  } else {
    const markSlots = buildMarkSlots(totalMarks, cleanUnits.length, templateId);
    slotAssignments = markSlots.map((marks, idx) => ({
      marks,
      unit: cleanUnits[idx % cleanUnits.length],
      section: marks <= 2 ? 'A' : 'B',
    }));
  }

  const selected = [];
  const chosenTexts = [];

  slotAssignments.forEach((slot, idx) => {
    const targetDifficulty =
      difficulty === 'Mixed'
        ? ['Easy', 'Medium', 'Hard'][idx % 3]
        : difficulty;

    // Try finding an unused matching question in the bank
    const candidates = questionBank.filter((q) => {
      if (q.used) return false;
      const subjectMatch = isSameSubject(q.subject, subject);
      const unitMatch =
        q.unit.toLowerCase().includes(slot.unit.toLowerCase()) ||
        slot.unit.toLowerCase().includes(q.unit.toLowerCase());
      const marksMatch = q.marks === slot.marks;
      const diffMatch = q.difficulty === targetDifficulty;
      const notSimilar = chosenTexts.every((t) => computeSimilarity(t, q.text) < 0.55);
      return subjectMatch && unitMatch && marksMatch && diffMatch && notSimilar;
    });

    // Relax difficulty/marks slightly if exact match unavailable in bank
    const relaxedCandidates =
      candidates.length > 0
        ? candidates
        : questionBank.filter((q) => {
            if (q.used) return false;
            const subjectMatch = isSameSubject(q.subject, subject);
            const unitMatch =
              q.unit.toLowerCase().includes(slot.unit.toLowerCase()) ||
              slot.unit.toLowerCase().includes(q.unit.toLowerCase());
            const notSimilar = chosenTexts.every((t) => computeSimilarity(t, q.text) < 0.55);
            return subjectMatch && unitMatch && notSimilar && Math.abs(q.marks - slot.marks) <= 2;
          });

    let picked;
    if (relaxedCandidates.length > 0) {
      const randomIndex = Math.floor(Math.random() * relaxedCandidates.length);
      const bankItem = relaxedCandidates[randomIndex];
      picked = {
        ...bankItem,
        marks: slot.marks,
        unit: slot.unit,
        section: slot.section,
        bloomLevel: bankItem.bloomLevel || inferBloomLevel(bankItem.text, bankItem.difficulty),
        co: `CO${(cleanUnits.findIndex((u) => u.toLowerCase() === slot.unit.toLowerCase()) % 6) + 1 || 1}`,
        source: 'Question Bank',
        reviewed: false,
      };
    } else {
      const synthetic = buildSyntheticQuestion(
        subject,
        slot.unit,
        slot.marks,
        targetDifficulty,
        idx,
        chosenTexts,
        slot.questionType
      );
      picked = {
        ...synthetic,
        section: slot.section,
        co: `CO${(cleanUnits.findIndex((u) => u.toLowerCase() === slot.unit.toLowerCase()) % 6) + 1 || 1}`,
        reviewed: false,
      };
    }

    chosenTexts.push(picked.text);

    if (slot.withChoice) {
      const alt = generateUniqueSwapQuestion({
        subject,
        targetQ: picked,
        seenTexts: chosenTexts,
        questionBank,
      });
      alt.source = alt.source.replace(' (Swapped)', ' (Choice)');
      chosenTexts.push(alt.text);
      picked.alternative = alt;
    }

    selected.push(picked);
  });

  // Sort Section A first, then Section B
  selected.sort((a, b) => a.section.localeCompare(b.section));

  return selected;
}

/**
 * Picks a brand-new, non-repeating replacement question for swap.
 * Excludes all questions currently in the paper AND any previously swapped-out questions.
 */
export function generateUniqueSwapQuestion({
  subject,
  targetQ,
  seenTexts = [],
  questionBank = [],
}) {
  const excluded = [...new Set([...seenTexts, targetQ.text])];

  const bankCandidates = questionBank.filter(
    (q) =>
      !q.used &&
      q.id !== targetQ.id &&
      !excluded.includes(q.text) &&
      isSameSubject(q.subject, subject) &&
      (q.unit.toLowerCase().includes(targetQ.unit.toLowerCase()) ||
        targetQ.unit.toLowerCase().includes(q.unit.toLowerCase())) &&
      excluded.every((t) => computeSimilarity(t, q.text) < 0.55)
  );

  if (bankCandidates.length > 0) {
    const picked = bankCandidates[Math.floor(Math.random() * bankCandidates.length)];
    return {
      ...picked,
      marks: targetQ.marks,
      unit: targetQ.unit,
      section: targetQ.section,
      bloomLevel: picked.bloomLevel || inferBloomLevel(picked.text, picked.difficulty),
      co: targetQ.co || 'CO1',
      source: 'Question Bank (Swapped)',
      reviewed: false,
    };
  }

  const synthetic = buildSyntheticQuestion(
    subject,
    targetQ.unit,
    targetQ.marks,
    targetQ.difficulty,
    excluded.length,
    excluded
  );

  return {
    ...synthetic,
    section: targetQ.section,
    co: targetQ.co || 'CO1',
    source: 'AI Generated (Swapped)',
    reviewed: false,
  };
}

/**
 * Generates a concise teacher answer key / marking rubric hint for a question.
 */
export function buildAnswerKeyHint(q) {
  if (q.answerKey) return q.answerKey;
  const bloom = q.bloomLevel || inferBloomLevel(q.text, q.difficulty);
  if (q.marks <= 2) {
    return `Key points: Accurate definition/statement of ${q.unit} (${q.marks}M for core concept & 1 example).`;
  }
  if (q.marks <= 5) {
    return `Rubric (${q.marks}M): Core explanation (${Math.ceil(q.marks * 0.4)}M), ${bloom.toLowerCase()} illustration/steps (${Math.floor(q.marks * 0.6)}M).`;
  }
  return `Rubric (${q.marks}M): Principles/derivation (4M), worked example/diagram (${Math.max(2, q.marks - 6)}M), conclusion/analysis (2M).`;
}

/**
 * Audits a single question and returns { score, status, issues }.
 * Status is 'Passed', 'Needs Review', or 'Failed'.
 */
export function auditQuestionQuality(q) {
  const issues = [];
  let score = 100;
  const text = String(q.text || '').trim();
  const bloom = q.bloomLevel || inferBloomLevel(text, q.difficulty);

  if (text.length < 18) {
    issues.push('Question text is too short.');
    score -= 35;
  }
  if (!/[.?)]$/.test(text)) {
    issues.push('Missing ending punctuation.');
    score -= 10;
  }
  if (/\b(etc\.?|stuff|things|something)\b/i.test(text)) {
    issues.push('Ambiguous wording detected.');
    score -= 15;
  }
  if (Number(q.marks) >= 8 && bloom === 'Remember') {
    issues.push(`High-mark (${q.marks}M) question uses low-order "Remember" verb.`);
    score -= 20;
  }
  if (Number(q.marks) <= 2 && (bloom === 'Create' || bloom === 'Evaluate')) {
    issues.push(`Low-mark (${q.marks}M) question asks for "${bloom}" — consider 5M+.`);
    score -= 15;
  }

  const finalScore = Math.max(0, score);
  let status = 'Passed';
  if (finalScore < 65) status = 'Failed';
  else if (issues.length > 0 || finalScore < 90) status = 'Needs Review';

  return { score: finalScore, status, issues };
}

/**
 * Audits the entire paper for quality score, similarity, and action items.
 */
export function auditPaperQuality(questions = []) {
  if (questions.length === 0) return { score: 100, warnings: [] };
  const qAudits = questions.map((q) => auditQuestionQuality(q));
  const avgScore = Math.round(
    qAudits.reduce((sum, a) => sum + a.score, 0) / qAudits.length
  );
  const warnings = qAudits
    .flatMap((a, idx) => a.issues.map((iss) => `Q${idx + 1}: ${iss}`))
    .slice(0, 5);
  return { score: avgScore, warnings };
}

/**
 * Generates N distinct sets (Set A, Set B, Set C) using the same blueprint.
 */
export function generatePaperSets({
  setCount = 1,
  subject,
  units,
  difficulty,
  totalMarks,
  templateId,
  questionBank,
  sections,
}) {
  const count = Math.max(1, Math.min(3, Number(setCount) || 1));
  const setLabels = ['A', 'B', 'C'];
  const usedAcrossSets = new Set();
  const sets = {};

  for (let s = 0; s < count; s += 1) {
    const label = setLabels[s];
    const filteredBank = questionBank.map((q) =>
      usedAcrossSets.has(q.id) ? { ...q, used: true } : q
    );
    const questions = generateBalancedPaper({
      subject,
      units,
      difficulty,
      totalMarks,
      templateId,
      questionBank: filteredBank,
      sections,
    }).map((q, idx) => {
      usedAcrossSets.add(q.id);
      if (q.alternative?.id) usedAcrossSets.add(q.alternative.id);
      // For Set B/C, slightly vary synthetic questions if they weren't from the bank
      if (s > 0 && q.source === 'AI Generated') {
        const variedText = rephraseQuestionText(q.text, q.marks, q.difficulty);
        return {
          ...q,
          id: `${q.id}-set${label}-${idx}`,
          text: variedText,
          bloomLevel: inferBloomLevel(variedText, q.difficulty),
          answerKey: buildAnswerKeyHint({ ...q, text: variedText }),
        };
      }
      return {
        ...q,
        answerKey: buildAnswerKeyHint(q),
      };
    });

    sets[label] = questions;
  }

  return sets;
}
