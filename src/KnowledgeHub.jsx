import { useMemo, useRef, useState, useSyncExternalStore } from 'react'
import {
  CATEGORY_ORDER,
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  CONFIDENCE_LABELS,
} from './knowledgeData'
import {
  storageNotice,
  getRemoteStatus,
  VERSION_STATUS_LABELS,
  ROLE_LABELS,
  subscribe,
  getState,
  setRole,
  getCardViews,
  displayVersionOf,
  getVersionHistory,
  getImports,
  nextImportId,
  addImportRecord,
  createDraftsFromImport,
  createCardDraft,
  createDraftFromPublished,
  updateDraft,
  discardDraft,
  submitForReview,
  generateCardId,
} from './knowledgeStore'
import { parseFile, FILE_ACCEPT } from './fileParsers'
import { canAIUseKnowledge } from './governanceStore'

const UNKNOWN = '【請填入】'

const ALL_CATEGORY_LABELS = { ...CATEGORY_LABELS, Uncategorized: '未分類' }

const STATUS_FILTERS = [
  { key: 'all', label: '全部狀態' },
  { key: 'Published', label: '已發布' },
  { key: 'Draft', label: '草稿' },
  { key: 'PendingReview', label: '待審核' },
  { key: 'ChangesRequested', label: '退回修改' },
  { key: 'Archived', label: '已封存' },
]

function useStore() {
  return useSyncExternalStore(subscribe, getState)
}

function hasPendingInfo(v) {
  return [v.title, v.summary, v.content].some(
    (t) => typeof t === 'string' && t.includes(UNKNOWN)
  )
}

function statusBadgeClass(status) {
  if (status === 'Published') return 'kh-badge kh-badge-published'
  if (status === 'PendingReview') return 'kh-badge kh-badge-pending'
  if (status === 'ChangesRequested') return 'kh-badge kh-badge-changes'
  return 'kh-badge'
}

function filterCardViews(views, search, category, status) {
  const term = search.trim().toLowerCase()
  return views.filter((view) => {
    const v = displayVersionOf(view)
    if (!v) return false

    if (category !== 'all' && v.category !== category) return false

    if (status !== 'all') {
      const statuses = [view.published?.status, view.draft?.status].filter(Boolean)
      if (!statuses.includes(status)) return false
    }

    if (!term) return true
    const haystack = [v.cardId, v.title, v.summary, v.content, ...(v.tags || [])]
      .join(' ')
      .toLowerCase()
    return haystack.includes(term)
  })
}

function TagList({ tags }) {
  if (!tags || tags.length === 0) return null
  return (
    <div className="kh-tag-list">
      {tags.map((t) => (
        <span className="kh-tag" key={t}>
          #{t}
        </span>
      ))}
    </div>
  )
}

function KnowledgeCardTile({ view, onOpen }) {
  const v = displayVersionOf(view)
  const draft = view.draft
  const showsDraftOnly = !view.published
  const published = view.published
  const aiGate = published
    ? canAIUseKnowledge({
        status: published.status,
        confidence: published.confidence,
        category: published.category,
        validUntil: published.validUntil,
        lastReviewedAt: published.validFrom,
      })
    : { allowed: false, mode: 'escalate', reason: '尚無已發布版本' }

  return (
    <article className="kh-card">
      <div className="kh-card-head">
        <span className="kh-card-id">{view.card.id}</span>
        <span className="kh-badge">{ALL_CATEGORY_LABELS[v.category] || v.category}</span>
      </div>
      <h3 className="kh-card-title">{v.title}</h3>
      <p className="kh-card-summary">{v.summary}</p>
      <TagList tags={v.tags} />

      <div className="kh-badge-row">
        <span className={priorityClass(v.priority)}>優先級：{PRIORITY_LABELS[v.priority] || v.priority}</span>
        <span className={statusBadgeClass(showsDraftOnly ? draft.status : 'Published')}>
          {VERSION_STATUS_LABELS[showsDraftOnly ? draft.status : 'Published']}
        </span>
        <span className="kh-badge">v{v.version}</span>
        {view.published && draft && (
          <span className="kh-badge kh-badge-pending">
            有待審修改（{VERSION_STATUS_LABELS[draft.status]}）
          </span>
        )}
        <span
          className={aiGate.allowed ? 'kh-badge kh-badge-published' : 'kh-badge'}
          title={aiGate.reason}
        >
          {aiGate.allowed ? 'AI 可用' : '不可供 AI 使用'}
        </span>
      </div>

      <div className="kh-source-line">
        來源：
        {v.sourceType === 'file' ? v.sourceFileName : v.sourceType === 'seed' ? '系統預設' : '手動建立'}
      </div>

      <button type="button" className="kh-view-button" onClick={() => onOpen(view.card.id)}>
        查看內容
      </button>
    </article>
  )
}

function priorityClass(priority) {
  return priority === 'High' ? 'kh-badge kh-badge-high' : 'kh-badge'
}

function MetaRow({ label, value }) {
  return (
    <div className="info-item">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function VersionDetail({ version }) {
  return (
    <>
      <TagList tags={version.tags} />
      <h4 className="dept-label">摘要</h4>
      <p className="dept-duty">{version.summary}</p>
      <h4 className="dept-label">完整內容</h4>
      <p className="kh-detail-content">{version.content}</p>
      <h4 className="dept-label">關聯知識</h4>
      <div className="kh-tag-list">
        {version.relatedCards?.length > 0 ? (
          version.relatedCards.map((id) => (
            <span className="kh-tag" key={id}>
              {id}
            </span>
          ))
        ) : (
          <span className="dept-duty">無</span>
        )}
      </div>
      <dl className="info-list kh-detail-meta">
        <MetaRow label="維護部門" value={version.owner || UNKNOWN} />
        <MetaRow label="適用 Agent" value={version.appliesTo?.join('、') || '無'} />
        <MetaRow label="可見範圍" value={version.visibility} />
        <MetaRow label="優先級" value={PRIORITY_LABELS[version.priority] || version.priority} />
        <MetaRow label="狀態" value={VERSION_STATUS_LABELS[version.status]} />
        <MetaRow label="可信度" value={CONFIDENCE_LABELS[version.confidence] || version.confidence} />
        <MetaRow label="版本" value={version.version} />
        <MetaRow label="生效日期" value={version.validFrom || UNKNOWN} />
        <MetaRow label="到期日期" value={version.validUntil || '無期限'} />
        <MetaRow label="審核人" value={version.reviewer || UNKNOWN} />
        <MetaRow
          label="來源"
          value={
            version.sourceType === 'file'
              ? `${version.sourceFileName}（${version.sourceImportId}）`
              : version.sourceType === 'seed'
                ? '系統預設'
                : '手動建立'
          }
        />
        {version.changeReason && <MetaRow label="修改原因" value={version.changeReason} />}
        {version.reviewComment && <MetaRow label="審核意見" value={version.reviewComment} />}
      </dl>
    </>
  )
}

const EMPTY_FORM = {
  id: '',
  title: '',
  category: '',
  tags: '',
  summary: '',
  content: '',
  owner: '',
  appliesTo: '',
  visibility: 'Internal',
  priority: 'Medium',
  confidence: 'Medium',
  validFrom: new Date().toISOString().slice(0, 10),
  validUntil: '',
  reviewer: '',
  relatedCards: '',
  changeReason: '',
}

function toFormValues(version) {
  return {
    id: version.cardId,
    title: version.title || '',
    category: version.category || '',
    tags: (version.tags || []).join('、'),
    summary: version.summary || '',
    content: version.content || '',
    owner: version.owner || '',
    appliesTo: (version.appliesTo || []).join('、'),
    visibility: version.visibility || 'Internal',
    priority: version.priority || 'Medium',
    confidence: version.confidence || 'Medium',
    validFrom: version.validFrom || '',
    validUntil: version.validUntil || '',
    reviewer: version.reviewer || '',
    relatedCards: (version.relatedCards || []).join('、'),
    changeReason: version.changeReason || '',
  }
}

function fromFormValues(form) {
  const splitList = (s) =>
    String(s || '')
      .split(/[、,]/)
      .map((x) => x.trim())
      .filter(Boolean)
  return {
    title: form.title.trim(),
    category: form.category.trim(),
    tags: splitList(form.tags),
    summary: form.summary.trim(),
    content: form.content.trim(),
    owner: form.owner.trim(),
    appliesTo: splitList(form.appliesTo),
    visibility: form.visibility,
    priority: form.priority,
    confidence: form.confidence,
    validFrom: form.validFrom,
    validUntil: form.validUntil,
    reviewer: form.reviewer.trim(),
    relatedCards: splitList(form.relatedCards),
    changeReason: form.changeReason.trim(),
  }
}

function CardForm({ form, setForm, showChangeReason }) {
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  return (
    <div className="kh-form">
      <label className="kh-field">
        <span className="kh-field-label">知識 ID</span>
        <input className="kh-input" value={form.id} onChange={set('id')} />
      </label>
      <label className="kh-field">
        <span className="kh-field-label">標題（必填）</span>
        <input className="kh-input" value={form.title} onChange={set('title')} />
      </label>
      <label className="kh-field">
        <span className="kh-field-label">分類（必填）</span>
        <select className="kh-input" value={form.category} onChange={set('category')}>
          <option value="">請選擇分類</option>
          {CATEGORY_ORDER.map((k) => (
            <option key={k} value={k}>
              {CATEGORY_LABELS[k]}
            </option>
          ))}
          <option value="Uncategorized">未分類</option>
        </select>
      </label>
      <label className="kh-field">
        <span className="kh-field-label">標籤（用、分隔）</span>
        <input className="kh-input" value={form.tags} onChange={set('tags')} />
      </label>
      <label className="kh-field">
        <span className="kh-field-label">摘要</span>
        <textarea className="kh-input kh-textarea" value={form.summary} onChange={set('summary')} />
      </label>
      <label className="kh-field">
        <span className="kh-field-label">完整內容（必填）</span>
        <textarea
          className="kh-input kh-textarea kh-textarea-lg"
          value={form.content}
          onChange={set('content')}
        />
      </label>
      <label className="kh-field">
        <span className="kh-field-label">維護部門</span>
        <input className="kh-input" value={form.owner} onChange={set('owner')} />
      </label>
      <label className="kh-field">
        <span className="kh-field-label">適用 Agent（用、分隔）</span>
        <input className="kh-input" value={form.appliesTo} onChange={set('appliesTo')} />
      </label>
      <label className="kh-field">
        <span className="kh-field-label">可見範圍</span>
        <select className="kh-input" value={form.visibility} onChange={set('visibility')}>
          <option value="Internal">Internal</option>
          <option value="Public">Public</option>
        </select>
      </label>
      <label className="kh-field">
        <span className="kh-field-label">優先級</span>
        <select className="kh-input" value={form.priority} onChange={set('priority')}>
          <option value="High">高</option>
          <option value="Medium">中</option>
          <option value="Low">低</option>
        </select>
      </label>
      <label className="kh-field">
        <span className="kh-field-label">可信度</span>
        <select className="kh-input" value={form.confidence} onChange={set('confidence')}>
          <option value="High">高</option>
          <option value="Medium">中</option>
          <option value="Low">低</option>
        </select>
      </label>
      <label className="kh-field">
        <span className="kh-field-label">生效日期</span>
        <input type="date" className="kh-input" value={form.validFrom} onChange={set('validFrom')} />
      </label>
      <label className="kh-field">
        <span className="kh-field-label">到期日期（留空為無期限）</span>
        <input type="date" className="kh-input" value={form.validUntil} onChange={set('validUntil')} />
      </label>
      <label className="kh-field">
        <span className="kh-field-label">審核人（送審必填）</span>
        <input className="kh-input" value={form.reviewer} onChange={set('reviewer')} />
      </label>
      <label className="kh-field">
        <span className="kh-field-label">關聯知識（用、分隔）</span>
        <input className="kh-input" value={form.relatedCards} onChange={set('relatedCards')} />
      </label>
      {showChangeReason && (
        <label className="kh-field kh-field-wide">
          <span className="kh-field-label">修改原因（送審必填）</span>
          <textarea
            className="kh-input kh-textarea"
            value={form.changeReason}
            onChange={set('changeReason')}
          />
        </label>
      )}
    </div>
  )
}

function KnowledgeHub() {
  const store = useStore()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [status, setStatus] = useState('all')
  const [mode, setMode] = useState('list')
  const [selectedCardId, setSelectedCardId] = useState(null)
  const [editingVersionId, setEditingVersionId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [message, setMessage] = useState(null)
  const [uploadResults, setUploadResults] = useState([])
  const [busy, setBusy] = useState(false)
  const fileInputRef = useRef(null)

  const views = getCardViews()
  const filtered = useMemo(
    () => filterCardViews(views, search, category, status),
    [store, search, category, status]
  )

  const stats = useMemo(() => {
    const all = views
    return {
      total: all.length,
      published: all.filter((v) => v.published).length,
      highPriority: all.filter((v) => displayVersionOf(v)?.priority === 'High').length,
      needsInfo: all.filter((v) => {
        const d = displayVersionOf(v)
        return d && hasPendingInfo(d)
      }).length,
      pending: all.filter((v) => v.draft?.status === 'PendingReview').length,
    }
  }, [store])

  const notify = (text, tone = 'error') => setMessage({ text, tone })
  const clearMessage = () => setMessage(null)

  const goList = () => {
    setMode('list')
    setSelectedCardId(null)
    setEditingVersionId(null)
    setUploadResults([])
    clearMessage()
  }

  // ---------- upload ----------

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || [])
    if (files.length === 0) return
    setBusy(true)
    clearMessage()
    const results = []

    for (const file of files) {
      const importId = nextImportId()
      const base = {
        id: importId,
        fileName: file.name,
        fileType: file.name.split('.').pop()?.toLowerCase() || '',
        fileSize: file.size,
        importedAt: new Date().toISOString(),
        importedBy: store.role,
        extractedText: '',
        createdCardIds: [],
        errorMessage: '',
      }
      try {
        const parsed = await parseFile(file)
        results.push({
          record: { ...base, status: 'Parsed', extractedText: parsed.extractedText },
          candidates: parsed.candidates,
          error: null,
        })
      } catch (e) {
        const record = { ...base, status: 'Failed', errorMessage: e.message }
        addImportRecord(record)
        results.push({ record, candidates: [], error: e.message })
      }
    }

    setUploadResults(results)
    setBusy(false)
  }

  const confirmImport = (result) => {
    try {
      const created = createDraftsFromImport(result.candidates, result.record, store.role)
      setUploadResults((prev) => prev.filter((r) => r.record.id !== result.record.id))
      notify(`已從「${result.record.fileName}」建立 ${created.length} 張草稿卡片。`, 'ok')
    } catch (e) {
      notify(e.message)
    }
  }

  const cancelImport = (result) => {
    setUploadResults((prev) => prev.filter((r) => r.record.id !== result.record.id))
  }

  // ---------- drafts ----------

  const startNewCard = () => {
    setForm({ ...EMPTY_FORM, id: generateCardId('KNOWLEDGE') })
    setMode('new')
    clearMessage()
  }

  const saveNewCard = () => {
    const values = fromFormValues(form)
    if (!values.title || !values.category || !values.content) {
      notify('標題、分類與完整內容為必填欄位。')
      return
    }
    try {
      createCardDraft({ ...values, id: form.id.trim(), sourceType: 'manual' }, store.role)
      notify('已儲存為草稿，尚未送審。', 'ok')
      setMode('list')
    } catch (e) {
      notify(e.message)
    }
  }

  const startEditDraft = (versionId) => {
    // read through the store, not the render snapshot: this is called right
    // after createDraftFromPublished, whose new version isn't in `store` yet
    const v = getState().versions.find((x) => x.id === versionId)
    if (!v) return
    setForm(toFormValues(v))
    setEditingVersionId(versionId)
    setMode('editDraft')
    clearMessage()
  }

  const saveDraftEdits = () => {
    const values = fromFormValues(form)
    if (!values.title || !values.category || !values.content) {
      notify('標題、分類與完整內容為必填欄位。')
      return
    }
    try {
      updateDraft(editingVersionId, values)
      notify('草稿已更新。', 'ok')
      setMode('detail')
    } catch (e) {
      notify(e.message)
    }
  }

  const handleProposeChange = (cardId) => {
    try {
      const versionId = createDraftFromPublished(cardId, store.role)
      notify('已建立修改草稿，原本的已發布版本維持不變。', 'ok')
      startEditDraft(versionId)
    } catch (e) {
      notify(e.message)
    }
  }

  const handleSubmitReview = (versionId) => {
    try {
      submitForReview(versionId)
      notify('已送交審核，內容已鎖定等待審核人處理。', 'ok')
    } catch (e) {
      notify(e.message)
    }
  }

  const handleDiscard = (versionId, cardId) => {
    try {
      discardDraft(versionId)
      notify('草稿已放棄。', 'ok')
      const stillExists = getState().cards.some((c) => c.id === cardId)
      if (!stillExists) goList()
    } catch (e) {
      notify(e.message)
    }
  }

  // ---------- shared chrome ----------

  const banner = message && (
    <div className={`kh-message kh-message-${message.tone}`}>
      {message.text}
      <button type="button" className="kh-message-close" onClick={clearMessage}>
        ×
      </button>
    </div>
  )

  const roleBar = (
    <div className="kh-rolebar">
      <span className={`kh-storage-note kh-storage-${getRemoteStatus().status}`}>{storageNotice()}</span>
      <label className="kh-role-select">
        <span>Mock 身分切換，非正式權限系統：</span>
        <select className="kh-input kh-input-inline" value={store.role} onChange={(e) => setRole(e.target.value)}>
          <option value="editor">{ROLE_LABELS.editor}（editor）</option>
          <option value="reviewer">{ROLE_LABELS.reviewer}（reviewer）</option>
        </select>
      </label>
    </div>
  )

  // ---------- detail ----------

  if (mode === 'detail' && selectedCardId) {
    const view = views.find((v) => v.card.id === selectedCardId)
    if (!view) {
      goList()
      return null
    }
    const history = getVersionHistory(selectedCardId)
    const draft = view.draft
    const canEditDraft = draft && draft.status !== 'PendingReview'

    return (
      <div className="section knowledge-section">
        {roleBar}
        <button type="button" className="kh-back-button" onClick={goList}>
          ← 返回列表
        </button>
        {banner}

        {view.published && (
          <>
            <div className="kh-detail-head">
              <span className="kh-card-id">{view.card.id}</span>
              <span className="kh-badge">{ALL_CATEGORY_LABELS[view.published.category]}</span>
              <span className="kh-badge kh-badge-published">正式版本 v{view.published.version}</span>
            </div>
            <h3 className="kh-detail-title">{view.published.title}</h3>
            <VersionDetail version={view.published} />
            {!draft && store.role === 'editor' && (
              <button
                type="button"
                className="kh-action-button"
                onClick={() => handleProposeChange(view.card.id)}
              >
                提出修改
              </button>
            )}
          </>
        )}

        {draft && (
          <div className="kh-draft-block">
            <div className="kh-detail-head">
              <span className="kh-badge kh-badge-pending">
                {view.published ? '待審修改草稿' : '草稿'} v{draft.version}
              </span>
              <span className={statusBadgeClass(draft.status)}>
                {VERSION_STATUS_LABELS[draft.status]}
              </span>
            </div>
            <h3 className="kh-detail-title">{draft.title}</h3>
            <VersionDetail version={draft} />
            {store.role === 'editor' && (
              <div className="kh-action-row">
                {canEditDraft && (
                  <button type="button" className="kh-action-button" onClick={() => startEditDraft(draft.id)}>
                    編輯草稿
                  </button>
                )}
                {canEditDraft && (
                  <button
                    type="button"
                    className="kh-action-button"
                    onClick={() => handleSubmitReview(draft.id)}
                  >
                    送交審核
                  </button>
                )}
                {canEditDraft && (
                  <button
                    type="button"
                    className="kh-action-button"
                    onClick={() => handleDiscard(draft.id, view.card.id)}
                  >
                    放棄草稿
                  </button>
                )}
                {!canEditDraft && (
                  <span className="dept-duty">待審核中，需由審核人退回後才能修改。</span>
                )}
              </div>
            )}
          </div>
        )}

        <h4 className="dept-label kh-history-title">版本紀錄</h4>
        <table className="workflow-table">
          <thead>
            <tr>
              <th>版本</th>
              <th>狀態</th>
              <th>修改原因</th>
              <th>建立者</th>
              <th>審核人</th>
              <th>核准時間</th>
              <th>前一版</th>
            </tr>
          </thead>
          <tbody>
            {history.map((v) => (
              <tr key={v.id}>
                <td>{v.version}</td>
                <td>{VERSION_STATUS_LABELS[v.status]}</td>
                <td>{v.changeReason || '—'}</td>
                <td>{v.createdBy || '—'}</td>
                <td>{v.reviewedBy || '—'}</td>
                <td>{v.reviewedAt ? v.reviewedAt.slice(0, 10) : '—'}</td>
                <td>{v.previousVersion || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  // ---------- forms ----------

  if (mode === 'new' || mode === 'editDraft') {
    const isEdit = mode === 'editDraft'
    return (
      <div className="section knowledge-section">
        {roleBar}
        <button
          type="button"
          className="kh-back-button"
          onClick={() => (isEdit ? setMode('detail') : goList())}
        >
          ← 取消
        </button>
        {banner}
        <h3 className="kh-detail-title">{isEdit ? '編輯草稿' : '新增知識'}</h3>
        <p className="dept-duty">儲存後狀態為草稿，需送交審核並經人工核准後才會成為正式知識。</p>
        <CardForm form={form} setForm={setForm} showChangeReason={isEdit} />
        <div className="kh-action-row">
          <button
            type="button"
            className="kh-action-button"
            onClick={isEdit ? saveDraftEdits : saveNewCard}
          >
            儲存草稿
          </button>
          <button
            type="button"
            className="kh-action-button"
            onClick={() => (isEdit ? setMode('detail') : goList())}
          >
            取消
          </button>
        </div>
      </div>
    )
  }

  // ---------- import records ----------

  if (mode === 'imports') {
    const imports = getImports()
    return (
      <div className="section knowledge-section">
        {roleBar}
        <button type="button" className="kh-back-button" onClick={goList}>
          ← 返回列表
        </button>
        <h3 className="kh-detail-title">匯入紀錄</h3>
        {imports.length === 0 ? (
          <div className="placeholder-view">
            <span className="placeholder-text">尚無匯入紀錄</span>
          </div>
        ) : (
          <table className="workflow-table">
            <thead>
              <tr>
                <th>匯入編號</th>
                <th>檔名</th>
                <th>格式</th>
                <th>大小</th>
                <th>時間</th>
                <th>狀態</th>
                <th>建立卡片</th>
                <th>失敗原因</th>
              </tr>
            </thead>
            <tbody>
              {imports.map((r) => (
                <tr key={r.id}>
                  <td>{r.id}</td>
                  <td>{r.fileName}</td>
                  <td>{r.fileType}</td>
                  <td>{(r.fileSize / 1024).toFixed(1)} KB</td>
                  <td>{r.importedAt.slice(0, 16).replace('T', ' ')}</td>
                  <td>{r.status === 'Parsed' ? '解析成功' : '解析失敗'}</td>
                  <td>{r.createdCardIds?.length || 0}</td>
                  <td>{r.errorMessage || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    )
  }

  // ---------- upload ----------

  if (mode === 'upload') {
    return (
      <div className="section knowledge-section">
        {roleBar}
        <button type="button" className="kh-back-button" onClick={goList}>
          ← 返回列表
        </button>
        {banner}
        <h3 className="kh-detail-title">上傳檔案</h3>
        <p className="dept-duty">
          支援 PDF、DOCX、JSON、CSV、TXT、Markdown，單檔上限 10 MB。系統只會擷取文字並依規則切分，
          建立的卡片一律為草稿，需人工確認後送審。
        </p>

        <div
          className="kh-dropzone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            handleFiles(e.dataTransfer.files)
          }}
          onClick={() => fileInputRef.current?.click()}
        >
          {busy ? '解析中…' : '點擊選擇檔案，或將檔案拖曳到這裡'}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={FILE_ACCEPT}
            className="kh-file-input"
            onChange={(e) => {
              handleFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </div>

        {uploadResults.map((result) => (
          <div className="kh-import-preview" key={result.record.id}>
            <div className="kh-detail-head">
              <span className="kh-card-id">{result.record.id}</span>
              <span className="kh-badge">{result.record.fileName}</span>
              <span className={result.error ? 'kh-badge kh-badge-changes' : 'kh-badge kh-badge-published'}>
                {result.error ? '解析失敗' : '解析成功'}
              </span>
            </div>

            {result.error ? (
              <p className="kh-error-text">{result.error}</p>
            ) : (
              <>
                <div className="kh-badge-row">
                  <span className="kh-badge">擷取文字 {result.record.extractedText.length} 字</span>
                  <span className="kh-badge">預計建立 {result.candidates.length} 張草稿</span>
                </div>
                <table className="workflow-table">
                  <thead>
                    <tr>
                      <th>標題</th>
                      <th>推測分類</th>
                      <th>內容摘要</th>
                      <th>來源段落</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.candidates.map((c, i) => (
                      <tr key={i}>
                        <td>{c.title}</td>
                        <td>{ALL_CATEGORY_LABELS[c.category] || c.category}</td>
                        <td>{c.summary}</td>
                        <td className="kh-excerpt-cell">{c.sourceExcerpt}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="kh-action-row">
                  <button type="button" className="kh-action-button" onClick={() => confirmImport(result)}>
                    確認建立草稿
                  </button>
                  <button type="button" className="kh-action-button" onClick={() => cancelImport(result)}>
                    取消匯入
                  </button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    )
  }

  // ---------- list ----------

  return (
    <div className="section knowledge-section">
      {roleBar}
      {banner}

      <div className="kh-toolbar">
        <button type="button" className="kh-action-button" onClick={() => setMode('upload')}>
          上傳檔案
        </button>
        <button type="button" className="kh-action-button" onClick={startNewCard}>
          新增知識
        </button>
        <button type="button" className="kh-action-button" onClick={() => setMode('imports')}>
          查看匯入紀錄
        </button>
      </div>

      <div className="kh-search-panel">
        <label className="kh-search-label" htmlFor="kh-search-input">
          搜尋知識
        </label>
        <input
          id="kh-search-input"
          type="text"
          className="kh-search"
          placeholder="搜尋標題、內容、標籤或知識 ID"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="kh-category-row">
          <button
            type="button"
            className={`kh-category-btn${category === 'all' ? ' active' : ''}`}
            onClick={() => setCategory('all')}
          >
            全部
          </button>
          {CATEGORY_ORDER.map((key) => (
            <button
              type="button"
              key={key}
              className={`kh-category-btn${category === key ? ' active' : ''}`}
              onClick={() => setCategory(key)}
            >
              {CATEGORY_LABELS[key]}
            </button>
          ))}
          <button
            type="button"
            className={`kh-category-btn${category === 'Uncategorized' ? ' active' : ''}`}
            onClick={() => setCategory('Uncategorized')}
          >
            未分類
          </button>
        </div>

        <div className="kh-category-row kh-status-row">
          {STATUS_FILTERS.map((s) => (
            <button
              type="button"
              key={s.key}
              className={`kh-category-btn${status === s.key ? ' active' : ''}`}
              onClick={() => setStatus(s.key)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="kh-stats">
        <div className="kh-stat-card">
          <span className="kh-stat-number">{stats.total}</span>
          <span className="kh-stat-label">知識總數</span>
        </div>
        <div className="kh-stat-card">
          <span className="kh-stat-number">{stats.published}</span>
          <span className="kh-stat-label">已發布</span>
        </div>
        <div className="kh-stat-card">
          <span className="kh-stat-number">{stats.pending}</span>
          <span className="kh-stat-label">待審核</span>
        </div>
        <div className="kh-stat-card">
          <span className="kh-stat-number">{stats.highPriority}</span>
          <span className="kh-stat-label">高優先級</span>
        </div>
        <div className="kh-stat-card">
          <span className="kh-stat-number">{stats.needsInfo}</span>
          <span className="kh-stat-label">待補資料</span>
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="kh-grid">
          {filtered.map((view) => (
            <KnowledgeCardTile
              key={view.card.id}
              view={view}
              onOpen={(id) => {
                setSelectedCardId(id)
                setMode('detail')
                clearMessage()
              }}
            />
          ))}
        </div>
      ) : (
        <div className="placeholder-view">
          <span className="placeholder-text">找不到符合條件的知識</span>
        </div>
      )}
    </div>
  )
}

export default KnowledgeHub
