import {
  ROLES,
  ROLE_ORDER,
  PERMISSION_MATRIX,
  APPROVAL_RULES,
  ESCALATION_RULES,
  AI_POLICIES,
  REVIEW_KEYWORDS,
  DEFAULT_SETTINGS,
  STORAGE_NOTICE,
} from './governanceData'

/**
 * Governance Center store.
 *
 * localStorage only — this chapter deliberately has no backend, no accounts
 * and no database, so the UI states that plainly via STORAGE_NOTICE.
 * Everything below is either persisted user choice (identity + settings) or a
 * pure evaluator that the UI and the Knowledge Hub both call.
 */

const STORAGE_KEY = 'governanceCenterV1'

export { STORAGE_NOTICE }

let listeners = new Set()
let state = null

function defaultSettingValues() {
  const values = {}
  DEFAULT_SETTINGS.forEach((s) => {
    values[s.key] = s.value
  })
  return values
}

function seedState() {
  return { identity: 'owner', settings: defaultSettingValues() }
}

export function loadGovernanceSettings() {
  if (typeof localStorage === 'undefined') return seedState()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return seedState()
    const parsed = JSON.parse(raw)
    const identity = ROLE_ORDER.includes(parsed?.identity) ? parsed.identity : 'owner'
    // Locked settings are re-applied from the defaults on every load: a stale
    // or hand-edited localStorage entry must never be able to unlock them.
    const settings = { ...defaultSettingValues() }
    DEFAULT_SETTINGS.forEach((s) => {
      if (!s.locked && parsed?.settings && s.key in parsed.settings) {
        settings[s.key] = parsed.settings[s.key]
      }
    })
    return { identity, settings }
  } catch {
    return seedState()
  }
}

export function saveGovernanceSettings(next) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // storage full or unavailable — keep working in memory
  }
}

export function getState() {
  if (!state) state = loadGovernanceSettings()
  return state
}

export function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function commit(next) {
  state = next
  saveGovernanceSettings(next)
  listeners.forEach((l) => l())
}

export function setIdentity(identity) {
  if (!ROLE_ORDER.includes(identity)) return
  commit({ ...getState(), identity })
}

export function setSetting(key, value) {
  const def = DEFAULT_SETTINGS.find((s) => s.key === key)
  if (!def || def.locked) return
  commit({ ...getState(), settings: { ...getState().settings, [key]: value } })
}

export function resetGovernance() {
  commit(seedState())
}

export function getSettings() {
  return getState().settings
}

export function getSettingDefs() {
  return DEFAULT_SETTINGS.map((s) => ({ ...s, value: getState().settings[s.key] }))
}

// ---------- 權限判斷 ----------

const ROLE_INDEX = ROLE_ORDER.reduce((acc, id, i) => {
  acc[id] = i
  return acc
}, {})

/** Single source of truth for every permission check in the UI. */
export function canRolePerform(roleId, permissionKey) {
  const row = PERMISSION_MATRIX.find((r) => r.key === permissionKey)
  const index = ROLE_INDEX[roleId]
  if (!row || index === undefined) return false
  return row.values[index] === 'yes'
}

export function getRole(roleId) {
  return ROLES.find((r) => r.id === roleId) || null
}

/** Owner is the only role allowed to change anything inside Governance Center. */
export function canEditGovernance(roleId) {
  return canRolePerform(roleId, 'editGovernancePolicy')
}

// ---------- 審核等級判定 ----------

const APPROVAL_LABEL = {
  0: '內部直接使用',
  1: '已發布知識自動回覆',
  2: '抽查',
  3: '強制人工核准',
  4: 'Owner 專屬核准',
}

const OUTPUT_TYPE_BASE_LEVEL = {
  internal: 0,
  publishedAnswer: 1,
  marketing: 2,
  analysis: 2,
  external: 3,
  governance: 4,
  publicStatement: 4,
}

export const OUTPUT_TYPES = [
  { key: 'internal', label: '內部資訊整理' },
  { key: 'publishedAnswer', label: '已發布知識自動回覆' },
  { key: 'marketing', label: '一般行銷草稿' },
  { key: 'analysis', label: '內部分析建議' },
  { key: 'external', label: '對外正式內容' },
  { key: 'publicStatement', label: '公司正式公告／聲明' },
  { key: 'governance', label: '治理／權限／核心 Prompt 修改' },
]

/** Which keyword groups appear in a piece of text. Signals only, never proof. */
export function detectRiskKeywords(text) {
  const haystack = String(text || '')
  const hits = {}
  Object.entries(REVIEW_KEYWORDS).forEach(([key, group]) => {
    const words = group.words.filter((w) => haystack.includes(w))
    if (words.length > 0) hits[key] = words
  })
  return hits
}

function isGrounded(o) {
  return (
    Array.isArray(o.sourceKnowledgeIds) &&
    o.sourceKnowledgeIds.length > 0 &&
    o.sourceStatus === 'Published' &&
    o.sourceConfidence === 'High' &&
    !o.sourceExpired
  )
}

/**
 * Decide how much human review a piece of AI output needs.
 *
 * Explicit boolean fields are authoritative; keyword hits are advisory and can
 * raise the level but never on their own reach Level 4 — a keyword is a risk
 * signal, not a verdict (see KEYWORD_NOTE).
 */
export function evaluateApprovalLevel(output = {}) {
  const o = {
    type: '',
    content: '',
    sourceKnowledgeIds: [],
    containsAmount: false,
    containsPromise: false,
    containsApology: false,
    containsFoodSafety: false,
    containsLegal: false,
    externalAction: false,
    ...output,
  }

  const reasons = []
  const keywordHits = detectRiskKeywords(o.content)
  const grounded = isGrounded(o)
  let level = OUTPUT_TYPE_BASE_LEVEL[o.type] ?? 2

  const raise = (to, reason) => {
    if (to > level) level = to
    if (reason && !reasons.includes(reason)) reasons.push(reason)
  }

  // --- Level 4: 法律／媒體／食安事件／治理修改 ---
  if (o.containsLegal) raise(4, '涉及法律、媒體或公開聲明')
  if (o.containsFoodSafety) raise(4, '涉及食品安全事件')
  if (o.type === 'governance') raise(4, '修改治理政策、權限或核心 Prompt')
  if (o.type === 'publicStatement') raise(4, '公司正式公告或品牌立場聲明')

  // --- Level 3: 金額／承諾／退款補償／正式道歉客訴／對外發布 ---
  if (o.containsAmount) raise(3, '涉及金額')
  if (o.containsPromise) raise(3, '包含對外承諾')
  if (o.containsApology) raise(3, '包含正式道歉或客訴回覆')
  if (o.externalAction) raise(3, '將以公司名義對外送出或發布')

  // --- 關鍵字輔助判斷（只在內容未被有效 Published 知識支撐時提升等級）---
  if (!grounded) {
    Object.entries(keywordHits).forEach(([group, words]) => {
      const groupLabel = REVIEW_KEYWORDS[group].label
      const detail = `文字出現${groupLabel}關鍵字：${words.join('、')}`
      // 食安與法律關鍵字直接要求人工核准；其餘視是否對外決定 3 或 2
      if (group === 'foodSafety' || group === 'legal') raise(3, detail)
      else if (o.externalAction || OUTPUT_TYPE_BASE_LEVEL[o.type] >= 2) raise(3, detail)
      else raise(2, detail)
    })
  }

  // --- Level 1 的必要條件：任一不符即升級 Level 3 ---
  if (o.type === 'publishedAnswer' && !grounded) {
    raise(3, '未引用有效的 Published／High confidence 知識卡片')
  }

  if (reasons.length === 0) {
    if (level === 0) reasons.push('純內部資訊整理，不對外發送')
    else if (level === 1) reasons.push('引用有效的 Published 知識，屬低風險固定答案')
    else reasons.push('一般草稿內容，需人工抽查後才可發布')
  }

  return { level, label: APPROVAL_LABEL[level], reasons, keywordHits }
}

// ---------- 知識治理 ----------

function todayStr() {
  return new Date().toISOString().slice(0, 10)
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00.000Z`)
  if (Number.isNaN(d.getTime())) return ''
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

const CATEGORY_REVIEW_SETTING = {
  Product: 'reviewIntervalProductPrice',
  Company: 'reviewIntervalBusinessInfo',
  Recipe: 'reviewIntervalFoodSafety',
}

/**
 * Front-end simulation of the review schedule — no background job in v1.
 * Returns NeedsReview once the card is past its next review date.
 */
export function evaluateKnowledgeReviewStatus(card = {}, settings = getSettings()) {
  const intervalKey = CATEGORY_REVIEW_SETTING[card.category] || 'reviewIntervalGeneral'
  const days = Number(card.reviewIntervalDays ?? settings[intervalKey]) || 365
  const lastReviewedAt = String(card.lastReviewedAt || card.validFrom || '').slice(0, 10)
  const nextReviewAt = card.nextReviewAt || (lastReviewedAt ? addDays(lastReviewedAt, days) : '')
  const today = todayStr()

  const expired = Boolean(card.validUntil) && card.validUntil < today
  const overdue = Boolean(nextReviewAt) && nextReviewAt < today

  return {
    status: overdue || expired ? 'NeedsReview' : 'OK',
    needsReview: overdue || expired,
    expired,
    overdue,
    reviewIntervalDays: days,
    lastReviewedAt,
    nextReviewAt,
  }
}

/**
 * The AI Confidence Gate. A card is quotable only when it is Published, still
 * in date, not awaiting re-review, and confident enough.
 */
export function canAIUseKnowledge(card = {}, options = {}) {
  const settings = options.settings || getSettings()
  const external = options.external !== false // default: treat as an outbound answer

  if (card.status !== 'Published') {
    return {
      allowed: false,
      mode: 'escalate',
      reason: `知識狀態為 ${card.status || '未知'}，只有 Published 可供 AI 引用`,
    }
  }

  const review = evaluateKnowledgeReviewStatus(card, settings)
  if (review.expired) {
    return { allowed: false, mode: 'escalate', reason: '知識已超過有效期限' }
  }
  if (review.needsReview) {
    return { allowed: false, mode: 'escalate', reason: '知識已進入待複審（NeedsReview）狀態' }
  }

  if (card.confidence === 'Low') {
    return { allowed: false, mode: 'escalate', reason: '知識可信度為 Low' }
  }

  if (card.confidence === 'Medium') {
    if (external && !settings.allowMediumConfidenceExternal) {
      return {
        allowed: false,
        mode: 'escalate',
        reason: '知識可信度為 Medium，目前設定不允許直接對外使用',
      }
    }
    return {
      allowed: true,
      mode: 'flagged',
      reason: '知識可信度為 Medium，回覆需標示「建議再次確認」',
    }
  }

  return { allowed: true, mode: 'direct', reason: '已發布、可信度 High 且在有效期限內' }
}

// ---------- 統計 ----------

export function getGovernanceSummary() {
  const settings = getSettings()
  return {
    roleCount: ROLES.length,
    mandatoryApprovalRuleCount: APPROVAL_RULES.filter((r) => r.enabled && r.level >= 3).length,
    escalationRuleCount: ESCALATION_RULES.filter((r) => r.enabled).length,
    enabledPolicyCount: AI_POLICIES.filter((p) => p.enabled).length,
    settings,
  }
}
