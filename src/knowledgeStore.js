import { knowledgeCards as legacyCards } from './knowledgeData'

const STORAGE_KEY = 'knowledgeHubV3'
const API_URL = '/api/knowledge'

export const STORAGE_NOTICE =
  '目前資料只儲存在此瀏覽器，清除瀏覽器資料後可能遺失。'

/** 'loading' | 'connected' | 'offline' — drives the notice shown in the UI. */
let remoteStatus = 'loading'
let remoteError = ''
/** 'local' | 'neon' | null — which database the last successful call hit. */
let remoteDatabase = null

export function getRemoteStatus() {
  return { status: remoteStatus, error: remoteError, database: remoteDatabase }
}

export function storageNotice() {
  if (remoteStatus === 'connected') {
    return remoteDatabase === 'local'
      ? '資料已儲存至本機開發資料庫（非 Neon，僅供本機測試）。'
      : '資料已儲存至 Neon 資料庫。'
  }
  if (remoteStatus === 'loading') {
    return '正在連線資料庫…'
  }
  return `目前無法連線資料庫，資料暫存於此瀏覽器，清除瀏覽器資料後可能遺失。${remoteError ? `（${remoteError}）` : ''}`
}

export const VERSION_STATUS_LABELS = {
  Published: '已發布',
  Draft: '草稿',
  PendingReview: '待審核',
  ChangesRequested: '退回修改',
  Archived: '已封存',
}

export const ROLE_LABELS = {
  editor: '內容維護人員',
  reviewer: '主管',
}

let listeners = new Set()
let state = null

function nowISO() {
  return new Date().toISOString()
}

function todayStr() {
  return nowISO().slice(0, 10)
}

function bumpVersion(current) {
  const [major, minor] = String(current || '1.0').split('.')
  const majorNum = Number(major) || 1
  const minorNum = Number(minor) || 0
  return `${majorNum}.${minorNum + 1}`
}

function makeVersion(cardId, seq) {
  return `${cardId}-V${seq}`
}

/** Convert the original v2 mock cards into the card + version model. */
function seedState() {
  const cards = []
  const versions = []

  legacyCards.forEach((legacy) => {
    const versionId = makeVersion(legacy.id, 1)
    const isPublished = legacy.status === 'Published'

    versions.push({
      id: versionId,
      cardId: legacy.id,
      version: legacy.version || '1.0',
      requestType: 'create',
      title: legacy.title,
      category: legacy.category,
      tags: [...legacy.tags],
      summary: legacy.summary,
      content: legacy.content,
      owner: legacy.owner,
      appliesTo: [...legacy.appliesTo],
      visibility: legacy.visibility,
      priority: legacy.priority,
      confidence: legacy.confidence,
      validFrom: legacy.validFrom,
      validUntil: legacy.validUntil,
      reviewer: legacy.reviewer,
      relatedCards: [...legacy.relatedCards],
      sourceType: 'seed',
      sourceFileName: '',
      sourceImportId: '',
      sourceExcerpt: '',
      changeReason: '',
      status: isPublished ? 'Published' : 'Draft',
      createdAt: nowISO(),
      createdBy: 'system',
      reviewedAt: '',
      reviewedBy: '',
      reviewComment: '',
      previousVersion: '',
    })

    cards.push({
      id: legacy.id,
      publishedVersionId: isPublished ? versionId : null,
      draftVersionId: isPublished ? null : versionId,
      createdAt: nowISO(),
      createdBy: 'system',
      archived: false,
    })
  })

  return { cards, versions, imports: [], reviews: [], role: 'editor' }
}

function load() {
  if (typeof localStorage === 'undefined') return seedState()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return seedState()
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.cards) || !Array.isArray(parsed.versions)) {
      return seedState()
    }
    return {
      cards: parsed.cards,
      versions: parsed.versions,
      imports: parsed.imports || [],
      reviews: parsed.reviews || [],
      role: parsed.role || 'editor',
    }
  } catch {
    return seedState()
  }
}

function persist() {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // storage full or unavailable — keep working in memory
  }
}

function notify() {
  listeners.forEach((l) => l())
}

function commit(next) {
  state = next
  persist()
  notify()
  pushRemote()
}

// ---------- Neon sync (via /api/knowledge, never a direct DB connection) ----------

let pushTimer = null
let pushInFlight = false

/**
 * `vite dev` serves api/knowledge.js as a static file, so a 200 here does not
 * mean the function ran. Check the content type before trusting the body,
 * otherwise the user sees a JSON parse error instead of a usable explanation.
 */
async function readApiJson(res) {
  const contentType = res.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) {
    throw new Error('API 未啟用（本機請改用 vercel dev，或部署到 Vercel 後再試）')
  }
  return res.json()
}

async function doPush() {
  if (!state) return
  const payload = {
    cards: state.cards,
    versions: state.versions,
    imports: state.imports,
    reviews: state.reviews,
  }
  try {
    const res = await fetch(API_URL, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(body.error || `HTTP ${res.status}`)
    }
    const body = await readApiJson(res)
    if (remoteStatus !== 'connected' || remoteDatabase !== (body.database || remoteDatabase)) {
      remoteStatus = 'connected'
      remoteError = ''
      remoteDatabase = body.database || remoteDatabase
      notify()
    }
  } catch (e) {
    remoteStatus = 'offline'
    remoteError = String(e.message || e)
    notify()
  }
}

/** Debounced so a burst of mutations (e.g. an import) becomes one write. */
function pushRemote() {
  if (typeof fetch === 'undefined') return
  clearTimeout(pushTimer)
  pushTimer = setTimeout(async () => {
    if (pushInFlight) {
      pushRemote()
      return
    }
    pushInFlight = true
    await doPush()
    pushInFlight = false
  }, 400)
}

/**
 * Load from Neon on startup. The local snapshot is used immediately so the UI
 * renders without waiting; if the database answers, it replaces local state.
 * An empty database is seeded from whatever this browser already has.
 */
export async function initRemote() {
  if (typeof fetch === 'undefined') return
  try {
    const res = await fetch(API_URL)
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      throw new Error(body.error || `HTTP ${res.status}`)
    }
    const data = await readApiJson(res)
    remoteStatus = 'connected'
    remoteError = ''
    remoteDatabase = data.database || null

    if ((data.cards || []).length === 0) {
      // fresh database — publish the current local/seed content into it
      notify()
      pushRemote()
      return
    }

    state = {
      cards: data.cards,
      versions: data.versions || [],
      imports: data.imports || [],
      reviews: data.reviews || [],
      role: getState().role,
    }
    persist()
    notify()
  } catch (e) {
    remoteStatus = 'offline'
    remoteError = String(e.message || e)
    notify()
  }
}

export function getState() {
  if (!state) state = load()
  return state
}

export function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function resetStore() {
  commit(seedState())
}

export function setRole(role) {
  commit({ ...getState(), role })
}

// ---------- selectors ----------

export function getVersion(versionId) {
  return getState().versions.find((v) => v.id === versionId) || null
}

/** Cards joined with their published / draft versions, for list rendering. */
export function getCardViews() {
  const s = getState()
  return s.cards.map((card) => ({
    card,
    published: card.publishedVersionId
      ? s.versions.find((v) => v.id === card.publishedVersionId) || null
      : null,
    draft: card.draftVersionId
      ? s.versions.find((v) => v.id === card.draftVersionId) || null
      : null,
  }))
}

/** The version shown in listings: published if there is one, else the draft. */
export function displayVersionOf(view) {
  return view.published || view.draft
}

/** Only Published versions may be quoted by AI. */
export function getAIQuotableVersions() {
  return getState().versions.filter((v) => v.status === 'Published')
}

export function getPendingReviews() {
  const s = getState()
  return s.versions
    .filter((v) => v.status === 'PendingReview')
    .map((v) => {
      const card = s.cards.find((c) => c.id === v.cardId)
      return {
        version: v,
        card,
        currentPublished: card?.publishedVersionId
          ? s.versions.find((x) => x.id === card.publishedVersionId) || null
          : null,
      }
    })
}

export function getVersionHistory(cardId) {
  return getState()
    .versions.filter((v) => v.cardId === cardId)
    .slice()
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
}

export function getImports() {
  return getState().imports
}

export function getReviews() {
  return getState().reviews
}

export function isIdTaken(id) {
  return getState().cards.some((c) => c.id === id)
}

export function generateCardId(category) {
  const prefix = (category || 'KNOWLEDGE').toUpperCase().slice(0, 12)
  const s = getState()
  let n = 1
  let candidate = `${prefix}-${String(n).padStart(3, '0')}`
  while (s.cards.some((c) => c.id === candidate)) {
    n += 1
    candidate = `${prefix}-${String(n).padStart(3, '0')}`
  }
  return candidate
}

// ---------- mutations ----------

function blankVersionFields() {
  return {
    tags: [],
    summary: '',
    owner: '',
    appliesTo: [],
    visibility: 'Internal',
    priority: 'Medium',
    confidence: 'Medium',
    validFrom: todayStr(),
    validUntil: '',
    reviewer: '',
    relatedCards: [],
    sourceType: 'manual',
    sourceFileName: '',
    sourceImportId: '',
    sourceExcerpt: '',
    changeReason: '',
  }
}

/** Create a brand new card whose first version is a Draft. */
export function createCardDraft(fields, createdBy = 'editor') {
  const s = getState()
  const id = fields.id
  if (!id) throw new Error('缺少知識 ID。')
  if (s.cards.some((c) => c.id === id)) throw new Error(`知識 ID「${id}」已存在。`)

  const versionId = makeVersion(id, 1)
  const version = {
    ...blankVersionFields(),
    ...fields,
    id: versionId,
    cardId: id,
    version: '1.0',
    requestType: 'create',
    status: 'Draft',
    createdAt: nowISO(),
    createdBy,
    reviewedAt: '',
    reviewedBy: '',
    reviewComment: '',
    previousVersion: '',
  }

  const card = {
    id,
    publishedVersionId: null,
    draftVersionId: versionId,
    createdAt: nowISO(),
    createdBy,
    archived: false,
  }

  commit({ ...s, cards: [...s.cards, card], versions: [...s.versions, version] })
  return versionId
}

/** Copy the published version into a new editable draft (never overwrite published). */
export function createDraftFromPublished(cardId, createdBy = 'editor') {
  const s = getState()
  const card = s.cards.find((c) => c.id === cardId)
  if (!card) throw new Error('找不到這張知識卡片。')
  if (card.draftVersionId) throw new Error('這張卡片已經有一份草稿，請先處理現有草稿。')
  const published = s.versions.find((v) => v.id === card.publishedVersionId)
  if (!published) throw new Error('這張卡片還沒有已發布版本。')

  const seq = s.versions.filter((v) => v.cardId === cardId).length + 1
  const versionId = makeVersion(cardId, seq)
  const draft = {
    ...published,
    id: versionId,
    version: bumpVersion(published.version),
    requestType: 'update',
    status: 'Draft',
    changeReason: '',
    createdAt: nowISO(),
    createdBy,
    reviewedAt: '',
    reviewedBy: '',
    reviewComment: '',
    previousVersion: published.version,
  }

  commit({
    ...s,
    cards: s.cards.map((c) => (c.id === cardId ? { ...c, draftVersionId: versionId } : c)),
    versions: [...s.versions, draft],
  })
  return versionId
}

export function updateDraft(versionId, patch) {
  const s = getState()
  const target = s.versions.find((v) => v.id === versionId)
  if (!target) throw new Error('找不到這份草稿。')
  if (target.status === 'PendingReview') throw new Error('待審核內容已鎖定，請先由審核人退回後再修改。')

  commit({
    ...s,
    versions: s.versions.map((v) => (v.id === versionId ? { ...v, ...patch } : v)),
  })
}

export function discardDraft(versionId) {
  const s = getState()
  const target = s.versions.find((v) => v.id === versionId)
  if (!target) throw new Error('找不到這份草稿。')
  if (target.status === 'PendingReview') throw new Error('待審核內容無法放棄，請先由審核人退回。')

  const card = s.cards.find((c) => c.id === target.cardId)
  const cardHasPublished = Boolean(card?.publishedVersionId)

  commit({
    ...s,
    // a card that never had a published version disappears with its only draft
    cards: cardHasPublished
      ? s.cards.map((c) => (c.id === target.cardId ? { ...c, draftVersionId: null } : c))
      : s.cards.filter((c) => c.id !== target.cardId),
    versions: s.versions.filter((v) => v.id !== versionId),
  })
}

export function submitForReview(versionId) {
  const s = getState()
  const v = s.versions.find((x) => x.id === versionId)
  if (!v) throw new Error('找不到這份草稿。')
  if (v.status === 'PendingReview') throw new Error('這份草稿已經送審，請勿重複送出。')

  const problems = []
  if (!v.title?.trim()) problems.push('標題')
  if (!v.category?.trim()) problems.push('分類')
  if (!v.content?.trim()) problems.push('完整內容')
  if (!v.changeReason?.trim()) problems.push('修改原因')
  if (!v.reviewer?.trim()) problems.push('審核人')
  if (problems.length > 0) {
    throw new Error(`送審前請先填寫：${problems.join('、')}。`)
  }

  commit({
    ...s,
    versions: s.versions.map((x) =>
      x.id === versionId ? { ...x, status: 'PendingReview' } : x
    ),
  })
}

function addReviewRecord(s, version, action, comment, reviewedBy) {
  return [
    ...s.reviews,
    {
      id: `REVIEW-${String(s.reviews.length + 1).padStart(3, '0')}`,
      versionId: version.id,
      cardId: version.cardId,
      action,
      comment,
      reviewedBy,
      reviewedAt: nowISO(),
    },
  ]
}

export function approveVersion(versionId, reviewedBy = 'reviewer', comment = '') {
  const s = getState()
  const v = s.versions.find((x) => x.id === versionId)
  if (!v) throw new Error('找不到這份待審內容。')
  if (v.status !== 'PendingReview') throw new Error('只有待審核的內容可以核准。')

  const reviewedAt = nowISO()
  const approved = {
    ...v,
    status: 'Published',
    reviewedAt,
    reviewedBy,
    reviewComment: comment,
  }

  commit({
    ...s,
    versions: s.versions.map((x) => {
      if (x.id === versionId) return approved
      // the previous published version stays in history, marked Archived
      if (x.cardId === v.cardId && x.status === 'Published') {
        return { ...x, status: 'Archived' }
      }
      return x
    }),
    cards: s.cards.map((c) =>
      c.id === v.cardId ? { ...c, publishedVersionId: versionId, draftVersionId: null } : c
    ),
    reviews: addReviewRecord(s, v, 'approve', comment, reviewedBy),
  })
}

export function requestChanges(versionId, reviewedBy = 'reviewer', comment = '') {
  if (!comment.trim()) throw new Error('退回修改時必須填寫原因。')
  const s = getState()
  const v = s.versions.find((x) => x.id === versionId)
  if (!v) throw new Error('找不到這份待審內容。')
  if (v.status !== 'PendingReview') throw new Error('只有待審核的內容可以退回。')

  commit({
    ...s,
    versions: s.versions.map((x) =>
      x.id === versionId
        ? { ...x, status: 'ChangesRequested', reviewedAt: nowISO(), reviewedBy, reviewComment: comment }
        : x
    ),
    reviews: addReviewRecord(s, v, 'requestChanges', comment, reviewedBy),
  })
}

export function rejectVersion(versionId, reviewedBy = 'reviewer', comment = '') {
  if (!comment.trim()) throw new Error('拒絕時必須填寫原因。')
  const s = getState()
  const v = s.versions.find((x) => x.id === versionId)
  if (!v) throw new Error('找不到這份待審內容。')
  if (v.status !== 'PendingReview') throw new Error('只有待審核的內容可以拒絕。')

  const card = s.cards.find((c) => c.id === v.cardId)
  const cardHasPublished = Boolean(card?.publishedVersionId)

  commit({
    ...s,
    versions: s.versions.map((x) =>
      x.id === versionId
        ? { ...x, status: 'Archived', reviewedAt: nowISO(), reviewedBy, reviewComment: comment }
        : x
    ),
    // rejecting ends this draft; the published version is untouched
    cards: cardHasPublished
      ? s.cards.map((c) => (c.id === v.cardId ? { ...c, draftVersionId: null } : c))
      : s.cards.map((c) => (c.id === v.cardId ? { ...c, draftVersionId: null, archived: true } : c)),
    reviews: addReviewRecord(s, v, 'reject', comment, reviewedBy),
  })
}

// ---------- imports ----------

export function nextImportId() {
  const n = getState().imports.length + 1
  return `IMPORT-${String(n).padStart(3, '0')}`
}

export function addImportRecord(record) {
  const s = getState()
  commit({ ...s, imports: [...s.imports, record] })
}

/** Create Draft cards from parsed candidates, all tagged with their source file. */
export function createDraftsFromImport(candidates, importRecord, createdBy = 'editor') {
  const created = []
  candidates.forEach((c) => {
    let id = c.id
    if (!id || isIdTaken(id)) {
      id = generateCardId(c.category === 'Uncategorized' ? 'IMPORT' : c.category)
    }
    createCardDraft(
      {
        ...c,
        id,
        sourceType: 'file',
        sourceFileName: importRecord.fileName,
        sourceImportId: importRecord.id,
        sourceExcerpt: c.sourceExcerpt || '',
      },
      createdBy
    )
    created.push(id)
  })

  const s = getState()
  commit({
    ...s,
    imports: [...s.imports, { ...importRecord, createdCardIds: created }],
  })
  return created
}
