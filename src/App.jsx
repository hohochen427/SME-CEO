import { useEffect, useRef, useState } from 'react'
import './App.css'

const departments = [
  {
    name: '營運管理部',
    duty: '負責整體店務運作、每日營運安排與重要決策。',
    flow: ['每日營運確認', '排班與工作安排', '協調各部門', '處理例外事件', '每日營運檢討'],
    ai: ['整理今日訂單與待辦事項', '提供排班建議', '整理營運數據'],
    human: ['協調各部門', '處理例外事件', '做最終決策'],
  },
  {
    name: '生產製作部',
    duty: '負責產品製作，確保品質、數量與出貨時間。',
    flow: ['確認今日製作清單', '準備原料', '製作產品', '品質檢查', '完成入庫／出貨'],
    ai: ['整理製作清單', '協助紀錄出貨'],
    human: ['準備原料', '製作產品', '品質檢查', '完成實際出貨'],
  },
  {
    name: '訂單與顧客服務部',
    duty: '負責接單、確認需求、追蹤訂單並維護顧客關係。',
    flow: ['接收訂單', '確認需求', '建立訂單', '通知製作', '完成交付', '售後回覆'],
    ai: ['整理訂單', '協助確認需求', '建立訂單', '通知製作', '起草售後回覆'],
    human: ['完成交付', '確認重要訊息'],
  },
  {
    name: '商品與庫存管理部',
    duty: '管理商品資料、原料庫存與補貨需求。',
    flow: ['盤點庫存', '檢查安全存量', '規劃採購', '更新庫存', '檢討耗用情況'],
    ai: ['檢查安全存量', '提出採購建議', '更新庫存', '分析耗用資料'],
    human: ['盤點庫存', '確認採購', '決定改善方式'],
  },
  {
    name: '行銷與品牌經營部',
    duty: '維護品牌形象，經營社群並推廣商品。',
    flow: ['規劃主題', '製作內容', '發布社群', '收集成效', '調整策略'],
    ai: ['提供主題提案', '產出內容初稿', '整理成效數據'],
    human: ['發布內容', '決定後續策略'],
  },
]

const [leadDepartment, ...subDepartments] = departments

const AGENT_TEAM_DEPT = '訂單與顧客服務部'

const agentFlow = [
  { step: '顧客來訊', type: 'Worker 執行員' },
  { step: '判斷問題類型', type: 'Router 分派員' },
  { step: '查詢相關資料', type: 'Knowledge 知識員' },
  { step: '草擬回覆', type: 'Worker 執行員' },
  { step: '主管審核', type: null },
  { step: '送出回覆', type: null },
]

const agents = [
  {
    no: '01',
    name: '訊息整理員',
    type: 'Worker 執行員',
    duty: '將顧客來訊整理成清楚、可處理的問題摘要。',
  },
  {
    no: '02',
    name: '問題分派員',
    type: 'Router 分派員',
    duty: '判斷顧客問題類型，並將案件分派到正確的處理流程。',
  },
  {
    no: '03',
    name: '訂單資料查詢員',
    type: 'Knowledge 知識員',
    duty: '依照案件內容查詢訂單、商品、交期與既有服務規則等相關資料。',
  },
  {
    no: '04',
    name: '客服回覆撰寫員',
    type: 'Worker 執行員',
    duty: '根據問題摘要與查詢結果，草擬一份供主管審核的顧客回覆。',
  },
]

const humanSteps = [
  {
    step: '主管審核',
    reason: '主管需要判斷回覆是否符合實際營運狀況、品牌語氣與公司可承擔的範圍。',
    points: [
      '是否承諾了未確認的交期',
      '是否涉及退款、賠償或折扣',
      '是否涉及客訴或食品品質問題',
      '是否可能影響顧客關係',
      '是否需要修改回覆語氣',
    ],
  },
  {
    step: '送出回覆',
    reason:
      '送出訊息代表公司正式對顧客表態，可能形成交期、價格、退款或其他承諾，因此不能由 agent 自動送出。',
    points: ['最終確認內容', '決定是否送出', '承擔對外承諾', '必要時直接與顧客溝通'],
  },
]

const unusedAgentTypes = [
  {
    type: 'Reviewer 審查員',
    note: '流程已規定由主管親自審核，再加一道 AI 審查現階段必要性不高。',
  },
  {
    type: 'Manager 管理員',
    note: '四個單一職責 agent 流程固定且簡單，不需要 agent 管理 agent。',
  },
  {
    type: 'Executive 決策員',
    note: '退款、補償、例外處理與重大客訴的決策，都應由主管或負責人處理。',
  },
]

const navItems = [
  { key: 'home', label: '公司首頁', placeholder: false },
  { key: 'war-room', label: 'CEO 戰情室', placeholder: true },
  { key: 'organization', label: '組織圖', placeholder: false },
  { key: 'departments', label: '部門', placeholder: false },
  { key: 'agents', label: 'AI 員工', placeholder: false },
  { key: 'workflow', label: '工作流程', placeholder: true },
  { key: 'knowledge', label: '知識庫', placeholder: true },
  { key: 'review', label: '審核中心', placeholder: true },
  { key: 'permissions', label: '權限', placeholder: true },
  { key: 'automation', label: '自動化', placeholder: true },
]

function renderPageContent(key) {
  switch (key) {
    case 'home':
      return (
        <>
          <div className="section hero-section">
            <h1 className="company-name">初禾烘焙</h1>
            <p className="company-tagline">社區手作烘焙，用心做每一份日常</p>
            <button type="button" className="enter-button">進入公司</button>
          </div>

          <div className="section info-section">
            <h2 className="section-title">公司資訊</h2>
            <dl className="info-list">
              <div className="info-item">
                <dt>產業</dt>
                <dd>社區手作烘焙</dd>
              </div>
              <div className="info-item">
                <dt>成立年份</dt>
                <dd>1999 年</dd>
              </div>
              <div className="info-item">
                <dt>規模</dt>
                <dd>5 人以下</dd>
              </div>
              <div className="info-item">
                <dt>主要業務</dt>
                <dd>手作烘焙產品製作與販售</dd>
              </div>
              <div className="info-item">
                <dt>負責人</dt>
                <dd>林初禾</dd>
              </div>
            </dl>
          </div>
        </>
      )

    case 'organization':
      return (
        <div className="section org-section">
          <h2 className="section-title">組織架構</h2>
          <div className="org-chart">
            <div className="org-tree">
              <div className="org-node org-node-root">初禾烘焙</div>
              <div className="org-link" />
              <div className="org-node">{leadDepartment.name}</div>
              <div className="org-link" />
              <div className="org-children">
                {subDepartments.map((dept) => (
                  <div className="org-child" key={dept.name}>
                    <div className="org-node">{dept.name}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )

    case 'departments':
      return (
        <div className="section blueprint-section">
          <h2 className="section-title">Department Blueprint</h2>
          <div className="blueprint-grid">
            {departments.map((dept) => (
              <article className="dept-card" key={dept.name}>
                <h3 className="dept-name">{dept.name}</h3>
                <p className="dept-duty">{dept.duty}</p>

                <h4 className="dept-label">工作流程</h4>
                <div className="dept-flow">
                  {dept.flow.map((step, index) => (
                    <span className="flow-item" key={step}>
                      {index > 0 && <span className="flow-arrow">→</span>}
                      <span className="flow-step">{step}</span>
                    </span>
                  ))}
                </div>

                <div className="dept-split">
                  <div className="split-group">
                    <h4 className="dept-label">AI 負責</h4>
                    <ul className="split-list">
                      {dept.ai.map((task) => (
                        <li key={task}>{task}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="split-group">
                    <h4 className="dept-label">人負責</h4>
                    <ul className="split-list">
                      {dept.human.map((task) => (
                        <li key={task}>{task}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )

    case 'agents':
      return (
        <div className="section agent-section">
          <h2 className="section-title">Agent Team</h2>
          <p className="agent-dept">{AGENT_TEAM_DEPT}</p>

          <h3 className="subsection-title">流程分工總覽</h3>
          <ol className="agent-flow">
            {agentFlow.map((item) => (
              <li className="agent-flow-row" key={item.step}>
                <span className="flow-step">{item.step}</span>
                {item.type ? (
                  <span className="tag">{item.type}</span>
                ) : (
                  <span className="tag tag-human">留人</span>
                )}
              </li>
            ))}
          </ol>

          <h3 className="subsection-title">Agent 清單</h3>
          <div className="agent-grid">
            {agents.map((agent) => (
              <article className="agent-card" key={agent.no}>
                <div className="agent-head">
                  <span className="agent-no">{agent.no}</span>
                  <h4 className="agent-name">{agent.name}</h4>
                </div>
                <span className="tag">{agent.type}</span>
                <p className="agent-meta">{AGENT_TEAM_DEPT}</p>
                <p className="agent-duty">{agent.duty}</p>
                <div className="agent-owner">
                  <span className="agent-owner-label">建議的負責人</span>
                  <span className="agent-owner-blank" />
                </div>
              </article>
            ))}
          </div>

          <h3 className="subsection-title">留給人的步驟</h3>
          <div className="agent-grid">
            {humanSteps.map((item) => (
              <article className="agent-card" key={item.step}>
                <div className="agent-head">
                  <h4 className="agent-name">{item.step}</h4>
                  <span className="tag tag-human">留人</span>
                </div>
                <p className="agent-duty">{item.reason}</p>
                <ul className="split-list">
                  {item.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>

          <h3 className="subsection-title">暫時不需要的 Agent 類型</h3>
          <ul className="unused-list">
            {unusedAgentTypes.map((item) => (
              <li className="unused-item" key={item.type}>
                <span className="unused-type">{item.type}</span>
                <span className="unused-note">{item.note}</span>
              </li>
            ))}
          </ul>
        </div>
      )

    default: {
      const label = navItems.find((item) => item.key === key)?.label ?? ''
      return (
        <div className="section">
          <h2 className="section-title">{label}</h2>
          <div className="placeholder-view">
            <span className="placeholder-text">待建</span>
          </div>
        </div>
      )
    }
  }
}

function App() {
  const [activeView, setActiveView] = useState('home')
  const contentRef = useRef(null)

  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = 0
    }
  }, [activeView])

  const currentLabel = navItems.find((item) => item.key === activeView)?.label ?? ''

  return (
    <div className="workspace">
      <nav className="sidebar">
        <div className="sidebar-brand">初禾烘焙</div>
        <ul className="sidebar-nav">
          {navItems.map((item) => (
            <li key={item.key}>
              <button
                type="button"
                className={`sidebar-item${activeView === item.key ? ' active' : ''}${
                  item.placeholder ? ' placeholder' : ''
                }`}
                data-view={item.key}
                onClick={() => setActiveView(item.key)}
              >
                <span className="sidebar-item-label">{item.label}</span>
                {item.placeholder && <span className="sidebar-badge">待建</span>}
              </button>
            </li>
          ))}
        </ul>
        <div className="sidebar-footer">AI 起草 · 人審核 · 人發送</div>
      </nav>

      <div className="main-area">
        <header className="main-header">
          <div className="view-title">{currentLabel}</div>
        </header>

        <div className="main-content" ref={contentRef}>
          {navItems.map((item) => (
            <section
              key={item.key}
              className={`page-view${activeView === item.key ? ' active' : ''}`}
              data-view={item.key}
            >
              {renderPageContent(item.key)}
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}

export default App
