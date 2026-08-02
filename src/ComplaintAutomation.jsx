import { useMemo, useState, useSyncExternalStore } from 'react'
import {
  AUTOMATION_STORAGE_NOTICE,
  AUTOMATION_GOAL,
  CHANNELS,
  TRIGGER_CONDITIONS,
  CONDITION_E_NOTE,
  EVENT_ACTION_TABLE,
  STAGE_LABELS,
  CASE_STATUSES,
  REVIEW_DECISIONS,
  AUTOMATION_GOVERNANCE_RULES,
  DRAFT_FORBIDDEN_ITEMS,
  TIME_SAVED_TASKS,
  HUMAN_TASKS_EVERY_CASE,
  HUMAN_TASKS_MAJOR_CASE,
  AUTOMATION_VALUE_STATEMENT,
} from './automationData'
import {
  subscribe,
  getState,
  getCases,
  getCase,
  getCaseStats,
  createComplaintCase,
  applyHumanDecision,
  regenerateDraft,
  confirmSend,
  closeCase,
} from './automationStore'
import { ESCALATION_RULES, SEVERITY_LABELS } from './governanceData'

const STATUS_LABEL = CASE_STATUSES.reduce((acc, s) => {
  acc[s.key] = s.label
  return acc
}, {})

const STATUS_FILTERS = [{ key: 'all', label: '全部' }, ...CASE_STATUSES]

function useStore() {
  return useSyncExternalStore(subscribe, getState)
}

function formatTime(iso) {
  if (!iso) return '—'
  return String(iso).replace('T', ' ').slice(0, 16)
}

function statusBadgeClass(status) {
  if (status === 'replied' || status === 'closed') return 'kh-badge kh-badge-published'
  if (status === 'pending_more_info') return 'kh-badge kh-badge-changes'
  return 'kh-badge kh-badge-pending'
}

// ---------- 流程總覽 ----------

function FlowOverview() {
  const stages = ['front', 'gate', 'back']
  return (
    <>
      <h3 className="subsection-title">整體流程</h3>
      <p className="dept-duty">
        前段機器自動 → 中段人工閘門 → 後段機器自動。不允許 AI 跳過人工閘門直接回覆顧客。
      </p>
      <div className="au-flow-row">
        {stages.map((stage) => (
          <div className={`au-flow-stage au-flow-stage-${stage}`} key={stage}>
            <h4 className="dept-label">{STAGE_LABELS[stage]}</h4>
            <ol className="au-flow-list">
              {EVENT_ACTION_TABLE.filter((e) => e.stage === stage).map((e) => (
                <li key={e.event}>
                  <strong>{e.event}</strong>
                  <span className="au-flow-action">{e.action}</span>
                  <span className={e.executor.startsWith('人') ? 'tag tag-human' : 'tag'}>{e.executor}</span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </>
  )
}

// ---------- 觸發條件 ----------

function TriggerConditions() {
  return (
    <>
      <h3 className="subsection-title">客訴判定條件</h3>
      <p className="dept-duty">收到訊息後，只要符合以下任一條件，就啟動客訴處理流程。</p>
      <div className="gv-card-grid">
        {TRIGGER_CONDITIONS.map((c) => (
          <article className="gv-card" key={c.key}>
            <h4 className="gv-card-title">條件 {c.key}：{c.label}</h4>
            <div className="kh-tag-list">
              {c.words.map((w) => (
                <span className="kh-tag" key={w}>{w}</span>
              ))}
            </div>
          </article>
        ))}
      </div>
      <p className="dept-duty">{CONDITION_E_NOTE}</p>
    </>
  )
}

// ---------- 模擬客訴案件 ----------

function IntakeForm({ onCreated }) {
  const [channel, setChannel] = useState('line')
  const [customerName, setCustomerName] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = () => {
    if (!message.trim()) {
      setError('請輸入顧客訊息內容。')
      return
    }
    const id = createComplaintCase({ channel, message, customerName })
    setError('')
    setMessage('')
    setCustomerName('')
    onCreated(id)
  }

  return (
    <div className="au-tester au-intake">
      <h4 className="dept-label">模擬新顧客訊息（第一版使用單一模擬收件匣）</h4>
      <div className="kh-form">
        <label className="kh-field">
          <span className="kh-field-label">來源通路</span>
          <select className="kh-input" value={channel} onChange={(e) => setChannel(e.target.value)}>
            {CHANNELS.map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
        </label>
        <label className="kh-field">
          <span className="kh-field-label">顧客名稱或識別資料</span>
          <input className="kh-input" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="選填" />
        </label>
        <label className="kh-field kh-field-wide">
          <span className="kh-field-label">原始訊息</span>
          <textarea
            className="kh-input kh-textarea kh-textarea-lg"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="例如：訂單 2044 的生乳捲吃起來有異物，希望可以處理。"
          />
        </label>
      </div>
      {error && <p className="gv-readonly-note">{error}</p>}
      <button type="button" className="kh-action-button" onClick={handleSubmit}>建立案件</button>
    </div>
  )
}

function ReviewGate({ caseRecord, onDecided }) {
  const [decision, setDecision] = useState('approve')
  const [reason, setReason] = useState('')
  const [editedContent, setEditedContent] = useState(caseRecord.draft)
  const [decidedBy, setDecidedBy] = useState('主管')
  const [error, setError] = useState('')

  const needsReason = ['requestInfo', 'escalate', 'reject'].includes(decision)
  const escalateRequired = ['allergy', 'foodSafety'].includes(caseRecord.classification.type) || caseRecord.classification.risk === 'Critical'

  const submit = () => {
    try {
      applyHumanDecision(caseRecord.id, decision, { editedContent, reason, decidedBy })
      setError('')
      setReason('')
      onDecided?.()
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <div className="au-tester">
      <h4 className="dept-label">主管審核與決策（不可跳過的人工閘門）</h4>
      {escalateRequired && !caseRecord.escalated && (
        <p className="gv-readonly-note">此案件風險為 Critical，必須先選擇「升級負責人」，才能核准回覆。</p>
      )}
      <div className="gv-checkbox-row">
        {REVIEW_DECISIONS.map((d) => (
          <label className="gv-checkbox" key={d.key}>
            <input type="radio" name={`decision-${caseRecord.id}`} checked={decision === d.key} onChange={() => setDecision(d.key)} />
            {d.label}
          </label>
        ))}
      </div>
      <p className="gv-card-meta">{REVIEW_DECISIONS.find((d) => d.key === decision)?.desc}</p>

      {decision === 'approveWithEdits' && (
        <label className="kh-field kh-field-wide">
          <span className="kh-field-label">修改後內容</span>
          <textarea className="kh-input kh-textarea kh-textarea-lg" value={editedContent} onChange={(e) => setEditedContent(e.target.value)} />
        </label>
      )}

      {needsReason && (
        <label className="kh-field kh-field-wide">
          <span className="kh-field-label">原因／說明（必填）</span>
          <textarea className="kh-input kh-textarea" value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
      )}

      <label className="kh-field">
        <span className="kh-field-label">審核人</span>
        <input className="kh-input" value={decidedBy} onChange={(e) => setDecidedBy(e.target.value)} />
      </label>

      {error && <p className="gv-readonly-note">{error}</p>}
      <button type="button" className="kh-action-button kh-action-approve" onClick={submit}>送出審核決策</button>
    </div>
  )
}

function SendGate({ caseRecord, onSent }) {
  const [sentBy, setSentBy] = useState('')
  const [error, setError] = useState('')

  const submit = () => {
    try {
      confirmSend(caseRecord.id, sentBy)
      setError('')
      onSent?.()
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <div className="au-tester">
      <h4 className="dept-label">正式送出（AI 不得自動執行）</h4>
      <p className="dept-duty">核准後，回覆代表公司立場，可能涉及道歉、退款、換貨、補償或食品安全與法律責任，因此正式送出仍需獨立的人工動作。</p>
      <label className="kh-field">
        <span className="kh-field-label">送出人</span>
        <input className="kh-input" value={sentBy} onChange={(e) => setSentBy(e.target.value)} placeholder="填寫姓名以確認並送出" />
      </label>
      {error && <p className="gv-readonly-note">{error}</p>}
      <button type="button" className="kh-action-button kh-action-approve" onClick={submit}>確認並送出</button>
    </div>
  )
}

function CloseGate({ caseRecord, onClosed }) {
  const [resultNote, setResultNote] = useState('')
  const [closedBy, setClosedBy] = useState('主管')

  const submit = () => {
    closeCase(caseRecord.id, { closedBy, resultNote })
    onClosed?.()
  }

  return (
    <div className="au-tester">
      <h4 className="dept-label">確認案件完成</h4>
      {caseRecord.followUp && (
        <p className="gv-card-meta">
          追蹤提醒：{caseRecord.followUp.note}（預計 {formatTime(caseRecord.followUp.dueAt)}）
        </p>
      )}
      <label className="kh-field kh-field-wide">
        <span className="kh-field-label">處理結果備註</span>
        <textarea className="kh-input kh-textarea" value={resultNote} onChange={(e) => setResultNote(e.target.value)} />
      </label>
      <label className="kh-field">
        <span className="kh-field-label">確認人</span>
        <input className="kh-input" value={closedBy} onChange={(e) => setClosedBy(e.target.value)} />
      </label>
      <button type="button" className="kh-action-button" onClick={submit}>結案</button>
    </div>
  )
}

function CaseDetail({ caseRecord, onChange }) {
  const c = caseRecord
  return (
    <div className="au-case-detail">
      <div className="kh-detail-head">
        <span className="kh-card-id">{c.id}</span>
        <span className={statusBadgeClass(c.status)}>{STATUS_LABEL[c.status]}</span>
        <span className={`gv-severity gv-severity-${c.classification.risk.toLowerCase()}`}>
          風險：{c.classification.risk}
        </span>
        {c.escalated && <span className="kh-badge">已升級 Owner</span>}
      </div>

      <dl className="info-list">
        <div className="info-item"><dt>來源</dt><dd>{CHANNELS.find((ch) => ch.key === c.channel)?.label}</dd></div>
        <div className="info-item"><dt>顧客</dt><dd>{c.customerName || '未提供'}</dd></div>
        <div className="info-item"><dt>原始訊息</dt><dd>{c.rawMessage}</dd></div>
        <div className="info-item"><dt>問題類型</dt><dd>{c.classification.typeLabel}</dd></div>
        <div className="info-item"><dt>命中條件</dt><dd>{c.classification.reasons.join('；') || '（條件 E：語意不明先視為客訴）'}</dd></div>
        <div className="info-item"><dt>訂單資料</dt><dd>{c.orderLookup.found ? `${c.orderLookup.order.orderId}／${c.orderLookup.order.product}／${c.orderLookup.order.pickupDate}` : '未確認'}</dd></div>
        <div className="info-item"><dt>引用知識卡</dt><dd>{c.knowledgeRefs.length > 0 ? c.knowledgeRefs.map((k) => k.id).join('、') : '無符合條件的知識卡'}</dd></div>
        <div className="info-item"><dt>待補資料</dt><dd>{c.dataSufficiency.missing.length > 0 ? c.dataSufficiency.missing.join('、') : '無'}</dd></div>
        <div className="info-item"><dt>強制審核訊號</dt><dd>{c.mandatorySignals.length > 0 ? c.mandatorySignals.join('、') : '無明顯訊號（仍需人工審核）'}</dd></div>
      </dl>

      <h5 className="gv-list-title">AI 回覆草稿</h5>
      <p className="kh-detail-content">{c.draft}</p>
      {c.forbiddenHits.length > 0 && (
        <p className="gv-readonly-note">草稿檢查：出現「{c.forbiddenHits.join('、')}」，請主管特別確認未構成自行承諾。</p>
      )}

      {c.decision && (
        <>
          <h5 className="gv-list-title">主管決策</h5>
          <p className="gv-card-meta">
            {REVIEW_DECISIONS.find((d) => d.key === c.decision.action)?.label} ／ {c.decision.decidedBy} ／ {formatTime(c.decision.decidedAt)}
            {c.decision.reason && `（${c.decision.reason}）`}
          </p>
        </>
      )}

      {c.status === 'pending_review' && <ReviewGate caseRecord={c} onDecided={onChange} />}
      {c.status === 'pending_more_info' && (
        <div className="au-tester">
          <h4 className="dept-label">待補資料</h4>
          <p className="dept-duty">資料不足或草稿被拒絕，需先補齊資料或重新產生草稿，才能再次進入審核。</p>
          <button type="button" className="kh-action-button" onClick={() => { regenerateDraft(c.id); onChange?.() }}>
            重新產生草稿並送回審核
          </button>
        </div>
      )}
      {c.status === 'approved_pending_send' && <SendGate caseRecord={c} onSent={onChange} />}
      {c.status === 'replied' && <CloseGate caseRecord={c} onClosed={onChange} />}

      {c.status === 'closed' && (
        <>
          <h5 className="gv-list-title">最終回覆內容</h5>
          <p className="kh-detail-content">{c.finalContent}</p>
          <dl className="info-list">
            <div className="info-item"><dt>送出人／時間</dt><dd>{c.sentBy}／{formatTime(c.sentAt)}</dd></div>
            <div className="info-item"><dt>結案人／時間</dt><dd>{c.closedBy}／{formatTime(c.closedAt)}</dd></div>
            <div className="info-item"><dt>處理結果</dt><dd>{c.resultNote || '（未填寫）'}</dd></div>
            {c.knowledgeSuggestionId && (
              <div className="info-item"><dt>知識改善建議</dt><dd>已建立草稿 {c.knowledgeSuggestionId}（狀態 Draft，需另行送審發布）</dd></div>
            )}
          </dl>
        </>
      )}

      <h5 className="gv-list-title">Audit Log</h5>
      <div className="gv-table-scroll">
        <table className="workflow-table">
          <thead><tr><th>時間</th><th>操作者</th><th>動作</th><th>備註</th></tr></thead>
          <tbody>
            {c.auditTrail.map((a, i) => (
              <tr key={i}><td>{formatTime(a.at)}</td><td>{a.actor}</td><td>{a.action}</td><td>{a.note}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function CaseWorkbench() {
  const store = useStore()
  const [selectedId, setSelectedId] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const stats = getCaseStats()

  const cases = useMemo(() => {
    const all = getCases().slice().reverse()
    return statusFilter === 'all' ? all : all.filter((c) => c.status === statusFilter)
  }, [store, statusFilter])

  const selected = selectedId ? getCase(selectedId) : null

  return (
    <>
      <h3 className="subsection-title">案件模擬工作台</h3>
      <div className="kh-stats">
        <div className="kh-stat-card"><span className="kh-stat-number">{stats.total}</span><span className="kh-stat-label">案件總數</span></div>
        <div className="kh-stat-card"><span className="kh-stat-number">{stats.byStatus.pending_review || 0}</span><span className="kh-stat-label">待主管審核</span></div>
        <div className="kh-stat-card"><span className="kh-stat-number">{stats.critical}</span><span className="kh-stat-label">Critical 風險</span></div>
        <div className="kh-stat-card"><span className="kh-stat-number">{stats.byStatus.closed || 0}</span><span className="kh-stat-label">已結案</span></div>
      </div>

      <IntakeForm onCreated={setSelectedId} />

      <h4 className="dept-label">案件清單</h4>
      <div className="kh-category-row">
        {STATUS_FILTERS.map((f) => (
          <button
            type="button"
            key={f.key}
            className={`kh-category-btn${statusFilter === f.key ? ' active' : ''}`}
            onClick={() => setStatusFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="gv-table-scroll">
        <table className="workflow-table">
          <thead>
            <tr><th>案件</th><th>建立時間</th><th>類型</th><th>風險</th><th>狀態</th><th></th></tr>
          </thead>
          <tbody>
            {cases.map((c) => (
              <tr key={c.id} className={selectedId === c.id ? 'wf-row-highlight' : undefined}>
                <td>{c.id}</td>
                <td>{formatTime(c.createdAt)}</td>
                <td>{c.classification.typeLabel}</td>
                <td>
                  <span className={`gv-severity gv-severity-${c.classification.risk.toLowerCase()}`}>{c.classification.risk}</span>
                </td>
                <td><span className={statusBadgeClass(c.status)}>{STATUS_LABEL[c.status]}</span></td>
                <td>
                  <button type="button" className="kh-action-button kh-action-small" onClick={() => setSelectedId(c.id)}>
                    查看
                  </button>
                </td>
              </tr>
            ))}
            {cases.length === 0 && (
              <tr><td colSpan={6}>目前沒有符合條件的案件，先在上方建立一筆模擬訊息。</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <>
          <h4 className="dept-label">案件詳情</h4>
          <CaseDetail caseRecord={selected} onChange={() => setSelectedId(selected.id)} />
        </>
      )}
    </>
  )
}

// ---------- 升級對照與治理規則 ----------

const COMPLAINT_ESCALATION_EVENTS = ['一般客訴', '退款或換貨', '補償', '異物', '過敏反應', '食安事件', '法律問題', '媒體採訪']

function EscalationReference() {
  const rows = ESCALATION_RULES.filter((r) => COMPLAINT_ESCALATION_EVENTS.includes(r.event))
  return (
    <>
      <h3 className="subsection-title">自動升級 Owner 事件（與 Governance Center 共用同一份升級規則）</h3>
      <div className="gv-table-scroll">
        <table className="workflow-table">
          <thead>
            <tr><th>事件</th><th>風險等級</th><th>AI 應做</th><th>AI 不應做</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.event}</td>
                <td><span className={`gv-severity gv-severity-${r.severity.toLowerCase()}`}>{SEVERITY_LABELS[r.severity]}</span></td>
                <td>{r.aiAction}</td>
                <td>{r.prohibitedAction}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function GovernanceRules() {
  return (
    <>
      <h3 className="subsection-title">不可跳過的治理規則</h3>
      <div className="gv-card-grid">
        {AUTOMATION_GOVERNANCE_RULES.map((r) => (
          <article className="gv-card" key={r.id}>
            <div className="gv-card-head">
              <span className="kh-card-id">{r.id}</span>
              <span className="kh-badge">🔒 固定規則</span>
            </div>
            <h4 className="gv-card-title">{r.title}</h4>
            <p className="gv-card-desc">{r.detail}</p>
          </article>
        ))}
      </div>
      <p className="dept-duty">草擬回覆不得自行承諾：{DRAFT_FORBIDDEN_ITEMS.join('、')}。</p>
    </>
  )
}

function ValueSection() {
  return (
    <>
      <h3 className="subsection-title">自動化後每天省下什麼</h3>
      <div className="dept-split">
        <div className="split-group">
          <h4 className="dept-label">你不必再親自做</h4>
          <ul className="split-list">
            {TIME_SAVED_TASKS.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </div>
        <div className="split-group">
          <h4 className="dept-label">你仍要親自做（每一件客訴）</h4>
          <ul className="split-list">
            {HUMAN_TASKS_EVERY_CASE.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </div>
      </div>
      <h4 className="dept-label">重大案件必須親自做</h4>
      <ul className="split-list">
        {HUMAN_TASKS_MAJOR_CASE.map((t) => <li key={t}>{t}</li>)}
      </ul>
      <div className="callout-note">
        <div className="callout-note-title">這條自動化的真正價值</div>
        <div className="callout-note-desc">{AUTOMATION_VALUE_STATEMENT}</div>
      </div>
    </>
  )
}

// ---------- 主畫面 ----------

export default function ComplaintAutomation() {
  return (
    <div className="section automation-section">
      <div className="kh-rolebar">
        <span className="kh-storage-note">{AUTOMATION_STORAGE_NOTICE}</span>
      </div>

      <h2 className="section-title">客訴訊息處理自動化</h2>
      <p className="dept-duty">{AUTOMATION_GOAL}</p>

      <FlowOverview />
      <TriggerConditions />
      <CaseWorkbench />
      <EscalationReference />
      <GovernanceRules />
      <ValueSection />
    </div>
  )
}
