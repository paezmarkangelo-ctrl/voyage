/**
 * Lists every model this GEMINI_API_KEY can call, with the actions each
 * supports. Useful whenever GEMINI_MODEL starts failing with a 404 — Google
 * retires model names over time (the error message itself names a
 * replacement), and this shows what is actually available right now rather
 * than guessing from documentation that may already be stale.
 *
 *   node scripts/list-gemini-models.mjs
 */
import fs from 'node:fs'

for (const line of fs.readFileSync('.env.local', 'utf8').split('\n')) {
  const trimmed = line.trim()
  if (!trimmed || trimmed.startsWith('#')) continue
  const eq = trimmed.indexOf('=')
  if (eq === -1) continue
  process.env[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim()
}

const { GoogleGenAI } = await import('@google/genai')
const client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
const pager = await client.models.list()

for await (const model of pager) {
  console.log(model.name, '|', model.supportedActions ? model.supportedActions.join(',') : '')
}
