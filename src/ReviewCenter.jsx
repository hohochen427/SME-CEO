import { useState, useSyncExternalStore } from 'react'
import { CATEGORY_LABELS, PRIORITY_LABELS, CONFIDENCE_LABELS } from './knowledgeData'
import {
  storageNotice,
  getRemoteStatus,
  VERSION_STATUS_LABELS,
  ROLE_LABELS,
  subscribe,
  getState,
  getPendingReviews,
  approveVersion,
  requestChanges,
  rejectVersion,
  getReviews,
} from './knowledgeStore'

const ALL_CATEGORY_LABELS = { ...CATEGORY_LABELS, Uncategorized: '未分類' }

/** Field-by-field before/after comparison — deliberately not a word-level diff. */
const COMPARE_FIELDS = [
  { key: 'title', label: '標題' },
  { key: 'category', label: '分類', format: (v) => ALL_CATEGORY_LABELS[v] || v },
  { key: 'tags', label: '標籤', format: (v) => (v || []).join('、') || '無' },
  { key: 'summary', label: '摘要' },
  { key: 'content', label: '完整內容' },
  { key: 'owner', label: '維護部門' },
  { key: 'appliesTo', label: '適用 Agent', format: (v) => (v || []).join('、') || '無' },
  { key: 'visibility', label: '可見範圍' },
  { key: 'priority', label: '優先級', format: (v) => PRIORITY_LABELS[v] || v },
  { key: 'confidence', label: '可信度', format: (v) => CONFIDENCE_LABELS[v] || v },
  { key: 'validFrom', label: '生效日期' },
  { key: 'validUntil', label: '到期日期', format: (v) => v || '無期限' },
  { key: 'relatedCards', label: '關聯知識', format: (v) => (v || []).join('、') || '無' },
]

function valueOf(version, field) {
  if (!version) return ''
  const raw = version[field.key]
  return field.format ? field.format(raw) : (raw ?? '')
}

function DiffTable({ current, next }) {
  const rows = COMPARE_FIELDS.map((f) => {
    const before = valueOf(current, f)
    const after = valueOf(next, f)
    return { field: f, before, after, changed: before !== after }
  })
  const changed = rows.filter((r) => r.changed)

  return (
    <>
      <p className="dept-duty">
        {current
          ? `共 ${changed.length} 個欄位有變更。`
          : '這是一張新增卡片，沒有舊版本可以比較。'}
      </p>
      <table className="workflow-table kh-diff-table">
        <thead>
          <tr>
            <th>欄位</th>
            <th>目前正式版本</th>
            <th>待審版本</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.field.key} className={r.changed ? 'kh-diff-changed' : undefined}>
              <td>
                {r.field.label}
                {r.changed && <span className="kh-diff-flag">已變更</span>}
              </td>
              <td className="kh-diff-cell">{current ? r.before || '—' : '—'}</td>
              <td className="kh-diff-cell">{r.after || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}

function ReviewCenter() {
  const store = useSyncExternalStore(subscribe, getState)
  const [selectedId, setSelectedId] = useState(null)
  const [comment, setComment] = useState('')
  const [message, setMessage] = useState(null)

  const pending = getPendingReviews()
  const history = getReviews()
  const selected = pending.find((p) => p.version.id === selectedId) || null

  const isReviewer = store.role === 'reviewer'

  const act = (fn, successText) => {
    try {
      fn()
      setMessage({ tone: 'ok', text: successText })
      setSelectedId(null)
      setComment('')
    } catch (e) {
      setMessage({ tone: 'error', text: e.message })
    }
  }

  const banner = message && (
    <div className={`kh-message kh-message-${message.tone}`}>
      {message.text}
      <button type="button" className="kh-message-close" onClick={() => setMessage(null)}>
        ×
      </button>
    </div>
  )

  if (selected) {
    const v = selected.version
    return (
      <div className="section knowledge-section">
        <div className="kh-rolebar">
          <span className={`kh-storage-note kh-storage-${getRemoteStatus().status}`}>{storageNotice()}</span>
          <span className="kh-role-select">目前身分：{ROLE_LABELS[store.role]}</span>
        </div>
        <button type="button" className="kh-back-button" onClick={() => setSelectedId(null)}>
          ← 返回待審清單
        </button>
        {banner}

        <div className="kh-detail-head">
          <span className="kh-card-id">{v.cardId}</span>
          <span className="kh-badge">{ALL_CATEGORY_LABELS[v.category] || v.category}</span>
          <span className="kh-badge kh-badge-pending">
            {v.requestType === 'create' ? '新增' : '修改'} v{v.version}
          </span>
        </div>
        <h3 className="kh-detail-title">{v.title}</h3>

        <dl className="info-list kh-detail-meta">
          <div className="info-item">
            <dt>申請人</dt>
            <dd>{v.createdBy || '—'}</dd>
          </div>
          <div className="info-item">
            <dt>申請時間</dt>
            <dd>{v.createdAt?.slice(0, 16).replace('T', ' ') || '—'}</dd>
          </div>
          <div className="info-item">
            <dt>修改原因</dt>
            <dd>{v.changeReason || '—'}</dd>
          </div>
          <div className="info-item">
            <dt>指定審核人</dt>
            <dd>{v.reviewer || '—'}</dd>
          </div>
          <div className="info-item">
            <dt>來源</dt>
            <dd>
              {v.sourceType === 'file'
                ? `${v.sourceFileName}（${v.sourceImportId}）`
                : v.sourceType === 'seed'
                  ? '系統預設'
                  : '手動建立'}
            </dd>
          </div>
        </dl>

        <h4 className="dept-label kh-history-title">欄位差異比較</h4>
        <DiffTable current={selected.currentPublished} next={v} />

        <h4 className="dept-label kh-history-title">審核操作</h4>
        {!isReviewer ? (
          <p className="dept-duty">
            目前身分為「{ROLE_LABELS[store.role]}」，需切換為「{ROLE_LABELS.reviewer}」才能執行審核。
          </p>
        ) : (
          <>
            <label className="kh-field kh-field-wide">
              <span className="kh-field-label">審核意見（退回或拒絕時必填）</span>
              <textarea
                className="kh-input kh-textarea"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
            </label>
            <div className="kh-action-row">
              <button
                type="button"
                className="kh-action-button kh-action-approve"
                onClick={() => act(() => approveVersion(v.id, store.role, comment), '已核准，正式版本已更新。')}
              >
                核准
              </button>
              <button
                type="button"
                className="kh-action-button"
                onClick={() =>
                  act(() => requestChanges(v.id, store.role, comment), '已退回修改，申請人可再次送審。')
                }
              >
                退回修改
              </button>
              <button
                type="button"
                className="kh-action-button"
                onClick={() => act(() => rejectVersion(v.id, store.role, comment), '已拒絕，正式版本未變更。')}
              >
                拒絕
              </button>
            </div>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="section knowledge-section">
      <div className="kh-rolebar">
        <span className={`kh-storage-note kh-storage-${getRemoteStatus().status}`}>{storageNotice()}</span>
        <span className="kh-role-select">目前身分：{ROLE_LABELS[store.role]}</span>
      </div>
      {banner}

      <h3 className="kh-detail-title">待審核知識卡片</h3>
      <p className="dept-duty">
        本頁第一版只處理知識卡片審核。待審核內容不會提供給 AI 引用，核准後才會成為正式版本。
      </p>

      {pending.length === 0 ? (
        <div className="placeholder-view">
          <span className="placeholder-text">目前沒有待審核的知識卡片</span>
        </div>
      ) : (
        <table className="workflow-table">
          <thead>
            <tr>
              <th>卡片 ID</th>
              <th>標題</th>
              <th>分類</th>
              <th>申請類型</th>
              <th>申請人</th>
              <th>申請時間</th>
              <th>修改原因</th>
              <th>正式版本</th>
              <th>待審版本</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {pending.map(({ version, currentPublished }) => (
              <tr key={version.id}>
                <td>{version.cardId}</td>
                <td>{version.title}</td>
                <td>{ALL_CATEGORY_LABELS[version.category] || version.category}</td>
                <td>{version.requestType === 'create' ? '新增' : '修改'}</td>
                <td>{version.createdBy}</td>
                <td>{version.createdAt?.slice(0, 16).replace('T', ' ')}</td>
                <td>{version.changeReason || '—'}</td>
                <td>{currentPublished ? `v${currentPublished.version}` : '—'}</td>
                <td>v{version.version}</td>
                <td>
                  <button
                    type="button"
                    className="kh-action-button kh-action-small"
                    onClick={() => {
                      setSelectedId(version.id)
                      setComment('')
                      setMessage(null)
                    }}
                  >
                    審核
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h4 className="dept-label kh-history-title">審核紀錄</h4>
      {history.length === 0 ? (
        <p className="dept-duty">尚無審核紀錄。</p>
      ) : (
        <table className="workflow-table">
          <thead>
            <tr>
              <th>卡片 ID</th>
              <th>版本</th>
              <th>動作</th>
              <th>意見</th>
              <th>審核人</th>
              <th>時間</th>
            </tr>
          </thead>
          <tbody>
            {history
              .slice()
              .reverse()
              .map((r) => (
                <tr key={r.id}>
                  <td>{r.cardId}</td>
                  <td>{r.versionId}</td>
                  <td>
                    {r.action === 'approve' ? '核准' : r.action === 'requestChanges' ? '退回修改' : '拒絕'}
                  </td>
                  <td>{r.comment || '—'}</td>
                  <td>{r.reviewedBy}</td>
                  <td>{r.reviewedAt?.slice(0, 16).replace('T', ' ')}</td>
                </tr>
              ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

export default ReviewCenter
