import { AlignmentType, Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';

/**
 * Triggers the browser's print dialog (with @media print styling) to save as PDF.
 */
export function exportPaperToPDF() {
  window.print();
}

/**
 * Exports the formatted question paper as a genuine .docx OpenXML Word file.
 */
export async function exportPaperToDocx({
  collegeName,
  department = '',
  semester = '',
  paperCode = '',
  examDate = '',
  setLabel = '',
  examTitle,
  subject,
  duration,
  totalMarks,
  instructions = [],
  questions = [],
  sections = [],
}) {
  const children = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      children: [new TextRun({ text: collegeName || 'INSTITUTION NAME', bold: true, size: 32 })],
    }),
  ];

  if (department || semester) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text: [department, semester].filter(Boolean).join(' • '),
            size: 22,
          }),
        ],
      })
    );
  }

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `${examTitle}${setLabel ? ` — SET ${setLabel}` : ''}`,
          bold: true,
          size: 26,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: `Subject: ${subject}${paperCode ? `  |  Paper Code: ${paperCode}` : ''}`,
          bold: true,
          size: 22,
        }),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Duration: ${duration}${examDate ? `  |  Date: ${examDate}` : ''}  |  Max. Marks: ${totalMarks}`,
          bold: true,
          size: 21,
        }),
      ],
      spacing: { before: 120, after: 160 },
    }),
    new Paragraph({
      children: [new TextRun({ text: 'Instructions:', bold: true, size: 22 })],
    }),
    ...instructions.map(
      (inst) =>
        new Paragraph({
          text: `• ${inst}`,
          spacing: { after: 60 },
        })
    )
  );

  const sectionNames = [...new Set(questions.map((q) => q.section || 'A'))].sort();
  let runningNumber = 1;

  for (const secName of sectionNames) {
    const items = questions.filter((q) => (q.section || 'A') === secName);
    const secMeta = sections.find((s) => s.name === secName);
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

    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 220, after: 100 },
        children: [
          new TextRun({
            text: `SECTION ${secName} — ${attemptNote} (${secMarks} Marks)`,
            bold: true,
            size: 24,
          }),
        ],
      })
    );

    for (const q of items) {
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [
            new TextRun({ text: `${runningNumber}. `, bold: true, size: 22 }),
            ...(q.alternative ? [new TextRun({ text: '(a) ', bold: true, size: 22 })] : []),
            new TextRun({ text: `${q.text}  `, size: 22 }),
            new TextRun({ text: `[${q.marks} M]`, bold: true, size: 21 }),
          ],
        })
      );

      if (q.alternative) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: '— OR —', bold: true, size: 20 })],
          }),
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({ text: '    (b) ', bold: true, size: 22 }),
              new TextRun({ text: q.alternative.text, size: 22 }),
            ],
          })
        );
      }

      runningNumber += 1;
    }
  }

  const doc = new Document({
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeSubject = subject
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const setSuffix = setLabel ? `-set-${setLabel.toLowerCase()}` : '';
  link.href = url;
  link.download = `${safeSubject || 'question-paper'}${setSuffix}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports the formatted question paper as a Word-compatible .doc file.
 */
export function exportPaperToWord({
  collegeName,
  department = '',
  semester = '',
  paperCode = '',
  examDate = '',
  setLabel = '',
  examTitle,
  subject,
  duration,
  totalMarks,
  instructions,
  questions,
  sections = [],
}) {
  const renderRows = (list, startNum) =>
    list
      .map(
        (q, i) => `
      <tr>
        <td style="padding:6px 8px; vertical-align:top; width:36px;"><strong>${startNum + i}.</strong></td>
        <td style="padding:6px 8px; vertical-align:top;">
          ${q.alternative ? '<strong>(a)</strong> ' : ''}${escapeHtml(q.text)}
          <div style="font-size:11px; color:#555; margin-top:2px;">[Unit: ${escapeHtml(q.unit)} | Difficulty: ${escapeHtml(q.difficulty)}]</div>
          ${
            q.alternative
              ? `<div style="text-align:center; font-weight:bold; margin:6px 0; font-size:10.5pt;">— OR —</div>
                 <div><strong>(b)</strong> ${escapeHtml(q.alternative.text)}</div>
                 <div style="font-size:11px; color:#555; margin-top:2px;">[Unit: ${escapeHtml(q.alternative.unit || q.unit)} | Difficulty: ${escapeHtml(q.alternative.difficulty || q.difficulty)}]</div>`
              : ''
          }
        </td>
        <td style="padding:6px 8px; vertical-align:top; text-align:right; width:70px;"><strong>[${q.marks} M]</strong></td>
      </tr>`
      )
      .join('');

  // Group questions dynamically by section (A, B, C, D, ...)
  const sectionNames = [...new Set(questions.map((q) => q.section || 'A'))].sort();
  let runningNumber = 1;
  const sectionsHtml = sectionNames
    .map((secName) => {
      const items = questions.filter((q) => (q.section || 'A') === secName);
      const secMeta = sections.find((s) => s.name === secName);
      const totalQ = items.length;
      const answerAny = secMeta ? Math.min(totalQ, Number(secMeta.answerAny) || totalQ) : totalQ;
      const marksEach = secMeta ? Number(secMeta.marksPerQuestion) : Number(items[0]?.marks || 0);
      const secMarks = secMeta ? answerAny * marksEach : items.reduce((sum, q) => sum + Number(q.marks), 0);
      const attemptNote =
        answerAny < totalQ
          ? `Answer any ${answerAny} out of ${totalQ} questions`
          : `Answer all ${totalQ} questions`;
      const rows = renderRows(items, runningNumber);
      runningNumber += items.length;
      return `
        <div class="section-title">SECTION ${escapeHtml(secName)} — ${escapeHtml(attemptNote)} (${secMarks} Marks)</div>
        <table class="q-table">${rows}</table>
      `;
    })
    .join('');

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:w="urn:schemas-microsoft-com:office:word"
          xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(subject)} - Question Paper</title>
        <style>
          body { font-family: Calibri, Arial, sans-serif; color: #111; line-height: 1.45; }
          .header { text-align: center; border-bottom: 2px solid #111; padding-bottom: 10px; margin-bottom: 14px; }
          .header h1 { font-size: 18pt; margin: 0; }
          .header h2 { font-size: 13pt; margin: 4px 0; font-weight: normal; }
          .meta { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 10.5pt; }
          .instructions { background: #f5f5f5; padding: 8px 12px; margin-bottom: 14px; font-size: 10pt; }
          .section-title { font-size: 12pt; font-weight: bold; margin: 14px 0 6px; border-bottom: 1px solid #ccc; padding-bottom: 3px; }
          .q-table { width: 100%; border-collapse: collapse; font-size: 11pt; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${escapeHtml(collegeName)}</h1>
          ${department || semester ? `<div>${escapeHtml([department, semester].filter(Boolean).join(' • '))}</div>` : ''}
          <h2>${escapeHtml(examTitle)}${setLabel ? ` — SET ${escapeHtml(setLabel)}` : ''}</h2>
          <div><strong>Subject:</strong> ${escapeHtml(subject)}${paperCode ? ` &nbsp;|&nbsp; <strong>Paper Code:</strong> ${escapeHtml(paperCode)}` : ''}</div>
        </div>
        <table class="meta">
          <tr>
            <td><strong>Time:</strong> ${escapeHtml(duration)}${examDate ? ` &nbsp;|&nbsp; <strong>Date:</strong> ${escapeHtml(examDate)}` : ''}</td>
            <td style="text-align:right;"><strong>Max. Marks:</strong> ${escapeHtml(String(totalMarks))}</td>
          </tr>
        </table>
        <div class="instructions">
          <strong>Instructions:</strong>
          <ul style="margin:4px 0 0 18px; padding:0;">
            ${instructions.map((inst) => `<li>${escapeHtml(inst)}</li>`).join('')}
          </ul>
        </div>
        ${sectionsHtml}
      </body>
    </html>
  `;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeSubject = subject.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  link.href = url;
  const setSuffix = setLabel ? `-set-${setLabel.toLowerCase()}` : '';
  link.download = `${safeSubject || 'question-paper'}${setSuffix}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
