import { useEffect, useRef, useState } from 'react'
import mermaid from 'mermaid'
import KnowledgeHub from './KnowledgeHub'
import ReviewCenter from './ReviewCenter'
import GovernanceCenter from './GovernanceCenter'
import ComplaintAutomation from './ComplaintAutomation'
import BrandCenter from './BrandCenter'
import './App.css'

mermaid.initialize({
  startOnLoad: false,
  theme: 'neutral',
  securityLevel: 'loose',
  fontFamily: 'inherit',
  flowchart: { htmlLabels: true, curve: 'basis' },
})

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
  { key: 'brand', label: '品牌', placeholder: false },
  { key: 'war-room', label: 'CEO 戰情室', placeholder: true },
  { key: 'organization', label: '組織圖', placeholder: false },
  { key: 'departments', label: '部門', placeholder: false },
  { key: 'agents', label: 'AI 員工', placeholder: false },
  { key: 'workflow', label: '工作流程', placeholder: false },
  { key: 'knowledge', label: '知識庫', placeholder: false },
  { key: 'review', label: '審核中心', placeholder: false },
  { key: 'permissions', label: '權限與治理', placeholder: false },
  { key: 'automation', label: '自動化', placeholder: false },
]

const workflows = [
  {
    dept: '營運管理部',
    name: '每日營運檢視流程',
    purpose:
      '每日彙整公司營運資訊，整理待辦事項，檢查是否有異常狀況，產出營運摘要供負責人決策，並完成當日工作安排。',
    shapeNotes: [
      { shape: 'Chain（一條龍）', use: true, note: '主要工作依序進行，各節點都有明確前後關係。' },
      {
        shape: 'Branch（分岔）',
        use: true,
        note: '分岔只出現在「負責人檢視營運摘要」：營運正常則結束，發現異常則進入工作安排與通知。',
      },
      {
        shape: 'Parallel（並行）',
        use: false,
        note: '多來源資料先彙整成一份營運資訊，再依序處理，不需要並行節點。',
      },
    ],
    flow: [
      { node: 'A', label: '收集營運資料', executor: '系統或人提供資料' },
      { node: 'B', label: '彙整營運資訊', executor: 'Agent：營運資訊整理員' },
      { node: 'C', label: '整理待辦事項', executor: 'Agent：待辦整理員' },
      { node: 'D', label: '檢查異常狀況', executor: 'Agent：營運監測員' },
      { node: 'E', label: '產出每日營運摘要', executor: 'Agent：營運摘要員' },
      { node: 'F', label: '負責人檢視營運摘要', executor: '人', human: true, decision: true },
      { node: 'G', label: '決定今日工作安排', executor: '人', human: true },
      { node: 'H', label: '通知相關部門', executor: '人', human: true },
      { node: 'I', label: '流程完成', executor: '系統終點' },
    ],
    edges: [
      ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['E', 'F'],
      ['F', 'I', '營運正常'],
      ['F', 'G', '需要調整'],
      ['G', 'H'], ['H', 'I'],
    ],
    branchNote: {
      title: '負責人檢視營運摘要 → 營運正常',
      desc: '若營運正常，直接進入流程完成，不執行「決定今日工作安排」與「通知相關部門」。',
    },
    conclusion: {
      agentCount: 4,
      humanCount: 3,
      points: ['營運決策：留人', '工作安排：留人', '正式通知：留人'],
    },
  },
  {
    dept: '生產製作部',
    name: '每日產品生產與入庫流程',
    purpose:
      '根據當日訂單與生產需求安排製作順序，提供正確的配方與製作資料，由現場人員完成備料、製作、品質檢查與入庫，最後留下生產紀錄。',
    shapeNotes: [
      { shape: 'Chain（一條龍）', use: true, note: '主要工作依序進行，各節點有明確的前後關係。' },
      {
        shape: 'Branch（分岔）',
        use: true,
        note: '分岔只出現在「品質檢查」：合格進入包裝入庫，不合格由人決定重做、報廢或暫停，是食品生產必要的品質控制。',
      },
      {
        shape: 'Parallel（並行）',
        use: false,
        note: '此流程圖定義單筆生產任務如何流動，不安排多條現場產線並行。',
      },
    ],
    flow: [
      { node: 'A', label: '彙整當日生產需求', executor: '系統或人提供資料' },
      { node: 'B', label: '安排製作順序', executor: 'Agent：製作排程員' },
      { node: 'C', label: '負責人確認製作排程', executor: '人', human: true },
      { node: 'D', label: '準備製作資料', executor: 'Agent：製作資料員' },
      { node: 'E', label: '準備原料', executor: '人', human: true },
      { node: 'F', label: '製作產品', executor: '人', human: true },
      { node: 'G', label: '品質檢查', executor: '人', human: true, decision: true },
      { node: 'H', label: '包裝與入庫／待出貨', executor: '人', human: true },
      { node: 'I', label: '更新生產紀錄', executor: 'Agent：生產紀錄員' },
      { node: 'J', label: '負責人確認生產紀錄', executor: '人', human: true },
      { node: 'K', label: '流程完成', executor: '系統終點' },
    ],
    extraNodes: [
      { node: 'G1', label: '決定異常處理方式', executor: '人', human: true, decision: true },
    ],
    edges: [
      ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['E', 'F'], ['F', 'G'],
      ['G', 'H', '合格'],
      ['H', 'I'], ['I', 'J'], ['J', 'K'],
      ['G', 'G1', '不合格'],
      ['G1', 'E', '重新製作'],
      ['G1', 'I', '報廢／停止'],
    ],
    branchNote: {
      title: '品質檢查 → 不合格',
      desc: '決定異常處理方式（人）→ 重新製作：回到準備原料、製作產品，再重新品質檢查；或報廢／停止處理：直接進入更新生產紀錄。',
    },
    conclusion: {
      agentCount: 3,
      humanCount: 6,
      points: ['食品品質檢查：一定留人', '不合格產品處理決策：留人', '包裝與入庫／待出貨：留人'],
    },
  },
  {
    dept: '訂單與顧客服務部',
    name: '顧客來訊處理流程',
    purpose: '將顧客來訊整理、分類、查找資料並草擬回覆，最後由主管完成審核與送出。',
    shapeNotes: [
      { shape: 'Chain（一條龍）', use: true, note: '所有案件依序經過相同的處理節點。' },
      {
        shape: 'Branch（分岔）',
        use: false,
        note: '問題分派員判斷類型後，不同類型仍進入同一條後續流程，不需要拆成多條分支。',
      },
      {
        shape: 'Parallel（並行）',
        use: false,
        note: '查詢資料與草擬回覆有前後依賴，客服回覆撰寫員必須先取得查詢結果，不能同時進行。',
      },
    ],
    flow: [
      { node: 'A', label: '接收顧客來訊', executor: '系統起點' },
      { node: 'B', label: '整理來訊', executor: 'Agent：訊息整理員' },
      { node: 'C', label: '判斷問題類型', executor: 'Agent：問題分派員' },
      { node: 'D', label: '查詢相關資料', executor: 'Agent：訂單資料查詢員' },
      { node: 'E', label: '草擬客服回覆', executor: 'Agent：客服回覆撰寫員' },
      { node: 'F', label: '主管審核', executor: '人', human: true },
      { node: 'G', label: '送出回覆', executor: '人', human: true },
      { node: 'H', label: '流程完成', executor: '系統終點' },
    ],
    edges: [
      ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['E', 'F'], ['F', 'G'], ['G', 'H'],
    ],
    branchNote: null,
    conclusion: {
      agentCount: 4,
      humanCount: 2,
      points: ['審核：一定留人', '送出：一定留人'],
    },
  },
  {
    dept: '商品與庫存管理部',
    name: '商品與庫存管理流程',
    purpose: '持續監測商品與原料庫存，適時提出補貨建議，由負責人決定是否採購，完成後更新庫存資料。',
    shapeNotes: [
      { shape: 'Chain（一條龍）', use: true, note: '所有商品皆依相同流程處理。' },
      {
        shape: 'Branch（分岔）',
        use: false,
        note: '不同商品雖有不同安全存量，但目前都遵循相同補貨流程，不需要拆成多條分支。',
      },
      {
        shape: 'Parallel（並行）',
        use: false,
        note: '補貨分析必須建立在最新庫存資訊上，採購建議也依分析結果產生，各節點具有前後依賴關係。',
      },
    ],
    flow: [
      { node: 'A', label: '盤點庫存', executor: '人', human: true },
      { node: 'B', label: '檢查安全存量', executor: 'Agent：庫存監測員' },
      { node: 'C', label: '分析補貨需求', executor: 'Agent：補貨分析員' },
      { node: 'D', label: '產生採購建議', executor: 'Agent：採購建議員' },
      { node: 'E', label: '負責人確認', executor: '人', human: true },
      { node: 'F', label: '執行採購', executor: '人', human: true },
      { node: 'G', label: '更新庫存紀錄', executor: 'Agent：庫存紀錄員' },
      { node: 'H', label: '流程完成', executor: '系統終點' },
    ],
    edges: [
      ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['E', 'F'], ['F', 'G'], ['G', 'H'],
    ],
    branchNote: null,
    conclusion: {
      agentCount: 4,
      humanCount: 3,
      points: ['涉及採購決策：留人', '正式執行採購：留人'],
    },
  },
  {
    dept: '行銷與品牌經營部',
    name: '品牌內容企劃與發布流程',
    purpose:
      '從行銷主題規劃開始，依序整理品牌資料、撰寫內容、準備發布素材，經負責人審核後由人正式發布，最後整理成效資料。',
    shapeNotes: [
      { shape: 'Chain（一條龍）', use: true, note: '前一個節點的成果會成為下一個節點的輸入，主要工作依序進行。' },
      {
        shape: 'Branch（分岔）',
        use: true,
        note: '分岔只出現在「負責人審核」：核准進入人工發布，退回修改則回到內容撰寫員修改草稿。',
      },
      {
        shape: 'Parallel（並行）',
        use: false,
        note: '品牌資料整理、內容撰寫、素材整理與成效分析具有前後依賴，不需要並行節點。',
      },
    ],
    flow: [
      { node: 'A', label: '提出行銷需求', executor: '人', human: true },
      { node: 'B', label: '規劃行銷主題', executor: 'Agent：主題企劃員' },
      { node: 'C', label: '整理品牌相關資料', executor: 'Agent：品牌資料員' },
      { node: 'D', label: '撰寫內容初稿', executor: 'Agent：內容撰寫員' },
      { node: 'E', label: '整理發布素材', executor: 'Agent：素材整理員' },
      { node: 'F', label: '負責人審核', executor: '人', human: true, decision: true },
      { node: 'G', label: '發布內容', executor: '人', human: true },
      { node: 'H', label: '收集發布成效', executor: '系統或人提供資料' },
      { node: 'I', label: '整理成效分析', executor: 'Agent：成效分析員' },
      { node: 'J', label: '負責人檢視成效', executor: '人', human: true },
      { node: 'K', label: '流程完成', executor: '系統終點' },
    ],
    edges: [
      ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['E', 'F'],
      ['F', 'G', '核准'],
      ['G', 'H'], ['H', 'I'], ['I', 'J'], ['J', 'K'],
      ['F', 'D', '退回修改'],
    ],
    branchNote: {
      title: '負責人審核 → 退回修改',
      desc: '退回修改並附上意見 → 撰寫內容初稿（Agent：內容撰寫員）→ 整理發布素材（Agent：素材整理員）→ 負責人重新審核。',
    },
    conclusion: {
      agentCount: 5,
      humanCount: 4,
      points: ['審核：一定留人', '發布：一定留人', '活動、優惠與品牌方向決策：留人'],
    },
  },
]

function mermaidNodeDef(n) {
  const label = `${n.node}<br/>${n.label}`
  if (n.executor.startsWith('Agent')) return `${n.node}["${label}"]:::agentNode`
  if (n.human) {
    return n.decision ? `${n.node}{"${label}"}:::humanNode` : `${n.node}("${label}"):::humanNode`
  }
  return `${n.node}(["${label}"]):::sysNode`
}

function buildMermaidDefinition(workflow) {
  const allNodes = [...workflow.flow, ...(workflow.extraNodes ?? [])]
  const nodeLines = allNodes.map(mermaidNodeDef)
  const edgeLines = workflow.edges.map(([from, to, edgeLabel]) =>
    edgeLabel ? `${from} -->|${edgeLabel}| ${to}` : `${from} --> ${to}`
  )
  return [
    'flowchart TD',
    ...nodeLines.map((line) => `  ${line}`),
    ...edgeLines.map((line) => `  ${line}`),
    '  classDef agentNode fill:#006CB7,stroke:#00518c,stroke-width:1px,color:#ffffff;',
    '  classDef humanNode fill:#FF8C00,stroke:#c96f00,stroke-width:1px,color:#1f2937;',
    '  classDef sysNode fill:#ffffff,stroke:#cccccc,stroke-width:1px,color:#666666,stroke-dasharray:3 3;',
  ].join('\n')
}

// Governance Center integration: flag existing human nodes whose label implies
// a Level 3/4 approval, without changing any workflow content.
const HIGH_RISK_NODE_PATTERN = /審核|發布|送出|核准/

let mermaidRenderCount = 0

function MermaidDiagram({ definition, onRendered }) {
  const containerRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    mermaidRenderCount += 1
    const id = `wf-mermaid-${mermaidRenderCount}`

    mermaid
      .render(id, definition)
      .then(({ svg }) => {
        if (!cancelled && containerRef.current) {
          containerRef.current.innerHTML = svg
          onRendered?.()
        }
      })
      .catch(() => {
        if (!cancelled && containerRef.current) {
          containerRef.current.textContent = '流程圖載入失敗'
        }
      })

    return () => {
      cancelled = true
    }
  }, [definition])

  return <div className="mermaid-diagram" ref={containerRef} />
}

function WorkflowView({ focus }) {
  const [selected, setSelected] = useState(workflows[0].dept)
  const [diagramReady, setDiagramReady] = useState(false)
  const highlightRowRef = useRef(null)
  const workflow = workflows.find((w) => w.dept === selected) ?? workflows[0]

  useEffect(() => {
    if (focus?.dept) {
      setSelected(focus.dept)
    }
  }, [focus])

  useEffect(() => {
    setDiagramReady(false)
  }, [workflow.dept])

  useEffect(() => {
    if (focus?.node && diagramReady && highlightRowRef.current) {
      highlightRowRef.current.scrollIntoView({ block: 'center' })
    }
  }, [focus, selected, diagramReady])

  return (
    <div className="section workflow-section">
      <h2 className="section-title">工作流程</h2>

      <select
        className="workflow-select"
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
      >
        {workflows.map((w) => (
          <option key={w.dept} value={w.dept}>
            {w.dept}
          </option>
        ))}
      </select>

      <div className="workflow-callout">
        <p className="agent-dept">{workflow.dept}</p>
        <h3 className="workflow-name">{workflow.name}</h3>
        <p className="dept-duty">{workflow.purpose}</p>

        <h4 className="dept-label">流程形狀判斷</h4>
        <ul className="shape-list">
          {workflow.shapeNotes.map((s) => (
            <li className="shape-item" key={s.shape}>
              <span className={`tag${s.use ? ' tag-shape-used' : ''}`}>{s.shape}</span>
              <span className="shape-note">{s.note}</span>
            </li>
          ))}
        </ul>

        <h4 className="dept-label">流程節點</h4>
        <div className="mermaid-legend">
          <span className="legend-item">
            <span className="legend-swatch legend-agent" />
            Agent 節點
          </span>
          <span className="legend-item">
            <span className="legend-swatch legend-human" />
            一定要人
          </span>
          <span className="legend-item">
            <span className="legend-swatch legend-sys" />
            流程起點／終點
          </span>
        </div>
        <MermaidDiagram
          key={workflow.dept}
          definition={buildMermaidDefinition(workflow)}
          onRendered={() => setDiagramReady(true)}
        />

        {workflow.branchNote && (
          <div className="callout-note">
            <div className="callout-note-title">{workflow.branchNote.title}</div>
            <div className="callout-note-desc">{workflow.branchNote.desc}</div>
          </div>
        )}

        <h4 className="dept-label">流程角色總表</h4>
        <table className="workflow-table">
          <thead>
            <tr>
              <th>節點</th>
              <th>工作</th>
              <th>執行者</th>
              <th>治理</th>
            </tr>
          </thead>
          <tbody>
            {workflow.flow.map((n) => {
              const isFocused = focus?.dept === workflow.dept && focus?.node === n.executor
              const needsHighLevelApproval = n.human && HIGH_RISK_NODE_PATTERN.test(n.label)
              return (
                <tr
                  key={n.node}
                  ref={isFocused ? highlightRowRef : null}
                  className={isFocused ? 'wf-row-highlight' : undefined}
                >
                  <td>{n.node}</td>
                  <td>{n.label}</td>
                  <td>{n.executor}</td>
                  <td>
                    {needsHighLevelApproval && (
                      <span className="gv-level gv-level-3">Level 3/4 需人工核准</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        <h4 className="dept-label">最終結論</h4>
        <div className="workflow-stats">
          <span className="workflow-stat">
            <strong>{workflow.conclusion.agentCount}</strong>個 Agent 節點
          </span>
          <span className="workflow-stat">
            <strong>{workflow.conclusion.humanCount}</strong>個人工節點
          </span>
        </div>
        <ul className="split-list">
          {workflow.conclusion.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function renderPageContent(key, helpers = {}) {
  const { onGoToWorkflow } = helpers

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

    case 'organization': {
      const agentNodesFor = (deptName) => {
        const wf = workflows.find((w) => w.dept === deptName)
        return wf ? wf.flow.filter((n) => n.executor.startsWith('Agent：')) : []
      }

      const renderDeptUnit = (deptName) => {
        const agentNodes = agentNodesFor(deptName)
        return (
          <div className="pyramid-unit">
            <button
              type="button"
              className="org-node"
              onClick={() => onGoToWorkflow?.(deptName)}
            >
              {deptName}
            </button>
            {agentNodes.length > 0 && (
              <>
                <div className="org-link" />
                <div className="agent-cluster">
                  {agentNodes.map((n) => (
                    <button
                      type="button"
                      className="org-node org-node-agent"
                      key={n.node}
                      onClick={() => onGoToWorkflow?.(deptName, n.executor)}
                    >
                      {n.executor.replace('Agent：', '')}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )
      }

      return (
        <div className="section org-section">
          <h2 className="section-title">組織架構</h2>
          <p className="dept-duty">點選部門或 Agent 節點可查看該部門的工作流程。</p>
          <div className="org-chart">
            <div className="pyramid">
              <div className="org-node org-node-root">初禾烘焙</div>
              <div className="org-link" />
              {renderDeptUnit(leadDepartment.name)}
              <div className="org-link" />
              <div className="pyramid-row">
                {subDepartments.map((dept) => (
                  <div className="pyramid-cell" key={dept.name}>
                    {renderDeptUnit(dept.name)}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )
    }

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
          <p className="dept-duty">點選 Agent 卡片可查看該部門工作流程中的對應節點。</p>
          <div className="agent-grid">
            {agents.map((agent) => (
              <div
                className="agent-card agent-card-link"
                key={agent.no}
                role="button"
                tabIndex={0}
                onClick={() => onGoToWorkflow?.(AGENT_TEAM_DEPT, `Agent：${agent.name}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onGoToWorkflow?.(AGENT_TEAM_DEPT, `Agent：${agent.name}`)
                  }
                }}
              >
                <div className="agent-head">
                  <span className="agent-no">{agent.no}</span>
                  <h4 className="agent-name">{agent.name}</h4>
                </div>
                <span className="tag">{agent.type}</span>
                <span className="tag tag-governance">受 AI Governance 管理</span>
                <p className="agent-meta">{AGENT_TEAM_DEPT}</p>
                <p className="agent-duty">{agent.duty}</p>
                <div className="agent-owner">
                  <span className="agent-owner-label">建議的負責人</span>
                  <span className="agent-owner-blank" />
                </div>
              </div>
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
  const [workflowFocus, setWorkflowFocus] = useState(null)
  const contentRef = useRef(null)

  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = 0
    }
  }, [activeView])

  const goToWorkflow = (dept, node) => {
    setWorkflowFocus({ dept, node: node ?? null })
    setActiveView('workflow')
  }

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
              {item.key === 'workflow' ? (
                <WorkflowView focus={workflowFocus} />
              ) : item.key === 'knowledge' ? (
                <KnowledgeHub />
              ) : item.key === 'review' ? (
                <ReviewCenter />
              ) : item.key === 'permissions' ? (
                <GovernanceCenter />
              ) : item.key === 'automation' ? (
                <ComplaintAutomation />
              ) : item.key === 'brand' ? (
                <BrandCenter />
              ) : (
                renderPageContent(item.key, { onGoToWorkflow: goToWorkflow })
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}

export default App
