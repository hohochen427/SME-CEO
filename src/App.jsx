import './App.css'

function App() {
  return (
    <div className="page-container">
      <section className="section hero-section">
        <h1 className="company-name">範例科技股份有限公司</h1>
        <p className="company-tagline">運用 AI 協助企業提升管理效率</p>
        <button type="button" className="enter-button">進入公司</button>
      </section>

      <section className="section info-section">
        <h2 className="section-title">公司資訊</h2>
        <dl className="info-list">
          <div className="info-item">
            <dt>產業</dt>
            <dd>企業管理軟體</dd>
          </div>
          <div className="info-item">
            <dt>成立年份</dt>
            <dd>2026 年</dd>
          </div>
          <div className="info-item">
            <dt>規模</dt>
            <dd>1–10 人</dd>
          </div>
          <div className="info-item">
            <dt>主要業務</dt>
            <dd>AI 公司管理系統開發</dd>
          </div>
          <div className="info-item">
            <dt>負責人</dt>
            <dd>王小明</dd>
          </div>
        </dl>
      </section>

      <section className="section org-section">
        <h2 className="section-title">組織架構</h2>
        <div className="org-placeholder">
          <span className="placeholder-text">部門待建</span>
        </div>
      </section>
    </div>
  )
}

export default App
