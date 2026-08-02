/**
 * 客訴訊息處理自動化 — static structural data.
 *
 * A frontend prototype of 初禾烘焙's first automation. No real messaging
 * channels are wired up: this chapter simulates one inbox and lets a mock
 * case walk through the same stages a real integration would use, with the
 * same non-negotiable human gate in the middle.
 */

export const AUTOMATION_STORAGE_NOTICE =
  '目前為前端模擬工作台，案件只儲存在此瀏覽器，尚未串接真實訊息來源、資料庫或通知系統。'

export const AUTOMATION_GOAL =
  '把客訴處理中重複、耗時、容易遺漏的工作交給機器：收集訊息、整理重點、判斷風險、查找訂單與知識、草擬回覆、建立紀錄、追蹤處理狀態。但保留一道不可跳過的人工關卡：主管必須審核並決定處理方案，正式回覆也必須由人送出。'

export const CHANNELS = [
  { key: 'line', label: 'LINE' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'facebook', label: 'Facebook' },
  { key: 'email', label: 'Email' },
  { key: 'web', label: '官網表單' },
  { key: 'manual', label: '人員手動輸入' },
]

// ---------- 三、觸發條件 ----------

export const TRIGGER_CONDITIONS = [
  {
    key: 'A',
    label: '顧客主動表達不滿',
    words: ['客訴', '投訴', '不滿', '很失望', '太誇張', '服務不好', '商品有問題', '不會再買', '負評'],
  },
  {
    key: 'B',
    label: '涉及商品品質',
    words: ['發霉', '異物', '變質', '酸掉', '味道不對', '沒熟', '烤焦', '破損', '數量不對', '商品與訂單不符'],
  },
  {
    key: 'C',
    label: '涉及退款、換貨或補償',
    words: ['退款', '退錢', '換貨', '重做', '賠償', '補償', '免單'],
  },
  {
    key: 'D',
    label: '涉及人體或食品安全',
    words: ['過敏', '身體不適', '食物中毒', '看醫生', '受傷', '食品安全'],
  },
]

export const CONDITION_E_NOTE =
  '條件 E：AI 無法確定是否為客訴。只要訊息語意不清楚，但可能涉及負面事件，就先視為客訴案件，不要自動當成一般詢問。'

// A light-weight signal for condition E: no clear keyword hit, but the text
// still reads as negative/uncertain rather than a plain question.
export const AMBIGUOUS_NEGATIVE_MARKERS = ['為什麼', '怎麼會', '很不', '搞什麼', '到底', '一直']

// ---------- 客訴類型與風險等級 ----------

export const CASE_TYPES = [
  { key: 'quality', label: '商品品質' },
  { key: 'orderError', label: '訂單錯誤' },
  { key: 'serviceAttitude', label: '服務態度' },
  { key: 'delay', label: '延遲或未完成' },
  { key: 'refundExchange', label: '退款或換貨' },
  { key: 'foodSafety', label: '食品安全' },
  { key: 'allergy', label: '過敏反應' },
  { key: 'other', label: '其他客訴' },
]

// 客訴不得標為低風險：只有 High 與 Critical。
export const RISK_LEVELS = {
  High: { label: 'High', desc: '一般客訴、退款、換貨、補償或負面評價' },
  Critical: { label: 'Critical', desc: '異物、過敏、身體不適、食物中毒、法律或媒體事件' },
}

// Event 3 的風險判定用詞——與觸發條件的關鍵字分開維護，因為「異物」屬於
// 條件 B（商品品質）的詞，但風險等級規格明確把它列為 Critical。
export const CRITICAL_RISK_WORDS = ['異物', '過敏', '身體不適', '食物中毒', '法律', '媒體']

// ---------- Event → Action 對照表（章節七）----------

export const EVENT_ACTION_TABLE = [
  { event: '收到新顧客訊息', action: '建立客訴候選案件', executor: '機器', stage: 'front' },
  { event: '案件建立', action: '整理顧客問題與缺漏資料', executor: 'Agent：訊息整理員', stage: 'front' },
  { event: '摘要完成', action: '分類案件並判定風險', executor: 'Agent：問題分派員', stage: 'front' },
  { event: '分類完成', action: '查詢訂單與相關知識', executor: 'Agent：訂單資料查詢員', stage: 'front' },
  { event: '查詢完成', action: '判斷資料是否足夠', executor: '機器', stage: 'front' },
  { event: '資料足夠', action: '草擬客服回覆', executor: 'Agent：客服回覆撰寫員', stage: 'front' },
  { event: '草稿完成', action: '標記強制人工審核', executor: '機器', stage: 'front' },
  { event: '進入待審核', action: '檢查事實並決定處理方案', executor: '人：主管', stage: 'gate' },
  { event: '主管核准', action: '正式送出回覆', executor: '人：主管或授權人員', stage: 'gate' },
  { event: '回覆已送出', action: '更新案件、Audit Log 與後續待辦', executor: '機器', stage: 'back' },
  { event: '到達追蹤時間', action: '提醒負責人追蹤', executor: '機器', stage: 'back' },
  { event: '人員確認完成', action: '結案、統計並提出知識更新建議', executor: '機器', stage: 'back' },
]

export const STAGE_LABELS = {
  front: '機器自動（前段）',
  gate: '人工閘門',
  back: '機器自動（後段）',
}

// ---------- 案件狀態 ----------

export const CASE_STATUSES = [
  { key: 'pending_classification', label: '待分類' },
  { key: 'pending_more_info', label: '待補資料' },
  { key: 'pending_review', label: '待主管審核' },
  { key: 'approved_pending_send', label: '已核准待送出' },
  { key: 'replied', label: '已回覆' },
  { key: 'closed', label: '已結案' },
]

// ---------- 主管審核決策 ----------

export const REVIEW_DECISIONS = [
  { key: 'approve', label: '核准回覆', desc: '確認文字可用，但正式送出仍由人執行。' },
  { key: 'approveWithEdits', label: '修改後核准', desc: '主管直接調整內容，再核准。' },
  { key: 'requestInfo', label: '退回補資料', desc: '資料不足，先向顧客或內部人員查證。' },
  { key: 'escalate', label: '升級負責人', desc: '遇到重大事件，必須交由 Owner。' },
  { key: 'reject', label: '拒絕草稿', desc: 'AI 草稿方向錯誤，重新撰寫。' },
]

export const ESCALATION_TRIGGER_TYPES = ['foodSafety', 'allergy']

// ---------- 訂單模擬資料 ----------

export const MOCK_ORDERS = [
  {
    orderId: 'ORD-2031', customerHint: ['1031', '巧克力布朗尼'],
    product: '巧克力布朗尼禮盒', amount: 480, pickupDate: '2026-07-28', status: '已取貨',
  },
  {
    orderId: 'ORD-2044', customerHint: ['2044', '生乳捲'],
    product: '原味生乳捲', amount: 320, pickupDate: '2026-07-30', status: '已取貨',
  },
  {
    orderId: 'ORD-2057', customerHint: ['2057', '肉桂捲'],
    product: '肉桂捲六入組', amount: 390, pickupDate: '2026-08-01', status: '已取貨',
  },
]

// ---------- 不可跳過的治理規則（章節八）----------

export const AUTOMATION_GOVERNANCE_RULES = [
  { id: 'RULE-1', title: '所有客訴案件一律需要人工審核', detail: '不分風險高低，沒有自動略過審核的案件。' },
  { id: 'RULE-2', title: '所有正式回覆一律由人送出', detail: 'AI 只能草擬，送出鍵必須由主管或授權人員按下。' },
  { id: 'RULE-3', title: 'AI 不得決定退款、換貨、重做、補償或責任歸屬', detail: '這些決定只能由主管在審核時做出。' },
  {
    id: 'RULE-4', title: 'AI 只能引用符合條件的知識卡',
    detail: '必須是 Published、未過期、未進入 NeedsReview，且 confidence 為 High。',
  },
  { id: 'RULE-5', title: '重大事件直接升級 Owner', detail: '食品安全、異物、過敏、身體不適、法律與媒體事件，直接升級 Owner。' },
  { id: 'RULE-6', title: '機器建立的知識改善建議只能是 Draft', detail: '不得自動修改正式知識，一律先進審核流程。' },
]

// ---------- 草擬回覆不得承諾的事項 ----------

export const DRAFT_FORBIDDEN_ITEMS = [
  '退款', '換貨', '重做', '補償', '折扣', '贈品', '完成時間', '責任歸屬',
]

// 強制人工核准的觸發詞（與草稿內容比對，決定審核提示，不代表自動定罪）
export const MANDATORY_REVIEW_SIGNALS = [
  '金額', '價格', '退款', '換貨', '重做', '補償', '折扣',
  '正式道歉', '責任判定', '食品安全', '過敏', '身體不適', '法律', '媒體', '對外承諾',
]

// ---------- 九、自動化後每天省下什麼 ----------

export const TIME_SAVED_TASKS = [
  '從長訊息中找出重點',
  '手動複製訂單編號',
  '手動分類客訴類型',
  '每次重新查訂單資料',
  '每次重新找 FAQ 與政策',
  '從零開始撰寫第一版回覆',
  '手動整理待補資料',
  '手動建立案件紀錄',
  '手動記錄發送時間',
  '手動建立追蹤提醒',
  '手動統計客訴類型',
  '手動整理知識改善候選',
]

// ---------- 十、你仍要親自做什麼 ----------

export const HUMAN_TASKS_EVERY_CASE = [
  '看懂顧客真正的問題',
  '確認 AI 整理是否正確',
  '判斷公司責任與處理方式',
  '決定退款、換貨、重做或補償',
  '修改或核准正式回覆',
  '親自按下發送',
  '確認後續處理是否完成',
  '決定是否結案',
]

export const HUMAN_TASKS_MAJOR_CASE = [
  '食品安全判斷',
  '異物與過敏事件處理',
  '法律與媒體回應',
  '高額補償',
  '對外公開聲明',
  '重大品質改善決策',
]

export const AUTOMATION_VALUE_STATEMENT =
  '這條流程不是讓 AI 自動處理客訴，而是讓主管看到案件時，已經拿到一份完整的「決策包」：原始訊息、問題摘要、案件分類、風險等級、訂單資料、公司政策、回覆草稿、尚缺資料、建議下一步。因此，主管不必從零開始整理，只需要專注在最重要的工作：判斷、核准、承擔責任。'
