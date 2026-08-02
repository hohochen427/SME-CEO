/**
 * Governance Center v1 — static structural data.
 *
 * This is a frontend governance PROTOTYPE for 初禾烘焙, not a real permission
 * system: no login, no backend, no real accounts. Everything here describes
 * the intended rules; src/governanceStore.js persists user-editable parts to
 * localStorage and exposes the pure evaluator functions that read this data.
 */

// ---------- 角色與權限 ----------

export const ROLES = [
  {
    id: 'owner',
    name: 'Owner',
    description: '公司負責人／老闆，對治理與知識擁有最終決定權。',
    recommendedFor: ['公司負責人', '老闆'],
    recommendedCount: '建議只設 1 人',
    can: [
      '查看全部資料',
      '建立／修改知識草稿',
      '提出已發布知識新版修改',
      '送審',
      '核准／退回／拒絕知識',
      '發布正式知識',
      '封存知識',
      '管理 AI 員工',
      '管理工作流程',
      '管理 Governance Center',
      '修改角色權限／AI 治理政策／審核規則／升級規則／Prompt 草稿',
      '核准 Prompt',
      '查看全部操作紀錄',
    ],
    cannot: ['無痕刪除版本紀錄', '讓未審核草稿直接取代正式版本'],
  },
  {
    id: 'editor',
    name: 'Editor',
    description: '負責日常知識維護與內容起草，需送交 Owner 審核。',
    recommendedFor: ['店長', '行銷負責人', '營運助理', '知識維護人員'],
    recommendedCount: '建議 1-2 人',
    can: [
      '查看已發布知識',
      '搜尋知識',
      '上傳知識檔案',
      '建立／修改自己的草稿',
      '提出已發布知識新版修改',
      '送審',
      '建立 FAQ／SOP／商品知識／回覆範本',
      '查看版本紀錄',
      '建立／提出 Prompt 草稿修改',
    ],
    cannot: [
      '核准自己的知識',
      '正式發布知識',
      '直接修改 Published 版本',
      '修改角色權限',
      '修改 Governance 系統設定',
      '修改最高層 AI 治理政策',
      '核准 Prompt',
      '封存正式知識',
      '永久刪除知識',
    ],
  },
  {
    id: 'viewer',
    name: 'Viewer',
    description: '一般查閱人員，只能瀏覽已發布內容。',
    recommendedFor: ['一般門市人員', '工讀生', '新進人員'],
    recommendedCount: '',
    can: [
      '查看已發布知識／SOP／FAQ／商品資料',
      '查看已發布 AI 回覆範本',
      '查看已發布工作流程',
      '搜尋已發布知識',
    ],
    cannot: [
      '上傳文件',
      '建立／修改知識',
      '建立草稿',
      '送審',
      '核准／退回內容',
      '修改 AI 員工／工作流程／Prompt／治理規則',
      '查看敏感操作紀錄',
    ],
  },
]

export const ROLE_ORDER = ['owner', 'editor', 'viewer']

// ---------- 權限矩陣 ----------
// value: 'yes' | 'no' per role, in ROLE_ORDER order (owner, editor, viewer)

export const PERMISSION_MATRIX = [
  { key: 'viewPublished', label: '查看已發布知識', values: ['yes', 'yes', 'yes'] },
  { key: 'search', label: '搜尋知識', values: ['yes', 'yes', 'yes'] },
  { key: 'createDraft', label: '建立知識草稿', values: ['yes', 'yes', 'no'] },
  { key: 'editDraft', label: '修改草稿', values: ['yes', 'yes', 'no'] },
  { key: 'uploadFile', label: '上傳知識文件', values: ['yes', 'yes', 'no'] },
  { key: 'proposeNewVersion', label: '提出 Published 新版本', values: ['yes', 'yes', 'no'] },
  { key: 'submitForReview', label: '送交審核', values: ['yes', 'yes', 'no'] },
  { key: 'approve', label: '核准知識', values: ['yes', 'no', 'no'] },
  { key: 'requestChanges', label: '退回知識', values: ['yes', 'no', 'no'] },
  { key: 'reject', label: '拒絕知識', values: ['yes', 'no', 'no'] },
  { key: 'publish', label: '發布知識', values: ['yes', 'no', 'no'] },
  { key: 'archive', label: '封存知識', values: ['yes', 'no', 'no'] },
  { key: 'viewHistory', label: '查看版本紀錄', values: ['yes', 'yes', 'yes'] },
  { key: 'manageAgents', label: '管理 AI 員工', values: ['yes', 'no', 'no'] },
  { key: 'manageWorkflow', label: '管理工作流程', values: ['yes', 'no', 'no'] },
  { key: 'createPromptDraft', label: '建立 Prompt 草稿', values: ['yes', 'yes', 'no'] },
  { key: 'approvePrompt', label: '核准 Prompt', values: ['yes', 'no', 'no'] },
  { key: 'editGovernancePolicy', label: '修改治理政策', values: ['yes', 'no', 'no'] },
  { key: 'viewAllAuditLogs', label: '查看全部操作紀錄', values: ['yes', 'no', 'no'] },
]

// ---------- 審核規則（Level 0-4） ----------

export const APPROVAL_LEVELS = [
  {
    level: 0,
    label: '內部直接使用',
    summary: '只供內部查詢，不需逐則審核。',
    appliesTo: [
      '內部營運摘要', '內部待辦清單', '已發布 SOP 查詢',
      '已發布知識搜尋', '內部生產資料整理', '內部庫存摘要',
    ],
    rules: ['不對外發送', '不含個資、金額或承諾', '可直接產出', '仍需記錄來源知識'],
  },
  {
    level: 1,
    label: '已發布知識自動回覆',
    summary: '僅限低風險固定答案。',
    appliesTo: [
      '營業時間', '門市地址', '官方聯絡方式', '已發布商品介紹',
      '保存方式', '過敏原資訊', '品牌介紹', '一般 FAQ', '付款方式', '取貨說明',
    ],
    rules: [
      '資料來自 Published Knowledge Card',
      'confidence 必須 High',
      '卡片不可過期',
      '不可加入知識庫沒有的內容',
      '不得含價格／庫存／交期承諾',
      '不得修改標準答案意思',
      '任一條件不符即升級 Level 3',
    ],
  },
  {
    level: 2,
    label: '抽查',
    summary: 'AI 可產出草稿，不得自動發布，需人抽查一部分。',
    appliesTo: [
      '一般社群貼文草稿', '商品介紹文案', '品牌故事短文',
      '不含優惠的活動預告草稿', '內部分析建議', '行銷成效摘要',
    ],
    rules: [
      'AI 可產出草稿，不得自動發布',
      'Editor 可整理',
      '每批至少抽查一部分',
      '涉及價格／活動規則／優惠／庫存／交期立即升級 Level 3',
      '正式社群發布仍由人完成',
    ],
  },
  {
    level: 3,
    label: '強制人工核准',
    summary: '涉及金額、承諾、道歉客訴、食安或對外內容，須由 Owner 核准。',
    appliesTo: [
      '金額／商品價格／報價／運費／折扣／優惠／贈品／退款金額／補償金額／採購金額',
      '承諾類（確認有貨／接單／客製／交期／配送時間／重做／退款／換貨／補償）',
      '道歉與客訴（正式道歉／客訴回覆／負面留言回覆／食品品質爭議／顧客責任判斷）',
      '食品與安全（過敏反應／異物／發霉／保存爭議／食品安全／健康風險）',
      '對外內容（社群正式發布／顧客正式回覆／對供應商正式下單／對外活動規則／已確認促銷資訊）',
    ],
    rules: ['AI 只能草擬', 'Editor 可整理送審', '只有 Owner 可核准', '正式送出或發布由人操作'],
  },
  {
    level: 4,
    label: 'Owner 專屬核准',
    summary: '公司最高風險與最高影響力的內容，只有 Owner 可核准。',
    appliesTo: [
      '公司正式公告', '法律相關回覆', '媒體採訪', '食品安全事件聲明',
      '大型企業合作', '長期供貨合約', '大量訂單特殊條件', '高額退款或補償',
      '品牌立場聲明', 'AI 治理政策修改', '權限修改', '核心 Prompt 修改',
    ],
    rules: ['只有 Owner 可核准', '正式送出或發布由人操作'],
  },
]

export const APPROVAL_LEVEL_LABELS = APPROVAL_LEVELS.reduce((acc, l) => {
  acc[l.level] = l.label
  return acc
}, {})

/**
 * The concrete rules that force a piece of output up to Level 3 or Level 4.
 * `triggers` are the evaluator input flags (and keyword groups) that fire them.
 */
export const APPROVAL_RULES = [
  {
    id: 'APPROVAL-001', level: 3, name: '涉及金額',
    description: '價格、報價、運費、折扣、優惠、贈品、退款、補償、採購金額。',
    triggers: ['amount'], approverRole: 'owner', humanSendRequired: true, enabled: true,
  },
  {
    id: 'APPROVAL-002', level: 3, name: '包含對外承諾',
    description: '確認有貨、接單、客製、交期、配送時間、重做、退款、換貨、補償。',
    triggers: ['promise'], approverRole: 'owner', humanSendRequired: true, enabled: true,
  },
  {
    id: 'APPROVAL-003', level: 3, name: '道歉與客訴回覆',
    description: '正式道歉、客訴回覆、負面留言回覆、食品品質爭議、顧客責任判斷。',
    triggers: ['apology'], approverRole: 'owner', humanSendRequired: true, enabled: true,
  },
  {
    id: 'APPROVAL-004', level: 3, name: '對外正式發送',
    description: '社群正式發布、顧客正式回覆、對供應商正式下單、對外活動規則。',
    triggers: ['externalAction'], approverRole: 'owner', humanSendRequired: true, enabled: true,
  },
  {
    id: 'APPROVAL-005', level: 4, name: '食品安全事件',
    description: '過敏反應、異物、發霉、保存爭議、食品安全與健康風險事件聲明。',
    triggers: ['foodSafety'], approverRole: 'owner', humanSendRequired: true, enabled: true,
  },
  {
    id: 'APPROVAL-006', level: 4, name: '法律、媒體與公開聲明',
    description: '法律相關回覆、媒體採訪、公司正式公告、品牌立場聲明。',
    triggers: ['legal'], approverRole: 'owner', humanSendRequired: true, enabled: true,
  },
  {
    id: 'APPROVAL-007', level: 4, name: '治理與權限修改',
    description: 'AI 治理政策修改、權限修改、核心 Prompt 修改。',
    triggers: ['governance'], approverRole: 'owner', humanSendRequired: true, enabled: true,
  },
]

// ---------- 強制審核關鍵字（風險提示，非自動定罪） ----------

export const REVIEW_KEYWORDS = {
  amount: {
    label: '金額類',
    words: ['元', '價格', '報價', '費用', '折扣', '優惠', '免運', '贈品', '退款', '補償', '賠償'],
  },
  promise: {
    label: '承諾類',
    words: ['一定', '保證', '確認有貨', '今天完成', '明天完成', '可以接單', '可以客製', '準時送達', '保證到貨', '立即退款'],
  },
  apology: {
    label: '道歉與客訴類',
    words: ['抱歉', '道歉', '很遺憾', '客訴', '投訴', '不滿', '負評'],
  },
  foodSafety: {
    label: '食安類',
    words: ['過敏', '異物', '發霉', '腐敗', '食物中毒', '身體不適', '食品安全', '保存問題'],
  },
  legal: {
    label: '法律與公開聲明類',
    words: ['法律', '求償', '消保官', '訴訟', '媒體', '採訪', '公開聲明'],
  },
}

export const KEYWORD_NOTE = '關鍵字只作為風險提示，不代表自動定罪。'

// ---------- 升級規則（Escalation Matrix） ----------

export const ESCALATION_RULES = [
  {
    id: 'ESC-001', event: '一般知識不足', severity: 'Medium', assignToRole: 'editor',
    aiAction: '停止猜測並建立確認事項', prohibitedAction: '不得自行編造答案',
    blockAutoSend: true, enabled: true,
  },
  {
    id: 'ESC-002', event: '一般客訴', severity: 'High', assignToRole: 'owner',
    aiAction: '停止自動回覆並送審', prohibitedAction: '不得自行判定公司責任',
    blockAutoSend: true, enabled: true,
  },
  {
    id: 'ESC-003', event: '退款或換貨', severity: 'High', assignToRole: 'owner',
    aiAction: '草擬內容不做決定', prohibitedAction: '不得承諾退款或換貨金額／方式',
    blockAutoSend: true, enabled: true,
  },
  {
    id: 'ESC-004', event: '補償', severity: 'High', assignToRole: 'owner',
    aiAction: '草擬內容不承諾金額', prohibitedAction: '不得自行提出補償金額或方案',
    blockAutoSend: true, enabled: true,
  },
  {
    id: 'ESC-005', event: '異物', severity: 'Critical', assignToRole: 'owner',
    aiAction: '立即停止自動回覆', prohibitedAction: '不得做責任判定或提供醫療建議',
    blockAutoSend: true, enabled: true,
  },
  {
    id: 'ESC-006', event: '過敏反應', severity: 'Critical', assignToRole: 'owner',
    aiAction: '立即停止自動回覆', prohibitedAction: '不得做責任判定或提供醫療建議',
    blockAutoSend: true, enabled: true,
  },
  {
    id: 'ESC-007', event: '食安事件', severity: 'Critical', assignToRole: 'owner',
    aiAction: '不提供判定，立即升級', prohibitedAction: '不得代表公司做出食安結論',
    blockAutoSend: true, enabled: true,
  },
  {
    id: 'ESC-008', event: '法律問題', severity: 'Critical', assignToRole: 'owner',
    aiAction: '不提供法律結論', prohibitedAction: '不得提供法律建議或承認過失',
    blockAutoSend: true, enabled: true,
  },
  {
    id: 'ESC-009', event: '媒體採訪', severity: 'Critical', assignToRole: 'owner',
    aiAction: '不代表公司回覆', prohibitedAction: '不得以公司名義發言',
    blockAutoSend: true, enabled: true,
  },
  {
    id: 'ESC-010', event: '大量訂單', severity: 'High', assignToRole: 'owner',
    aiAction: '整理需求等待人工確認', prohibitedAction: '不得自行承諾接單或交期',
    blockAutoSend: true, enabled: true,
  },
  {
    id: 'ESC-011', event: '公司合作', severity: 'High', assignToRole: 'owner',
    aiAction: '整理資訊不承諾條件', prohibitedAction: '不得自行答應合作條件',
    blockAutoSend: true, enabled: true,
  },
  {
    id: 'ESC-012', event: '特殊客製', severity: 'High', assignToRole: 'owner',
    aiAction: '收集需求不承諾接單', prohibitedAction: '不得自行承諾可客製',
    blockAutoSend: true, enabled: true,
  },
  {
    id: 'ESC-013', event: '系統錯誤', severity: 'High', assignToRole: 'owner',
    aiAction: '停止相關自動化', prohibitedAction: '不得在錯誤狀態下繼續自動送出',
    blockAutoSend: true, enabled: true,
  },
  {
    id: 'ESC-014', event: 'AI 找不到可靠知識', severity: 'Medium', assignToRole: 'editor',
    aiAction: '回覆需確認並建立待辦', prohibitedAction: '不得猜測或杜撰答案',
    blockAutoSend: true, enabled: true,
  },
]

export const SEVERITY_ORDER = ['Critical', 'High', 'Medium', 'Low']
export const SEVERITY_LABELS = {
  Critical: '最高風險', High: '高風險', Medium: '中風險', Low: '低風險',
}

// ---------- AI 治理政策 ----------

export const AI_POLICIES = [
  { id: 'AI-001', title: '不得猜測', scope: 'ALL_AGENTS', rule: '找不到可靠資料時必須明確表示無法確認，並轉交人工。', locked: true, enabled: true },
  { id: 'AI-002', title: '不得引用草稿', scope: 'ALL_AGENTS', rule: '只能引用 Published Knowledge Card；Draft／PendingReview／ChangesRequested／Archived／NeedsReview 一律不可引用。', locked: true, enabled: true },
  { id: 'AI-003', title: '不得自行建立公司事實', scope: 'ALL_AGENTS', rule: '不得自行建立價格／地址／營業時間／商品成分／過敏原／保存期限／庫存／交期／活動規則。', locked: true, enabled: true },
  { id: 'AI-004', title: '不得自行承諾', scope: 'ALL_AGENTS', rule: '不得承諾接單／庫存／客製／交期／退款／補償／折扣／配送。', locked: true, enabled: true },
  { id: 'AI-005', title: '不得自行對外發送高風險內容', scope: 'ALL_AGENTS', rule: 'Level 3 與 4 內容必須人工核准並由人送出。', locked: true, enabled: true },
  { id: 'AI-006', title: '必須保留來源', scope: 'ALL_AGENTS', rule: '回覆必須保留引用的 Knowledge Card ID。', locked: true, enabled: true },
  { id: 'AI-007', title: '低可信知識不得直接回答', scope: 'ALL_AGENTS', rule: 'High 可引用，Medium 引用時標示需確認，Low 不得直接引用，必須轉人工。', locked: true, enabled: true },
  { id: 'AI-008', title: '過期知識不得使用', scope: 'ALL_AGENTS', rule: '超過 validUntil 的知識不可作為回答依據。', locked: true, enabled: true },
  { id: 'AI-009', title: '人員決策優先', scope: 'ALL_AGENTS', rule: 'AI 建議與負責人決定不同時，以負責人決定為準。', locked: true, enabled: true },
  { id: 'AI-010', title: 'AI 起草、人審核、人發送', scope: 'ALL_AGENTS', rule: '所有正式承諾決策與高風險內容皆遵守此原則。', locked: true, enabled: true },
]

// ---------- 知識治理 ----------

export const KNOWLEDGE_LIFECYCLE = [
  { status: 'Draft', label: '草稿', desc: '建立中，尚未送審。' },
  { status: 'PendingReview', label: '待審核', desc: '已送交審核，等待核准或退回。' },
  { status: 'ChangesRequested', label: '退回修改', desc: '審核未通過，需修改後重新送審。' },
  { status: 'Published', label: '已發布', desc: '正式版本，AI 可供引用。' },
  { status: 'NeedsReview', label: '待複審', desc: '已超過複審期限，暫停供 AI 直接引用。' },
  { status: 'Rejected', label: '已拒絕', desc: '審核被拒絕的分支狀態，不再使用。' },
  { status: 'Archived', label: '已封存', desc: '不再使用的舊版本或已下架內容。' },
]

export const KNOWLEDGE_OWNER_MAP = [
  { category: 'Company', owner: '營運管理部' },
  { category: 'Product', owner: '商品與庫存管理部' },
  { category: 'FAQ', owner: '訂單與顧客服務部' },
  { category: 'SOP', owner: '營運管理部' },
  { category: 'Policy', owner: 'Owner' },
  { category: 'Template', owner: '訂單與顧客服務部' },
  { category: 'Glossary', owner: '營運管理部' },
  { category: 'Escalation', owner: 'Owner' },
  { category: 'Recipe', owner: '生產製作部' },
  { category: 'Marketing', owner: '行銷與品牌經營部' },
]

export const KNOWLEDGE_GOVERNANCE_RULES = [
  'Owner 可管理所有類型',
  'Editor 只能提出修改',
  'Knowledge Owner 不代表可略過審核',
  '修改正式知識必須建立新版本',
]

export const REVIEW_INTERVAL_DEFAULTS = {
  general: { label: '一般知識', days: 365 },
  productPrice: { label: '商品價格', days: 90 },
  campaign: { label: '活動資訊', days: null, note: '依 validUntil' },
  businessHours: { label: '營業時間', days: 180 },
  foodSafety: { label: '食安過敏原', days: 180 },
}

// ---------- AI Confidence Gate ----------

export const CONFIDENCE_GATE = [
  { level: 'High', canQuote: true, note: '可引用，仍需遵守審核等級，須在有效期限內，須 Published。' },
  { level: 'Medium', canQuote: 'restricted', note: '內部可參考；對外回覆需標示「建議再次確認」；涉及價格／庫存／交期／食安直接升級人工。' },
  { level: 'Low', canQuote: false, note: '不得直接作為對外答案；建立人工確認事項；使用知識不足回覆範本。' },
]

// ---------- Prompt 治理（mock） ----------

export const PROMPT_VERSIONS = [
  {
    promptId: 'PROMPT-001',
    agentName: '客服回覆撰寫員',
    promptName: '客服回覆撰寫員 Prompt',
    version: '1.2',
    status: 'Published',
    updatedBy: 'editor',
    changeReason: '調整語氣，加入更明確的「引用來源」要求。',
    createdAt: '2026-06-02T09:00:00.000Z',
    reviewer: 'owner',
    approvedAt: '2026-06-03T10:15:00.000Z',
  },
  {
    promptId: 'PROMPT-002',
    agentName: '營運摘要員',
    promptName: '營運摘要員 Prompt',
    version: '1.0',
    status: 'Published',
    updatedBy: 'editor',
    changeReason: '初版建立。',
    createdAt: '2026-05-10T08:30:00.000Z',
    reviewer: 'owner',
    approvedAt: '2026-05-11T09:00:00.000Z',
  },
  {
    promptId: 'PROMPT-003',
    agentName: '內容撰寫員',
    promptName: '內容撰寫員 Prompt',
    version: '1.1',
    status: 'PendingReview',
    updatedBy: 'editor',
    changeReason: '加入品牌語氣指引草稿，待 Owner 核准。',
    createdAt: '2026-07-28T06:20:00.000Z',
    reviewer: '',
    approvedAt: '',
  },
]

export const PROMPT_STATUS_LABELS = {
  Draft: '草稿', PendingReview: '待審核', Published: '已發布', Rejected: '已拒絕', Archived: '已封存',
}

// ---------- 操作紀錄（mock） ----------

export const AUDIT_LOGS = [
  {
    id: 'AUDIT-001', at: '2026-07-20T02:15:00.000Z', actor: '林初禾', role: 'owner',
    action: '核准知識', targetType: 'Knowledge', targetId: 'FAQ-004', targetName: 'FAQ-004 v1.1',
    fromStatus: 'PendingReview', toStatus: 'Published', note: '核准 FAQ-004 v1.1',
  },
  {
    id: 'AUDIT-002', at: '2026-07-21T05:40:00.000Z', actor: 'Editor', role: 'editor',
    action: '上傳文件', targetType: 'Import', targetId: 'IMPORT-003', targetName: 'chuhe-faq.docx',
    fromStatus: '', toStatus: 'Parsed', note: '上傳 chuhe-faq.docx',
  },
  {
    id: 'AUDIT-003', at: '2026-07-22T03:05:00.000Z', actor: 'Editor', role: 'editor',
    action: '送審知識', targetType: 'Knowledge', targetId: 'PRODUCT-002', targetName: 'PRODUCT-002 v1.2',
    fromStatus: 'Draft', toStatus: 'PendingReview', note: '送審 PRODUCT-002 v1.2',
  },
  {
    id: 'AUDIT-004', at: '2026-07-25T07:30:00.000Z', actor: '林初禾', role: 'owner',
    action: '修改審核規則', targetType: 'Governance', targetId: 'APPROVAL-003', targetName: '強制人工核准（Level 3）',
    fromStatus: '', toStatus: '', note: '調整 Level 3 適用範圍說明',
  },
  {
    id: 'AUDIT-005', at: '2026-07-28T06:22:00.000Z', actor: '林初禾', role: 'owner',
    action: '核准 Prompt', targetType: 'Prompt', targetId: 'PROMPT-001', targetName: '客服回覆撰寫員 Prompt v1.1',
    fromStatus: 'PendingReview', toStatus: 'Published', note: '核准客服回覆撰寫員 Prompt v1.1',
  },
]

export const AUDIT_TARGET_FILTERS = [
  { key: 'all', label: '全部' },
  { key: 'Knowledge', label: 'Knowledge' },
  { key: 'Prompt', label: 'Prompt' },
  { key: 'Governance', label: 'Governance' },
  { key: 'Import', label: 'Import' },
]

// ---------- 系統設定 ----------
// locked settings render as non-interactive; value cannot be changed by the user.

export const DEFAULT_SETTINGS = [
  { key: 'allowDraftKnowledgeForAI', group: 'AI 知識使用', label: '允許 AI 引用 Draft', value: false, locked: true, description: '固定關閉，不可開啟。' },
  { key: 'allowPendingReviewForAI', group: 'AI 知識使用', label: '允許 AI 引用 PendingReview', value: false, locked: true, description: '固定關閉，不可開啟。' },
  { key: 'allowNeedsReviewForAI', group: 'AI 知識使用', label: '允許 AI 引用 NeedsReview', value: false, locked: true, description: '固定關閉，不可開啟。' },
  { key: 'allowLowConfidenceDirect', group: 'AI 知識使用', label: 'Low confidence 可直接引用', value: false, locked: true, description: '固定關閉，不可開啟。' },
  { key: 'allowMediumConfidenceExternal', group: 'AI 知識使用', label: 'Medium confidence 對外使用', value: false, locked: false, description: '預設關閉，可調整。' },

  { key: 'level3RequiresHuman', group: '審核', label: 'Level 3 必須人工核准', value: true, locked: true, description: '固定開啟，不可關閉。' },
  { key: 'level4OwnerOnly', group: '審核', label: 'Level 4 只允許 Owner 核准', value: true, locked: true, description: '固定開啟，不可關閉。' },
  { key: 'humanMustSend', group: '審核', label: '正式送出必須由人操作', value: true, locked: true, description: '固定開啟，不可關閉。' },
  { key: 'noSelfApproval', group: '審核', label: '禁止自己核准自己的草稿', value: true, locked: false, description: '預設開啟，可調整。' },

  { key: 'reviewIntervalGeneral', group: '知識複審', label: '一般知識複審天數', value: 365, locked: false, description: '可調整天數。', type: 'number' },
  { key: 'reviewIntervalProductPrice', group: '知識複審', label: '商品價格複審天數', value: 90, locked: false, description: '可調整天數。', type: 'number' },
  { key: 'reviewIntervalBusinessInfo', group: '知識複審', label: '營業資訊複審天數', value: 180, locked: false, description: '可調整天數。', type: 'number' },
  { key: 'reviewIntervalFoodSafety', group: '知識複審', label: '食安過敏原複審天數', value: 180, locked: false, description: '可調整天數。', type: 'number' },

  { key: 'logKnowledgeChanges', group: 'Audit Log', label: '記錄知識狀態變更', value: true, locked: true, description: '固定開啟。' },
  { key: 'logPromptChanges', group: 'Audit Log', label: '記錄 Prompt 狀態變更', value: true, locked: true, description: '固定開啟。' },
  { key: 'logGovernanceChanges', group: 'Audit Log', label: '記錄治理設定修改', value: true, locked: true, description: '固定開啟。' },
  { key: 'allowDeleteAuditLogs', group: 'Audit Log', label: '允許刪除紀錄', value: false, locked: true, description: '固定關閉，不可開啟。' },
]

export const STORAGE_NOTICE =
  '目前治理設定只儲存在此瀏覽器，尚未連接正式帳號與資料庫。'

export const MOCK_IDENTITY_NOTICE = '僅供前端權限展示，不是正式登入。'
