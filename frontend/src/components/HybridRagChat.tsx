import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { api } from '../api';
import { FileText, Upload, Send, Database, Trash2, ArrowDown } from 'lucide-react';
import { SNAPPY_EASE, FeedbackBanner } from './MotionPrimitives';
import { FinoraLogoMark } from './FinoraLogo';

interface DocMeta {
  filename: string;
  category: string;
  chunks: number;
}

interface TracePayload {
  route: string;
  reason: string;
  sql_query: string | null;
  sql_row_count: number;
  retrieved_docs: {
    filename: string;
    category: string;
    similarity: number;
    excerpt: string;
  }[];
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  trace?: TracePayload;
}

const SAMPLE_PROMPTS = [
  'Compare my total salary income vs. rent and food spend in 2026.',
  'What is the warranty coverage and return window on my ASUS monitor?',
  'What is my City Bank Amex utilization and what late fee applies if I miss a due date?',
];

const getRagStorageKey = (): string => {
  try {
    const token = localStorage.getItem('token') || sessionStorage.getItem('token') || '';
    const payloadPart = token.split('.')[1];
    if (payloadPart) {
      const decoded = JSON.parse(atob(payloadPart.replace(/-/g, '+').replace(/_/g, '/')));
      if (decoded?.sub) return `finora_rag_chat_${decoded.sub}`;
    }
  } catch {
    // Fallback to session-scoped key
  }
  return 'finora_rag_chat_active';
};

const readStoredMessages = (key: string): ChatMessage[] => {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as ChatMessage[]) : [];
  } catch {
    return [];
  }
};

const writeStoredMessages = (key: string, items: ChatMessage[]) => {
  try {
    sessionStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
};

export const HybridRagChat: React.FC = () => {
  const storageKey = getRagStorageKey();
  const [docs, setDocs] = useState<DocMeta[]>([]);
  const [provider, setProvider] = useState<string>(
    () => localStorage.getItem('finora_ai_provider') || 'groq'
  );
  const [customApiKey, setCustomApiKey] = useState<string>(
    () => localStorage.getItem('finora_ai_key') || ''
  );
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>(() => readStoredMessages(getRagStorageKey()));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [docCategory, setDocCategory] = useState('RECEIPT');
  const [statusNotice, setStatusNotice] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const chatScrollRef = useRef<HTMLDivElement>(null);

  const notify = (type: 'error' | 'success', text: string) => {
    setStatusNotice({ type, text });
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  const scrollChatToBottom = () => {
    const el = chatScrollRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    });
  };

  useEffect(() => {
    scrollChatToBottom();
  }, [messages, busy]);

  const loadDocs = async () => {
    try {
      const res = await api.get('/api/documents');
      setDocs(res.data.documents || []);
    } catch {
      // Ignore initial load error
    }
  };

  useEffect(() => {
    loadDocs();
  }, []);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('doc_category', docCategory);
      formData.append('provider', provider);
      if (customApiKey.trim()) {
        formData.append('api_key', customApiKey.trim());
      }
      const res = await api.post('/api/documents/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await loadDocs();
      notify('success', `Indexed "${res.data.filename}" (${res.data.chunks_stored} chunk(s)).`);
    } catch (err: any) {
      notify('error', err.response?.data?.detail || 'Document upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDeleteDoc = async (filename: string) => {
    try {
      await api.delete(`/api/documents/${encodeURIComponent(filename)}`);
      await loadDocs();
      notify('success', `Removed "${filename}".`);
    } catch (err: any) {
      notify('error', err.response?.data?.detail || 'Could not delete document.');
    }
  };

  const clearChatHistory = () => {
    sessionStorage.removeItem(storageKey);
    setMessages([]);
  };

  const askQuestion = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || busy) return;
    const withUser: ChatMessage[] = [
      ...readStoredMessages(storageKey),
      { role: 'user', content: trimmed },
    ];
    writeStoredMessages(storageKey, withUser);
    setMessages(withUser);
    setQuestion('');
    setBusy(true);

    try {
      const res = await api.post('/api/ai/hybrid-query', {
        question: trimmed,
        provider,
        api_key: customApiKey.trim() || null,
      });
      const withReply: ChatMessage[] = [
        ...readStoredMessages(storageKey),
        { role: 'assistant', content: res.data.answer, trace: res.data.trace },
      ];
      writeStoredMessages(storageKey, withReply);
      setMessages(withReply);
    } catch (err: any) {
      const withError: ChatMessage[] = [
        ...readStoredMessages(storageKey),
        {
          role: 'assistant',
          content: `Error: ${err.response?.data?.detail || err.message || 'Query failed'}`,
        },
      ];
      writeStoredMessages(storageKey, withError);
      setMessages(withError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Document Knowledge Vault */}
      <div className="obsidian-bento-card p-6 rounded-3xl space-y-4 min-w-0">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center">
            <FileText className="w-5 h-5 mr-2 text-sky-400" /> Document Vault (pgvector)
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Upload PDF or TXT receipts, warranties, or bank terms for semantic RAG retrieval.
          </p>
        </div>

        <FeedbackBanner
          message={statusNotice?.text}
          type={statusNotice?.type || 'info'}
          className={`px-3 py-2 rounded-xl text-xs font-semibold border ${
            statusNotice?.type === 'error'
              ? 'bg-rose-950/70 border-rose-500/40 text-rose-200'
              : 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
          }`}
        />

        <div className="space-y-2.5">
          <select
            value={docCategory}
            onChange={(e) => setDocCategory(e.target.value)}
            className="w-full px-3 py-2 rounded-xl text-xs outline-none"
          >
            <option value="RECEIPT">Receipt / Invoice</option>
            <option value="WARRANTY">Warranty Certificate</option>
            <option value="POLICY">Credit Card / Bank Policy</option>
            <option value="STATEMENT">FDR / Loan Statement</option>
          </select>

          <label className="flex items-center justify-center w-full py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer shadow-lg shadow-blue-600/20 transition-colors">
            <Upload className="w-4 h-4 mr-1.5" />
            {uploading ? 'Indexing Chunks...' : 'Upload PDF or TXT'}
            <input type="file" accept=".pdf,.txt" className="hidden" onChange={handleUpload} disabled={uploading} />
          </label>
        </div>

        <div className="space-y-2 pt-3 border-t border-white/10">
          <div className="text-xs font-semibold text-slate-400">Indexed Documents ({docs.length})</div>
          {docs.map((d) => (
            <div
              key={d.filename}
              className="p-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] flex justify-between items-center gap-2"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100 truncate">{d.filename}</div>
                <div className="text-[11px] text-slate-400">
                  {d.category} • {d.chunks} chunk(s)
                </div>
              </div>
              <button
                onClick={() => handleDeleteDoc(d.filename)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/10 shrink-0 cursor-pointer"
                title="Delete document"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Agentic Hybrid RAG Chat */}
      <div className="lg:col-span-2 obsidian-bento-card p-6 rounded-3xl flex flex-col justify-between min-h-[560px] min-w-0">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center">
                <FinoraLogoMark className="w-5 h-5 mr-2 shrink-0" /> Finora AI Analyst (Text-to-SQL + Vector RAG)
              </h3>
              <p className="text-xs text-slate-400">
                Routes math queries to PostgreSQL and document clauses to pgvector
              </p>
            </div>
            <div className="flex items-center gap-2">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={clearChatHistory}
                  className="px-2.5 py-1.5 rounded-xl text-xs bg-white/[0.06] hover:bg-rose-500/20 border border-white/10 text-slate-300 hover:text-rose-200 transition-colors cursor-pointer"
                >
                  Clear
                </button>
              )}
              <select
                value={provider}
                onChange={(e) => {
                  setProvider(e.target.value);
                  localStorage.setItem('finora_ai_provider', e.target.value);
                }}
                className="px-2.5 py-1.5 rounded-xl text-xs outline-none"
              >
                <option value="groq">Groq GPT-OSS-120B (Free)</option>
                <option value="gemini">Gemini 2.5 Flash (Free)</option>
                <option value="openai">OpenAI GPT-4o-mini (BYOK)</option>
                <option value="anthropic">Claude 3.5 Haiku (BYOK)</option>
              </select>
              <input
                type="password"
                placeholder="Optional API Key"
                value={customApiKey}
                onChange={(e) => {
                  setCustomApiKey(e.target.value);
                  localStorage.setItem('finora_ai_key', e.target.value);
                }}
                className="w-36 px-2.5 py-1.5 rounded-xl text-xs outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {SAMPLE_PROMPTS.map((sp) => (
              <button
                key={sp}
                onClick={() => askQuestion(sp)}
                disabled={busy}
                className="text-left text-xs px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                {sp}
              </button>
            ))}
          </div>

          {/* Auto-Scrolling Messages Viewport */}
          <div className="relative">
            <div
              ref={chatScrollRef}
              className="space-y-3 max-h-[430px] overflow-y-auto pr-1 custom-scrollbar scroll-smooth"
            >
              {messages.length === 0 && (
                <div className="text-sm text-slate-400 py-14 text-center">
                  Ask any question across your 2026 ledger, loans, FDRs, or uploaded receipts.
                </div>
              )}
              <AnimatePresence initial={false}>
                {messages.map((m, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16, ease: SNAPPY_EASE }}
                    className={`p-4 rounded-2xl text-sm ${
                      m.role === 'user'
                        ? 'bg-blue-600 text-white ml-10 shadow-lg shadow-blue-600/20'
                        : 'bg-white/[0.04] border border-white/10 text-slate-100 mr-4'
                    }`}
                  >
                    {m.role === 'user' ? (
                      <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                    ) : (
                      <div className="space-y-2.5 leading-relaxed text-slate-100">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            p: ({ children }) => <p className="leading-relaxed text-slate-100">{children}</p>,
                            strong: ({ children }) => (
                              <strong className="font-semibold text-white">{children}</strong>
                            ),
                            ul: ({ children }) => (
                              <ul className="list-disc pl-5 space-y-1 text-slate-200">{children}</ul>
                            ),
                            ol: ({ children }) => (
                              <ol className="list-decimal pl-5 space-y-1 text-slate-200">{children}</ol>
                            ),
                            table: ({ children }) => (
                              <div className="overflow-x-auto my-2 rounded-xl border border-white/10 bg-slate-950/50">
                                <table className="w-full text-left border-collapse text-xs">
                                  {children}
                                </table>
                              </div>
                            ),
                            thead: ({ children }) => (
                              <thead className="bg-white/[0.06] text-sky-200 font-semibold">
                                {children}
                              </thead>
                            ),
                            th: ({ children }) => (
                              <th className="px-3 py-2 border-b border-white/10 whitespace-nowrap">
                                {children}
                              </th>
                            ),
                            td: ({ children }) => (
                              <td className="px-3 py-2 border-b border-white/[0.06] tabular-nums text-slate-200">
                                {children}
                              </td>
                            ),
                            code: ({ children }) => (
                              <code className="px-1.5 py-0.5 rounded bg-white/10 text-sky-300 text-xs">
                                {children}
                              </code>
                            ),
                          }}
                        >
                          {m.content}
                        </ReactMarkdown>
                      </div>
                    )}

                    {m.trace && (
                      <details
                        onToggle={scrollChatToBottom}
                        className="mt-3 pt-2.5 border-t border-white/10 text-xs text-slate-400"
                      >
                        <summary className="cursor-pointer font-semibold text-sky-400 flex items-center gap-1">
                          <Database className="w-3.5 h-3.5 inline" /> Execution Trace • Route: {m.trace.route} (
                          {m.trace.sql_row_count} SQL rows, {m.trace.retrieved_docs.length} doc chunks)
                        </summary>
                        <div className="mt-2 space-y-2">
                          <div>
                            <span className="font-medium text-slate-200">Router Reason:</span> {m.trace.reason}
                          </div>
                          {m.trace.sql_query && (
                            <pre className="p-2.5 rounded-xl bg-slate-950/90 border border-white/10 text-emerald-300 text-[11px] overflow-x-auto">
                              {m.trace.sql_query}
                            </pre>
                          )}
                          {m.trace.retrieved_docs.map((doc, dIdx) => (
                            <div
                              key={dIdx}
                              className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10"
                            >
                              <div className="font-semibold text-sky-300">
                                {doc.filename} (similarity: {doc.similarity})
                              </div>
                              <div className="text-slate-300 mt-1">{doc.excerpt}</div>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>

              {busy && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 text-xs text-sky-300 mr-4 flex items-center gap-2"
                >
                  <span className="w-2 h-2 rounded-full bg-sky-400 animate-ping" />
                  Querying PostgreSQL ledger & pgvector document store...
                </motion.div>
              )}
            </div>

            {messages.length > 1 && (
              <button
                type="button"
                onClick={scrollChatToBottom}
                title="Jump to latest reply"
                className="absolute bottom-2 right-3 p-1.5 rounded-full bg-slate-900/90 border border-white/15 text-slate-300 hover:text-white shadow-lg cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(question);
          }}
          className="flex gap-2 pt-3 border-t border-white/10 mt-4"
        >
          <input
            className="flex-1 px-3.5 py-2.5 rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500/50"
            placeholder="Ask about spending totals, loan balances, or receipt warranties..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={busy}
          />
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold flex items-center shadow-lg shadow-blue-600/25 disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4 mr-1.5" /> {busy ? 'Analyzing...' : 'Ask'}
          </button>
        </form>
      </div>
    </div>
  );
};
