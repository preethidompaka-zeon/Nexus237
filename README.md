# PaperGen AI

An AI-powered, rule-balanced Question Paper Generation System built for **IGNITE 2026 (Problem Statement 4)**.

## Features

- **No Repeat Questions:** Persistent question bank (`server/db.json`) tracks `used` questions, blocks near-duplicates (`>= 75%` similarity) on upload/add, and avoids similar questions (`< 55%`) within a generated paper.
- **Balanced Units & Exact Marks:** Guarantees every entered syllabus unit appears in the paper and matches the selected total marks (`30`, `50`, `70`, or `100`) across sections.
- **Teacher Review Workflow:** Edit questions inline, rephrase, swap with unused bank questions, and approve individually or via **Approve All** before export unlocks.
- **College Templates & Export:** Switch between exam formats (`University Semester Format`, `Mid-Term Assessment Format`, `Quick Unit Test Format`) with an editable college header, and export to **PDF** (`window.print()`) or **Word (`.doc`)**.
- **Syllabus & Question Bank Upload:** Upload `.pdf`, `.txt`, `.md`, `.csv`, or `.json` files to auto-extract syllabus units or bulk-import questions.
- **Paper History:** View and reload previously generated draft or finalized papers.

## Tech Stack

- **Frontend:** React 18, Vite 6
- **Backend:** Node.js, Express 5, Multer, `pdf-parse` (`1.1.1`)
- **Storage:** JSON file persistence (`server/db.json`, auto-seeded on startup)
- **Optional AI:** Google Gemini (`gemini-2.0-flash`) when `GEMINI_API_KEY` is set, with a built-in hybrid fallback engine

## Getting Started

1. **Install dependencies** (if not already installed):
   ```powershell
   npm install
   ```

2. **Run in development mode** (two terminals):
   - Terminal 1 (Backend API on port `5000`):
     ```powershell
     npm run server
     ```
   - Terminal 2 (Frontend dev server on port `5173`, proxying `/api` to `5000`):
     ```powershell
     npm run dev
     ```

3. **Run in production mode** (single server):
   ```powershell
   npm run build
   npm start
   ```

*(In PowerShell, if `npm.ps1` is blocked by execution policy, use `npm.cmd` instead of `npm`.)*

## Optional: Enable Gemini API

Set `GEMINI_API_KEY` before starting the backend server:
```powershell
$env:GEMINI_API_KEY="your-api-key"
npm.cmd run server
```

## API Endpoints

- `GET /api/health` — Server status, active AI mode, and counts
- `GET /api/questions` — List question bank
- `POST /api/questions` — Add a question (with similarity check)
- `POST /api/questions/reset-used` — Reset `used` flags
- `DELETE /api/questions/:id` — Delete a question
- `POST /api/upload` — Upload syllabus or question bank file (`.pdf`, `.txt`, `.md`, `.csv`, `.json`)
- `GET /api/papers` — List saved papers
- `POST /api/papers/generate` — Generate a balanced draft paper
- `PATCH /api/papers/:id` — Update draft edits/approvals
- `POST /api/papers/:id/rephrase` — Rephrase a question
- `POST /api/papers/:id/finalize` — Finalize paper and mark questions as `used`
