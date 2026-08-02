import { getSql, isLocalDatabase } from './_db.js'

/**
 * Knowledge Hub persistence endpoint.
 *
 * This runs as a Vercel serverless function so DATABASE_URL stays on the
 * server. The browser must never hold the Postgres credential — anything
 * bundled into the Vite build is readable by every visitor.
 *
 *   GET  /api/knowledge  -> { cards, versions, imports, reviews }
 *   PUT  /api/knowledge  <- { cards, versions, imports, reviews }
 *
 * PUT replaces the whole dataset inside one transaction. That keeps the
 * client simple (it already works on whole-state snapshots) and makes
 * deletes correct, at the cost of last-write-wins if two people save at the
 * same moment — acceptable for a single-shop internal tool, and noted in
 * the UI rather than hidden.
 */

const emptyState = { cards: [], versions: [], imports: [], reviews: [] }

// '' is how the client represents "no timestamp"; Postgres needs NULL.
const ts = (v) => (v ? v : null)
const json = (v) => JSON.stringify(Array.isArray(v) ? v : [])

function rowToCard(r) {
  return {
    id: r.id,
    publishedVersionId: r.published_version_id,
    draftVersionId: r.draft_version_id,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : '',
    createdBy: r.created_by || '',
    archived: Boolean(r.archived),
  }
}

function rowToVersion(r) {
  return {
    id: r.id,
    cardId: r.card_id,
    version: r.version,
    requestType: r.request_type,
    title: r.title,
    category: r.category,
    tags: r.tags || [],
    summary: r.summary,
    content: r.content,
    owner: r.owner,
    appliesTo: r.applies_to || [],
    visibility: r.visibility,
    priority: r.priority,
    confidence: r.confidence,
    validFrom: r.valid_from,
    validUntil: r.valid_until,
    reviewer: r.reviewer,
    relatedCards: r.related_cards || [],
    sourceType: r.source_type,
    sourceFileName: r.source_file_name,
    sourceImportId: r.source_import_id,
    sourceExcerpt: r.source_excerpt,
    changeReason: r.change_reason,
    status: r.status,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : '',
    createdBy: r.created_by || '',
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : '',
    reviewedBy: r.reviewed_by || '',
    reviewComment: r.review_comment || '',
    previousVersion: r.previous_version || '',
  }
}

function rowToImport(r) {
  return {
    id: r.id,
    fileName: r.file_name,
    fileType: r.file_type,
    fileSize: Number(r.file_size) || 0,
    importedAt: r.imported_at ? new Date(r.imported_at).toISOString() : '',
    importedBy: r.imported_by || '',
    status: r.status,
    extractedText: r.extracted_text || '',
    createdCardIds: r.created_card_ids || [],
    errorMessage: r.error_message || '',
  }
}

function rowToReview(r) {
  return {
    id: r.id,
    versionId: r.version_id,
    cardId: r.card_id,
    action: r.action,
    comment: r.comment || '',
    reviewedBy: r.reviewed_by || '',
    reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : '',
  }
}

export default async function handler(req, res) {
  const sql = getSql()
  if (!sql) {
    res.status(503).json({
      error: '尚未設定資料庫連線（DATABASE_URL）。請在 Vercel 專案的環境變數中設定後重新部署。',
    })
    return
  }

  try {
    if (req.method === 'GET') {
      const [cards, versions, imports, reviews] = await Promise.all([
        sql`select * from knowledge_cards`,
        sql`select * from knowledge_versions`,
        sql`select * from knowledge_imports`,
        sql`select * from knowledge_reviews`,
      ])
      res.status(200).json({
        cards: cards.map(rowToCard),
        versions: versions.map(rowToVersion),
        imports: imports.map(rowToImport),
        reviews: reviews.map(rowToReview),
        database: isLocalDatabase() ? 'local' : 'neon',
      })
      return
    }

    if (req.method === 'PUT') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body
      const { cards, versions, imports, reviews } = { ...emptyState, ...(body || {}) }

      if (!Array.isArray(cards) || !Array.isArray(versions)) {
        res.status(400).json({ error: '資料格式不正確，缺少 cards 或 versions。' })
        return
      }

      const statements = [
        // children first so the versions FK never blocks the card delete
        sql`delete from knowledge_reviews`,
        sql`delete from knowledge_imports`,
        sql`delete from knowledge_versions`,
        sql`delete from knowledge_cards`,
      ]

      cards.forEach((c) => {
        statements.push(sql`
          insert into knowledge_cards (id, published_version_id, draft_version_id, created_at, created_by, archived)
          values (${c.id}, ${c.publishedVersionId || null}, ${c.draftVersionId || null},
                  -- an explicit NULL would override the column DEFAULT and trip NOT NULL
                  coalesce(${ts(c.createdAt)}::timestamptz, now()),
                  ${c.createdBy || ''}, ${Boolean(c.archived)})
        `)
      })

      versions.forEach((v) => {
        statements.push(sql`
          insert into knowledge_versions (
            id, card_id, version, request_type, title, category, tags, summary, content,
            owner, applies_to, visibility, priority, confidence, valid_from, valid_until,
            reviewer, related_cards, source_type, source_file_name, source_import_id,
            source_excerpt, change_reason, status, created_at, created_by,
            reviewed_at, reviewed_by, review_comment, previous_version
          ) values (
            ${v.id}, ${v.cardId}, ${v.version}, ${v.requestType || 'create'},
            ${v.title || ''}, ${v.category || ''}, ${json(v.tags)}::jsonb,
            ${v.summary || ''}, ${v.content || ''}, ${v.owner || ''},
            ${json(v.appliesTo)}::jsonb, ${v.visibility || 'Internal'},
            ${v.priority || 'Medium'}, ${v.confidence || 'Medium'},
            ${v.validFrom || ''}, ${v.validUntil || ''}, ${v.reviewer || ''},
            ${json(v.relatedCards)}::jsonb, ${v.sourceType || 'manual'},
            ${v.sourceFileName || ''}, ${v.sourceImportId || ''}, ${v.sourceExcerpt || ''},
            ${v.changeReason || ''}, ${v.status || 'Draft'}, ${ts(v.createdAt)},
            ${v.createdBy || ''}, ${ts(v.reviewedAt)}, ${v.reviewedBy || ''},
            ${v.reviewComment || ''}, ${v.previousVersion || ''}
          )
        `)
      })

      imports.forEach((r) => {
        statements.push(sql`
          insert into knowledge_imports (
            id, file_name, file_type, file_size, imported_at, imported_by,
            status, extracted_text, created_card_ids, error_message
          ) values (
            ${r.id}, ${r.fileName || ''}, ${r.fileType || ''}, ${r.fileSize || 0},
            ${ts(r.importedAt)}, ${r.importedBy || ''}, ${r.status || 'Parsed'},
            ${r.extractedText || ''}, ${json(r.createdCardIds)}::jsonb, ${r.errorMessage || ''}
          )
        `)
      })

      reviews.forEach((r) => {
        statements.push(sql`
          insert into knowledge_reviews (id, version_id, card_id, action, comment, reviewed_by, reviewed_at)
          values (${r.id}, ${r.versionId}, ${r.cardId}, ${r.action},
                  ${r.comment || ''}, ${r.reviewedBy || ''}, ${ts(r.reviewedAt)})
        `)
      })

      await sql.transaction(statements)
      res.status(200).json({
        ok: true,
        database: isLocalDatabase() ? 'local' : 'neon',
        counts: {
          cards: cards.length, versions: versions.length,
          imports: imports.length, reviews: reviews.length,
        },
      })
      return
    }

    res.setHeader('Allow', 'GET, PUT')
    res.status(405).json({ error: '不支援的請求方法。' })
  } catch (e) {
    const message = String(e?.message || e)
    const missingTable = /relation .* does not exist/i.test(message)
    res.status(500).json({
      error: missingTable
        ? '資料表尚未建立。請先在 Neon SQL Editor 執行 db/schema.sql。'
        : `資料庫錯誤：${message}`,
    })
  }
}
