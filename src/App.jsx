import { useEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import { api } from './api/client';
import {
  BLOOM_LEVELS,
  INITIAL_QUESTION_BANK,
  PAPER_TEMPLATES,
  QUESTION_TYPES,
  auditPaperQuality,
  auditQuestionQuality,
  buildAnswerKeyHint,
  computeSimilarity,
  generateUniqueSwapQuestion,
  inferBloomLevel,
  rephraseQuestionText,
} from './data/questionBank';
import { exportPaperToDocx, exportPaperToPDF } from './utils/exportPaper';

const SUBJECT_PRESETS = [
  {
    label: 'Physics',
    subject: 'Physics',
    units: 'Mechanics & Waves, Optics, Electromagnetism, Quantum Physics',
  },
  {
    label: 'Maths',
    subject: 'Engineering Mathematics',
    units: 'Matrices & Linear Algebra, Differential Calculus, Vector Calculus, Laplace Transforms',
  },
  {
    label: 'Chemistry',
    subject: 'Chemistry',
    units: 'Atomic Structure & Bonding, Chemical Thermodynamics, Electrochemistry, Organic Reactions',
  },
  {
    label: 'English',
    subject: 'English',
    units: 'Reading Comprehension, Grammar & Vocabulary, Essay & Letter Writing, Literature & Poetry',
  },
  {
    label: 'Sanskrit',
    subject: 'Sanskrit',
    units: 'Sandhi & Samasa, Shabda & Dhatu Roop, Subhashitani, Prose & Translation',
  },
  {
    label: 'Telugu',
    subject: 'Telugu',
    units: 'Vyakaranam & Sandhulu, Padyalu & Bhavalu, Gadya Bhagamu, Vyasam & Lekha Rachana',
  },
];

const DEFAULT_SECTIONS = [
  { name: 'A', enabled: true, questionCount: 5, answerAny: 5, marksPerQuestion: 2, questionType: 'Short Answer', withChoice: false },
  { name: 'B', enabled: true, questionCount: 4, answerAny: 4, marksPerQuestion: 10, questionType: 'Long Answer', withChoice: false },
  { name: 'C', enabled: false, questionCount: 2, answerAny: 2, marksPerQuestion: 10, questionType: 'Case-Based', withChoice: false },
  { name: 'D', enabled: false, questionCount: 2, answerAny: 2, marksPerQuestion: 5, questionType: 'Numerical Problem', withChoice: false },
];

function Logo() {
  return (
    <a href="#home" className="logo">
      <span className="logo-icon">P</span>
      <span>
        PaperGen<span className="ai"> AI</span>
      </span>
    </a>
  );
}

function parseUnits(raw) {
  return raw
    .split(/[\n,]+/)
    .map((u) => u.trim())
    .filter(Boolean);
}

function App() {
  const [questionBank, setQuestionBank] = useState(INITIAL_QUESTION_BANK);
  const [savedPapers, setSavedPapers] = useState([]);
  const [backendStatus, setBackendStatus] = useState({
    connected: false,
    aiMode: 'connecting',
  });

  const [subject, setSubject] = useState('');
  const [difficulty, setDifficulty] = useState('Medium');
  const [topic, setTopic] = useState('');
  const [marks, setMarks] = useState('50');
  const [sectionsConfig, setSectionsConfig] = useState(DEFAULT_SECTIONS);
  const [duration, setDuration] = useState('2 hours');
  const [templateId, setTemplateId] = useState(PAPER_TEMPLATES[0].id);
  const [collegeName, setCollegeName] = useState('');
  const [department, setDepartment] = useState('');
  const [semester, setSemester] = useState('');
  const [paperCode, setPaperCode] = useState('');
  const [examDate, setExamDate] = useState('');
  const [setCount, setSetCount] = useState(1);
  const [teacherInstructions, setTeacherInstructions] = useState('');
  const [blueprintPrompt, setBlueprintPrompt] = useState('');
  const [isParsingBlueprint, setIsParsingBlueprint] = useState(false);
  const [blueprintInfo, setBlueprintInfo] = useState('');

  const [activePaperId, setActivePaperId] = useState(null);
  const [activePaperSections, setActivePaperSections] = useState([]);
  const [paperSets, setPaperSets] = useState({ A: [] });
  const [setComparison, setSetComparison] = useState(null);
  const [activeSetLabel, setActiveSetLabel] = useState('A');
  const [showAnswerKey, setShowAnswerKey] = useState(false);
  const [showPrintTags, setShowPrintTags] = useState(false);
  const [generatedQuestions, setGeneratedQuestions] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState('');
  const [finalized, setFinalized] = useState(false);
  const [swappedSeenTexts, setSwappedSeenTexts] = useState([]);

  const [showBankModal, setShowBankModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showAnalyticsModal, setShowAnalyticsModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('papergen_auth_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [authRoles, setAuthRoles] = useState([]);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [bankSearch, setBankSearch] = useState('');
  const [bankFilterDiff, setBankFilterDiff] = useState('All');
  const [bankFilterBloom, setBankFilterBloom] = useState('All');
  const [bankFilterStatus, setBankFilterStatus] = useState('All');
  const [bankError, setBankError] = useState('');
  const [uploadStatus, setUploadStatus] = useState('');
  const [isUploadingSyllabus, setIsUploadingSyllabus] = useState(false);
  const [isUploadingBank, setIsUploadingBank] = useState(false);
  const [bankUploadInfo, setBankUploadInfo] = useState('');
  const [syllabusAnalysis, setSyllabusAnalysis] = useState(null);
  const [isAnalyzingSyllabus, setIsAnalyzingSyllabus] = useState(false);
  const [newBankQ, setNewBankQ] = useState({
    subject: '',
    unit: '',
    marks: 2,
    difficulty: 'Medium',
    bloomLevel: 'Understand',
    text: '',
  });
  const [formError, setFormError] = useState('');

  const reviewSectionRef = useRef(null);

  useEffect(() => {
    let active = true;
    async function loadInitialData() {
      try {
        const [health, qRes, pRes, rolesRes] = await Promise.all([
          api.getHealth(),
          api.getQuestions(),
          api.getPapers(),
          api.getAuthRoles().catch(() => ({ roles: [] })),
        ]);
        if (!active) return;
        setBackendStatus({ connected: true, aiMode: health.aiMode });
        setQuestionBank(qRes.questions);
        setSavedPapers(pRes.papers);
        setAuthRoles(rolesRes.roles || []);
      } catch {
        if (!active) return;
        setBackendStatus({ connected: false, aiMode: 'offline' });
      }
    }
    loadInitialData();
    return () => {
      active = false;
    };
  }, []);

  const activeTemplate = useMemo(
    () => PAPER_TEMPLATES.find((t) => t.id === templateId) || PAPER_TEMPLATES[0],
    [templateId]
  );

  const parsedUnits = useMemo(() => parseUnits(topic), [topic]);

  const enabledSections = useMemo(
    () => sectionsConfig.filter((s) => s.enabled),
    [sectionsConfig]
  );

  const computedTotalMarks = useMemo(
    () =>
      enabledSections.reduce(
        (sum, s) => sum + (Number(s.answerAny) || 0) * (Number(s.marksPerQuestion) || 0),
        0
      ),
    [enabledSections]
  );

  const sectionValidationError = useMemo(() => {
    const invalid = enabledSections.find(
      (s) => Number(s.answerAny) > Number(s.questionCount) || Number(s.answerAny) < 1
    );
    if (!invalid) return '';
    if (Number(invalid.answerAny) < 1) {
      return `Section ${invalid.name}: "Answer Any" must be at least 1.`;
    }
    return `Section ${invalid.name}: "Answer Any" (${invalid.answerAny}) cannot be greater than "Total Questions" (${invalid.questionCount}).`;
  }, [enabledSections]);

  useEffect(() => {
    if (computedTotalMarks > 0) {
      setMarks(String(computedTotalMarks));
    }
  }, [computedTotalMarks]);

  const groupedSections = useMemo(() => {
    const names = [...new Set(generatedQuestions.map((q) => q.section || 'A'))].sort();
    let offset = 0;
    return names.map((name) => {
      const items = generatedQuestions.filter((q) => (q.section || 'A') === name);
      const secMeta = activePaperSections.find((s) => s.name === name);
      const totalQ = items.length;
      const answerAny = secMeta ? Math.min(totalQ, Number(secMeta.answerAny) || totalQ) : totalQ;
      const marksEach = secMeta ? Number(secMeta.marksPerQuestion) : Number(items[0]?.marks || 0);
      const secMarks = secMeta
        ? answerAny * marksEach
        : items.reduce((sum, q) => sum + Number(q.marks), 0);
      const attemptNote =
        answerAny < totalQ
          ? `Answer any ${answerAny} out of ${totalQ} questions`
          : `Answer all ${totalQ} questions`;
      const entry = { name, items, offset, secMarks, attemptNote, answerAny, totalQ };
      offset += items.length;
      return entry;
    });
  }, [generatedQuestions, activePaperSections]);

  const paperStats = useMemo(() => {
    if (generatedQuestions.length === 0) return null;
    const total = groupedSections.reduce((sum, sec) => sum + sec.secMarks, 0);
    const coveredUnits = new Set(generatedQuestions.map((q) => q.unit.toLowerCase()));
    const allUnitsCovered = parsedUnits.every((u) => coveredUnits.has(u.toLowerCase()));
    const approvedCount = generatedQuestions.filter((q) => q.reviewed).length;
    const allApproved = approvedCount === generatedQuestions.length;

    let maxSimilarity = 0;
    const allTexts = generatedQuestions.flatMap((q) =>
      q.alternative ? [q.text, q.alternative.text] : [q.text]
    );
    for (let i = 0; i < allTexts.length; i += 1) {
      for (let j = i + 1; j < allTexts.length; j += 1) {
        const sim = computeSimilarity(allTexts[i], allTexts[j]);
        if (sim > maxSimilarity) maxSimilarity = sim;
      }
    }

    const bloomLevelsPresent = new Set(
      generatedQuestions.map(
        (q) => q.bloomLevel || inferBloomLevel(q.text, q.difficulty)
      )
    );
    const qualityAudit = auditPaperQuality(generatedQuestions);

    return {
      total,
      matchesTarget: total === Number(marks),
      allUnitsCovered,
      approvedCount,
      allApproved,
      maxSimilarityPct: Math.round(maxSimilarity * 100),
      bloomCount: bloomLevelsPresent.size,
      bloomList: [...bloomLevelsPresent].join(', '),
      qualityScore: qualityAudit.score,
      qualityWarnings: qualityAudit.warnings,
    };
  }, [generatedQuestions, groupedSections, marks, parsedUnits]);

  function handleTemplateChange(nextId) {
    setTemplateId(nextId);
  }

  function applyPreset(preset) {
    setSubject(preset.subject);
    setTopic(preset.units);
    setFormError('');
  }

  async function syncPaperQuestions(nextQuestions) {
    setGeneratedQuestions(nextQuestions);
    setPaperSets((prev) => ({ ...prev, [activeSetLabel]: nextQuestions }));
    if (activePaperId) {
      try {
        const res = await api.updatePaper(activePaperId, {
          questions: nextQuestions,
          collegeName,
          setLabel: activeSetLabel,
        });
        setSavedPapers((prev) => prev.map((p) => (p.id === activePaperId ? res.paper : p)));
      } catch {
        // Keep local UI responsive
      }
    }
  }

  function handleSelectSet(label) {
    setActiveSetLabel(label);
    setGeneratedQuestions(paperSets[label] || []);
    setEditingId(null);
  }

  function updateSection(name, patch) {
    setSectionsConfig((prev) =>
      prev.map((s) => (s.name === name ? { ...s, ...patch } : s))
    );
  }

  function addExtraSection() {
    setSectionsConfig((prev) => {
      const nextCharCode = 65 + prev.length;
      if (nextCharCode > 90) return prev;
      const nextName = String.fromCharCode(nextCharCode);
      return [
        ...prev,
        {
          name: nextName,
          enabled: true,
          questionCount: 2,
          answerAny: 2,
          marksPerQuestion: 5,
          questionType: 'Short Answer',
          withChoice: false,
        },
      ];
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!subject.trim() || parsedUnits.length === 0) {
      setFormError('Please enter a subject name and at least one unit or topic.');
      return;
    }
    if (enabledSections.length === 0 || computedTotalMarks <= 0) {
      setFormError('Please select at least one section with valid questions and marks.');
      return;
    }
    if (sectionValidationError) {
      setFormError(sectionValidationError);
      return;
    }

    setFormError('');
    setIsGenerating(true);

    try {
      const res = await api.generatePaper({
        subject: subject.trim(),
        units: parsedUnits,
        difficulty,
        totalMarks: computedTotalMarks,
        sections: enabledSections,
        setCount: Number(setCount) || 1,
        templateId,
        collegeName,
        department,
        semester,
        paperCode,
        examDate,
        duration,
        teacherInstructions,
      });

      const setsObj = res.paper.sets || { A: res.paper.questions };
      setActivePaperId(res.paper.id);
      setActivePaperSections(res.paper.sections || enabledSections);
      setPaperSets(setsObj);
      setSetComparison(res.paper.setComparison || null);
      setActiveSetLabel('A');
      setGeneratedQuestions(setsObj.A || res.paper.questions);
      setSwappedSeenTexts(
        Object.values(setsObj)
          .flat()
          .flatMap((q) => (q.alternative ? [q.text, q.alternative.text] : [q.text]))
      );
      setSavedPapers((prev) => [res.paper, ...prev.filter((p) => p.id !== res.paper.id)]);
      setFinalized(false);
      setEditingId(null);

      setTimeout(() => {
        reviewSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } catch (err) {
      setFormError(err.message || 'Failed to generate question paper.');
    } finally {
      setIsGenerating(false);
    }
  }

  function toggleReviewed(id) {
    const next = generatedQuestions.map((q) =>
      q.id === id ? { ...q, reviewed: !q.reviewed } : q
    );
    syncPaperQuestions(next);
  }

  function toggleApproveAll() {
    const shouldApprove = !paperStats?.allApproved;
    const next = generatedQuestions.map((q) => ({ ...q, reviewed: shouldApprove }));
    syncPaperQuestions(next);
  }

  function startEdit(editKey, text) {
    setEditingId(editKey);
    setEditDraft(text);
  }

  function saveEdit(qId, isAlternative = false) {
    if (!editDraft.trim()) return;
    const next = generatedQuestions.map((q) => {
      if (q.id !== qId) return q;
      if (isAlternative && q.alternative) {
        return {
          ...q,
          reviewed: true,
          alternative: {
            ...q.alternative,
            text: editDraft.trim(),
            source: 'Teacher Edited',
          },
        };
      }
      return { ...q, text: editDraft.trim(), reviewed: true, source: 'Teacher Edited' };
    });
    syncPaperQuestions(next);
    setEditingId(null);
    setEditDraft('');
  }

  async function handleRephrase(id, isAlternative = false) {
    if (activePaperId) {
      try {
        const res = await api.rephrasePaperQuestion(
          activePaperId,
          id,
          isAlternative,
          activeSetLabel
        );
        const setsObj = res.paper.sets || { A: res.paper.questions };
        setPaperSets(setsObj);
        setGeneratedQuestions(setsObj[activeSetLabel] || res.paper.questions);
        setSavedPapers((prev) => prev.map((p) => (p.id === activePaperId ? res.paper : p)));
        return;
      } catch {
        // Fallback below
      }
    }

    const next = generatedQuestions.map((q) => {
      if (q.id !== id) return q;
      if (isAlternative && q.alternative) {
        return {
          ...q,
          reviewed: false,
          alternative: {
            ...q.alternative,
            text: rephraseQuestionText(
              q.alternative.text,
              q.alternative.marks || q.marks,
              q.alternative.difficulty || q.difficulty
            ),
            source: 'AI Rephrased',
          },
        };
      }
      return {
        ...q,
        text: rephraseQuestionText(q.text, q.marks, q.difficulty),
        source: 'AI Rephrased',
        reviewed: false,
      };
    });
    syncPaperQuestions(next);
  }

  async function handleSwapQuestion(targetQ, isAlternative = false) {
    const allPaperTexts = generatedQuestions.flatMap((q) =>
      q.alternative ? [q.text, q.alternative.text] : [q.text]
    );
    const seen = [...new Set([...swappedSeenTexts, ...allPaperTexts])];

    if (activePaperId) {
      try {
        const res = await api.swapPaperQuestion(
          activePaperId,
          targetQ.id,
          seen,
          isAlternative,
          activeSetLabel
        );
        const setsObj = res.paper.sets || { A: res.paper.questions };
        setPaperSets(setsObj);
        setGeneratedQuestions(setsObj[activeSetLabel] || res.paper.questions);
        setSwappedSeenTexts([...seen, res.question.text]);
        setSavedPapers((prev) => prev.map((p) => (p.id === activePaperId ? res.paper : p)));
        return;
      } catch {
        // Fallback below if offline
      }
    }

    const targetItem = isAlternative && targetQ.alternative ? targetQ.alternative : targetQ;
    const replacement = generateUniqueSwapQuestion({
      subject,
      targetQ: targetItem,
      seenTexts: seen,
      questionBank,
    });
    setSwappedSeenTexts([...seen, replacement.text]);
    const next = generatedQuestions.map((q) => {
      if (q.id !== targetQ.id) return q;
      if (isAlternative && q.alternative) {
        return {
          ...q,
          reviewed: false,
          alternative: {
            ...replacement,
            source: replacement.source.replace(' (Swapped)', ' (Choice)'),
          },
        };
      }
      return { ...replacement, alternative: q.alternative };
    });
    syncPaperQuestions(next);
  }

  function handleToggleChoice(targetQ) {
    if (targetQ.alternative) {
      const next = generatedQuestions.map((q) => {
        if (q.id !== targetQ.id) return q;
        const { alternative: _removed, ...rest } = q;
        return rest;
      });
      syncPaperQuestions(next);
      return;
    }

    const allPaperTexts = generatedQuestions.flatMap((q) =>
      q.alternative ? [q.text, q.alternative.text] : [q.text]
    );
    const seen = [...new Set([...swappedSeenTexts, ...allPaperTexts])];
    const alt = generateUniqueSwapQuestion({
      subject,
      targetQ,
      seenTexts: seen,
      questionBank,
    });
    alt.source = alt.source.replace(' (Swapped)', ' (Choice)');
    setSwappedSeenTexts([...seen, alt.text]);

    const next = generatedQuestions.map((q) =>
      q.id === targetQ.id ? { ...q, alternative: alt, reviewed: false } : q
    );
    syncPaperQuestions(next);
  }

  function handleMoveQuestion(qId, direction) {
    const idx = generatedQuestions.findIndex((q) => q.id === qId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= generatedQuestions.length) return;
    if (generatedQuestions[targetIdx].section !== generatedQuestions[idx].section) return;
    const copy = [...generatedQuestions];
    [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
    syncPaperQuestions(copy);
  }

  function handleChangeQuestionMarks(qId, newMarks) {
    const val = Math.max(1, Math.min(50, Number(newMarks) || 1));
    const next = generatedQuestions.map((q) =>
      q.id === qId ? { ...q, marks: val, answerKey: buildAnswerKeyHint({ ...q, marks: val }) } : q
    );
    syncPaperQuestions(next);
  }

  async function handleBuildBlueprint() {
    if (!blueprintPrompt.trim()) return;
    setFormError('');
    setBlueprintInfo('');
    setIsParsingBlueprint(true);
    try {
      const res = await api.parseBlueprint({
        instruction: blueprintPrompt.trim(),
        units: parsedUnits,
      });
      const bp = res.blueprint;
      if (bp.subject) setSubject(bp.subject);
      if (bp.difficulty) setDifficulty(bp.difficulty);
      if (Array.isArray(bp.sections) && bp.sections.length > 0) {
        setSectionsConfig((prev) =>
          prev.map((sec) => {
            const match = bp.sections.find((s) => s.name === sec.name);
            if (match) {
              return {
                ...sec,
                enabled: true,
                questionCount: match.questionCount || sec.questionCount,
                answerAny: match.answerAny || match.questionCount || sec.answerAny,
                marksPerQuestion: match.marksPerQuestion || sec.marksPerQuestion,
                questionType: match.questionType || sec.questionType,
                withChoice: Boolean(match.withChoice),
              };
            }
            return { ...sec, enabled: false };
          })
        );
      }
      setBlueprintInfo(
        `✓ Blueprint ready (${bp.totalMarks} Marks, ${bp.difficulty}) via ${res.engine}. Review or edit below.`
      );
    } catch (err) {
      setFormError(err.message || 'Could not parse blueprint.');
    } finally {
      setIsParsingBlueprint(false);
    }
  }

  function handleUpdateSyllabusUnit(idx, newValue) {
    if (!syllabusAnalysis) return;
    const updated = syllabusAnalysis.unitDetails.map((u, i) =>
      i === idx ? { ...u, unit: newValue } : u
    );
    setSyllabusAnalysis({ ...syllabusAnalysis, unitDetails: updated });
    setTopic(updated.map((u) => u.unit).filter(Boolean).join(', '));
  }

  async function markPaperAsUsed() {
    if (!activePaperId) return;
    try {
      const res = await api.finalizePaper(activePaperId);
      setQuestionBank(res.questions);
      setSavedPapers((prev) => prev.map((p) => (p.id === activePaperId ? res.paper : p)));
      setFinalized(true);
    } catch {
      setFormError('Could not finalize paper on server.');
    }
  }

  async function resetUsedFlags() {
    try {
      const res = await api.resetUsedQuestions();
      setQuestionBank(res.questions);
      setBankError('');
    } catch (err) {
      setBankError(err.message);
    }
  }

  async function handleAddBankQuestion(e) {
    e.preventDefault();
    if (!newBankQ.text.trim()) return;
    setBankError('');
    try {
      const res = await api.addQuestion(newBankQ);
      setQuestionBank((prev) => [res.question, ...prev]);
      setNewBankQ((prev) => ({ ...prev, text: '' }));
    } catch (err) {
      setBankError(err.message);
    }
  }

  async function handleDeleteBankQuestion(id) {
    try {
      await api.deleteQuestion(id);
      setQuestionBank((prev) => prev.filter((q) => q.id !== id));
    } catch (err) {
      setBankError(err.message);
    }
  }

  async function handleSyllabusUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFormError('');
    setUploadStatus('');
    setIsUploadingSyllabus(true);

    try {
      const formData = new FormData();
      formData.append('mode', 'syllabus');
      formData.append('file', file);
      const res = await api.uploadFile(formData);
      if (res.subject) setSubject(res.subject);
      if (Array.isArray(res.units) && res.units.length > 0) {
        setTopic(res.units.join(', '));
      }
      if (res.analysis) {
        setSyllabusAnalysis(res.analysis);
      }
      setUploadStatus(
        `✓ Imported ${res.units?.length || 0} unit(s) from "${res.fileName}"${
          res.subject ? ` for ${res.subject}` : ''
        }.`
      );
    } catch (err) {
      setFormError(err.message || 'Could not parse syllabus file.');
    } finally {
      setIsUploadingSyllabus(false);
      event.target.value = '';
    }
  }

  async function handleAnalyzeSyllabus() {
    if (parsedUnits.length === 0) {
      setFormError('Enter at least one syllabus unit or topic to analyze.');
      return;
    }
    setFormError('');
    setIsAnalyzingSyllabus(true);
    try {
      const res = await api.analyzeSyllabus({
        subject: subject.trim(),
        rawText: topic,
        units: parsedUnits,
      });
      setSyllabusAnalysis(res.analysis);
    } catch (err) {
      setFormError(err.message || 'Could not analyze syllabus.');
    } finally {
      setIsAnalyzingSyllabus(false);
    }
  }

  async function handleBankFileUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBankError('');
    setBankUploadInfo('');
    setIsUploadingBank(true);

    try {
      const formData = new FormData();
      formData.append('mode', 'question-bank');
      formData.append('subject', newBankQ.subject || subject);
      formData.append('unit', newBankQ.unit || 'Unit 1');
      formData.append('marks', String(newBankQ.marks || 2));
      formData.append('difficulty', newBankQ.difficulty || 'Medium');
      formData.append('file', file);
      const res = await api.uploadFile(formData);
      setQuestionBank(res.questions);
      setBankUploadInfo(
        `✓ Imported ${res.addedCount} question(s) from "${res.fileName}"${
          res.skippedDuplicates > 0 ? ` (${res.skippedDuplicates} duplicates skipped)` : ''
        }.`
      );
    } catch (err) {
      setBankError(err.message || 'Could not import question bank file.');
    } finally {
      setIsUploadingBank(false);
      event.target.value = '';
    }
  }

  function loadPaperFromHistory(paper) {
    const setsObj = paper.sets || { A: paper.questions };
    setActivePaperId(paper.id);
    setActivePaperSections(paper.sections || []);
    setPaperSets(setsObj);
    setActiveSetLabel('A');
    setSubject(paper.subject);
    setTopic((paper.units || []).join(', '));
    setMarks(String(paper.totalMarks));
    setDuration(paper.duration);
    setTemplateId(paper.templateId);
    setCollegeName(paper.collegeName);
    setDepartment(paper.department || '');
    setSemester(paper.semester || '');
    setPaperCode(paper.paperCode || '');
    setExamDate(paper.examDate || '');
    setGeneratedQuestions(setsObj.A || paper.questions);
    setSwappedSeenTexts(
      Object.values(setsObj)
        .flat()
        .flatMap((q) => (q.alternative ? [q.text, q.alternative.text] : [q.text]))
    );
    setEditingId(null);
    setFinalized(paper.status === 'finalized');
    setShowHistoryModal(false);
    setTimeout(() => {
      reviewSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  const unusedCount = questionBank.filter((q) => !q.used).length;
  const usedCount = questionBank.length - unusedCount;

  const filteredBankQuestions = useMemo(() => {
    const qText = bankSearch.trim().toLowerCase();
    return questionBank.filter((q) => {
      if (qText) {
        const matches =
          q.text.toLowerCase().includes(qText) ||
          q.subject.toLowerCase().includes(qText) ||
          q.unit.toLowerCase().includes(qText);
        if (!matches) return false;
      }
      if (bankFilterDiff !== 'All' && q.difficulty !== bankFilterDiff) return false;
      const qBloom = q.bloomLevel || inferBloomLevel(q.text, q.difficulty);
      if (bankFilterBloom !== 'All' && qBloom !== bankFilterBloom) return false;
      if (bankFilterStatus === 'Fresh' && q.used) return false;
      if (bankFilterStatus === 'Used' && !q.used) return false;
      return true;
    });
  }, [questionBank, bankSearch, bankFilterDiff, bankFilterBloom, bankFilterStatus]);

  async function openAnalyticsModal() {
    setShowAnalyticsModal(true);
    try {
      const data = await api.getAnalytics();
      setAnalyticsData(data);
    } catch {
      // Fallback computed from local state
      const bySubject = {};
      const byDifficulty = { Easy: 0, Medium: 0, Hard: 0 };
      const byBloom = {};
      questionBank.forEach((q) => {
        bySubject[q.subject] = (bySubject[q.subject] || 0) + 1;
        if (byDifficulty[q.difficulty] !== undefined) byDifficulty[q.difficulty] += 1;
        const b = q.bloomLevel || inferBloomLevel(q.text, q.difficulty);
        byBloom[b] = (byBloom[b] || 0) + 1;
      });
      setAnalyticsData({
        totalQuestions: questionBank.length,
        freshQuestions: unusedCount,
        usedQuestions: usedCount,
        totalPapers: savedPapers.length,
        finalizedPapers: savedPapers.filter((p) => p.status === 'finalized').length,
        bySubject,
        byDifficulty,
        byBloom,
      });
    }
  }

  async function handleRoleLogin(email) {
    try {
      const res = await api.loginRole(email);
      localStorage.setItem('papergen_auth_token', res.token);
      localStorage.setItem('papergen_auth_user', JSON.stringify(res.user));
      setCurrentUser(res.user);
      setShowAuthModal(false);
    } catch (err) {
      setFormError(err.message || 'Sign in failed.');
    }
  }

  function handleLogout() {
    localStorage.removeItem('papergen_auth_token');
    localStorage.removeItem('papergen_auth_user');
    setCurrentUser(null);
  }

  async function handleRestoreVersion(paperId, version) {
    try {
      const res = await api.restorePaperVersion(paperId, version);
      setSavedPapers((prev) => prev.map((p) => (p.id === paperId ? res.paper : p)));
      loadPaperFromHistory(res.paper);
    } catch (err) {
      setFormError(err.message || 'Could not restore version.');
    }
  }

  return (
    <>
      <nav className="navbar no-print">
        <Logo />
        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#features">Features</a>
          <a href="#generator">Generator</a>
          <button
            type="button"
            className="nav-link-btn"
            onClick={() => setShowBankModal(true)}
          >
            Question Bank ({unusedCount}/{questionBank.length})
          </button>
          <button
            type="button"
            className="nav-link-btn"
            onClick={() => setShowHistoryModal(true)}
          >
            History ({savedPapers.length})
          </button>
          <button
            type="button"
            className="nav-link-btn"
            onClick={openAnalyticsModal}
          >
            Analytics
          </button>
          <button
            type="button"
            className="nav-link-btn"
            onClick={() => setShowAuthModal(true)}
          >
            {currentUser ? `${currentUser.role}: ${currentUser.name}` : 'Sign In'}
          </button>
        </div>
        <a href="#generator" className="nav-button">
          Get Started ↗
        </a>
      </nav>

      <section className="hero no-print" id="home">
        <div className="hero-content">
          <div className="hero-tag-row">
            <span className="hero-tag">✦ AI POWERED EDUCATION</span>
            <span
              className={`server-pill ${backendStatus.connected ? 'online' : 'offline'}`}
            >
              {backendStatus.connected
                ? `● Server Online (${backendStatus.aiMode === 'gemini-api' ? 'Gemini AI' : 'Hybrid Engine'})`
                : '○ Server Offline'}
            </span>
          </div>
          <h1>
            Create smarter
            <br />
            question papers with <span>AI.</span>
          </h1>
          <p>
            Full-stack question paper generator with persistent question bank, similarity guard,
            balanced unit rules, teacher review, and instant PDF/Word export.
          </p>
          <div className="hero-actions">
            <a href="#generator" className="primary-button">
              Create Question Paper →
            </a>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setShowBankModal(true)}
            >
              Manage Question Bank ({unusedCount} Fresh)
            </button>
          </div>
          <div className="hero-note">
            ✓ Zero repeat questions &nbsp; ✓ Balanced unit coverage &nbsp; ✓ Teacher review &amp; PDF/Word export
          </div>
        </div>
        <div className="hero-visual">
          <div className="preview-card">
            <div className="preview-top">
              <span>📄</span>
              <h3>Paper Preview</h3>
              <span className="status">Ready</span>
            </div>
            <div className="preview-content">
              <div className="preview-line long"></div>
              <div className="preview-line medium"></div>
              <div className="preview-divider"></div>
              <h4>SECTION A — 2 Marks</h4>
              <p>1. Define the rank of a matrix.</p>
              <div className="preview-line long"></div>
              <p>2. State Rolle’s theorem.</p>
              <div className="preview-line short"></div>
              <div className="preview-divider"></div>
              <h4>SECTION B — 10 Marks</h4>
              <p>3. Find eigenvalues and verify Cayley-Hamilton.</p>
              <div className="preview-line medium"></div>
            </div>
            <div className="preview-footer">
              <span>Backend + Hybrid AI</span>
              <span>✦ PaperGen AI</span>
            </div>
          </div>
        </div>
      </section>

      <section className="features no-print" id="features">
        <div className="section-heading">
          <span className="section-eyebrow">WHY PAPERGEN AI</span>
          <h2>Everything you need to create better papers.</h2>
          <p>Built to solve every real-world limitation of automated question paper generation.</p>
        </div>
        <div className="feature-grid">
          <div className="feature-card">
            <div className="feature-icon">✦</div>
            <h3>No Repeat Questions</h3>
            <p>
              Server-persisted question bank tracks used items and blocks near-duplicate questions.
            </p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">⚖</div>
            <h3>Balanced Units &amp; Marks</h3>
            <p>
              Guarantees every syllabus unit appears and section marks match your total marks exactly.
            </p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">✓</div>
            <h3>Teacher Review Step</h3>
            <p>
              Edit, rephrase, swap, and approve every AI or bank question before finalizing the paper.
            </p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">▤</div>
            <h3>College Templates &amp; Export</h3>
            <p>
              Switch between exam formats, save paper history, and export to PDF or Word (.doc).
            </p>
          </div>
        </div>
      </section>

      <section className="generator-section no-print" id="generator">
        <div className="section-heading">
          <span className="section-eyebrow">HYBRID GENERATOR</span>
          <h2>Create your question paper</h2>
          <p>Configure your syllabus, rules, and college template below.</p>
        </div>
        <div className="generator-card">
          <div className="preset-bar">
            <span>Quick Presets:</span>
            {SUBJECT_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className="preset-chip"
                onClick={() => applyPreset(p)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="upload-box">
            <div className="upload-box-info">
              <strong>Upload Syllabus or Topics (PDF, DOCX, TXT, MD)</strong>
              <span>Extracts subject, units, subtopics &amp; outcomes without inventing missing content.</span>
            </div>
            <label className="upload-btn">
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md,.csv"
                onChange={handleSyllabusUpload}
                disabled={isUploadingSyllabus}
              />
              {isUploadingSyllabus ? 'Parsing File...' : '📄 Upload Syllabus / DOCX / PDF'}
            </label>
          </div>
          {uploadStatus && <p className="upload-feedback">{uploadStatus}</p>}

          <div className="blueprint-box">
            <div className="upload-box-info">
              <strong>AI Exam Blueprint Assistant</strong>
              <span>Describe your exam in plain English to auto-configure an editable blueprint.</span>
            </div>
            <div className="blueprint-input-row">
              <input
                type="text"
                placeholder='e.g. Create a 60-mark Physics paper covering all units with mixed difficulty'
                value={blueprintPrompt}
                onChange={(e) => setBlueprintPrompt(e.target.value)}
              />
              <button
                type="button"
                className="mini-btn primary"
                onClick={handleBuildBlueprint}
                disabled={isParsingBlueprint}
              >
                {isParsingBlueprint ? 'Building...' : '✦ Build Blueprint'}
              </button>
            </div>
            {blueprintInfo && <p className="upload-feedback">{blueprintInfo}</p>}
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="subject">Subject Name</label>
                <input
                  id="subject"
                  name="subject"
                  type="text"
                  placeholder="e.g. Engineering Mathematics"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="difficulty">Difficulty Level</label>
                <select
                  id="difficulty"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                >
                  <option>Easy</option>
                  <option>Medium</option>
                  <option>Hard</option>
                  <option>Mixed</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="template">College Paper Template</label>
                <select
                  id="template"
                  value={templateId}
                  onChange={(e) => handleTemplateChange(e.target.value)}
                >
                  {PAPER_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="collegeName">College / Institution Header</label>
                <input
                  id="collegeName"
                  type="text"
                  value={collegeName}
                  onChange={(e) => setCollegeName(e.target.value)}
                  placeholder="Enter college name"
                />
              </div>
              <div className="form-group">
                <label htmlFor="department">Department / Branch (Optional)</label>
                <input
                  id="department"
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. Computer Science & Engineering"
                />
              </div>
              <div className="form-group">
                <label htmlFor="semester">Semester / Year (Optional)</label>
                <input
                  id="semester"
                  type="text"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  placeholder="e.g. B.Tech II Year - Sem I"
                />
              </div>
              <div className="form-group">
                <label htmlFor="paperCode">Paper Code (Optional)</label>
                <input
                  id="paperCode"
                  type="text"
                  value={paperCode}
                  onChange={(e) => setPaperCode(e.target.value)}
                  placeholder="e.g. PH201"
                />
              </div>
              <div className="form-group">
                <label htmlFor="examDate">Exam Date (Optional)</label>
                <input
                  id="examDate"
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                />
              </div>
              <div className="form-group full-width">
                <label htmlFor="topic">
                  Syllabus Units / Topics (comma or newline separated — every unit is guaranteed to appear)
                </label>
                <textarea
                  id="topic"
                  rows="3"
                  placeholder="e.g. Matrices & Linear Algebra, Differential Calculus, Vector Calculus"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  required
                />
                {parsedUnits.length > 0 && (
                  <div className="unit-chips-row">
                    <div className="unit-chips">
                      {parsedUnits.map((u, idx) => (
                        <span key={`${u}-${idx}`} className="unit-chip">
                          Unit {idx + 1}: {u}
                        </span>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="mini-btn"
                      onClick={handleAnalyzeSyllabus}
                      disabled={isAnalyzingSyllabus}
                    >
                      {isAnalyzingSyllabus ? 'Analyzing...' : '✦ Analyze Syllabus'}
                    </button>
                  </div>
                )}
                {syllabusAnalysis && syllabusAnalysis.unitDetails?.length > 0 && (
                  <div className="syllabus-intel-card">
                    <div className="syllabus-intel-header">
                      <strong>Smart Syllabus Intelligence</strong>
                      <span>
                        {syllabusAnalysis.totalUnits} Units · Recommended Difficulty:{' '}
                        {syllabusAnalysis.recommendedDifficulty}
                      </span>
                    </div>
                    <div className="syllabus-intel-grid">
                      {syllabusAnalysis.unitDetails.map((u, idx) => (
                        <div key={`${u.co}-${idx}`} className="syllabus-intel-item">
                          <div className="intel-top">
                            <input
                              type="text"
                              className="intel-edit-input"
                              value={u.unit}
                              onChange={(e) => handleUpdateSyllabusUnit(idx, e.target.value)}
                              aria-label={`Edit ${u.co} unit title`}
                            />
                            <span className="tag source">{u.weightagePct}%</span>
                          </div>
                          <div className="intel-meta">
                            {u.co} · Bloom: {u.suggestedBloom} · Topics: {u.subtopics.join(', ')}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="form-group full-width">
                <div className="sections-header-row">
                  <label>Paper Sections &amp; Marks Distribution (Total: {computedTotalMarks} Marks)</label>
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={addExtraSection}
                  >
                    + Add Section
                  </button>
                </div>
                <div className="sections-builder">
                  {sectionsConfig.map((sec) => {
                    const isInvalid =
                      sec.enabled &&
                      (Number(sec.answerAny) > Number(sec.questionCount) ||
                        Number(sec.answerAny) < 1);
                    const subtotal =
                      (Number(sec.answerAny) || 0) * (Number(sec.marksPerQuestion) || 0);
                    return (
                      <div
                        key={sec.name}
                        className={`section-row-card ${sec.enabled ? 'active' : ''} ${
                          isInvalid ? 'invalid' : ''
                        }`}
                      >
                        <label className="section-toggle">
                          <input
                            type="checkbox"
                            checked={sec.enabled}
                            onChange={(e) =>
                              updateSection(sec.name, { enabled: e.target.checked })
                            }
                          />
                          <span>Section {sec.name}</span>
                        </label>
                        <div className="section-inputs">
                          <label>
                            <span>Total Questions</span>
                            <input
                              type="number"
                              min="1"
                              max="20"
                              disabled={!sec.enabled}
                              value={sec.questionCount}
                              onChange={(e) =>
                                updateSection(sec.name, {
                                  questionCount: e.target.value === '' ? '' : Number(e.target.value),
                                })
                              }
                              onBlur={(e) => {
                                const clampedQ = Math.max(
                                  1,
                                  Math.min(20, Number(e.target.value) || 1)
                                );
                                updateSection(sec.name, {
                                  questionCount: clampedQ,
                                  answerAny: Math.min(Number(sec.answerAny) || clampedQ, clampedQ),
                                });
                              }}
                            />
                          </label>
                          <label>
                            <span>Answer Any</span>
                            <input
                              type="number"
                              min="1"
                              max={Number(sec.questionCount) || 20}
                              disabled={!sec.enabled}
                              value={sec.answerAny}
                              onChange={(e) =>
                                updateSection(sec.name, {
                                  answerAny: e.target.value === '' ? '' : Number(e.target.value),
                                })
                              }
                              onBlur={(e) => {
                                const maxQ = Math.max(1, Number(sec.questionCount) || 1);
                                updateSection(sec.name, {
                                  answerAny: Math.max(1, Math.min(maxQ, Number(e.target.value) || 1)),
                                });
                              }}
                            />
                          </label>
                          <label>
                            <span>Marks each</span>
                            <input
                              type="number"
                              min="1"
                              max="50"
                              disabled={!sec.enabled}
                              value={sec.marksPerQuestion}
                              onChange={(e) =>
                                updateSection(sec.name, {
                                  marksPerQuestion: e.target.value === '' ? '' : Number(e.target.value),
                                })
                              }
                              onBlur={(e) =>
                                updateSection(sec.name, {
                                  marksPerQuestion: Math.max(1, Math.min(50, Number(e.target.value) || 1)),
                                })
                              }
                            />
                          </label>
                          <label>
                            <span>Type</span>
                            <select
                              disabled={!sec.enabled}
                              value={sec.questionType || 'Short Answer'}
                              onChange={(e) =>
                                updateSection(sec.name, { questionType: e.target.value })
                              }
                            >
                              {QUESTION_TYPES.map((qt) => (
                                <option key={qt} value={qt}>
                                  {qt}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="choice-toggle">
                            <input
                              type="checkbox"
                              disabled={!sec.enabled}
                              checked={Boolean(sec.withChoice)}
                              onChange={(e) =>
                                updateSection(sec.name, { withChoice: e.target.checked })
                              }
                            />
                            <span>OR Choice</span>
                          </label>
                          <span className="section-subtotal">
                            {sec.enabled ? `${subtotal} M` : 'Off'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {sectionValidationError && <p className="form-error">{sectionValidationError}</p>}
              </div>

              <div className="form-group">
                <label htmlFor="marks">Calculated Total Marks</label>
                <input id="marks" type="text" value={`${computedTotalMarks} Marks`} readOnly />
              </div>
              <div className="form-group">
                <label htmlFor="setCount">Question Paper Sets</label>
                <select
                  id="setCount"
                  value={setCount}
                  onChange={(e) => setSetCount(Number(e.target.value))}
                >
                  <option value={1}>Single Paper (Set A)</option>
                  <option value={2}>2 Sets (Set A &amp; Set B)</option>
                  <option value={3}>3 Sets (Set A, B &amp; C)</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="duration">Exam Duration</label>
                <select
                  id="duration"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                >
                  <option value="1 hour">1 Hour</option>
                  <option value="2 hours">2 Hours</option>
                  <option value="3 hours">3 Hours</option>
                </select>
              </div>
              <div className="form-group full-width">
                <label htmlFor="teacherInstructions">
                  Teacher Instructions for AI Generation (Optional)
                </label>
                <input
                  id="teacherInstructions"
                  type="text"
                  value={teacherInstructions}
                  onChange={(e) => setTeacherInstructions(e.target.value)}
                  placeholder="e.g. Focus on numerical applications and avoid repetitive theory definitions"
                />
              </div>
            </div>

            {formError && <p className="form-error">{formError}</p>}

            <button type="submit" className="generate-button" disabled={isGenerating}>
              {isGenerating
                ? 'Generating Balanced Paper...'
                : '✦ Generate Balanced Question Paper'}
            </button>
            <p className="form-note">
              Saved automatically to the backend as a draft for teacher review before finalizing.
            </p>
          </form>
        </div>
      </section>

      {generatedQuestions.length > 0 && (
        <section className="review-section" ref={reviewSectionRef} id="paper-review">
          <div className="review-toolbar no-print">
            <div>
              <span className="section-eyebrow">STEP 2: TEACHER REVIEW &amp; EXPORT</span>
              <h2>Review, Edit &amp; Export Final Paper</h2>
            </div>
            <div className="review-actions">
              <button
                type="button"
                className={`secondary-button ${paperStats?.allApproved ? 'is-approved-all' : ''}`}
                onClick={toggleApproveAll}
              >
                {paperStats?.allApproved
                  ? `✓ All Approved (${paperStats.approvedCount}/${generatedQuestions.length}) — Unapprove All`
                  : `✓ Approve All (${paperStats?.approvedCount}/${generatedQuestions.length})`}
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={markPaperAsUsed}
                disabled={finalized}
              >
                {finalized ? '✓ Finalized & Marked Used' : '🔒 Finalize & Mark Used'}
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={!paperStats?.allApproved}
                title={
                  paperStats?.allApproved
                    ? 'Print or save as PDF'
                    : 'Approve all questions first to enable export'
                }
                onClick={exportPaperToPDF}
              >
                Export PDF
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={!paperStats?.allApproved}
                title={
                  paperStats?.allApproved
                    ? 'Download as Word (.docx)'
                    : 'Approve all questions first to enable export'
                }
                onClick={() =>
                  exportPaperToDocx({
                    collegeName,
                    department,
                    semester,
                    paperCode,
                    examDate,
                    setLabel: Object.keys(paperSets).length > 1 ? activeSetLabel : '',
                    examTitle: activeTemplate.examTitle,
                    subject,
                    duration,
                    totalMarks: paperStats.total,
                    instructions: activeTemplate.instructions,
                    questions: generatedQuestions,
                    sections: activePaperSections,
                  })
                }
              >
                Export DOCX (.docx)
              </button>
            </div>
          </div>

          <div className="studio-bar no-print">
            {Object.keys(paperSets).length > 1 && (
              <div className="set-tabs">
                <span>Paper Sets:</span>
                {Object.keys(paperSets).map((label) => (
                  <button
                    key={label}
                    type="button"
                    className={`set-tab ${activeSetLabel === label ? 'active' : ''}`}
                    onClick={() => handleSelectSet(label)}
                  >
                    Set {label}
                  </button>
                ))}
              </div>
            )}
            <div className="studio-toggles">
              <label className="choice-toggle">
                <input
                  type="checkbox"
                  checked={showAnswerKey}
                  onChange={(e) => setShowAnswerKey(e.target.checked)}
                />
                <span>Show Answer Key / Rubric</span>
              </label>
              <label className="choice-toggle">
                <input
                  type="checkbox"
                  checked={showPrintTags}
                  onChange={(e) => setShowPrintTags(e.target.checked)}
                />
                <span>Include CO &amp; Bloom Tags in Print</span>
              </label>
            </div>
          </div>

          {paperStats && (
            <div className="validation-bar no-print">
              <span className={`badge ${paperStats.matchesTarget ? 'ok' : 'warn'}`}>
                {paperStats.matchesTarget ? '✓' : '!'} Total Marks: {paperStats.total} / {marks}
              </span>
              <span className={`badge ${paperStats.allUnitsCovered ? 'ok' : 'warn'}`}>
                {paperStats.allUnitsCovered ? '✓' : '!'} All {parsedUnits.length} Units Covered
              </span>
              <span className="badge ok">
                ✓ Max Question Similarity: {paperStats.maxSimilarityPct}% (No Repeats)
              </span>
              <span className="badge ok" title={`Bloom levels: ${paperStats.bloomList}`}>
                ✓ Bloom&apos;s Coverage: {paperStats.bloomCount} Levels ({paperStats.bloomList})
              </span>
              <span
                className={`badge ${paperStats.qualityScore >= 85 ? 'ok' : 'pending'}`}
                title={
                  paperStats.qualityWarnings.length > 0
                    ? paperStats.qualityWarnings.join(' | ')
                    : 'All quality checks passed'
                }
              >
                {paperStats.qualityScore >= 85 ? '✓' : '!'} Quality Score: {paperStats.qualityScore}%
              </span>
              <span className={`badge ${paperStats.allApproved ? 'ok' : 'pending'}`}>
                {paperStats.allApproved
                  ? '✓ Teacher Review Complete — Ready to Export'
                  : `⏳ Review Pending (${paperStats.approvedCount}/${generatedQuestions.length} approved)`}
              </span>
            </div>
          )}

          {setComparison && (
            <div className="comparison-strip no-print">
              <strong>Set Comparison Report:</strong>
              {setComparison.map((c) => (
                <span key={c.set} className="tag">
                  Set {c.set}: {c.questionCount}Q · {c.totalMarks}M · {c.uniqueUnits} Units ·{' '}
                  {c.bloomLevels} Bloom · {c.overlapWithSetA}% overlap
                </span>
              ))}
            </div>
          )}

          <div className="paper-sheet">
            <div className="paper-header">
              <h3>{collegeName || 'INSTITUTION NAME'}</h3>
              {(department || semester) && (
                <p className="paper-submeta">
                  {[department, semester].filter(Boolean).join(' • ')}
                </p>
              )}
              <p className="paper-exam-title">
                {activeTemplate.examTitle}
                {Object.keys(paperSets).length > 1 ? ` — SET ${activeSetLabel}` : ''}
              </p>
              <p className="paper-subject">
                <strong>Subject:</strong> {subject}
                {paperCode && (
                  <>
                    {' '}
                    &nbsp;|&nbsp; <strong>Paper Code:</strong> {paperCode}
                  </>
                )}
              </p>
              <div className="paper-meta">
                <span>
                  <strong>Duration:</strong> {duration}
                  {examDate && ` | Date: ${examDate}`}
                </span>
                <span>
                  <strong>Max. Marks:</strong> {paperStats?.total}
                </span>
              </div>
            </div>

            <div className="paper-instructions">
              <strong>Instructions:</strong>
              <ul>
                {activeTemplate.instructions.map((inst) => (
                  <li key={inst}>{inst}</li>
                ))}
              </ul>
            </div>

            {groupedSections.map((sec) => (
              <div key={sec.name} className="paper-section">
                <div className="paper-section-header">
                  <h4 className="paper-section-title">
                    SECTION {sec.name} ({sec.secMarks} Marks)
                  </h4>
                  <span className="paper-section-instruction">{sec.attemptNote}</span>
                </div>
                <div className="paper-questions">
                  {sec.items.map((q, idx) => (
                    <div
                      key={q.id}
                      className={`paper-question-row ${q.reviewed ? 'is-reviewed' : ''}`}
                    >
                      <div className="q-main">
                        <span className="q-num">{sec.offset + idx + 1}.</span>
                        <div className="q-body">
                          {editingId === q.id ? (
                            <div className="q-edit-box no-print">
                              <textarea
                                value={editDraft}
                                onChange={(e) => setEditDraft(e.target.value)}
                                rows="2"
                              />
                              <div className="q-edit-actions">
                                <button
                                  type="button"
                                  className="mini-btn primary"
                                  onClick={() => saveEdit(q.id)}
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  className="mini-btn"
                                  onClick={() => setEditingId(null)}
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                              <p className="q-text">
                                {q.alternative && <strong>(a) </strong>}
                                {q.text}
                              </p>
                            )}
                            <div className={`q-tags ${showPrintTags ? '' : 'no-print'}`}>
                              <span className="tag">{q.unit}</span>
                              <span className="tag">{q.difficulty}</span>
                              <span className="tag bloom">
                                {q.bloomLevel || inferBloomLevel(q.text, q.difficulty)}
                              </span>
                              {q.co && <span className="tag">{q.co}</span>}
                              <span className="tag source no-print">{q.source}</span>
                              {(() => {
                                const qa = auditQuestionQuality(q);
                                const cls =
                                  qa.status === 'Passed'
                                    ? 'quality-pass'
                                    : qa.status === 'Failed'
                                      ? 'quality-fail'
                                      : 'quality-warn';
                                return (
                                  <span
                                    className={`tag ${cls} no-print`}
                                    title={
                                      qa.issues.length > 0
                                        ? `${qa.issues.join(' ')} (Advisory check only)`
                                        : 'Advisory quality check passed'
                                    }
                                  >
                                    {qa.status} ({qa.score}%)
                                  </span>
                                );
                              })()}
                            </div>
                            {showAnswerKey && (
                              <div className="answer-key-box">
                                <strong>Marking Key:</strong> {buildAnswerKeyHint(q)}
                              </div>
                            )}

                            {q.alternative && (
                              <div className="q-choice-block">
                                <div className="q-or-divider">— OR —</div>
                                {editingId === `${q.id}-alt` ? (
                                  <div className="q-edit-box no-print">
                                    <textarea
                                      value={editDraft}
                                      onChange={(e) => setEditDraft(e.target.value)}
                                      rows="2"
                                    />
                                    <div className="q-edit-actions">
                                      <button
                                        type="button"
                                        className="mini-btn primary"
                                        onClick={() => saveEdit(q.id, true)}
                                      >
                                        Save
                                      </button>
                                      <button
                                        type="button"
                                        className="mini-btn"
                                        onClick={() => setEditingId(null)}
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <p className="q-text">
                                    <strong>(b) </strong>
                                    {q.alternative.text}
                                  </p>
                                )}
                                <div className="q-tags no-print">
                                  <span className="tag">{q.alternative.unit || q.unit}</span>
                                  <span className="tag">{q.alternative.difficulty || q.difficulty}</span>
                                  <span className="tag source">{q.alternative.source}</span>
                                  <button
                                    type="button"
                                    className="mini-btn"
                                    onClick={() => startEdit(`${q.id}-alt`, q.alternative.text)}
                                  >
                                    Edit (b)
                                  </button>
                                  <button
                                    type="button"
                                    className="mini-btn"
                                    onClick={() => handleRephrase(q.id, true)}
                                  >
                                    ✦ Rephrase (b)
                                  </button>
                                  <button
                                    type="button"
                                    className="mini-btn"
                                    onClick={() => handleSwapQuestion(q, true)}
                                  >
                                    ↻ Swap (b)
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                          <span className="q-marks">
                            [
                            <input
                              type="number"
                              className="q-marks-input no-print"
                              min="1"
                              max="50"
                              value={q.marks}
                              onChange={(e) => handleChangeQuestionMarks(q.id, e.target.value)}
                              aria-label="Question marks"
                            />
                            <span className="print-only-marks">{q.marks}</span> M]
                          </span>
                        </div>

                        <div className="q-controls no-print">
                          <label className="approve-toggle">
                            <input
                              type="checkbox"
                              checked={Boolean(q.reviewed)}
                              onChange={() => toggleReviewed(q.id)}
                            />
                            <span>{q.reviewed ? 'Approved' : 'Approve'}</span>
                          </label>
                          <button
                            type="button"
                            className="mini-btn"
                            onClick={() => handleMoveQuestion(q.id, 'up')}
                            title="Move question up"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="mini-btn"
                            onClick={() => handleMoveQuestion(q.id, 'down')}
                            title="Move question down"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            className="mini-btn"
                            onClick={() => handleToggleChoice(q)}
                          >
                            {q.alternative ? '− Remove Choice' : '+ Add Choice (OR)'}
                          </button>
                          <button
                            type="button"
                            className="mini-btn"
                            onClick={() => startEdit(q.id, q.text)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="mini-btn"
                            onClick={() => handleRephrase(q.id)}
                          >
                            ✦ Rephrase
                          </button>
                          <button
                            type="button"
                            className="mini-btn"
                            onClick={() => handleSwapQuestion(q)}
                          >
                            ↻ Reject / Swap
                          </button>
                        </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {showBankModal && (
        <div className="modal-backdrop no-print" onClick={() => setShowBankModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Question Bank ({unusedCount} Fresh / {usedCount} Used)</h3>
                <p>Persisted on server. Duplicate/similar questions (&ge;75%) are blocked automatically.</p>
              </div>
              <div className="modal-header-actions">
                <button type="button" className="mini-btn" onClick={resetUsedFlags}>
                  Reset Used Status
                </button>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => setShowBankModal(false)}
                >
                  ✕ Close
                </button>
              </div>
            </div>

            <form className="bank-add-form" onSubmit={handleAddBankQuestion}>
              <input
                type="text"
                placeholder="Subject"
                value={newBankQ.subject}
                onChange={(e) => setNewBankQ({ ...newBankQ, subject: e.target.value })}
                required
              />
              <input
                type="text"
                placeholder="Unit / Topic"
                value={newBankQ.unit}
                onChange={(e) => setNewBankQ({ ...newBankQ, unit: e.target.value })}
                required
              />
              <select
                value={newBankQ.marks}
                onChange={(e) => setNewBankQ({ ...newBankQ, marks: Number(e.target.value) })}
              >
                <option value={2}>2 Marks</option>
                <option value={5}>5 Marks</option>
                <option value={8}>8 Marks</option>
                <option value={10}>10 Marks</option>
              </select>
              <select
                value={newBankQ.difficulty}
                onChange={(e) => setNewBankQ({ ...newBankQ, difficulty: e.target.value })}
              >
                <option>Easy</option>
                <option>Medium</option>
                <option>Hard</option>
              </select>
              <select
                value={newBankQ.bloomLevel}
                onChange={(e) => setNewBankQ({ ...newBankQ, bloomLevel: e.target.value })}
              >
                {BLOOM_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
              <input
                className="bank-q-input"
                type="text"
                placeholder="Enter a new question to add to the bank..."
                value={newBankQ.text}
                onChange={(e) => setNewBankQ({ ...newBankQ, text: e.target.value })}
                required
              />
              <button type="submit" className="mini-btn primary">
                + Add Question
              </button>
            </form>

            {bankError && <p className="form-error">{bankError}</p>}
            {bankUploadInfo && <p className="upload-feedback">{bankUploadInfo}</p>}

            <div className="upload-box compact">
              <div className="upload-box-info">
                <strong>Bulk Import Questions (PDF, CSV, TXT, JSON)</strong>
                <span>Uses the Subject/Unit/Marks above as defaults and skips duplicates automatically.</span>
              </div>
              <label className="upload-btn">
                <input
                  type="file"
                  accept=".pdf,.txt,.md,.csv,.json"
                  onChange={handleBankFileUpload}
                  disabled={isUploadingBank}
                />
                {isUploadingBank ? 'Importing...' : '📥 Upload Question File'}
              </label>
            </div>

            <div className="bank-filter-bar">
              <input
                type="text"
                placeholder="Search questions, subject, or unit..."
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
              />
              <select
                value={bankFilterDiff}
                onChange={(e) => setBankFilterDiff(e.target.value)}
              >
                <option value="All">All Difficulties</option>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
              <select
                value={bankFilterBloom}
                onChange={(e) => setBankFilterBloom(e.target.value)}
              >
                <option value="All">All Bloom Levels</option>
                {BLOOM_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
              <select
                value={bankFilterStatus}
                onChange={(e) => setBankFilterStatus(e.target.value)}
              >
                <option value="All">All Status</option>
                <option value="Fresh">Fresh Only</option>
                <option value="Used">Used Only</option>
              </select>
            </div>

            <div className="bank-list">
              {filteredBankQuestions.map((q) => (
                <div key={q.id} className={`bank-item ${q.used ? 'used' : ''}`}>
                  <div>
                    <p>{q.text}</p>
                    <div className="q-tags">
                      <span className="tag">{q.subject}</span>
                      <span className="tag">{q.unit}</span>
                      <span className="tag">{q.marks}M</span>
                      <span className="tag">{q.difficulty}</span>
                      <span className="tag bloom">
                        {q.bloomLevel || inferBloomLevel(q.text, q.difficulty)}
                      </span>
                    </div>
                  </div>
                  <div className="bank-item-actions">
                    <span className={`status-pill ${q.used ? 'used' : 'fresh'}`}>
                      {q.used ? 'Used' : 'Fresh'}
                    </span>
                    <button
                      type="button"
                      className="mini-btn"
                      onClick={() => handleDeleteBankQuestion(q.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
              {filteredBankQuestions.length === 0 && (
                <p className="empty-state">No questions match your current filters.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {showHistoryModal && (
        <div className="modal-backdrop no-print" onClick={() => setShowHistoryModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Saved Question Papers ({savedPapers.length})</h3>
                <p>Reload any draft or finalized paper to review or export again.</p>
              </div>
              <button
                type="button"
                className="mini-btn"
                onClick={() => setShowHistoryModal(false)}
              >
                ✕ Close
              </button>
            </div>

            <div className="bank-list">
              {savedPapers.length === 0 ? (
                <p className="empty-state">No papers generated yet. Generate your first paper below!</p>
              ) : (
                savedPapers.map((paper) => (
                  <div key={paper.id} className="bank-item">
                    <div>
                      <strong>{paper.subject}</strong> — {paper.examTitle} ({paper.totalMarks} Marks)
                      <div className="q-tags">
                        <span className="tag">{paper.collegeName}</span>
                        <span className="tag">{paper.questions.length} questions</span>
                        {paper.version && <span className="tag source">v{paper.version}</span>}
                        <span className="tag">
                          {new Date(paper.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {Array.isArray(paper.versions) && paper.versions.length > 1 && (
                        <div className="version-pills">
                          <span>Versions:</span>
                          {paper.versions.slice(0, 4).map((v) => (
                            <button
                              key={v.version}
                              type="button"
                              className="mini-btn"
                              onClick={() => handleRestoreVersion(paper.id, v.version)}
                              title={`${v.note} (${new Date(v.savedAt).toLocaleTimeString()})`}
                            >
                              Restore v{v.version}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="bank-item-actions">
                      <span
                        className={`status-pill ${
                          paper.status === 'finalized' ? 'fresh' : 'pending-pill'
                        }`}
                      >
                        {paper.status === 'finalized' ? 'Finalized' : 'Draft'}
                      </span>
                      <button
                        type="button"
                        className="mini-btn primary"
                        onClick={() => loadPaperFromHistory(paper)}
                      >
                        Open
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {showAnalyticsModal && analyticsData && (
        <div className="modal-backdrop no-print" onClick={() => setShowAnalyticsModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Academic Analytics Dashboard</h3>
                <p>Live overview of question bank health, Bloom&apos;s distribution, and paper output.</p>
              </div>
              <button
                type="button"
                className="mini-btn"
                onClick={() => setShowAnalyticsModal(false)}
              >
                ✕ Close
              </button>
            </div>

            <div className="analytics-kpis">
              <div className="kpi-card">
                <span>Total Bank Questions</span>
                <strong>{analyticsData.totalQuestions}</strong>
              </div>
              <div className="kpi-card">
                <span>Fresh / Unused</span>
                <strong>{analyticsData.freshQuestions}</strong>
              </div>
              <div className="kpi-card">
                <span>Papers Generated</span>
                <strong>{analyticsData.totalPapers}</strong>
              </div>
              <div className="kpi-card">
                <span>Finalized Papers</span>
                <strong>{analyticsData.finalizedPapers}</strong>
              </div>
              <div className="kpi-card">
                <span>Duplicates Blocked</span>
                <strong>{analyticsData.duplicatesBlocked ?? 0}</strong>
              </div>
              <div className="kpi-card">
                <span>Approval Rate</span>
                <strong>
                  {analyticsData.approvalStats?.total
                    ? `${Math.round(
                        (analyticsData.approvalStats.approved /
                          analyticsData.approvalStats.total) *
                          100
                      )}%`
                    : '0%'}
                </strong>
              </div>
            </div>

            <div className="analytics-grid">
              <div className="analytics-panel">
                <h4>Bloom&apos;s Taxonomy Distribution</h4>
                {Object.entries(analyticsData.byBloom || {}).map(([lvl, count]) => {
                  const pct = analyticsData.totalQuestions
                    ? Math.round((count / analyticsData.totalQuestions) * 100)
                    : 0;
                  return (
                    <div key={lvl} className="bar-row">
                      <span>{lvl}</span>
                      <div className="bar-track">
                        <div className="bar-fill bloom" style={{ width: `${pct}%` }}></div>
                      </div>
                      <strong>{count}</strong>
                    </div>
                  );
                })}
              </div>

              <div className="analytics-panel">
                <h4>Difficulty &amp; Subject Breakdown</h4>
                {Object.entries(analyticsData.byDifficulty || {}).map(([diff, count]) => {
                  const pct = analyticsData.totalQuestions
                    ? Math.round((count / analyticsData.totalQuestions) * 100)
                    : 0;
                  return (
                    <div key={diff} className="bar-row">
                      <span>{diff}</span>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${pct}%` }}></div>
                      </div>
                      <strong>{count}</strong>
                    </div>
                  );
                })}
                <div className="subject-pills">
                  {Object.entries(analyticsData.bySubject || {}).map(([subj, count]) => (
                    <span key={subj} className="tag">
                      {subj}: {count}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAuthModal && (
        <div className="modal-backdrop no-print" onClick={() => setShowAuthModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Role-Based Access</h3>
                <p>Select a role to sign in with an HMAC-signed session token.</p>
              </div>
              <button
                type="button"
                className="mini-btn"
                onClick={() => setShowAuthModal(false)}
              >
                ✕ Close
              </button>
            </div>
            <div className="bank-list">
              {authRoles.map((u) => (
                <div key={u.id} className="bank-item">
                  <div>
                    <strong>{u.name}</strong> ({u.role})
                    <div className="q-tags">
                      <span className="tag">{u.email}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="mini-btn primary"
                    onClick={() => handleRoleLogin(u.email)}
                  >
                    {currentUser?.email === u.email ? 'Active' : `Sign in as ${u.role}`}
                  </button>
                </div>
              ))}
              {currentUser && (
                <button type="button" className="secondary-button" onClick={handleLogout}>
                  Sign Out ({currentUser.name})
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <section className="about no-print" id="about">
        <span className="section-eyebrow">BUILT FOR BETTER LEARNING</span>
        <h2>
          Less time creating papers.
          <br />
          More time inspiring learning.
        </h2>
        <p>PaperGen AI — an AI-powered question paper generation project built for IGNITE 2026.</p>
      </section>

      <footer className="no-print">
        <Logo />
        <p>© 2026 PaperGen AI | IGNITE Hackathon</p>
      </footer>
    </>
  );
}

export default App;
