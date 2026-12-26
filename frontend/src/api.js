// Thin wrappers around the backend API.
// The browser never sees any AI key — all AI calls happen on the server.
//
// Sessions: each device gets a random session id, kept in localStorage.
// The server uses it to remember the student's library, chat history and
// quiz answers across reloads — no login, no passwords.

const SESSION_KEY = 'chatpdf:session_id'

export function getSessionId() {
  let sid = localStorage.getItem(SESSION_KEY)
  if (!sid) {
    sid = (crypto.randomUUID ? crypto.randomUUID() : `s-${Date.now()}-${Math.random().toString(36).slice(2)}`)
    localStorage.setItem(SESSION_KEY, sid)
  }
  return sid
}

async function parseError(res) {
  try {
    const data = await res.json()
    return data.detail || 'Something went wrong. Please try again.'
  } catch {
    return 'Something went wrong. Please try again.'
  }
}

async function postJSON(url, body, timeoutMs = 90000) {
  // Hard timeout so a slow free-tier call can never spin forever.
  // (Render free also sleeps when idle — the first request after idle
  // pays a ~1 min wake-up, hence the generous 90s bound.)
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    })
    if (!res.ok) throw new Error(await parseError(res))
    return await res.json()
  } catch (e) {
    if (e?.name === 'AbortError') {
      throw new Error('This is taking longer than usual — the free server may be waking up or the AI is busy. Please tap the button once more.')
    }
    throw e
  } finally {
    clearTimeout(timer)
  }
}

function withSession(body = {}) {
  return { ...body, session_id: getSessionId() }
}

export const registerSession = () => postJSON('/api/session', withSession())

export function fetchDocuments() {
  return fetch(`/api/documents?session_id=${encodeURIComponent(getSessionId())}`).then(async (res) => {
    if (!res.ok) throw new Error(await parseError(res))
    return res.json()
  })
}

export function removeDocument(docId) {
  return fetch(`/api/documents/${docId}?session_id=${encodeURIComponent(getSessionId())}`, {
    method: 'DELETE',
  }).then(async (res) => {
    if (!res.ok) throw new Error(await parseError(res))
    return res.json()
  })
}

export function fetchHistory(docId) {
  return fetch(`/api/history/${docId}?session_id=${encodeURIComponent(getSessionId())}`).then(async (res) => {
    if (!res.ok) throw new Error(await parseError(res))
    return res.json()
  })
}

export function uploadPdf(file) {
  const form = new FormData()
  form.append('file', file)
  return fetch(`/api/upload?session_id=${encodeURIComponent(getSessionId())}`, {
    method: 'POST',
    body: form,
  }).then(async (res) => {
    if (!res.ok) throw new Error(await parseError(res))
    return res.json()
  })
}

export const loadSample = () => postJSON('/api/sample', withSession())
export const askQuestion = (docId, question) => postJSON('/api/chat', withSession({ doc_id: docId, question }))
export const askMulti = (question) => postJSON('/api/chat/multi', withSession({ question }))
export const summarizePdf = (docId) => postJSON('/api/summarize', withSession({ doc_id: docId }))
export const quizPdf = (docId) => postJSON('/api/quiz', withSession({ doc_id: docId }))
export const examPdf = (docId) => postJSON('/api/exam', withSession({ doc_id: docId }))
export const saveQuizPicks = (quizId, picks) => postJSON('/api/quiz/pick', { quiz_id: quizId, picks })
export const sendFeedback = (docId, messageId, rating) =>
  postJSON('/api/feedback', withSession({ doc_id: docId, message_id: messageId, rating }))
export const createFlashcards = (docId) => postJSON('/api/flashcards', withSession({ doc_id: docId }))
export const gradeCard = (cardId, known) => postJSON('/api/flashcards/grade', { card_id: cardId, known })
export function fetchDeck(deckId) {
  return fetch(`/api/flashcards/${deckId}`).then(async (res) => {
    if (!res.ok) throw new Error(await parseError(res))
    return res.json()
  })
}
export const runEval = (docId, questions) =>
  postJSON('/api/eval', withSession({ doc_id: docId, questions: questions || undefined }))
export function fetchEvalRuns(docId) {
  return fetch(`/api/eval/runs?doc_id=${encodeURIComponent(docId)}`).then(async (res) => {
    if (!res.ok) throw new Error(await parseError(res))
    return res.json()
  })
}

// Streaming chat (SSE over fetch): callbacks onSources(sources),
// onToken(text), onDone({found, message_id}), onError(message).
// Falls back to the normal endpoint if streaming isn't available.
export async function askQuestionStream(docId, question, callbacks = {}) {
  const { onSources, onToken, onDone, onError } = callbacks
  let res
  try {
    res = await fetch('/api/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(withSession({ doc_id: docId, question })),
    })
  } catch {
    // Network/stream unsupported -> plain fallback
    const data = await askQuestion(docId, question)
    onSources?.(data.sources || [])
    onToken?.(data.answer)
    onDone?.({ found: data.found, message_id: data.message_id })
    return
  }
  if (!res.ok || !res.body) {
    const data = await askQuestion(docId, question)
    onSources?.(data.sources || [])
    onToken?.(data.answer)
    onDone?.({ found: data.found, message_id: data.message_id })
    return
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let sawToken = false
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data:')) continue
      let evt
      try { evt = JSON.parse(trimmed.slice(5).trim()) } catch { continue }
      if (evt.type === 'sources') onSources?.(evt.sources || [])
      else if (evt.type === 'token') { sawToken = true; onToken?.(evt.text || '') }
      else if (evt.type === 'error') onError?.(evt.message || 'Streaming failed')
      else if (evt.type === 'done') onDone?.(evt)
    }
  }
  if (!sawToken) {
    const data = await askQuestion(docId, question)
    onToken?.(data.answer)
    onDone?.({ found: data.found, message_id: data.message_id })
  }
}
