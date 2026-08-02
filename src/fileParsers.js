import mammoth from 'mammoth'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker

export const MAX_FILE_BYTES = 10 * 1024 * 1024

export const SUPPORTED_EXTENSIONS = ['pdf', 'docx', 'json', 'csv', 'txt', 'md']

export const FILE_ACCEPT = '.pdf,.docx,.json,.csv,.txt,.md'

const UNKNOWN = '【請填入】'

export function extensionOf(fileName) {
  const parts = String(fileName).split('.')
  return parts.length > 1 ? parts.pop().toLowerCase() : ''
}

/** Format/size checks that must pass before we try to read anything. */
export function validateFile(file) {
  const ext = extensionOf(file.name)

  if (ext === 'doc') {
    return { ok: false, error: '不支援舊版 Word .doc，請另存為 .docx 後再匯入。' }
  }
  if (ext === 'xlsx' || ext === 'xls') {
    return { ok: false, error: '第一版不支援 Excel 檔案，請改用 CSV 匯出後匯入。' }
  }
  if (!SUPPORTED_EXTENSIONS.includes(ext)) {
    return {
      ok: false,
      error: `不支援的檔案格式「.${ext || '未知'}」。目前支援：PDF、DOCX、JSON、CSV、TXT、Markdown。`,
    }
  }
  if (file.size === 0) {
    return { ok: false, error: '這是一個空白檔案，沒有可匯入的內容。' }
  }
  if (file.size > MAX_FILE_BYTES) {
    return { ok: false, error: '檔案超過 10 MB，無法匯入。' }
  }
  return { ok: true, ext }
}

function readAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('檔案讀取失敗，請確認檔案未損毀。'))
    reader.readAsText(file)
  })
}

function readAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('檔案讀取失敗，請確認檔案未損毀。'))
    reader.readAsArrayBuffer(file)
  })
}

async function extractPdfText(file) {
  const buffer = await readAsArrayBuffer(file)
  let doc
  try {
    doc = await pdfjsLib.getDocument({ data: buffer }).promise
  } catch {
    throw new Error('PDF 解析失敗，請確認檔案未加密或損毀。')
  }
  const pages = []
  for (let i = 1; i <= doc.numPages; i += 1) {
    const page = await doc.getPage(i)
    const textContent = await page.getTextContent()
    pages.push(textContent.items.map((item) => item.str).join(' '))
  }
  const text = pages.join('\n\n').trim()
  if (!text) {
    throw new Error('此 PDF 無法讀取文字，第一版不支援掃描文件 OCR。')
  }
  return text
}

async function extractDocxText(file) {
  const buffer = await readAsArrayBuffer(file)
  try {
    const result = await mammoth.extractRawText({ arrayBuffer: buffer })
    const text = String(result.value || '').trim()
    if (!text) throw new Error('empty')
    return text
  } catch {
    throw new Error('Word 檔解析失敗，或檔案內沒有可擷取的文字。')
  }
}

// ---------- splitting rules for unstructured text ----------

const MAX_CHUNK_CHARS = 1200

function pushChunk(chunks, heading, body) {
  const content = body.join('\n').trim()
  if (!content) return
  if (content.length <= MAX_CHUNK_CHARS) {
    chunks.push({ heading, content })
    return
  }
  // over-long section: split on blank lines, then hard-cut as a last resort
  const paragraphs = content.split(/\n\s*\n/)
  let buffer = []
  let size = 0
  paragraphs.forEach((p) => {
    if (size + p.length > MAX_CHUNK_CHARS && buffer.length > 0) {
      chunks.push({ heading, content: buffer.join('\n\n') })
      buffer = []
      size = 0
    }
    if (p.length > MAX_CHUNK_CHARS) {
      for (let i = 0; i < p.length; i += MAX_CHUNK_CHARS) {
        chunks.push({ heading, content: p.slice(i, i + MAX_CHUNK_CHARS) })
      }
      return
    }
    buffer.push(p)
    size += p.length
  })
  if (buffer.length > 0) chunks.push({ heading, content: buffer.join('\n\n') })
}

/**
 * Rule-based splitting only — headings, then Q&A lines, then blank-line blocks.
 * This deliberately does NOT try to understand the document; every card it
 * produces is a Draft for a human to correct.
 */
export function splitTextIntoChunks(text) {
  const lines = text.split(/\r?\n/)
  const chunks = []
  let heading = ''
  let body = []
  let sawHeading = false

  const isMarkdownHeading = (line) => /^#{1,6}\s+/.test(line)
  const isNumberedHeading = (line) => /^(第[一二三四五六七八九十]+[章節條]|[一二三四五六七八九十]+、|\d+[.)、]\s*)\S/.test(line.trim())
  const isQuestion = (line) => /^(Q[:：.]|問[:：]|\?)/i.test(line.trim())

  lines.forEach((rawLine) => {
    const line = rawLine.replace(/\s+$/, '')
    if (isMarkdownHeading(line) || isNumberedHeading(line) || isQuestion(line)) {
      pushChunk(chunks, heading, body)
      heading = line.replace(/^#{1,6}\s+/, '').trim()
      body = []
      sawHeading = true
      return
    }
    body.push(line)
  })
  pushChunk(chunks, heading, body)

  // No headings anywhere: fall back to blank-line blocks before giving up.
  if (!sawHeading) {
    const blocks = text
      .split(/\n\s*\n/)
      .map((b) => b.trim())
      .filter(Boolean)
    if (blocks.length > 1) {
      const blockChunks = []
      blocks.forEach((b) => pushChunk(blockChunks, '', [b]))
      return { chunks: blockChunks, sawHeading }
    }
  }

  if (chunks.length === 0) {
    const trimmed = text.trim()
    if (trimmed) chunks.push({ heading: '', content: trimmed })
  }

  return { chunks, sawHeading }
}

function chunkToCandidate(chunk, index) {
  const title = chunk.heading?.trim() || `待整理知識 ${String(index + 1).padStart(2, '0')}`
  return {
    title,
    category: 'Uncategorized',
    tags: [],
    summary: chunk.content.slice(0, 60).replace(/\n/g, ' '),
    content: chunk.content,
    owner: UNKNOWN,
    appliesTo: [],
    visibility: 'Internal',
    priority: 'Medium',
    confidence: 'Low',
    validFrom: new Date().toISOString().slice(0, 10),
    validUntil: '',
    reviewer: '',
    relatedCards: [],
    sourceExcerpt: chunk.content.slice(0, 200),
  }
}

// ---------- structured formats ----------

const FIELD_ALIASES = {
  id: 'id',
  title: 'title',
  category: 'category',
  tags: 'tags',
  summary: 'summary',
  content: 'content',
  owner: 'owner',
  status: 'status',
  priority: 'priority',
  confidence: 'confidence',
}

function normalizeRecord(raw, index) {
  const out = {}
  Object.entries(raw).forEach(([key, value]) => {
    const mapped = FIELD_ALIASES[String(key).trim().toLowerCase()]
    if (mapped) out[mapped] = value
  })

  const tags = Array.isArray(out.tags)
    ? out.tags
    : String(out.tags || '')
        .split(/[,、|]/)
        .map((t) => t.trim())
        .filter(Boolean)

  return {
    id: out.id ? String(out.id).trim() : '',
    title: out.title ? String(out.title).trim() : `待整理知識 ${String(index + 1).padStart(2, '0')}`,
    category: out.category ? String(out.category).trim() : 'Uncategorized',
    tags,
    summary: out.summary ? String(out.summary).trim() : UNKNOWN,
    content: out.content ? String(out.content).trim() : UNKNOWN,
    owner: out.owner ? String(out.owner).trim() : UNKNOWN,
    appliesTo: [],
    visibility: 'Internal',
    priority: out.priority ? String(out.priority).trim() : 'Medium',
    confidence: out.confidence ? String(out.confidence).trim() : 'Low',
    validFrom: new Date().toISOString().slice(0, 10),
    validUntil: '',
    reviewer: '',
    relatedCards: [],
    sourceExcerpt: JSON.stringify(raw).slice(0, 200),
  }
}

function parseCsv(text) {
  const rows = []
  let field = ''
  let row = []
  let inQuotes = false

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
      continue
    }
    if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (ch !== '\r') {
      field += ch
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }

  const nonEmpty = rows.filter((r) => r.some((c) => String(c).trim() !== ''))
  if (nonEmpty.length === 0) throw new Error('CSV 檔案沒有任何資料列。')

  const header = nonEmpty[0].map((h) => String(h).trim())
  const known = header.filter((h) => FIELD_ALIASES[h.toLowerCase()])
  if (known.length === 0) {
    throw new Error(
      'CSV 第一列找不到可辨識的欄位名稱。至少需要 title 或 content 欄位（可用欄位：id、title、category、tags、summary、content、owner、status、priority、confidence）。'
    )
  }

  return nonEmpty.slice(1).map((cells, index) => {
    const raw = {}
    header.forEach((h, i) => {
      raw[h] = cells[i] ?? ''
    })
    return normalizeRecord(raw, index)
  })
}

function parseJson(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch (e) {
    throw new Error(`JSON 格式錯誤，無法解析：${e.message}`)
  }

  let records
  if (Array.isArray(data)) records = data
  else if (Array.isArray(data?.knowledgeCards)) records = data.knowledgeCards
  else if (data && typeof data === 'object') records = [data]
  else throw new Error('JSON 內容不是物件或陣列，無法建立知識卡片。')

  if (records.length === 0) throw new Error('JSON 檔案裡沒有任何知識資料。')
  return records.map((r, i) => normalizeRecord(r || {}, i))
}

// ---------- entry point ----------

/**
 * Returns { extractedText, candidates } or throws an Error with a
 * message that is safe to show directly to a non-engineer.
 */
export async function parseFile(file) {
  const check = validateFile(file)
  if (!check.ok) throw new Error(check.error)
  const { ext } = check

  if (ext === 'json') {
    const text = await readAsText(file)
    return { extractedText: text, candidates: parseJson(text), structured: true }
  }

  if (ext === 'csv') {
    const text = await readAsText(file)
    return { extractedText: text, candidates: parseCsv(text), structured: true }
  }

  let text
  if (ext === 'pdf') text = await extractPdfText(file)
  else if (ext === 'docx') text = await extractDocxText(file)
  else text = await readAsText(file)

  text = text.trim()
  if (!text) throw new Error('這個檔案沒有可擷取的文字內容。')

  const { chunks } = splitTextIntoChunks(text)
  return {
    extractedText: text,
    candidates: chunks.map(chunkToCandidate),
    structured: false,
  }
}
