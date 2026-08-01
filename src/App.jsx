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

function App() {
  return (
    <div className="page-container">
      <section className="section hero-section">
        <h1 className="company-name">初禾烘焙</h1>
        <p className="company-tagline">社區手作烘焙，用心做每一份日常</p>
        <button type="button" className="enter-button">進入公司</button>
      </section>

      <section className="section info-section">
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
            <dd>林初夏</dd>
          </div>
        </dl>
      </section>

      <section className="section org-section">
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
      </section>

      <section className="section blueprint-section">
        <h2 className="section-title">部門藍圖</h2>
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
      </section>
    </div>
  )
}

export default App
