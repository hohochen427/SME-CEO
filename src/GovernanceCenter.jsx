import { useMemo, useState, useSyncExternalStore } from 'react'
import {
  ROLES,
  ROLE_ORDER,
  PERMISSION_MATRIX,
  APPROVAL_LEVELS,
  APPROVAL_RULES,
  REVIEW_KEYWORDS,
  KEYWORD_NOTE,
  ESCALATION_RULES,
  SEVERITY_LABELS,
  AI_POLICIES,
  KNOWLEDGE_LIFECYCLE,
  KNOWLEDGE_OWNER_MAP,
  KNOWLEDGE_GOVERNANCE_RULES,
  REVIEW_INTERVAL_DEFAULTS,
  CONFIDENCE_GATE,
  PROMPT_VERSIONS,
  PROMPT_STATUS_LABELS,
  AUDIT_LOGS,
  AUDIT_TARGET_FILTERS,
  MOCK_IDENTITY_NOTICE,
} from './governanceData'
import {
  STORAGE_NOTICE,
  subscribe,
  getState,
  setIdentity,
  setSetting,
  getSettingDefs,
  getGovernanceSummary,
  canRolePerform,
  canEditGovernance,
  evaluateApprovalLevel,
  canAIUseKnowledge,
  OUTPUT_TYPES,
} from './governanceStore'

const MODULES = [
  { key: 'roles', label: '角色與權限' },
  { key: 'approval', label: '審核規則' },
  { key: 'escalation', label: '升級規則' },
  { key: 'policies', label: 'AI 治理政策' },
  { key: 'knowledge', label: '知識治理' },
  { key: 'prompt', label: 'Prompt 治理' },
  { key: 'audit', label: '操作紀錄' },
  { key: 'settings', label: '系統設定' },
]

const ROLE_NAME = { owner: 'Owner', editor: 'Editor', viewer: 'Viewer' }

function useStore() {
  return useSyncExternalStore(subscribe, getState)
}

function formatTime(iso) {
  if (!iso) return '—'
  return String(iso).replace('T', ' ').slice(0, 16)
}

function LevelBadge({ level }) {
  return <span className={`gv-level gv-level-${level}`}>Level {level}</span>
}

function ReadOnlyNote({ identity }) {
  if (canEditGovernance(identity)) return null
  return (
    <p className="gv-readonly-note">
      目前身分為 {ROLE_NAME[identity]}，只能檢視治理規則，無法修改。
    </p>
  )
}

// ---------- 角色與權限 ----------

function renderPermissionMatrix() {
  return (
    <div className="gv-table-scroll">
      <table className="workflow-table gv-matrix">
        <thead>
          <tr>
            <th>功能</th>
            {ROLE_ORDER.map((id) => (
              <th key={id}>{ROLE_NAME[id]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PERMISSION_MATRIX.map((row) => (
            <tr key={row.key}>
              <td>{row.label}</td>
              {row.values.map((v, i) => (
                <td key={ROLE_ORDER[i]} className={v === 'yes' ? 'gv-yes' : 'gv-no'}>
                  {v === 'yes' ? '可' : '不可'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function RolesModule({ identity }) {
  return (
    <>
      <ReadOnlyNote identity={identity} />
      <h3 className="subsection-title">三種固定角色</h3>
      <p className="dept-duty">本系統只提供以下三種角色，不開放自訂角色，也不使用複雜的權限繼承。</p>
      <div className="gv-card-grid">
        {ROLES.map((role) => (
          <article className="gv-card" key={role.id}>
            <div className="gv-card-head">
              <h4 className="gv-card-title">{role.name}</h4>
              {identity === role.id && <span className="kh-badge kh-badge-published">目前身分</span>}
            </div>
            <p className="gv-card-desc">{role.description}</p>
            <p className="gv-card-meta">
              建議對象：{role.recommendedFor.join('、')}
              {role.recommendedCount ? `（${role.recommendedCount}）` : ''}
            </p>
            <h5 className="gv-list-title gv-list-title-yes">可以做</h5>
            <ul className="split-list">
              {role.can.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <h5 className="gv-list-title gv-list-title-no">不可以做</h5>
            <ul className="split-list">
              {role.cannot.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <h3 className="subsection-title">Permission Matrix</h3>
      {renderPermissionMatrix()}
    </>
  )
}

// ---------- 審核規則 ----------

function ApprovalTester() {
  const [type, setType] = useState('publishedAnswer')
  const [content, setContent] = useState('')
  const [flags, setFlags] = useState({
    containsAmount: false,
    containsPromise: false,
    containsApology: false,
    containsFoodSafety: false,
    containsLegal: false,
    externalAction: false,
  })
  const [grounded, setGrounded] = useState(true)

  const result = useMemo(
    () =>
      evaluateApprovalLevel({
        type,
        content,
        sourceKnowledgeIds: grounded ? ['FAQ-001'] : [],
        sourceStatus: grounded ? 'Published' : '',
        sourceConfidence: grounded ? 'High' : '',
        sourceExpired: false,
        ...flags,
      }),
    [type, content, flags, grounded]
  )

  const flagLabels = {
    containsAmount: '涉及金額',
    containsPromise: '包含承諾',
    containsApology: '道歉／客訴',
    containsFoodSafety: '食品安全事件',
    containsLegal: '法律／媒體',
    externalAction: '對外送出或發布',
  }

  return (
    <div className="gv-tester">
      <h4 className="dept-label">審核等級試算</h4>
      <p className="gv-card-desc">
        同時使用明確的布林欄位與文字關鍵字輔助判斷。{KEYWORD_NOTE}
      </p>

      <label className="gv-field">
        <span className="kh-field-label">內容類型</span>
        <select className="kh-input" value={type} onChange={(e) => setType(e.target.value)}>
          {OUTPUT_TYPES.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </select>
      </label>

      <label className="gv-field">
        <span className="kh-field-label">內容文字</span>
        <textarea
          className="kh-input kh-textarea"
          value={content}
          placeholder="貼上 AI 產出的內容，系統會同時檢查風險關鍵字。"
          onChange={(e) => setContent(e.target.value)}
        />
      </label>

      <div className="gv-checkbox-row">
        {Object.entries(flagLabels).map(([key, label]) => (
          <label className="gv-checkbox" key={key}>
            <input
              type="checkbox"
              checked={flags[key]}
              onChange={(e) => setFlags({ ...flags, [key]: e.target.checked })}
            />
            {label}
          </label>
        ))}
        <label className="gv-checkbox">
          <input type="checkbox" checked={grounded} onChange={(e) => setGrounded(e.target.checked)} />
          引用有效 Published／High 知識
        </label>
      </div>

      <div className="gv-result">
        <div className="gv-result-head">
          <LevelBadge level={result.level} />
          <strong>{result.label}</strong>
        </div>
        <ul className="split-list">
          {result.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function ApprovalModule({ identity }) {
  return (
    <>
      <ReadOnlyNote identity={identity} />
      <h3 className="subsection-title">五個審核等級</h3>
      <div className="gv-card-grid">
        {APPROVAL_LEVELS.map((l) => (
          <article className={`gv-card gv-card-level-${l.level}`} key={l.level}>
            <div className="gv-card-head">
              <LevelBadge level={l.level} />
              <h4 className="gv-card-title">{l.label}</h4>
            </div>
            <p className="gv-card-desc">{l.summary}</p>
            <h5 className="gv-list-title">適用範圍</h5>
            <ul className="split-list">
              {l.appliesTo.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <h5 className="gv-list-title">規則</h5>
            <ul className="split-list">
              {l.rules.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <h3 className="subsection-title">強制審核規則</h3>
      <div className="gv-table-scroll">
        <table className="workflow-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>等級</th>
              <th>規則</th>
              <th>說明</th>
              <th>核准角色</th>
              <th>須人工送出</th>
              <th>狀態</th>
            </tr>
          </thead>
          <tbody>
            {APPROVAL_RULES.map((r) => (
              <tr key={r.id}>
                <td>{r.id}</td>
                <td>
                  <LevelBadge level={r.level} />
                </td>
                <td>{r.name}</td>
                <td>{r.description}</td>
                <td>{ROLE_NAME[r.approverRole]}</td>
                <td>{r.humanSendRequired ? '是' : '否'}</td>
                <td>{r.enabled ? '啟用' : '停用'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="subsection-title">強制審核關鍵字</h3>
      <p className="dept-duty">{KEYWORD_NOTE}</p>
      <div className="gv-card-grid">
        {Object.entries(REVIEW_KEYWORDS).map(([key, group]) => (
          <article className="gv-card" key={key}>
            <h4 className="gv-card-title">{group.label}</h4>
            <div className="kh-tag-list">
              {group.words.map((w) => (
                <span className="kh-tag" key={w}>
                  {w}
                </span>
              ))}
            </div>
          </article>
        ))}
      </div>

      <ApprovalTester />
    </>
  )
}

// ---------- 升級規則 ----------

function EscalationModule({ identity }) {
  return (
    <>
      <ReadOnlyNote identity={identity} />
      <h3 className="subsection-title">Escalation Matrix</h3>
      <p className="dept-duty">
        以下事件一旦觸發，AI 必須停止自動送出並轉交指定角色處理。
      </p>
      <div className="gv-table-scroll">
        <table className="workflow-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>事件名稱</th>
              <th>風險等級</th>
              <th>指派角色</th>
              <th>AI 應做</th>
              <th>AI 不應做</th>
              <th>封鎖自動發送</th>
              <th>狀態</th>
            </tr>
          </thead>
          <tbody>
            {ESCALATION_RULES.map((r) => (
              <tr key={r.id}>
                <td>{r.id}</td>
                <td>{r.event}</td>
                <td>
                  <span className={`gv-severity gv-severity-${r.severity.toLowerCase()}`}>
                    {SEVERITY_LABELS[r.severity]}（{r.severity}）
                  </span>
                </td>
                <td>{ROLE_NAME[r.assignToRole]}</td>
                <td>{r.aiAction}</td>
                <td>{r.prohibitedAction}</td>
                <td>{r.blockAutoSend ? '是' : '否'}</td>
                <td>{r.enabled ? '啟用' : '停用'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

// ---------- AI 治理政策 ----------

function PoliciesModule({ identity }) {
  return (
    <>
      <ReadOnlyNote identity={identity} />
      <h3 className="subsection-title">AI 治理政策</h3>
      <p className="dept-duty">所有 Agent 一律適用，且為固定政策，不可關閉。</p>
      <div className="gv-card-grid">
        {AI_POLICIES.map((p) => (
          <article className="gv-card" key={p.id}>
            <div className="gv-card-head">
              <span className="kh-card-id">{p.id}</span>
              {p.locked && <span className="kh-badge">🔒 固定政策</span>}
            </div>
            <h4 className="gv-card-title">{p.title}</h4>
            <p className="gv-card-desc">{p.rule}</p>
            <p className="gv-card-meta">
              適用範圍：{p.scope} ／ 狀態：{p.enabled ? '啟用中' : '停用'}
            </p>
          </article>
        ))}
      </div>
    </>
  )
}

// ---------- 知識治理 ----------

const GATE_SAMPLES = [
  { id: 'FAQ-001', title: '營業時間', status: 'Published', confidence: 'High', category: 'FAQ', lastReviewedAt: '2026-05-01', validUntil: '' },
  { id: 'PRODUCT-002', title: '商品價目表', status: 'Published', confidence: 'Medium', category: 'Product', lastReviewedAt: '2026-06-15', validUntil: '' },
  { id: 'SOP-003', title: '新版出貨 SOP 草稿', status: 'Draft', confidence: 'High', category: 'SOP', lastReviewedAt: '2026-07-01', validUntil: '' },
  { id: 'MARKETING-004', title: '夏季活動辦法', status: 'Published', confidence: 'High', category: 'Marketing', lastReviewedAt: '2026-04-01', validUntil: '2026-06-30' },
  { id: 'COMPANY-005', title: '門市地址（久未複審）', status: 'Published', confidence: 'High', category: 'Company', lastReviewedAt: '2024-01-01', validUntil: '' },
  { id: 'GLOSSARY-006', title: '內部用語表', status: 'Published', confidence: 'Low', category: 'Glossary', lastReviewedAt: '2026-06-01', validUntil: '' },
]

function KnowledgeModule({ identity }) {
  return (
    <>
      <ReadOnlyNote identity={identity} />
      <h3 className="subsection-title">知識生命週期</h3>
      <p className="dept-duty">
        Draft → PendingReview → Published → NeedsReview → Archived。ChangesRequested 為退回修改狀態，
        Rejected 為拒絕狀態的旁支。只有 Published 可供 AI 使用；NeedsReview 不可供 AI 直接引用。
      </p>
      <div className="gv-table-scroll">
        <table className="workflow-table">
          <thead>
            <tr>
              <th>狀態</th>
              <th>名稱</th>
              <th>說明</th>
              <th>AI 可引用</th>
            </tr>
          </thead>
          <tbody>
            {KNOWLEDGE_LIFECYCLE.map((s) => (
              <tr key={s.status}>
                <td>{s.status}</td>
                <td>{s.label}</td>
                <td>{s.desc}</td>
                <td className={s.status === 'Published' ? 'gv-yes' : 'gv-no'}>
                  {s.status === 'Published' ? '可' : '不可'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="subsection-title">Knowledge Owner 對照表</h3>
      <div className="gv-table-scroll">
        <table className="workflow-table">
          <thead>
            <tr>
              <th>知識類型</th>
              <th>負責單位</th>
            </tr>
          </thead>
          <tbody>
            {KNOWLEDGE_OWNER_MAP.map((k) => (
              <tr key={k.category}>
                <td>{k.category}</td>
                <td>{k.owner}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="split-list gv-rule-list">
        {KNOWLEDGE_GOVERNANCE_RULES.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>

      <h3 className="subsection-title">複審週期預設值</h3>
      <div className="gv-table-scroll">
        <table className="workflow-table">
          <thead>
            <tr>
              <th>知識類型</th>
              <th>複審週期</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(REVIEW_INTERVAL_DEFAULTS).map(([key, v]) => (
              <tr key={key}>
                <td>{v.label}</td>
                <td>{v.days ? `${v.days} 天` : v.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="dept-duty">
        超過複審日期的知識，狀態改為 NeedsReview、不提供給 AI 直接引用，並顯示待複審提醒。
        第一版以前端函式模擬判斷，不使用背景排程。
      </p>

      <h3 className="subsection-title">AI Confidence Gate</h3>
      <div className="gv-table-scroll">
        <table className="workflow-table">
          <thead>
            <tr>
              <th>可信度</th>
              <th>可否引用</th>
              <th>規則</th>
            </tr>
          </thead>
          <tbody>
            {CONFIDENCE_GATE.map((c) => (
              <tr key={c.level}>
                <td>{c.level}</td>
                <td className={c.canQuote === true ? 'gv-yes' : c.canQuote === false ? 'gv-no' : undefined}>
                  {c.canQuote === true ? '可' : c.canQuote === false ? '不可' : '有條件'}
                </td>
                <td>{c.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h4 className="dept-label">知識可用性檢查（canAIUseKnowledge）</h4>
      <div className="gv-table-scroll">
        <table className="workflow-table">
          <thead>
            <tr>
              <th>知識卡</th>
              <th>狀態</th>
              <th>可信度</th>
              <th>AI 判定</th>
              <th>原因</th>
            </tr>
          </thead>
          <tbody>
            {GATE_SAMPLES.map((card) => {
              const gate = canAIUseKnowledge(card)
              return (
                <tr key={card.id}>
                  <td>
                    {card.id}
                    <br />
                    {card.title}
                  </td>
                  <td>{card.status}</td>
                  <td>{card.confidence}</td>
                  <td className={gate.allowed ? 'gv-yes' : 'gv-no'}>
                    {gate.allowed ? (gate.mode === 'flagged' ? '可引用（需標示確認）' : 'AI 可用') : '不可供 AI 使用'}
                  </td>
                  <td>{gate.reason}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

// ---------- Prompt 治理 ----------

function PromptModule({ identity }) {
  const canCreate = canRolePerform(identity, 'createPromptDraft')
  const canApprove = canRolePerform(identity, 'approvePrompt')

  return (
    <>
      <ReadOnlyNote identity={identity} />
      <h3 className="subsection-title">Prompt 版本</h3>
      <p className="dept-duty">
        Editor 可建立 Draft 並送審，Owner 可核准。Published 不可直接覆蓋，需建立新版本；
        只有 Published Prompt 可供 Agent 使用。本章僅呈現治理畫面，不執行 Prompt。
      </p>
      <div className="gv-card-grid">
        {PROMPT_VERSIONS.map((p) => (
          <article className="gv-card" key={p.promptId}>
            <div className="gv-card-head">
              <span className="kh-card-id">{p.promptId}</span>
              <span className={p.status === 'Published' ? 'kh-badge kh-badge-published' : 'kh-badge kh-badge-pending'}>
                {PROMPT_STATUS_LABELS[p.status]}
              </span>
            </div>
            <h4 className="gv-card-title">{p.promptName}</h4>
            <p className="gv-card-meta">Agent：{p.agentName} ／ 版本 v{p.version}</p>
            <p className="gv-card-desc">修改原因：{p.changeReason}</p>
            <dl className="info-list">
              <div className="info-item">
                <dt>修改人</dt>
                <dd>{ROLE_NAME[p.updatedBy] || p.updatedBy}</dd>
              </div>
              <div className="info-item">
                <dt>建立時間</dt>
                <dd>{formatTime(p.createdAt)}</dd>
              </div>
              <div className="info-item">
                <dt>審核人</dt>
                <dd>{p.reviewer ? ROLE_NAME[p.reviewer] || p.reviewer : '尚未審核'}</dd>
              </div>
              <div className="info-item">
                <dt>核准時間</dt>
                <dd>{formatTime(p.approvedAt)}</dd>
              </div>
            </dl>
            <div className="kh-action-row">
              {canCreate && (
                <button type="button" className="kh-action-button kh-action-small" disabled>
                  建立新版本草稿
                </button>
              )}
              {canApprove && p.status === 'PendingReview' && (
                <button type="button" className="kh-action-button kh-action-small kh-action-approve" disabled>
                  核准 Prompt
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      <p className="gv-card-meta">本章的 Prompt 治理為 mock 資料，按鈕僅示意，尚未實際執行。</p>
    </>
  )
}

// ---------- 操作紀錄 ----------

function renderAuditLogs(logs) {
  return (
    <div className="gv-table-scroll">
      <table className="workflow-table">
        <thead>
          <tr>
            <th>時間</th>
            <th>操作者</th>
            <th>角色</th>
            <th>動作</th>
            <th>對象類型</th>
            <th>對象 ID</th>
            <th>對象名稱</th>
            <th>舊狀態</th>
            <th>新狀態</th>
            <th>備註</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((l) => (
            <tr key={l.id}>
              <td>{formatTime(l.at)}</td>
              <td>{l.actor}</td>
              <td>{ROLE_NAME[l.role] || l.role}</td>
              <td>{l.action}</td>
              <td>{l.targetType}</td>
              <td>{l.targetId}</td>
              <td>{l.targetName}</td>
              <td>{l.fromStatus || '—'}</td>
              <td>{l.toStatus || '—'}</td>
              <td>{l.note}</td>
            </tr>
          ))}
          {logs.length === 0 && (
            <tr>
              <td colSpan={10}>沒有符合條件的紀錄。</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

function AuditModule({ identity }) {
  const [filter, setFilter] = useState('all')
  const canViewAll = canRolePerform(identity, 'viewAllAuditLogs')

  const logs = useMemo(() => {
    const base = canViewAll ? AUDIT_LOGS : AUDIT_LOGS.filter((l) => l.targetType === 'Knowledge')
    return filter === 'all' ? base : base.filter((l) => l.targetType === filter)
  }, [filter, canViewAll])

  return (
    <>
      <h3 className="subsection-title">操作紀錄</h3>
      <p className="dept-duty">操作紀錄只可查看，不可修改或刪除。</p>
      {!canViewAll && (
        <p className="gv-readonly-note">
          目前身分為 {ROLE_NAME[identity]}，只能看到知識相關紀錄，敏感操作紀錄不對外顯示。
        </p>
      )}
      <div className="kh-category-row">
        {AUDIT_TARGET_FILTERS.map((f) => (
          <button
            type="button"
            key={f.key}
            className={`kh-category-btn${filter === f.key ? ' active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>
      {renderAuditLogs(logs)}
    </>
  )
}

// ---------- 系統設定 ----------

function SettingsModule({ identity }) {
  const defs = getSettingDefs()
  const canEdit = canEditGovernance(identity)
  const groups = []
  defs.forEach((d) => {
    let g = groups.find((x) => x.name === d.group)
    if (!g) {
      g = { name: d.group, items: [] }
      groups.push(g)
    }
    g.items.push(d)
  })

  return (
    <>
      <ReadOnlyNote identity={identity} />
      <h3 className="subsection-title">系統設定</h3>
      <p className="dept-duty">
        標示 🔒 的項目為固定規則，任何身分都不能調整；其餘設定只有 Owner 可以修改。
      </p>
      {groups.map((g) => (
        <div className="gv-setting-group" key={g.name}>
          <h4 className="dept-label">{g.name}</h4>
          {g.items.map((s) => (
            <div className={`gv-setting${s.locked ? ' gv-setting-locked' : ''}`} key={s.key}>
              <div className="gv-setting-text">
                <span className="gv-setting-label">
                  {s.locked && <span className="gv-lock">🔒</span>}
                  {s.label}
                </span>
                <span className="gv-setting-desc">{s.description}</span>
              </div>
              {s.type === 'number' ? (
                <input
                  type="number"
                  min="1"
                  className="kh-input kh-input-inline gv-number-input"
                  value={s.value}
                  disabled={s.locked || !canEdit}
                  onChange={(e) => setSetting(s.key, Number(e.target.value) || 1)}
                />
              ) : (
                <label className="gv-toggle">
                  <input
                    type="checkbox"
                    checked={Boolean(s.value)}
                    disabled={s.locked || !canEdit}
                    onChange={(e) => setSetting(s.key, e.target.checked)}
                  />
                  <span>{s.value ? '開啟' : '關閉'}</span>
                </label>
              )}
            </div>
          ))}
        </div>
      ))}
    </>
  )
}

// ---------- 主畫面 ----------

function renderGovernanceSummary(summary) {
  const cards = [
    { label: '角色數量', value: summary.roleCount },
    { label: '強制審核規則數量', value: summary.mandatoryApprovalRuleCount },
    { label: '升級規則數量', value: summary.escalationRuleCount },
    { label: '啟用中的治理政策數量', value: summary.enabledPolicyCount },
  ]
  return (
    <div className="kh-stats">
      {cards.map((c) => (
        <div className="kh-stat-card" key={c.label}>
          <span className="kh-stat-number">{c.value}</span>
          <span className="kh-stat-label">{c.label}</span>
        </div>
      ))}
    </div>
  )
}

function renderGovernanceModule(moduleKey, identity) {
  switch (moduleKey) {
    case 'roles':
      return <RolesModule identity={identity} />
    case 'approval':
      return <ApprovalModule identity={identity} />
    case 'escalation':
      return <EscalationModule identity={identity} />
    case 'policies':
      return <PoliciesModule identity={identity} />
    case 'knowledge':
      return <KnowledgeModule identity={identity} />
    case 'prompt':
      return <PromptModule identity={identity} />
    case 'audit':
      return <AuditModule identity={identity} />
    case 'settings':
      return <SettingsModule identity={identity} />
    default:
      return null
  }
}

export default function GovernanceCenter() {
  const store = useStore()
  const [activeModule, setActiveModule] = useState('roles')
  const summary = getGovernanceSummary()
  const identity = store.identity

  return (
    <div className="section governance-section">
      <div className="kh-rolebar">
        <span className="kh-storage-note">{STORAGE_NOTICE}</span>
        <label className="kh-role-select">
          <span>Mock 身分：</span>
          <select
            className="kh-input kh-input-inline"
            value={identity}
            onChange={(e) => setIdentity(e.target.value)}
          >
            {ROLES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <span className="gv-mock-note">{MOCK_IDENTITY_NOTICE}</span>
        </label>
      </div>

      <h2 className="section-title">Governance Center</h2>
      <p className="dept-duty">
        管理初禾烘焙的角色權限、AI 審核、升級規則、知識使用與治理設定。
      </p>

      {renderGovernanceSummary(summary)}

      <div className="gv-module-row">
        {MODULES.map((m) => (
          <button
            type="button"
            key={m.key}
            className={`kh-category-btn${activeModule === m.key ? ' active' : ''}`}
            onClick={() => setActiveModule(m.key)}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="gv-module-body">{renderGovernanceModule(activeModule, identity)}</div>
    </div>
  )
}
