// Chat with your PDF — frontend (React + Tailwind, mobile-first) · v5
//
// Design: Berry Plum + Apricot, "never plain" — gradients, soft blobs,
// dotted paper texture, sticker shadows and glassy headers everywhere.
//
// Screens:
//  1. Home — upload (or sample), library, "Ask across all PDFs", eval summary
//  2. Chat — streaming bubbles, page tags with relevance %, source sheet with
//     highlighted matching sentences, 👍/👎 feedback, Summarize / Quiz /
//     Exam / Flashcards, mic voice input beside the question box
//
// Persistence: server keeps library, history, quiz picks, decks in SQLite
// keyed by an anonymous session id in localStorage.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  askMulti,
  askQuestionStream,
  createFlashcards,
  examPdf,
  fetchDocuments,
  fetchEvalRuns,
  fetchHistory,
  getSessionId,
  gradeCard,
  loadSample,
  quizPdf,
  registerSession,
  removeDocument,
  runEval,
  saveQuizPicks,
  sendFeedback,
  summarizePdf,
  uploadPdf,
} from './api'

const THEME_KEY = 'chatpdf:theme'
const MAX_MB = 10

const Icon = ({ d, className = 'h-5 w-5', fill = false }) => (
  <svg viewBox="0 0 24 24" className={className} fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
)
const I = {
  upload: 'M12 16V4m0 0l-4 4m4-4l4 4M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3',
  file: 'M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5zM14 3v5h5M9 13h6M9 17h6',
  sparkles: 'M12 3l1.7 4.6L18 9.3l-4.3 1.7L12 15.6l-1.7-4.6L6 9.3l4.3-1.7L12 3zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15zM5 16l.7 1.8L7.5 18.5l-1.8.7L5 21l-.7-1.8L2.5 18.5l1.8-.7L5 16z',
  trash: 'M4 7h16M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2m-9 0l1 13h10l1-13M10 11v6M14 11v6',
  moon: 'M21 12.8A9 9 0 1111.2 3 7 7 0 0021 12.8z',
  sun: 'M12 17a5 5 0 100-10 5 5 0 000 10zM12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4l1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  send: 'M12 19V5m0 0l-6 6m6-6l6 6',
  quiz: 'M9 11l3 3L22 4M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11',
  summary: 'M4 6h16M4 12h16M4 18h10',
  x: 'M6 6l12 12M18 6L6 18',
  copy: 'M8 8h12v12H8zM4 4h12v3H5v11H2V4z',
  check: 'M20 6L9 17l-5-5',
  book: 'M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5v14zM4 19.5A2.5 2.5 0 006.5 22H20v-5',
  mic: 'M12 14a3 3 0 003-3V6a3 3 0 10-6 0v5a3 3 0 003 3zM19 10v1a7 7 0 01-14 0v-1M12 18v4M8 22h8',
  cards: 'M4 4h13a1 1 0 011 1v11H5a1 1 0 01-1-1V4zM6 16h12a1 1 0 011 1v3H7a1 1 0 01-1-1v-3zM8 8h6M8 11h4',
  exam: 'M9 4h6M9 2h6a2 2 0 012 2v2H7V4a2 2 0 012-2zM7 6H5a2 2 0 00-2 2v10a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-2M9 13l2 2 4-4',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  thumbUp: 'M7 22V11M2 13v8a1 1 0 001 1h3V12H3a1 1 0 00-1 1zM7 11l4.2-7.2A2 2 0 0114 5.6L13 10h6.4a2 2 0 012 2.4l-1.2 7A2 2 0 0118.2 21H7',
  thumbDown: 'M17 2v11M22 11V3a1 1 0 00-1-1h-3v10h3a1 1 0 001-1zM17 13l-4.2 7.2A2 2 0 0111 18.4L12 14H5.6a2 2 0 01-2-2.4l1.2-7A2 2 0 016.8 3H17',
  layers: 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17l9 5 9-5',
}

function TypingDots() {
  return (
    <span className="inline-flex items-end gap-1" aria-label="Loading">
      {[0, 1, 2].map((i) => (
        <span key={i} className="typing-dot inline-block h-2 w-2 rounded-full bg-current" />
      ))}
    </span>
  )
}

// Highlight sentences in source text that match the question words.
function HighlightedText({ text, question }) {
  if (!question) return <>{text}</>
  const words = question.toLowerCase().match(/[a-z0-9]{3,}/g) || []
  const stop = new Set(['the','and','what','which','explain','please','about','this','that','does','how','why','when','where'])
  const terms = [...new Set(words.filter((w) => !stop.has(w)))]
  if (!terms.length) return <>{text}</>
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')
  const parts = text.split(re)
  return (
    <>
      {parts.map((p, i) =>
        terms.some((t) => p.toLowerCase() === t) ? (
          <mark key={i} style={{ background: 'linear-gradient(180deg, transparent 55%, #ffb287 55%)', color: 'inherit', padding: '0 1px', borderRadius: 3 }}>{p}</mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  )
}

function MessageBubble({ msg, onOpenSource, onFeedback, docId }) {
  const isUser = msg.role === 'user'
  const [fb, setFb] = useState(null)
  async function rate(r) {
    setFb(r)
    try { await sendFeedback(docId, msg.id || null, r) } catch { /* keep UI optimistic */ }
    onFeedback?.(msg.id, r)
  }
  return (
    <div className={`rise-in flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={
          isUser
            ? 'max-w-[85%] rounded-[22px] rounded-br-lg px-4 py-3 text-[15px] leading-relaxed text-white shadow-plumglow'
            : 'card-soft max-w-[88%] rounded-[22px] rounded-bl-lg px-4 py-3 text-[15px] leading-relaxed'
        }
        style={isUser ? { background: 'var(--plum-grad)' } : undefined}
      >
        <div className="whitespace-pre-wrap break-words">
          {msg.text}
          {msg.streaming && <span className="ml-0.5 inline-block h-4 w-2 animate-pulse align-text-bottom" style={{ background: 'var(--apricot)' }} />}
        </div>
        {msg.sources?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {msg.sources.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onOpenSource(s)}
                className="rounded-full px-2.5 py-1 text-xs font-bold shadow-sm transition active:scale-95"
                style={{ background: 'var(--apricot-grad)', color: 'var(--on-apricot)' }}
              >
                {s.filename ? `${s.filename} · ` : ''}Page {s.page}
                {typeof s.score === 'number' && s.score > 0 ? ` · ${Math.round(s.score * 100)}%` : ''}
              </button>
            ))}
          </div>
        )}
        {!isUser && msg.text && !msg.streaming && msg.id && (
          <div className="mt-2.5 flex items-center gap-1.5">
            <span className="text-[11px] font-semibold" style={{ color: 'var(--ink-soft)' }}>Helpful?</span>
            <button type="button" aria-label="Helpful" onClick={() => rate(1)} className="rounded-full p-1.5 transition active:scale-90" style={{ background: fb === 1 ? 'var(--apricot-grad)' : 'var(--card)', color: fb === 1 ? 'var(--on-apricot)' : 'var(--ink-soft)', border: '1px solid var(--line)' }}>
              <Icon d={I.thumbUp} className="h-3.5 w-3.5" />
            </button>
            <button type="button" aria-label="Not helpful" onClick={() => rate(-1)} className="rounded-full p-1.5 transition active:scale-90" style={{ background: fb === -1 ? 'var(--apricot-grad)' : 'var(--card)', color: fb === -1 ? 'var(--on-apricot)' : 'var(--ink-soft)', border: '1px solid var(--line)' }}>
              <Icon d={I.thumbDown} className="h-3.5 w-3.5" />
            </button>
            {fb && <span className="text-[11px]" style={{ color: 'var(--ink-soft)' }}>Thanks — saved</span>}
          </div>
        )}
      </div>
    </div>
  )
}

function SourceSheet({ source, question, onClose }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => { setCopied(false) }, [source])
  if (!source) return null
  async function copyText() {
    try { await navigator.clipboard.writeText(source.text); setCopied(true); setTimeout(() => setCopied(false), 1600) } catch { /* ignore */ }
  }
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/45 backdrop-blur-[2px]" />
      <div className="sheet-up relative max-h-[72dvh] w-full max-w-xl overflow-y-auto rounded-t-[28px] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl" style={{ background: 'var(--card-grad)', borderTop: '1px solid var(--line)' }}>
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full" style={{ background: 'var(--line)' }} />
        <div className="flex items-center justify-between gap-3">
          <span className="rounded-full px-3 py-1 text-sm font-extrabold" style={{ background: 'var(--apricot-grad)', color: 'var(--on-apricot)' }}>
            {source.filename ? `${source.filename} · ` : ''}Page {source.page}
            {typeof source.score === 'number' && source.score > 0 ? ` · ${Math.round(source.score * 100)}% match` : ''}
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={copyText} className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold shadow-sm active:scale-95" style={{ background: 'var(--plum-grad)', color: 'var(--on-plum)' }}>
              {copied ? <Icon d={I.check} className="h-4 w-4" /> : <Icon d={I.copy} className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 shadow-sm active:scale-95" style={{ background: 'var(--card)', color: 'var(--ink-soft)', border: '1px solid var(--line)' }}>
              <Icon d={I.x} className="h-4 w-4" />
            </button>
          </div>
        </div>
        <p className="mt-4 text-[15px] leading-relaxed" style={{ color: 'var(--ink)' }}>
          <HighlightedText text={source.text} question={question} />
        </p>
        <p className="mt-3 text-xs" style={{ color: 'var(--ink-soft)' }}>Exact text from your PDF — highlighted words matched your question.</p>
      </div>
    </div>
  )
}

function QuizCard({ quiz, index, total, onPick, examMode }) {
  const letters = ['A', 'B', 'C', 'D']
  const picked = quiz.picked ?? null
  return (
    <div className="rise-in card-soft rounded-[24px] p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide" style={{ background: examMode ? 'var(--plum-grad)' : 'var(--apricot-grad)', color: examMode ? 'var(--on-plum)' : 'var(--on-apricot)' }}>
          {examMode ? 'Exam' : 'Question'} {index + 1} of {total}
        </span>
        <span className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
          {quiz.topic ? `${quiz.topic} · ` : ''}Page {quiz.page}
        </span>
      </div>
      <p className="mt-3 text-[15px] font-bold" style={{ color: 'var(--ink)' }}>{quiz.question}</p>
      <div className="mt-3 grid gap-2">
        {quiz.options.map((opt, i) => {
          const isPicked = picked === i
          const isCorrect = i === quiz.correct_index
          let cls = 'text-slate-800 dark:text-slate-200'
          let style = { background: 'var(--card)', border: '1px solid var(--line)' }
          if (picked !== null && isCorrect) {
            cls = 'text-emerald-900 dark:text-emerald-100'
            style = { background: 'linear-gradient(135deg,#d9f7e3,#bbf0cd)', border: '1.5px solid #34c759' }
          } else if (isPicked && !isCorrect) {
            cls = 'text-rose-900 dark:text-rose-100'
            style = { background: 'linear-gradient(135deg,#ffe3e3,#ffc9c9)', border: '1.5px solid #f28c8c' }
          }
          return (
            <button key={i} type="button" disabled={picked !== null} onClick={() => onPick(i)}
              className={`rounded-2xl px-3.5 py-2.5 text-left text-sm font-semibold transition active:scale-[0.99] ${cls}`} style={style}>
              <span className="mr-2 font-extrabold opacity-70">{letters[i]}.</span>{opt}
              {picked !== null && isCorrect ? ' ✓' : ''}{isPicked && !isCorrect ? ' ✗' : ''}
            </button>
          )
        })}
      </div>
      {picked !== null && (
        <p className="rise-in mt-3 rounded-2xl p-3 text-sm font-medium" style={{ background: 'linear-gradient(135deg, var(--apricot) 0%, transparent 130%)', color: 'var(--ink)' }}>
          <strong>{picked === quiz.correct_index ? 'Correct! ' : 'Not quite. '}</strong>{quiz.explanation}
        </p>
      )}
    </div>
  )
}

function QuizProgress({ questions, report, examMode }) {
  const total = questions.length
  const answered = questions.filter((q) => q.picked !== null && q.picked !== undefined).length
  const correct = questions.filter((q) => q.picked === q.correct_index).length
  const done = total > 0 && answered === total
  const pct = total ? Math.round((answered / total) * 100) : 0
  const confetti = useMemo(
    () =>
      done
        ? Array.from({ length: 18 }, (_, i) => ({
            left: `${(i * 53) % 100}%`, delay: `${(i % 6) * 0.08}s`,
            color: ['#7c2358', '#f28c5a', '#ffb287', '#d06ba8', '#e9b949'][i % 5], round: i % 3 === 0,
          }))
        : [],
    [done],
  )
  const rep = report || (done ? { percent: total ? Math.round((correct / total) * 100) : 0, topics: [], weak_topics: [] } : null)
  return (
    <div className="rise-in card-soft relative overflow-hidden rounded-[24px] p-4">
      {done && confetti.map((c, i) => (
        <span key={i} className="confetti-piece pointer-events-none absolute top-0 h-2.5 w-2.5"
          style={{ left: c.left, animationDelay: c.delay, background: c.color, borderRadius: c.round ? '9999px' : '3px' }} />
      ))}
      <div className="flex items-center justify-between">
        <p className="text-sm font-extrabold" style={{ color: 'var(--ink)' }}>
          {done
            ? examMode
              ? `Exam report · ${correct}/${total} (${rep.percent}%)`
              : correct === total ? 'Perfect score! You smashed it' : `You scored ${correct}/${total} — great effort!`
            : `${examMode ? 'Exam' : 'Quiz'} progress · ${answered}/${total}`}
        </p>
        <span className="text-xs font-bold" style={{ color: 'var(--ink-soft)' }}>{pct}%</span>
      </div>
      <div className="mt-2.5 h-3 overflow-hidden rounded-full" style={{ background: 'var(--line)' }}>
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: 'linear-gradient(90deg, var(--plum) 0%, var(--apricot) 100%)' }} />
      </div>
      {done && rep?.weak_topics?.length > 0 && (
        <p className="rise-in mt-2.5 text-xs font-medium" style={{ color: 'var(--ink-soft)' }}>
          Focus next on: <strong style={{ color: 'var(--plum)' }}>{rep.weak_topics.join(', ')}</strong>
          {rep.topics?.length > 0 && <> — per-topic: {rep.topics.map((t) => `${t.topic} ${t.correct}/${t.total}`).join(' · ')}</>}
        </p>
      )}
      {done && !rep?.weak_topics?.length && (
        <p className="rise-in mt-2 text-xs font-medium" style={{ color: 'var(--ink-soft)' }}>
          {correct === total ? 'Every answer correct — this topic is officially yours.' : 'Tap Quiz / Exam again for a fresh round whenever you feel ready.'}
        </p>
      )}
    </div>
  )
}

// Flashcard deck viewer: tap to flip, grade Again/Know (Leitner spaced repetition).
function FlashcardDeck({ deck, onGrade }) {
  const [idx, setIdx] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [knownCount, setKnownCount] = useState(0)
  const cards = deck.cards || []
  const card = cards[idx]
  if (!cards.length) return null
  if (idx >= cards.length) {
    return (
      <div className="rise-in card-soft rounded-[24px] p-5 text-center">
        <p className="text-lg font-extrabold" style={{ color: 'var(--ink)' }}>Deck done!</p>
        <p className="mt-1 text-sm" style={{ color: 'var(--ink-soft)' }}>You marked {knownCount}/{cards.length} as known. Cards you missed come back in 10 minutes.</p>
        <button type="button" onClick={() => { setIdx(0); setFlipped(false); setKnownCount(0) }}
          className="sticker mt-4 rounded-full px-5 py-2.5 text-sm font-extrabold active:scale-95" style={{ background: 'var(--apricot-grad)', color: 'var(--on-apricot)' }}>
          Review again
        </button>
      </div>
    )
  }
  function grade(known) {
    onGrade?.(card.card_id, known)
    if (known) setKnownCount((c) => c + 1)
    setFlipped(false)
    setTimeout(() => setIdx((i) => i + 1), 120)
  }
  return (
    <div className="rise-in card-soft rounded-[24px] p-4">
      <div className="flex items-center justify-between">
        <span className="rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide" style={{ background: 'var(--plum-grad)', color: 'var(--on-plum)' }}>
          Card {idx + 1} of {cards.length}
        </span>
        <span className="text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>Page {card.page} · Box {card.box}</span>
      </div>
      <button type="button" onClick={() => setFlipped(!flipped)} aria-label="Flip card"
        className="mt-3 flex min-h-[130px] w-full items-center justify-center rounded-[20px] px-4 py-5 text-center transition active:scale-[0.99]"
        style={{ background: flipped ? 'var(--apricot-grad)' : 'var(--plum-grad)', color: flipped ? 'var(--on-apricot)' : 'var(--on-plum)', boxShadow: 'var(--shadow-soft)' }}>
        <span>
          <span className="block text-[11px] font-extrabold uppercase tracking-widest opacity-80">{flipped ? 'Answer' : 'Question — tap to flip'}</span>
          <span className="mt-2 block text-[16px] font-bold leading-relaxed">{flipped ? card.back : card.front}</span>
        </span>
      </button>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => grade(false)} className="flex-1 rounded-full px-4 py-2.5 text-sm font-extrabold active:scale-95" style={{ background: 'linear-gradient(135deg,#ffe3e3,#ffc9c9)', color: '#8a1f1f', border: '1px solid #f3b8b8' }}>
          Again
        </button>
        <button type="button" onClick={() => grade(true)} className="sticker flex-1 rounded-full px-4 py-2.5 text-sm font-extrabold active:scale-95" style={{ background: 'var(--apricot-grad)', color: 'var(--on-apricot)' }}>
          I know this
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Home screen
// ---------------------------------------------------------------------------

function HomeScreen({ documents, onOpen, onRemove, onUpload, onSample, onMultiAsk, busy, error, setError, loadingLib }) {
  const fileRef = useRef(null)
  const [dragOver, setDragOver] = useState(false)
  const [multiQ, setMultiQ] = useState('')
  const [multiBusy, setMultiBusy] = useState(false)
  const [multiResult, setMultiResult] = useState(null)
  const [evalBusy, setEvalBusy] = useState(false)
  const [evalResult, setEvalResult] = useState(null)
  const [evalRuns, setEvalRuns] = useState([])

  function handleFile(file) {
    if (!file) return
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`That PDF is ${(file.size / 1024 / 1024).toFixed(1)} MB — the limit is 10 MB. Please choose a smaller file.`)
      return
    }
    setError('')
    onUpload(file)
  }

  async function submitMulti(e) {
    e.preventDefault()
    const q = multiQ.trim()
    if (!q || multiBusy) return
    setMultiBusy(true); setMultiResult(null)
    try {
      const data = await askMulti(q)
      setMultiResult(data)
      onMultiAsk?.(data)
    } catch (err) {
      setMultiResult({ answer: err.message, sources: [] })
    } finally { setMultiBusy(false) }
  }

  async function runEvaluation() {
    if (!documents.length || evalBusy) return
    setEvalBusy(true)
    try {
      const data = await runEval(documents[0].doc_id)
      setEvalResult(data)
      const runs = await fetchEvalRuns(documents[0].doc_id).catch(() => ({ runs: [] }))
      setEvalRuns(runs.runs || [])
    } catch (err) {
      setEvalResult({ error: err.message })
    } finally { setEvalBusy(false) }
  }

  return (
    <div className="relative mx-auto w-full max-w-xl px-4 pb-10 pt-6">
      <div className="blob float-soft -right-10 -top-6 h-44 w-44" style={{ background: 'radial-gradient(circle, rgba(242,140,90,.55), transparent 70%)' }} />
      <div className="blob -left-14 top-40 h-40 w-40" style={{ background: 'radial-gradient(circle, rgba(208,107,168,.45), transparent 70%)' }} />

      <div className="relative text-center">
        <div className="float-soft mx-auto flex h-20 w-20 items-center justify-center rounded-[26px] text-white shadow-plumglow" style={{ background: 'var(--plum-grad)' }}>
          <Icon d={I.book} className="h-10 w-10" />
        </div>
        <h1 className="mt-4 text-[32px] font-extrabold leading-tight tracking-tight" style={{ color: 'var(--ink)' }}>
          What are we studying{' '}
          <span style={{ background: 'linear-gradient(120deg, var(--plum) 0%, var(--apricot) 90%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>today?</span>
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
          Upload your notes or textbook chapter, then ask questions, get a summary, flashcards or an exam — answers come only from your PDFs, with page numbers.
        </p>
      </div>

      {error && (
        <div className="rise-in relative mt-5 rounded-[20px] p-4 text-sm font-semibold shadow-sm" style={{ background: 'linear-gradient(135deg,#ffe3e3,#ffd9d9)', color: '#8a1f1f', border: '1px solid #f3b8b8' }} role="alert">{error}</div>
      )}

      <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="hidden"
        onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = '' }} />
      <button type="button" disabled={busy} onClick={() => fileRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }} onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files?.[0]) }}
        className="relative mt-6 flex w-full flex-col items-center gap-2 overflow-hidden rounded-[28px] px-5 py-6 text-white transition active:scale-[0.98] disabled:opacity-70"
        style={{ background: 'var(--plum-grad)', boxShadow: dragOver ? '0 0 0 4px var(--apricot), var(--shadow-plum)' : 'var(--shadow-plum)', transform: dragOver ? 'scale(1.015)' : undefined }}>
        <span className="dot-grid absolute inset-0 opacity-40" />
        <span className="relative flex h-14 w-14 items-center justify-center rounded-full text-white sticker" style={{ background: 'var(--apricot-grad)', color: 'var(--on-apricot)' }}>
          {busy ? <TypingDots /> : <Icon d={I.upload} className="h-7 w-7" />}
        </span>
        <span className="relative text-lg font-extrabold">{busy ? 'Reading your PDF…' : 'Upload a PDF'}</span>
        <span className="relative text-sm font-medium opacity-90">{busy ? 'Extracting text · scanning pages · indexing meanings' : 'Tap to choose, or drop a file here · Max 10 MB · scanned PDFs OK (OCR)'}</span>
      </button>

      <button type="button" disabled={busy} onClick={onSample}
        className="card-soft relative mt-3 flex w-full items-center justify-center gap-2 rounded-[22px] px-5 py-3.5 font-bold transition active:scale-[0.98] disabled:opacity-60" style={{ color: 'var(--plum)' }}>
        <Icon d={I.sparkles} className="h-5 w-5" /> Try the sample PDF — Photosynthesis
      </button>

      {/* Multi-PDF chat: ask across the whole library */}
      {documents.length > 0 && (
        <div className="card-soft relative mt-5 rounded-[24px] p-4">
          <p className="flex items-center gap-2 text-sm font-extrabold" style={{ color: 'var(--ink)' }}>
            <Icon d={I.layers} className="h-5 w-5" /> Ask across all your PDFs
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--ink-soft)' }}>Searches {documents.length} document{documents.length === 1 ? '' : 's'} at once and cites file + page.</p>
          <form onSubmit={submitMulti} className="mt-3 flex items-end gap-2">
            <input value={multiQ} onChange={(e) => setMultiQ(e.target.value)} placeholder="e.g. Compare photosynthesis and respiration…"
              enterKeyHint="send" className="min-w-0 flex-1 rounded-full px-4 py-3 text-[16px] outline-none" style={{ background: 'var(--card)', color: 'var(--ink)', border: '1.5px solid var(--line)' }} />
            <button type="submit" disabled={multiBusy || !multiQ.trim()} aria-label="Ask across PDFs"
              className="sticker-plum flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition active:scale-95 disabled:opacity-40" style={{ background: 'var(--plum-grad)' }}>
              {multiBusy ? <TypingDots /> : <Icon d={I.send} className="h-5 w-5" />}
            </button>
          </form>
          {multiResult && (
            <div className="rise-in mt-3 rounded-[18px] p-3.5 text-sm leading-relaxed" style={{ background: 'var(--card)', border: '1px solid var(--line)', color: 'var(--ink)' }}>
              <div className="whitespace-pre-wrap">{multiResult.answer}</div>
              {multiResult.sources?.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {multiResult.sources.map((s, i) => (
                    <span key={i} className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ background: 'var(--apricot-grad)', color: 'var(--on-apricot)' }}>
                      {s.filename} · Page {s.page}{typeof s.score === 'number' && s.score > 0 ? ` · ${Math.round(s.score * 100)}%` : ''}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Evaluation dashboard */}
      {documents.length > 0 && (
        <div className="card-soft relative mt-4 rounded-[24px] p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-sm font-extrabold" style={{ color: 'var(--ink)' }}>
              <Icon d={I.chart} className="h-5 w-5" /> Retrieval quality
            </p>
            <button type="button" onClick={runEvaluation} disabled={evalBusy}
              className="rounded-full px-3.5 py-2 text-xs font-extrabold transition active:scale-95 disabled:opacity-50" style={{ background: 'var(--plum-grad)', color: 'var(--on-plum)' }}>
              {evalBusy ? 'Running…' : 'Run evaluation'}
            </button>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--ink-soft)' }}>Tests semantic + keyword retrieval on your newest PDF: hit-rate, relevance and speed.</p>
          {evalResult?.summary && (
            <div className="rise-in mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                ['Hit-rate', `${Math.round(evalResult.summary.hit_rate * 100)}%`],
                ['Avg relevance', `${Math.round((evalResult.summary.avg_top_score || 0) * 100)}%`],
                ['Avg time', `${Math.round(evalResult.summary.avg_ms)} ms`],
              ].map(([label, val]) => (
                <div key={label} className="rounded-[16px] p-2.5" style={{ background: 'var(--card)', border: '1px solid var(--line)' }}>
                  <p className="text-base font-extrabold" style={{ color: 'var(--plum)' }}>{val}</p>
                  <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--ink-soft)' }}>{label}</p>
                </div>
              ))}
            </div>
          )}
          {evalResult?.error && <p className="mt-2 text-sm" style={{ color: '#8a1f1f' }}>{evalResult.error}</p>}
          {evalRuns.length > 0 && (
            <p className="mt-2.5 text-xs" style={{ color: 'var(--ink-soft)' }}>
              Past runs: {evalRuns.slice(0, 4).map((r) => `${r.hits}/${r.total} hits · ${Math.round(r.avg_score * 100)}%`).join(' · ')}
            </p>
          )}
        </div>
      )}

      <h2 className="relative mt-8 text-sm font-extrabold uppercase tracking-wider" style={{ color: 'var(--ink-soft)' }}>Your PDFs</h2>
      {loadingLib ? (
        <p className="card-soft relative mt-3 rounded-[22px] p-4 text-sm" style={{ color: 'var(--ink-soft)' }}><TypingDots /> Loading your library…</p>
      ) : documents.length === 0 ? (
        <p className="card-soft relative mt-3 rounded-[22px] p-4 text-sm leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
          Nothing here yet. Upload a PDF above and it will be saved here — your chats, flashcards and quiz answers stay even if you close the app.
        </p>
      ) : (
        <ul className="relative mt-3 grid gap-2.5">
          {documents.map((d, idx) => (
            <li key={d.doc_id} className="card-soft flex items-center gap-1 rounded-[22px] p-2 transition active:scale-[0.99]">
              <button type="button" onClick={() => onOpen(d)} className="flex min-w-0 flex-1 items-center gap-3 p-2 text-left">
                <span className="flex h-12 w-12 shrink-0 rotate-[-4deg] items-center justify-center rounded-2xl shadow-md"
                  style={{ background: idx % 2 === 0 ? 'var(--plum-grad)' : 'var(--apricot-grad)', color: idx % 2 === 0 ? 'var(--on-plum)' : 'var(--on-apricot)' }}>
                  <Icon d={I.file} className="h-6 w-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold" style={{ color: 'var(--ink)' }}>{d.filename}</span>
                  <span className="block text-xs font-medium" style={{ color: 'var(--ink-soft)' }}>{d.pages} pages · opened {new Date(d.opened_at).toLocaleDateString()}</span>
                </span>
                <span className="text-xl font-light" style={{ color: 'var(--ink-soft)' }}>›</span>
              </button>
              <button type="button" aria-label={`Remove ${d.filename}`} onClick={() => onRemove(d.doc_id)}
                className="shrink-0 rounded-full p-2.5 transition hover:text-rose-500 active:scale-90" style={{ color: 'var(--ink-soft)' }}>
                <Icon d={I.trash} className="h-5 w-5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="relative mt-8 text-center text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
        Your chats are saved automatically — reopen any PDF to pick up where you left off.
        <br />Tip: use your browser's “Add to Home Screen” to install this app.
      </p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Chat screen
// ---------------------------------------------------------------------------

const SUGGESTIONS = ['Explain the main idea in simple words', 'Key terms and definitions', 'What might be asked in the exam?']

function ChatScreen({ doc, onBack }) {
  const [messages, setMessages] = useState([])
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [busyLabel, setBusyLabel] = useState('')
  const [error, setError] = useState('')
  const [openSource, setOpenSource] = useState(null)
  const [lastQuestion, setLastQuestion] = useState('')
  const [listening, setListening] = useState(false)
  const [voiceSupported, setVoiceSupported] = useState(false)
  const bottomRef = useRef(null)
  const inputRef = useRef(null)
  const recognitionRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    fetchHistory(doc.doc_id)
      .then((data) => {
        if (cancelled) return
        const restored = data.messages.map((m) => ({
          ...m,
          quiz: m.quiz
            ? {
                quiz_id: m.quiz.quiz_id,
                kind: m.quiz.kind || 'quiz',
                report: m.quiz.report,
                questions: m.quiz.questions.map((q, i) => ({ ...q, picked: m.quiz.picks?.[i] ?? null })),
              }
            : undefined,
          deck: m.deck ? { deck_id: m.deck.deck_id, cards: m.deck.cards || [] } : undefined,
        }))
        if (restored.length === 0) {
          restored.push({ role: 'assistant', text: `You're chatting with “${doc.filename}”. Ask me anything about it — or tap a suggestion below. I only answer from this PDF.`, sources: [] })
        }
        setMessages(restored)
      })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoadingHistory(false))
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.doc_id])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages, busy])

  // Voice input support (Web Speech API — Chrome/Edge/Safari; graceful fallback elsewhere)
  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    setVoiceSupported(!!SR)
    return () => { try { recognitionRef.current?.abort() } catch { /* ignore */ } }
  }, [])

  function toggleMic() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) {
      setError('Voice input is not supported in this browser — please type your question instead. (Chrome on Android/desktop works best.)')
      return
    }
    if (listening) {
      try { recognitionRef.current?.stop() } catch { /* ignore */ }
      setListening(false)
      return
    }
    const rec = new SR()
    rec.lang = navigator.language || 'en-US'
    rec.interimResults = true
    rec.continuous = false
    let finalText = ''
    rec.onresult = (ev) => {
      let interim = ''
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i]
        if (r.isFinal) finalText += r[0].transcript
        else interim += r[0].transcript
      }
      setInput((finalText + interim).trim())
    }
    rec.onend = () => { setListening(false); inputRef.current?.focus() }
    rec.onerror = (ev) => {
      setListening(false)
      if (ev.error === 'not-allowed') setError('Microphone permission was denied. Please allow mic access in your browser settings, or type your question.')
      else if (ev.error !== 'aborted') setError('Voice input had a problem — please try again or type your question.')
    }
    recognitionRef.current = rec
    try { rec.start(); setListening(true) } catch { setError('Could not start the microphone. Please try typing instead.') }
  }

  const persistPick = useCallback((quizId, questions) => {
    saveQuizPicks(quizId, questions.map((q) => q.picked ?? null)).catch(() => {})
  }, [])

  function pickAnswer(msgIndex, qIndex, optionIndex) {
    setMessages((prev) =>
      prev.map((m, i) => {
        if (i !== msgIndex || !m.quiz) return m
        const questions = m.quiz.questions.map((q, qi) => (qi === qIndex ? { ...q, picked: optionIndex } : q))
        persistPick(m.quiz.quiz_id, questions)
        return { ...m, quiz: { ...m.quiz, questions } }
      }),
    )
  }

  async function sendQuestion(q) {
    const question = (q ?? input).trim()
    if (!question || busy) return
    setError('')
    setInput('')
    setLastQuestion(question)
    setMessages((m) => [...m, { role: 'user', text: question }, { role: 'assistant', text: '', sources: [], streaming: true }])
    setBusy(true)
    const idx = messages.length + 1
    try {
      await askQuestionStream(doc.doc_id, question, {
        onSources: (sources) => setMessages((m) => m.map((mm, i) => (i === idx ? { ...mm, sources } : mm))),
        onToken: (t) => setMessages((m) => m.map((mm, i) => (i === idx ? { ...mm, text: mm.text + t } : mm))),
        onDone: (info) => setMessages((m) => m.map((mm, i) => (i === idx ? { ...mm, streaming: false, id: info.message_id ?? mm.id } : mm))),
        onError: (msg) => setError(msg),
      })
    } catch (e) {
      setError(e.message)
    } finally {
      setMessages((m) => m.map((mm, i) => (i === idx ? { ...mm, streaming: false } : mm)))
      setBusy(false)
      inputRef.current?.focus()
    }
  }

  async function handleAction(kind) {
    if (busy) return
    setError(''); setBusy(true)
    const labels = { summarize: 'Summarize this PDF', quiz: 'Quiz me', exam: 'Exam mode', flashcards: 'Flashcards' }
    const busyText = {
      summarize: 'Summarizing your PDF…',
      quiz: 'Making your quiz questions…',
      exam: 'Preparing your exam…',
      flashcards: 'Making your flashcards… this can take 10–20 seconds on the free server',
    }
    setBusyLabel(busyText[kind] || '')
    setMessages((m) => [...m, { role: 'user', text: labels[kind] }])
    try {
      if (kind === 'summarize') {
        const data = await summarizePdf(doc.doc_id)
        setMessages((m) => [...m, { role: 'assistant', text: data.answer, sources: data.sources }])
      } else if (kind === 'quiz' || kind === 'exam') {
        const data = kind === 'quiz' ? await quizPdf(doc.doc_id) : await examPdf(doc.doc_id)
        setMessages((m) => [
          ...m,
          { role: 'assistant', text: kind === 'exam' ? 'Exam mode: 10 questions. Answer them all, then check your report!' : 'Here are 5 questions from your PDF. Tap an answer to check yourself!', sources: [] },
          { role: 'assistant', text: '', sources: [], quiz: { quiz_id: data.quiz_id, kind: data.kind, questions: (data.questions || []).map((qq) => ({ ...qq, picked: null })) } },
        ])
      } else if (kind === 'flashcards') {
        const data = await createFlashcards(doc.doc_id)
        setMessages((m) => [
          ...m,
          { role: 'assistant', text: 'Here\'s a flashcard deck from your PDF. Tap a card to flip it, then grade yourself!', sources: [] },
          { role: 'assistant', text: '', sources: [], deck: { deck_id: data.deck_id, cards: data.cards || [] } },
        ])
      }
    } catch (e) { setError(e.message) } finally { setBusy(false); setBusyLabel('') }
  }

  const showSuggestions = !loadingHistory && messages.length <= 1

  return (
    <div className="mx-auto flex h-full w-full max-w-xl flex-col">
      <header className="sticky top-0 z-20 flex items-center gap-2 px-3 py-3 backdrop-blur-xl"
        style={{ background: 'color-mix(in srgb, var(--bg) 72%, transparent)', borderBottom: '1px solid var(--line)' }}>
        <button type="button" onClick={onBack} className="card-soft rounded-full px-3.5 py-2 text-sm font-extrabold active:scale-95" style={{ color: 'var(--plum)' }}>← PDFs</button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold" style={{ color: 'var(--ink)' }}>{doc.filename}</p>
          <p className="text-xs font-medium" style={{ color: 'var(--ink-soft)' }}>{doc.pages} pages · from this PDF only · history saved</p>
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow-md" style={{ background: 'var(--apricot-grad)', color: 'var(--on-apricot)' }}>
          <Icon d={I.sparkles} className="h-4.5 w-4.5" />
        </span>
      </header>

      <div className="chat-scroll flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {loadingHistory ? (
          <div className="flex justify-start"><div className="card-soft rounded-[22px] rounded-bl-lg px-4 py-3" style={{ color: 'var(--ink-soft)' }}><TypingDots /></div></div>
        ) : (
          messages.map((m, i) => (
            <div key={m.id ?? `tmp-${i}`} className="space-y-3">
              {m.text ? <MessageBubble msg={m} docId={doc.doc_id} onOpenSource={setOpenSource} /> : null}
              {m.quiz && <QuizProgress questions={m.quiz.questions} report={m.quiz.report} examMode={m.quiz.kind === 'exam'} />}
              {m.quiz?.questions.map((q, qi) => (
                <QuizCard key={qi} quiz={q} index={qi} total={m.quiz.questions.length} examMode={m.quiz.kind === 'exam'} onPick={(opt) => pickAnswer(i, qi, opt)} />
              ))}
              {m.deck && (
                <FlashcardDeck deck={m.deck} onGrade={(cardId, known) => {
                  gradeCard(cardId, known).catch(() => {})
                  setMessages((prev) => prev.map((mm, mi) => mi !== i || !mm.deck ? mm : {
                    ...mm, deck: { ...mm.deck, cards: mm.deck.cards.map((c) => c.card_id === cardId ? { ...c, box: known ? Math.min(c.box + 1, 5) : 0 } : c) },
                  }))
                }} />
              )}
            </div>
          ))
        )}

        {showSuggestions && (
          <div className="rise-in flex flex-wrap gap-2 pt-1">
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" disabled={busy} onClick={() => sendQuestion(s)}
                className="rounded-full px-3.5 py-2 text-sm font-bold shadow-sm transition active:scale-95 disabled:opacity-50"
                style={{ background: 'var(--apricot-grad)', color: 'var(--on-apricot)' }}>{s}</button>
            ))}
          </div>
        )}

        {busy && !messages.some((m) => m.streaming) && (
          <div className="flex justify-start"><div className="card-soft flex items-center gap-2 rounded-[22px] rounded-bl-lg px-4 py-3 text-sm font-semibold" style={{ color: 'var(--plum)' }}><TypingDots />{busyLabel ? <span>{busyLabel}</span> : null}</div></div>
        )}

        {error && (
          <div className="rise-in rounded-[20px] p-4 text-sm font-semibold" style={{ background: 'linear-gradient(135deg,#ffe3e3,#ffd9d9)', color: '#8a1f1f', border: '1px solid #f3b8b8' }} role="alert">{error}</div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Study actions */}
      <div className="grid grid-cols-4 gap-2 px-4 pb-2">
        <button type="button" disabled={busy} onClick={() => handleAction('summarize')}
          className="flex items-center justify-center gap-1.5 rounded-full px-2 py-2.5 text-[13px] font-extrabold text-white shadow-plumglow transition active:scale-95 disabled:opacity-50" style={{ background: 'var(--plum-grad)' }}>
          <Icon d={I.summary} className="h-4 w-4" /> Summarize
        </button>
        <button type="button" disabled={busy} onClick={() => handleAction('quiz')}
          className="sticker flex items-center justify-center gap-1.5 rounded-full px-2 py-2.5 text-[13px] font-extrabold transition active:scale-95 disabled:opacity-50" style={{ background: 'var(--apricot-grad)', color: 'var(--on-apricot)' }}>
          <Icon d={I.quiz} className="h-4 w-4" /> Quiz me
        </button>
        <button type="button" disabled={busy} onClick={() => handleAction('exam')}
          className="card-soft flex items-center justify-center gap-1.5 rounded-full px-2 py-2.5 text-[13px] font-extrabold transition active:scale-95 disabled:opacity-50" style={{ color: 'var(--plum)' }}>
          <Icon d={I.exam} className="h-4 w-4" /> Exam
        </button>
        <button type="button" disabled={busy} onClick={() => handleAction('flashcards')}
          className="card-soft flex items-center justify-center gap-1.5 rounded-full px-2 py-2.5 text-[13px] font-extrabold transition active:scale-95 disabled:opacity-50" style={{ color: 'var(--plum)' }}>
          <Icon d={I.cards} className="h-4 w-4" /> Cards
        </button>
      </div>

      {/* Question input with mic button beside it */}
      <form className="flex items-end gap-2 px-4 pb-4 pt-1" onSubmit={(e) => { e.preventDefault(); sendQuestion() }}>
        <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)}
          placeholder={listening ? 'Listening… speak now' : 'Ask about this PDF…'} enterKeyHint="send"
          className="min-w-0 flex-1 rounded-full px-4 py-3 text-[16px] outline-none transition focus:ring-2"
          style={{ background: 'var(--card)', color: 'var(--ink)', border: `1.5px solid ${listening ? 'var(--apricot)' : 'var(--line)'}`, boxShadow: 'var(--shadow-soft)' }} />
        <button type="button" onClick={toggleMic} disabled={busy}
          aria-label={listening ? 'Stop voice input' : voiceSupported ? 'Ask by speaking' : 'Voice input (not supported in this browser)'}
          title={voiceSupported ? 'Speak your question' : 'Voice not supported in this browser — type instead'}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-40"
          style={{
            background: listening ? 'linear-gradient(135deg,#ff5a5a,#d92b2b)' : 'var(--apricot-grad)',
            color: listening ? '#fff' : 'var(--on-apricot)',
            boxShadow: listening ? '0 0 0 5px rgba(255,90,90,.25), var(--shadow-pop)' : 'var(--shadow-pop)',
          }}>
          <Icon d={I.mic} className={`h-5 w-5 ${listening ? 'animate-pulse' : ''}`} />
        </button>
        <button type="submit" disabled={busy || !input.trim()} aria-label="Send question"
          className="sticker-plum flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white transition active:scale-95 disabled:opacity-40" style={{ background: 'var(--plum-grad)' }}>
          <Icon d={I.send} className="h-5 w-5" />
        </button>
      </form>
      {listening && (
        <p className="rise-in px-4 pb-3 text-center text-xs font-semibold" style={{ color: '#d92b2b' }}>● Listening… tap the mic again to stop, then tap Send</p>
      )}

      <SourceSheet source={openSource} question={lastQuestion} onClose={() => setOpenSource(null)} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// App shell
// ---------------------------------------------------------------------------

export default function App() {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved) return saved === 'dark'
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  })
  const [documents, setDocuments] = useState([])
  const [loadingLib, setLoadingLib] = useState(true)
  const [current, setCurrent] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light')
  }, [dark])

  const refreshLibrary = useCallback(async () => {
    try {
      getSessionId()
      const data = await registerSession()
      setDocuments(data.documents || [])
    } catch {
      try {
        const data = await fetchDocuments()
        setDocuments(data.documents || [])
      } catch { /* offline / server down */ }
    } finally { setLoadingLib(false) }
  }, [])

  useEffect(() => { refreshLibrary() }, [refreshLibrary])

  async function handleUpload(file) {
    setBusy(true); setError('')
    try {
      const doc = await uploadPdf(file)
      await refreshLibrary()
      setCurrent(doc)
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  async function handleSample() {
    setBusy(true); setError('')
    try {
      const doc = await loadSample()
      await refreshLibrary()
      setCurrent(doc)
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  async function handleRemove(docId) {
    try {
      const data = await removeDocument(docId)
      setDocuments(data.documents || [])
    } catch (e) { setError(e.message) }
  }

  return (
    <div className="dot-grid flex min-h-dvh flex-col" style={{ color: 'var(--ink)' }}>
      <div className="mx-auto flex w-full max-w-xl items-center justify-between px-4 pt-3">
        <span className="flex items-center gap-2 text-sm font-extrabold tracking-tight" style={{ color: 'var(--plum)' }}>
          <span className="flex h-7 w-7 items-center justify-center rounded-lg text-white shadow-md" style={{ background: 'var(--plum-grad)' }}>
            <Icon d={I.book} className="h-4 w-4" />
          </span>
          ChatPDF
        </span>
        <button type="button" onClick={() => setDark(!dark)} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="card-soft flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold transition active:scale-95" style={{ color: 'var(--plum)' }}>
          {dark ? <><Icon d={I.sun} className="h-4 w-4" /> Light</> : <><Icon d={I.moon} className="h-4 w-4" /> Dark</>}
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        {current ? (
          <ChatScreen doc={current} onBack={() => { setCurrent(null); refreshLibrary() }} />
        ) : (
          <HomeScreen documents={documents} onOpen={setCurrent} onRemove={handleRemove} onUpload={handleUpload} onSample={handleSample}
            busy={busy} error={error} setError={setError} loadingLib={loadingLib} />
        )}
      </div>
    </div>
  )
}
