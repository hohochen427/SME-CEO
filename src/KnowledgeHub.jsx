import { useState } from 'react'
import {
  knowledgeCards,
  CATEGORY_ORDER,
  CATEGORY_LABELS,
  STATUS_LABELS,
  PRIORITY_LABELS,
  CONFIDENCE_LABELS,
} from './knowledgeData'

const UNKNOWN = '【請填入】'

function hasPendingInfo(card) {
  return [card.title, card.summary, card.content].some(
    (text) => typeof text === 'string' && text.includes(UNKNOWN)
  )
}

function computeKnowledgeStats(cards) {
  return {
    total: cards.length,
    published: cards.filter((c) => c.status === 'Published').length,
    highPriority: cards.filter((c) => c.priority === 'High').length,
    needsInfo: cards.filter(hasPendingInfo).length,
  }
}

function filterKnowledgeCards(cards, search, category) {
  const term = search.trim().toLowerCase()
  return cards.filter((card) => {
    if (category !== 'all' && card.category !== category) return false
    if (!term) return true
    const haystack = [card.id, card.title, card.summary, card.content, ...card.tags]
      .join(' ')
      .toLowerCase()
    return haystack.includes(term)
  })
}

function statusBadgeClass(status) {
  if (status === 'Published') return 'kh-badge kh-badge-published'
  return 'kh-badge'
}

function priorityBadgeClass(priority) {
  if (priority === 'High') return 'kh-badge kh-badge-high'
  return 'kh-badge'
}

function renderKnowledgeCard(card, onOpen) {
  return (
    <article className="kh-card" key={card.id}>
      <div className="kh-card-head">
        <span className="kh-card-id">{card.id}</span>
        <span className="kh-badge">{CATEGORY_LABELS[card.category]}</span>
      </div>
      <h3 className="kh-card-title">{card.title}</h3>
      <p className="kh-card-summary">{card.summary}</p>
      <div className="kh-tag-list">
        {card.tags.map((tag) => (
          <span className="kh-tag" key={tag}>
            #{tag}
          </span>
        ))}
      </div>
      <div className="kh-badge-row">
        <span className={priorityBadgeClass(card.priority)}>
          優先級：{PRIORITY_LABELS[card.priority]}
        </span>
        <span className={statusBadgeClass(card.status)}>{STATUS_LABELS[card.status]}</span>
        <span className="kh-badge">v{card.version}</span>
        <span className="kh-badge">更新 {card.lastUpdated}</span>
      </div>
      <button type="button" className="kh-view-button" onClick={() => onOpen(card.id)}>
        查看內容
      </button>
    </article>
  )
}

function renderKnowledgeDetail(card, onClose) {
  return (
    <div className="kh-detail">
      <button type="button" className="kh-back-button" onClick={onClose}>
        ← 返回列表
      </button>

      <div className="kh-detail-head">
        <span className="kh-card-id">{card.id}</span>
        <span className="kh-badge">{CATEGORY_LABELS[card.category]}</span>
      </div>
      <h3 className="kh-detail-title">{card.title}</h3>

      <div className="kh-tag-list">
        {card.tags.map((tag) => (
          <span className="kh-tag" key={tag}>
            #{tag}
          </span>
        ))}
      </div>

      <h4 className="dept-label">摘要</h4>
      <p className="dept-duty">{card.summary}</p>

      <h4 className="dept-label">完整內容</h4>
      <p className="kh-detail-content">{card.content}</p>

      <h4 className="dept-label">關聯知識</h4>
      <div className="kh-tag-list">
        {card.relatedCards.length > 0 ? (
          card.relatedCards.map((id) => (
            <span className="kh-tag" key={id}>
              {id}
            </span>
          ))
        ) : (
          <span className="dept-duty">無</span>
        )}
      </div>

      <dl className="info-list kh-detail-meta">
        <div className="info-item">
          <dt>維護部門</dt>
          <dd>{card.owner}</dd>
        </div>
        <div className="info-item">
          <dt>適用 Agent</dt>
          <dd>{card.appliesTo.join('、')}</dd>
        </div>
        <div className="info-item">
          <dt>可見範圍</dt>
          <dd>{card.visibility}</dd>
        </div>
        <div className="info-item">
          <dt>優先級</dt>
          <dd>{PRIORITY_LABELS[card.priority]}</dd>
        </div>
        <div className="info-item">
          <dt>狀態</dt>
          <dd>{STATUS_LABELS[card.status]}</dd>
        </div>
        <div className="info-item">
          <dt>可信度</dt>
          <dd>{CONFIDENCE_LABELS[card.confidence]}</dd>
        </div>
        <div className="info-item">
          <dt>版本</dt>
          <dd>{card.version}</dd>
        </div>
        <div className="info-item">
          <dt>生效日期</dt>
          <dd>{card.validFrom}</dd>
        </div>
        <div className="info-item">
          <dt>到期日期</dt>
          <dd>{card.validUntil || '無期限'}</dd>
        </div>
        <div className="info-item">
          <dt>最後更新</dt>
          <dd>{card.lastUpdated}</dd>
        </div>
        <div className="info-item">
          <dt>審核人</dt>
          <dd>{card.reviewer || UNKNOWN}</dd>
        </div>
      </dl>
    </div>
  )
}

function KnowledgeHub() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [selectedId, setSelectedId] = useState(null)

  const openKnowledgeDetail = (id) => setSelectedId(id)
  const closeKnowledgeDetail = () => setSelectedId(null)

  const stats = computeKnowledgeStats(knowledgeCards)
  const filtered = filterKnowledgeCards(knowledgeCards, search, category)
  const selectedCard = selectedId ? knowledgeCards.find((c) => c.id === selectedId) : null

  if (selectedCard) {
    return (
      <div className="section knowledge-section">
        {renderKnowledgeDetail(selectedCard, closeKnowledgeDetail)}
      </div>
    )
  }

  return (
    <div className="section knowledge-section">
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
          {filtered.map((card) => renderKnowledgeCard(card, openKnowledgeDetail))}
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
