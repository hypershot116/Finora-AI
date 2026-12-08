# Finora AI — Agentic Hybrid RAG & Personal Wealth Platform

Finora AI is a full-stack personal finance, wealth management, and AI document intelligence platform built with **React 19, TypeScript, Tailwind CSS, Framer Motion, FastAPI, and PostgreSQL (`pgvector`)**.

- **Live Web App:** https://fin-sight-2-0-two.vercel.app
- **Backend API:** https://finsight-2-0-api.onrender.com
- **Interactive Swagger UI:** https://finsight-2-0-api.onrender.com/docs

---

## Flagship Feature: Agentic Hybrid AI Analyst (Text-to-SQL + `pgvector` RAG)

Unlike single-mode chatbots that hallucinate financial math or ignore uploaded PDFs, Finora AI runs a **three-stage agentic retrieval pipeline** across both structured PostgreSQL ledger tables and unstructured financial documents:

```text
User Question ─▶ LLM Intent Router ─┬─▶ SQL_ONLY    ──▶ Guarded PostgreSQL Text-to-SQL (Tenant-Isolated)
                                    ├─▶ VECTOR_ONLY ──▶ pgvector Cosine Search (768-dim Embeddings)
                                    └─▶ HYBRID      ──▶ Parallel SQL + Vector Retrieval ─▶ Grounded Synthesis
```

### Hybrid RAG Capabilities
- **Dynamic 3-Way Intent Routing:** Classifies every query into **`SQL_ONLY`** (spending totals, multi-month trends, loan/EMI balances), **`VECTOR_ONLY`** (warranties, return windows, bank terms), or **`HYBRID`** (combining live credit card utilization with late-fee clauses from policy PDFs).
- **Self-Healing, Guarded Text-to-SQL Engine:**
  - Enforces read-only `SELECT` / `WITH` queries with a strict forbidden-keyword filter and mandatory tenant isolation (`user_id = :uid`).
  - Anchors rolling multi-month comparisons to completed calendar months (`DATE_TRUNC`) so partial current-month dates never distort averages.
  - Includes an automatic **SQL error-repair retry loop** with `db.rollback()` transaction recovery and formats all figures in the user's active currency (`BDT`, `USD`, `EUR`, `GBP`).
- **Document Knowledge Vault (`pgvector`):**
  - Upload **PDF** (`pypdf`) or **TXT** receipts, warranty certificates, bank policies, and FDR/loan statements.
  - Chunks documents (`800` characters with `120`-character overlap), generates 768-dimensional embeddings (`gemini-embedding-001` / `text-embedding-3-small`), auto-backfills missing vectors, and combines cosine similarity (`<=>`) with lexical keyword fallback.
- **Glass-Box Execution Trace & Rich Formatting:**
  - Every response includes an expandable **Execution Trace** revealing the selected route, router reasoning, exact PostgreSQL query executed, row count, and retrieved document chunks with similarity scores.
  - Renders structured Markdown tables (`react-markdown` + `remark-gfm`) with explicit **From – To** date ranges and plain-English takeaways.
- **Multi-Provider & BYOK Support:** Switch seamlessly between **Groq (`openai/gpt-oss-120b`)**, **Google Gemini (`gemini-2.5-flash`)**, **OpenAI (`gpt-4o-mini`)**, and **Anthropic (`claude-3-5-haiku`)**, with optional Bring-Your-Own-Key (`localStorage`) overrides.

---

## Core Platform Modules

### 1. Obsidian & Cobalt Liquid-Glass UI (120 FPS / 60 FPS Motion)
- **Cobalt Liquid-Silk Hero Banner:** Displays live net cash flow, active timeframe badge, `+ Add Income` / `- Add Expense` quick-action pills, month switcher, and frosted 2x2 KPI stat tiles.
- **GPU-Composited Framer Motion:** Custom primitives (`MotionPrimitives.tsx`) animating strictly `transform` and `opacity` for 120Hz/60Hz spring pill navigation, staggered bento card reveals, and micro-shake feedback banners.

### 2. Cash Flow & Interactive Transaction Ledger
- **Multi-Timeframe Analytics:** Instant aggregation across **7D (`1/4 Mo`), 1M, 3M (`1Q`), 1Y, 5Y, and 10Y** windows with dynamic chronological bucketing.
- **Visualizations & Ledger Tools:** Income vs. expense area chart, category breakdown donut chart, quick add/inline edit/delete, search & type filters, **CSV Import & Export**, and monthly category budget progress bars.

### 3. Wealth, FDR & Loan Amortization
- **Accounts & Credit Cards:** Track Checking, Savings, Credit Cards (live utilization % and high-utilization warnings), and Fixed Deposit Receipts (interest rate & maturity value projections).
- **Loans & Net Worth:** Track Auto, Mortgage, and Personal loans (principal, remaining balance, APR, monthly EMI, payoff %) alongside a historical net worth timeline.

### 4. Monthly AI Snapshot, Tax Estimator & Demo Mode
- **Monthly AI Snapshot:** One-click monthly spending summary directly on the overview dashboard with custom Groq/Gemini API key overrides.
- **Tax & Auth:** Automated annual income tax estimation, effective tax rate and withheld tax tracking, multi-currency settings, JWT authentication, admin dashboard (`/admin`), and one-click **Demo Login**.

---

## Security & Privacy Architecture

Finora AI implements defense-in-depth protections across the API perimeter, authentication layer, database queries, and Hybrid RAG pipeline:

- **Inspect-Only Swagger UI Lock:** `/docs` defaults to read-only inspection (`supportedSubmitMethods: []`) so visitors can review API schemas without executing calls. Interactive execution unlocks only via a constant-time `SWAGGER_ACCESS_KEY` (`?unlock_key=...` or `X-Swagger-Key`) or an authenticated Admin JWT.
- **Authentication & Account Protection:** Bcrypt password hashing (12 rounds), strong password policy enforcement, 30-minute expiring HS256 JWT access tokens, single-use password-fingerprinted reset tokens, OTP verification with automatic 24-hour ghost-account cleanup, and role-based Admin / Master Admin access controls.
- **API Perimeter, CORS & Security Headers:** Strict CORS origin/method/header allowlists, IP-based `slowapi` rate limiting across login, OTP, password reset, AI insights, document uploads, and RAG queries, plus `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security` headers.
- **Multi-Tenant SQL & RAG Sandboxing:**
  - Every SQL and vector query enforces strict tenant isolation (`user_id = :uid`).
  - Text-to-SQL execution blocks write/DDL keywords, strips SQL comments, validates table references against a strict allowlist (`transactions`, `accounts`, `loans`, `tax_profiles`), and applies a 5-second PostgreSQL `statement_timeout`.
  - Document uploads enforce a 5 MB file limit, 25-page / 40-chunk caps, filename sanitization, and `<document_excerpts>` data-boundary isolation against prompt injection.
- **Input Validation & XSS Prevention:** Finite positive bounds checks on all monetary and loan endpoints, bulk CSV import caps, and HTTPS-only validation on profile avatar URLs.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, TanStack React Query, Recharts, `react-markdown`, `remark-gfm` |
| **Backend** | FastAPI, SQLAlchemy, Pydantic, PyPDF (`pypdf`), HTTPX, JWT Auth |
| **Database & Vector Store** | PostgreSQL with `pgvector` (Neon) |
| **AI Models** | Groq (`openai/gpt-oss-120b`), Gemini (`gemini-2.5-flash`, `gemini-embedding-001`), OpenAI, Anthropic |
| **Deployment** | Vercel (Frontend) & Render (Backend API) |

---

## Local Development Setup

### 1. Backend (FastAPI)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Frontend (Vite + React)
```bash
cd frontend
npm install
echo "VITE_API_URL=http://127.0.0.1:8000" > .env.local
npm run dev -- --port 5173
```