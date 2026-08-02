/**
 * 品牌識別與視覺設計系統 — single source of truth for the 品牌 page and its
 * JSON export. Only documents facts already established elsewhere in the
 * app (company info on 公司首頁, colors/spacing/radius actually used in
 * App.css) — nothing here is invented brand copy.
 */

export const BRAND_IDENTITY = {
  name: '初禾烘焙',
  tagline: '社區手作烘焙，用心做每一份日常',
  industry: '社區手作烘焙',
  founded: '1999 年',
  scale: '5 人以下',
  mainBusiness: '手作烘焙產品製作與販售',
  owner: '林初禾',
  operatingPrinciple: 'AI 起草．人審核．人發送',
}

// ---------- 視覺設計 tokens（取自目前網站實際使用的樣式，不是新設計）----------

export const COLOR_TOKENS = {
  neutral: [
    { name: 'text', value: '#333333', usage: '內文文字' },
    { name: 'text-light', value: '#999999', usage: '次要文字、說明文字' },
    { name: 'background', value: '#ffffff', usage: '卡片與內容區背景' },
    { name: 'border', value: '#dddddd', usage: '一般邊框' },
    { name: 'app-background', value: '#f4f3ee', usage: '主要工作區底色' },
    { name: 'panel-background', value: '#faf9f6', usage: '面板與試算區背景' },
  ],
  sidebar: [
    { name: 'sidebar-background', value: '#1f3329', usage: '側邊欄底色（深綠）' },
    { name: 'sidebar-text', value: '#e9ede9', usage: '側邊欄文字' },
  ],
  brandAccent: {
    green: { base: '#4f9d72', dark: '#2f6b48', tint: '#eef6f1', usage: '正向／已發布／核准／通過' },
    orange: { base: '#c96f00', dark: '#8a4b00', tint: '#fdf5ec', usage: '待處理／警示／抽查' },
    red: { base: '#b3453a', dark: '#7a2418', tint: '#fbeceb', usage: '拒絕／退回／高風險' },
    blue: { base: '#006cb7', dark: '#00518c', usage: 'Agent 節點／治理／資訊性標記' },
  },
  riskScale: [
    { level: 0, label: '中性', color: '#999999' },
    { level: 1, label: '低風險', color: '#2f6b48' },
    { level: 2, label: '抽查', color: '#8a4b00' },
    { level: 3, label: '高風險', color: '#b3453a' },
    { level: 4, label: '最高風險', color: '#7a2418' },
  ],
}

export const TYPOGRAPHY = {
  fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif",
  baseSize: '16px',
  baseLineHeight: 1.6,
  scale: [
    { name: 'display', size: '28-30px', weight: 600, usage: '公司名稱、超大型數字統計' },
    { name: 'heading-lg', size: '18-20px', weight: 600, usage: '頁面標題、分頁標題' },
    { name: 'heading-md', size: '15-16px', weight: 600, usage: '卡片標題、子標題' },
    { name: 'body', size: '13-14px', weight: 400, usage: '一般內文、表格內容' },
    { name: 'caption', size: '11-12px', weight: 400, usage: 'badge、標籤、輔助說明' },
  ],
}

export const RADIUS_TOKENS = [
  { name: 'sm', value: '3px', usage: '小型 tag、badge' },
  { name: 'md', value: '4px', usage: '按鈕、次要元件' },
  { name: 'lg', value: '6px', usage: '卡片、面板、表單輸入框（主要圓角）' },
  { name: 'pill', value: '999px', usage: '分類 pill、狀態圓形標籤' },
]

export const SPACING_SCALE = [4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 32, 48]

export const COMPONENT_PATTERNS = [
  { name: 'Section', className: '.section / .section-title', desc: '頁面內容區塊與標題的基本容器。' },
  { name: 'Card', className: '.gv-card / .kh-card / .dept-card', desc: '白底、細邊框、中圓角的資訊卡片，用於角色、知識、部門等條列內容。' },
  { name: 'Tag / Badge', className: '.tag / .kh-badge / .gv-level / .gv-severity', desc: '小型狀態標記，顏色依語意（正向綠／警示橘／風險紅／資訊藍）。' },
  { name: 'Table', className: '.workflow-table', desc: '所有表格資料（權限矩陣、審核規則、Audit Log 等）共用的表格樣式。' },
  { name: 'Action Button', className: '.kh-action-button / .kh-action-approve', desc: '次要操作按鈕，核准類動作使用綠色強調樣式。' },
  { name: 'Pill Filter', className: '.kh-category-btn', desc: '分類／模組切換用的圓角膠囊按鈕。' },
  { name: 'Notice Banner', className: '.kh-rolebar / .gv-readonly-note / .kh-message', desc: '頁面頂部或行內的狀態提示列，用於資料儲存位置、唯讀提示與操作訊息。' },
]

export const SCHEMA_VERSION = '1.0'
