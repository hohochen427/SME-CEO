import { useMemo, useSyncExternalStore } from 'react'
import {
  BRAND_IDENTITY,
  COLOR_TOKENS,
  TYPOGRAPHY,
  RADIUS_TOKENS,
  SPACING_SCALE,
  COMPONENT_PATTERNS,
  SCHEMA_VERSION,
} from './brandData'
import { subscribe, getState, getCardViews, displayVersionOf } from './knowledgeStore'

function useKnowledgeStore() {
  return useSyncExternalStore(subscribe, getState)
}

/** 品牌語氣原則沿用知識庫的 POLICY-005（Published 才可信），避免與知識庫內容重複維護兩份。 */
function useBrandVoice() {
  useKnowledgeStore()
  const view = getCardViews().find((v) => v.card.id === 'POLICY-005')
  const version = view ? displayVersionOf(view) : null
  if (!version) {
    return { lines: [], status: 'missing', source: 'POLICY-005' }
  }
  return {
    lines: version.content.split('\n').filter(Boolean),
    status: version.status,
    source: 'POLICY-005',
  }
}

function buildExportPayload(voice) {
  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    identity: BRAND_IDENTITY,
    voice,
    visualDesign: {
      colors: COLOR_TOKENS,
      typography: TYPOGRAPHY,
      radius: RADIUS_TOKENS,
      spacingScale: SPACING_SCALE,
      componentPatterns: COMPONENT_PATTERNS,
    },
  }
}

function downloadJSON(payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const dateStamp = payload.exportedAt.slice(0, 10)
  a.href = url
  a.download = `${BRAND_IDENTITY.name}-brand-design-${dateStamp}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function ColorSwatch({ name, value, usage }) {
  return (
    <div className="brand-swatch">
      <span className="brand-swatch-color" style={{ background: value }} />
      <div className="brand-swatch-text">
        <span className="brand-swatch-name">{name}</span>
        <span className="brand-swatch-value">{value}</span>
        {usage && <span className="brand-swatch-usage">{usage}</span>}
      </div>
    </div>
  )
}

function IdentitySection() {
  const rows = [
    ['公司名稱', BRAND_IDENTITY.name],
    ['品牌標語', BRAND_IDENTITY.tagline],
    ['產業', BRAND_IDENTITY.industry],
    ['成立年份', BRAND_IDENTITY.founded],
    ['規模', BRAND_IDENTITY.scale],
    ['主要業務', BRAND_IDENTITY.mainBusiness],
    ['負責人', BRAND_IDENTITY.owner],
    ['營運原則', BRAND_IDENTITY.operatingPrinciple],
  ]
  return (
    <>
      <h3 className="subsection-title">品牌識別</h3>
      <dl className="info-list">
        {rows.map(([label, value]) => (
          <div className="info-item" key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}

function VoiceSection({ voice }) {
  return (
    <>
      <h3 className="subsection-title">品牌語氣原則</h3>
      <p className="dept-duty">
        內容引用自知識庫 {voice.source}（{voice.status === 'Published' ? '已發布' : voice.status === 'missing' ? '尚未建立' : voice.status}），與知識庫共用同一份資料，不重複維護。
      </p>
      {voice.lines.length > 0 ? (
        <ul className="split-list">
          {voice.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : (
        <p className="gv-readonly-note">尚未在知識庫找到 {voice.source}，品牌語氣原則暫時無法顯示。</p>
      )}
    </>
  )
}

function ColorSection() {
  return (
    <>
      <h3 className="subsection-title">色彩系統</h3>
      <h4 className="dept-label">中性色</h4>
      <div className="brand-swatch-grid">
        {COLOR_TOKENS.neutral.map((c) => (
          <ColorSwatch key={c.name} {...c} />
        ))}
      </div>
      <h4 className="dept-label">側邊欄</h4>
      <div className="brand-swatch-grid">
        {COLOR_TOKENS.sidebar.map((c) => (
          <ColorSwatch key={c.name} {...c} />
        ))}
      </div>
      <h4 className="dept-label">品牌強調色（語意色）</h4>
      <div className="brand-swatch-grid">
        {Object.entries(COLOR_TOKENS.brandAccent).map(([key, c]) => (
          <ColorSwatch key={key} name={`${key} (base)`} value={c.base} usage={c.usage} />
        ))}
      </div>
      <h4 className="dept-label">風險等級色階</h4>
      <div className="brand-swatch-grid">
        {COLOR_TOKENS.riskScale.map((r) => (
          <ColorSwatch key={r.level} name={`Level ${r.level} · ${r.label}`} value={r.color} />
        ))}
      </div>
    </>
  )
}

function TypographySection() {
  return (
    <>
      <h3 className="subsection-title">字體系統</h3>
      <p className="dept-duty">
        字體：{TYPOGRAPHY.fontFamily}（基準字級 {TYPOGRAPHY.baseSize} / 行高 {TYPOGRAPHY.baseLineHeight}）
      </p>
      <div className="gv-table-scroll">
        <table className="workflow-table">
          <thead>
            <tr><th>層級</th><th>字級</th><th>字重</th><th>用途</th></tr>
          </thead>
          <tbody>
            {TYPOGRAPHY.scale.map((t) => (
              <tr key={t.name}>
                <td>{t.name}</td>
                <td>{t.size}</td>
                <td>{t.weight}</td>
                <td>{t.usage}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function RadiusSpacingSection() {
  return (
    <>
      <h3 className="subsection-title">圓角與間距</h3>
      <div className="gv-table-scroll">
        <table className="workflow-table">
          <thead><tr><th>圓角</th><th>數值</th><th>用途</th></tr></thead>
          <tbody>
            {RADIUS_TOKENS.map((r) => (
              <tr key={r.name}><td>{r.name}</td><td>{r.value}</td><td>{r.usage}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <h4 className="dept-label">間距刻度（px）</h4>
      <div className="kh-tag-list">
        {SPACING_SCALE.map((s) => (
          <span className="kh-tag" key={s}>{s}</span>
        ))}
      </div>
    </>
  )
}

function ComponentPatternSection() {
  return (
    <>
      <h3 className="subsection-title">元件慣例</h3>
      <div className="gv-card-grid">
        {COMPONENT_PATTERNS.map((c) => (
          <article className="gv-card" key={c.name}>
            <h4 className="gv-card-title">{c.name}</h4>
            <p className="gv-card-meta">{c.className}</p>
            <p className="gv-card-desc">{c.desc}</p>
          </article>
        ))}
      </div>
    </>
  )
}

export default function BrandCenter() {
  const voice = useBrandVoice()
  const exportPayload = useMemo(() => buildExportPayload(voice), [voice])

  return (
    <div className="section brand-section">
      <div className="kh-rolebar">
        <span className="kh-storage-note">
          品牌資料與設計 tokens 皆取自目前網站既有內容，匯出的 JSON 不含任何伺服器或帳號資料。
        </span>
        <button type="button" className="kh-action-button kh-action-approve" onClick={() => downloadJSON(exportPayload)}>
          匯出品牌 JSON
        </button>
      </div>

      <h2 className="section-title">品牌</h2>
      <p className="dept-duty">初禾烘焙的完整品牌識別與視覺設計系統，可一鍵匯出成 JSON 供設計或開發工具使用。</p>

      <IdentitySection />
      <VoiceSection voice={voice} />
      <ColorSection />
      <TypographySection />
      <RadiusSpacingSection />
      <ComponentPatternSection />
    </div>
  )
}
