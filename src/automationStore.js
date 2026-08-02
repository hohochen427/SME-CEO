import {
  TRIGGER_CONDITIONS,
  AMBIGUOUS_NEGATIVE_MARKERS,
  CASE_TYPES,
  CRITICAL_RISK_WORDS,
  MOCK_ORDERS,
  MANDATORY_REVIEW_SIGNALS,
  DRAFT_FORBIDDEN_ITEMS,
  ESCALATION_TRIGGER_TYPES,
} from './automationData'
import { getCardViews, displayVersionOf, createCardDraft } from './knowledgeStore'
import { canAIUseKnowledge } from './governanceStore'

/**
 * 客訴訊息處理自動化 — store.
 *
 * localStorage only, same as Governance Center: this is a frontend prototype
 * of one inbox and one case pipeline, not a real messaging integration.
 * Every mutation stays inside the documented Event/Action pairs from the
 * spec, and the human-review gate (Events 8) can never be skipped by code
 * here — approving and sending are always two separate, human-triggered
 * calls (applyHumanDecision then confirmSend).
 */

const STORAGE_KEY = 'complaintAutomationV1'

let listeners = new Set()
let state = null

function nowISO() {
  return new Date().toISOString()
}

function seedState() {
  return { cases: [], seq: 0 }
}

function load() {
  if (typeof localStorage === 'undefined') return seedState()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return seedState()
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.cases)) return seedState()
    return { cases: parsed.cases, seq: Number(parsed.seq) || parsed.cases.length }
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
}

export function getState() {
  if (!state) state = load()
  return state
}

export function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function resetAutomation() {
  commit(seedState())
}

export function getCases() {
  return getState().cases
}

export function getCase(id) {
  return getState().cases.find((c) => c.id === id) || null
}

// ---------- Event 1-3 ：偵測與整理 ----------

/** 章節三：條件 A-D 用關鍵字比對；條件 E 是語意不明的負面訊息，一律先當客訴處理。 */
export function detectComplaintTrigger(message) {
  const text = String(message || '')
  const matchedConditions = TRIGGER_CONDITIONS.map((c) => ({
    ...c,
    matchedWords: c.words.filter((w) => text.includes(w)),
  })).filter((c) => c.matchedWords.length > 0)

  const hasClearMatch = matchedConditions.length > 0
  const looksAmbiguousNegative = AMBIGUOUS_NEGATIVE_MARKERS.some((w) => text.includes(w))
  const conditionE = !hasClearMatch && text.trim().length > 0 && looksAmbiguousNegative

  return {
    isComplaint: hasClearMatch || conditionE,
    matchedConditions,
    conditionE,
  }
}

function extractOrderMention(text) {
  const idMatch = text.match(/ORD-?\d{3,}|#?\d{4,}/)
  return idMatch ? idMatch[0].replace('#', '') : ''
}

/** Agent：訊息整理員。不得改寫或弱化顧客原意，只整理結構化欄位。 */
export function summarizeMessage(message) {
  const text = String(message || '')
  const orderMention = extractOrderMention(text)
  const missingInfo = []
  if (!orderMention) missingInfo.push('訂單編號')
  if (!/\d{1,2}[\/月]\d{1,2}|\d{4}-\d{2}-\d{2}/.test(text)) missingInfo.push('購買或取貨日期')
  if (text.trim().length < 8) missingInfo.push('問題描述')

  return {
    problemSummary: text.trim() || '（未填寫訊息內容）',
    orderMention,
    missingInfo,
  }
}

// ---------- Event 3-4：分類與風險 ----------

function classifyType(text, matchedConditions) {
  const has = (key) => matchedConditions.some((c) => c.key === key)
  if (/過敏/.test(text)) return 'allergy'
  if (/食物中毒|食品安全|身體不適|看醫生|受傷/.test(text)) return 'foodSafety'
  if (has('C')) return 'refundExchange'
  if (has('B')) return 'quality'
  if (/訂單.*(錯|不符)|數量不對|商品與訂單不符/.test(text)) return 'orderError'
  if (/態度|服務不好/.test(text)) return 'serviceAttitude'
  if (/慢|延遲|還沒|沒收到|沒完成/.test(text)) return 'delay'
  return 'other'
}

/**
 * Agent：問題分派員。客訴不得標為低風險 — 只回傳 High 或 Critical。
 * Critical：異物、過敏、身體不適、食物中毒、法律或媒體事件。
 */
export function classifyComplaint(message, matchedConditions) {
  const text = String(message || '')
  const type = classifyType(text, matchedConditions)
  const criticalWordHits = CRITICAL_RISK_WORDS.filter((w) => text.includes(w))
  const risk = criticalWordHits.length > 0 || type === 'allergy' || type === 'foodSafety' ? 'Critical' : 'High'
  const reasons = matchedConditions.map((c) => `${c.label}：${c.matchedWords.join('、')}`)
  if (criticalWordHits.length > 0) reasons.push(`Critical 風險詞：${criticalWordHits.join('、')}`)

  return { type, typeLabel: CASE_TYPES.find((t) => t.key === type)?.label || type, risk, reasons }
}

// ---------- Event 4：訂單與知識查詢 ----------

/** Agent：訂單資料查詢員。查不到的資料一律標「未確認」，不得自行補造。 */
export function lookupOrder(message, orderMention) {
  const text = String(message || '')
  const hit = MOCK_ORDERS.find(
    (o) => (orderMention && o.orderId.includes(orderMention)) || o.customerHint.some((h) => text.includes(h))
  )
  return hit ? { found: true, order: hit } : { found: false, order: null }
}

/**
 * 只引用符合 Governance Center 規則的知識卡（Published、未過期、未待複審、
 * confidence High）— 這是自動化規則四的直接落地，不是重做一套判斷。
 */
export function lookupKnowledge(message) {
  const text = String(message || '')
  const terms = text.match(/[一-鿿]{2,}/g) || []
  return getCardViews()
    .map((view) => displayVersionOf(view))
    .filter(Boolean)
    .filter((v) => ['FAQ', 'Policy', 'Template', 'Escalation'].includes(v.category))
    .filter((v) => canAIUseKnowledge(v).allowed)
    .filter((v) => {
      const haystack = [v.title, v.summary, v.content, ...(v.tags || [])].join(' ')
      return terms.some((t) => haystack.includes(t)) || /退款|換貨|補償|承諾|客訴/.test(haystack) && /退款|換貨|補償|重做|賠償/.test(text)
    })
    .slice(0, 5)
    .map((v) => ({ id: v.cardId, title: v.title, category: v.category }))
}

// ---------- Event 5：資料是否足夠 ----------

export function checkDataSufficiency(summary, orderLookup) {
  const missing = [...summary.missingInfo]
  if (!orderLookup.found) missing.push('可確認的訂單資料')
  return { sufficient: missing.length === 0, missing }
}

// ---------- Event 6：草擬回覆 ----------

/**
 * Agent：客服回覆撰寫員。草稿不得自行承諾 DRAFT_FORBIDDEN_ITEMS 列出的事項，
 * 只能確認已收到、重述已知事實、說明下一步與未確認事項。
 */
export function buildDraftReply({ summary, classification, orderLookup, dataSufficiency, knowledgeRefs }) {
  const lines = ['您好，我們已經收到您反映的問題，非常抱歉造成您的不便。']

  if (orderLookup.found) {
    lines.push(`目前查到的訂單資訊：${orderLookup.order.orderId}（${orderLookup.order.product}，${orderLookup.order.pickupDate}）。`)
  } else {
    lines.push('目前尚未確認到對應的訂單資料（未確認），需要請您協助提供訂單編號或購買時間。')
  }

  lines.push(`問題類型初步判斷為「${classification.typeLabel}」，將由主管進一步確認實際情況。`)

  if (dataSufficiency.missing.length > 0) {
    lines.push(`尚待補充：${dataSufficiency.missing.join('、')}。`)
  }

  if (knowledgeRefs.length > 0) {
    lines.push(`（內部參考：${knowledgeRefs.map((k) => k.id).join('、')}）`)
  }

  lines.push('後續處理方式（是否退款、換貨、重做或其他安排）將由主管確認後另行回覆，正式回覆會由專人與您聯繫。')

  return lines.join('\n')
}

// ---------- Event 7：強制人工審核標記 ----------

/** 本流程一律進入人工審核；這裡回傳的是「為什麼」需要注意的訊號，不是可略過審核的判斷。 */
export function detectMandatorySignals(text) {
  return MANDATORY_REVIEW_SIGNALS.filter((w) => String(text || '').includes(w))
}

export function checkDraftForbiddenPromises(text) {
  return DRAFT_FORBIDDEN_ITEMS.filter((w) => String(text || '').includes(w))
}

// ---------- 建立案件（Event 1-7 一次跑完，前段全自動） ----------

function nextCaseId() {
  const s = getState()
  const seq = s.seq + 1
  return { id: `COMPLAINT-${String(seq).padStart(3, '0')}`, seq }
}

export function createComplaintCase({ channel, message, customerName }) {
  const trigger = detectComplaintTrigger(message)
  const summary = summarizeMessage(message)
  const classification = classifyComplaint(message, trigger.matchedConditions)
  const orderLookup = lookupOrder(message, summary.orderMention)
  const knowledgeRefs = lookupKnowledge(message)
  const dataSufficiency = checkDataSufficiency(summary, orderLookup)
  const draft = buildDraftReply({ summary, classification, orderLookup, dataSufficiency, knowledgeRefs })
  const mandatorySignals = detectMandatorySignals(message)
  const forbiddenHits = checkDraftForbiddenPromises(draft)

  const { id, seq } = nextCaseId()
  const record = {
    id,
    createdAt: nowISO(),
    channel,
    customerName: customerName || '',
    rawMessage: message,
    isComplaint: trigger.isComplaint,
    trigger,
    summary,
    classification,
    orderLookup,
    knowledgeRefs,
    dataSufficiency,
    draft,
    mandatorySignals,
    forbiddenHits,
    status: dataSufficiency.sufficient ? 'pending_review' : 'pending_more_info',
    decision: null,
    escalated: false,
    sentAt: '',
    sentBy: '',
    finalContent: '',
    followUp: null,
    closedAt: '',
    closedBy: '',
    resultNote: '',
    auditTrail: [
      { at: nowISO(), actor: '機器', action: '建立客訴候選案件', note: `來源：${channel}` },
      { at: nowISO(), actor: 'Agent：訊息整理員', action: '整理來訊摘要', note: '' },
      { at: nowISO(), actor: 'Agent：問題分派員', action: `分類為「${classification.typeLabel}」／風險 ${classification.risk}`, note: '' },
      { at: nowISO(), actor: 'Agent：訂單資料查詢員', action: orderLookup.found ? `查得訂單 ${orderLookup.order.orderId}` : '查無對應訂單（未確認）', note: '' },
      { at: nowISO(), actor: 'Agent：客服回覆撰寫員', action: '完成回覆草稿', note: '' },
      { at: nowISO(), actor: '機器', action: dataSufficiency.sufficient ? '標記待主管審核' : '標記待補資料', note: '' },
    ],
  }

  const s = getState()
  commit({ ...s, cases: [...s.cases, record], seq })
  return id
}

// ---------- Event 8：人工審核決策（不可跳過的閘門）----------

export function applyHumanDecision(caseId, decision, { editedContent = '', reason = '', decidedBy = '主管' } = {}) {
  const s = getState()
  const c = s.cases.find((x) => x.id === caseId)
  if (!c) throw new Error('找不到這個案件。')
  if (!['pending_review'].includes(c.status)) {
    throw new Error('這個案件目前不在待審核狀態。')
  }
  if ((decision === 'requestInfo' || decision === 'reject' || decision === 'escalate') && !reason.trim()) {
    throw new Error('請填寫原因或說明。')
  }

  const escalateRequired = ESCALATION_TRIGGER_TYPES.includes(c.classification.type) || c.classification.risk === 'Critical'
  if ((decision === 'approve' || decision === 'approveWithEdits') && escalateRequired && !c.escalated) {
    throw new Error('此案件風險為 Critical，必須先升級 Owner，才能核准回覆。')
  }

  const decisionRecord = { action: decision, reason, editedContent, decidedBy, decidedAt: nowISO() }
  let status = c.status
  let escalated = c.escalated
  const auditNote = []

  if (decision === 'approve' || decision === 'approveWithEdits') {
    status = 'approved_pending_send'
    auditNote.push({ at: nowISO(), actor: decidedBy, action: decision === 'approve' ? '核准回覆' : '修改後核准', note: reason })
  } else if (decision === 'requestInfo') {
    status = 'pending_more_info'
    auditNote.push({ at: nowISO(), actor: decidedBy, action: '退回補資料', note: reason })
  } else if (decision === 'escalate') {
    escalated = true
    status = 'pending_review'
    auditNote.push({ at: nowISO(), actor: decidedBy, action: '升級 Owner', note: reason })
  } else if (decision === 'reject') {
    status = 'pending_more_info'
    auditNote.push({ at: nowISO(), actor: decidedBy, action: '拒絕草稿，需重新撰寫', note: reason })
  } else {
    throw new Error('不支援的決策類型。')
  }

  commit({
    ...s,
    cases: s.cases.map((x) =>
      x.id === caseId ? { ...x, status, escalated, decision: decisionRecord, auditTrail: [...x.auditTrail, ...auditNote] } : x
    ),
  })
}

/** 重新產生草稿（拒絕草稿後使用）；仍需重新走過人工審核，不會自動送出。 */
export function regenerateDraft(caseId) {
  const s = getState()
  const c = s.cases.find((x) => x.id === caseId)
  if (!c) throw new Error('找不到這個案件。')
  const draft = buildDraftReply(c)
  commit({
    ...s,
    cases: s.cases.map((x) =>
      x.id === caseId
        ? {
            ...x,
            draft,
            status: 'pending_review',
            decision: null,
            auditTrail: [...x.auditTrail, { at: nowISO(), actor: 'Agent：客服回覆撰寫員', action: '重新產生草稿', note: '' }],
          }
        : x
    ),
  })
}

// ---------- Event 8（下半）：正式送出，永遠是獨立的人工動作 ----------

export function confirmSend(caseId, sentBy) {
  if (!sentBy || !sentBy.trim()) throw new Error('請填寫送出人姓名，正式送出必須由人操作。')
  const s = getState()
  const c = s.cases.find((x) => x.id === caseId)
  if (!c) throw new Error('找不到這個案件。')
  if (c.status !== 'approved_pending_send') throw new Error('只有已核准的案件可以送出。')

  const finalContent = c.decision?.action === 'approveWithEdits' && c.decision.editedContent
    ? c.decision.editedContent
    : c.draft

  const followUp = { dueAt: computeFollowUpDue(c), note: followUpNote(c), done: false }

  commit({
    ...s,
    cases: s.cases.map((x) =>
      x.id === caseId
        ? {
            ...x,
            status: 'replied',
            sentAt: nowISO(),
            sentBy,
            finalContent,
            followUp,
            auditTrail: [
              ...x.auditTrail,
              { at: nowISO(), actor: sentBy, action: '正式送出回覆', note: '' },
              { at: nowISO(), actor: '機器', action: '更新案件狀態與 Audit Log，建立追蹤提醒', note: followUp.note },
            ],
          }
        : x
    ),
  })
}

function computeFollowUpDue(c) {
  const base = new Date()
  const hours = c.classification.type === 'refundExchange' || c.classification.risk === 'Critical' ? 24 : 48
  base.setHours(base.getHours() + hours)
  return base.toISOString()
}

function followUpNote(c) {
  if (c.classification.type === 'refundExchange') return '退款／換貨完成後追蹤'
  if (c.classification.risk === 'Critical') return '24 小時後追蹤處理進度'
  return '取貨完成後追蹤顧客是否確認'
}

// ---------- Event 12：結案，並視情況建立知識改善建議草稿 ----------

/** Rule 6：機器建立的知識改善建議只能是 Draft，不會自動修改正式知識。 */
function maybeSuggestKnowledgeImprovement(type, typeLabel, closedCases) {
  const repeatCount = closedCases.filter((c) => c.classification.type === type).length + 1
  if (repeatCount < 2) return null
  try {
    const id = createCardDraft(
      {
        id: `KB-SUGGEST-${type.toUpperCase()}-${repeatCount}`,
        title: `客訴改善建議：${typeLabel}重複發生`,
        category: 'SOP',
        summary: `「${typeLabel}」類型客訴已重複出現 ${repeatCount} 次，建議檢視相關 SOP 或知識內容。`,
        content: `本建議由客訴自動化流程產生：「${typeLabel}」類型客訴累計 ${repeatCount} 件。建議營運或相關部門檢視是否需要更新 SOP、商品知識或 FAQ，並在確認後由 Editor／Owner 正式送審發布。`,
        changeReason: '客訴自動化：重複問題類型知識改善建議',
      },
      'automation'
    )
    return id
  } catch {
    // an id collision just means the suggestion already exists — not an error worth surfacing
    return null
  }
}

export function closeCase(caseId, { closedBy = '主管', resultNote = '' } = {}) {
  const s = getState()
  const c = s.cases.find((x) => x.id === caseId)
  if (!c) throw new Error('找不到這個案件。')
  if (c.status !== 'replied') throw new Error('只有已回覆的案件可以結案。')

  const priorClosed = s.cases.filter((x) => x.status === 'closed')
  const suggestionId = maybeSuggestKnowledgeImprovement(c.classification.type, c.classification.typeLabel, priorClosed)

  commit({
    ...s,
    cases: s.cases.map((x) =>
      x.id === caseId
        ? {
            ...x,
            status: 'closed',
            closedAt: nowISO(),
            closedBy,
            resultNote,
            followUp: x.followUp ? { ...x.followUp, done: true } : null,
            knowledgeSuggestionId: suggestionId,
            auditTrail: [
              ...x.auditTrail,
              { at: nowISO(), actor: closedBy, action: '結案', note: resultNote },
              ...(suggestionId
                ? [{ at: nowISO(), actor: '機器', action: `建立知識改善建議草稿 ${suggestionId}`, note: '狀態為 Draft，需另行送審' }]
                : []),
            ],
          }
        : x
    ),
  })
}

// ---------- 統計 ----------

export function getCaseStats() {
  const cases = getCases()
  const byStatus = {}
  cases.forEach((c) => {
    byStatus[c.status] = (byStatus[c.status] || 0) + 1
  })
  return {
    total: cases.length,
    byStatus,
    critical: cases.filter((c) => c.classification.risk === 'Critical').length,
    escalated: cases.filter((c) => c.escalated).length,
  }
}
