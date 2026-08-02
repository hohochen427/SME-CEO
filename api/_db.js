import { neon } from '@neondatabase/serverless'
import pg from 'pg'

/**
 * @neondatabase/serverless's neon() speaks Neon's HTTP query protocol — it
 * turns the connection string's hostname into an API endpoint
 * (https://<host>/sql) and only works against real Neon infrastructure.
 * Pointed at a plain local Postgres it fails with a URL-parsing error, not a
 * connection-refused error, which is easy to misread as "the DB is down."
 *
 * For local development we instead use the standard `pg` driver (a normal
 * TCP connection) and wrap it in the same tagged-template + .transaction()
 * shape that neon() exposes, so api/knowledge.js doesn't need to know which
 * one it's talking to.
 */

let cachedSql = null
let cachedUrl = null

function isNeonUrl(url) {
  return /neon\.tech|neon\.build/i.test(url)
}

function makePgSql(url) {
  const pool = new pg.Pool({ connectionString: url })

  function sql(strings, ...values) {
    let text = ''
    strings.forEach((s, i) => {
      text += s
      if (i < values.length) text += `$${i + 1}`
    })
    // Executed lazily: this object is both "the query" (for .transaction())
    // and a thenable (for a bare `await sql\`...\`` call), matching neon()'s
    // dual usage in api/knowledge.js.
    const run = () => pool.query(text, values).then((r) => r.rows)
    return { text, values, then: (...args) => run().then(...args) }
  }

  sql.transaction = async (queries) => {
    const client = await pool.connect()
    try {
      await client.query('begin')
      for (const q of queries) await client.query(q.text, q.values)
      await client.query('commit')
    } catch (e) {
      await client.query('rollback')
      throw e
    } finally {
      client.release()
    }
  }

  return sql
}

export function getSql() {
  const url = process.env.DATABASE_URL
  if (!url) return null
  if (cachedSql && cachedUrl === url) return cachedSql

  cachedSql = isNeonUrl(url) ? neon(url) : makePgSql(url)
  cachedUrl = url
  return cachedSql
}

export function isLocalDatabase() {
  const url = process.env.DATABASE_URL
  return Boolean(url) && !isNeonUrl(url)
}
