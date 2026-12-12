import { appendFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { NewsRecord, SourceId } from '../types.ts'

const APP_DIR = fileURLToPath(new URL('../..', import.meta.url))
export const DATA_DIR = path.join(APP_DIR, 'data')
const SAMPLES_DIR = path.join(DATA_DIR, 'samples')
const RAW_DIR = path.join(DATA_DIR, 'raw')
const STATE_FILE = path.join(DATA_DIR, 'state.json')

export interface SourceState {
  lastRun: string
  ok: boolean
  fetched: number
  added: number
  error?: string
}

export interface State {
  lastRun?: string
  sources?: Partial<Record<SourceId, SourceState>>
}

export async function ensureDataDirs(): Promise<void> {
  await Promise.all([
    mkdir(DATA_DIR, { recursive: true }),
    mkdir(SAMPLES_DIR, { recursive: true }),
    mkdir(RAW_DIR, { recursive: true }),
  ])
}

function sourceFile(source: SourceId): string {
  return path.join(DATA_DIR, `${source}.jsonl`)
}

async function readLines(file: string): Promise<string[]> {
  try {
    const content = await readFile(file, 'utf8')
    return content.split('\n').filter(Boolean)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
}

async function knownKeys(source: SourceId): Promise<Set<string>> {
  const keys = new Set<string>()
  for (const line of await readLines(sourceFile(source))) {
    try {
      const record = JSON.parse(line) as NewsRecord
      if (record.url) keys.add(`u:${record.url}`)
      if (record.externalId) keys.add(`e:${record.externalId}`)
    } catch {
      // Ignorar una línea rota y seguir con el resto.
    }
  }
  return keys
}

export async function knownExternalIds(source: SourceId): Promise<Set<string>> {
  const ids = new Set<string>()
  for (const line of await readLines(sourceFile(source))) {
    try {
      const record = JSON.parse(line) as NewsRecord
      if (record.externalId) ids.add(record.externalId)
    } catch {
      // Ignorar una línea rota y seguir con el resto.
    }
  }
  return ids
}

export async function appendRecords(
  source: SourceId,
  records: NewsRecord[],
): Promise<{ added: number; skipped: number }> {
  await ensureDataDirs()
  const seen = await knownKeys(source)
  const lines: string[] = []
  let skipped = 0

  for (const record of records) {
    const urlKey = record.url ? `u:${record.url}` : ''
    const externalKey = record.externalId ? `e:${record.externalId}` : ''
    if (!record.url || (urlKey && seen.has(urlKey)) || (externalKey && seen.has(externalKey))) {
      skipped += 1
      continue
    }
    if (urlKey) seen.add(urlKey)
    if (externalKey) seen.add(externalKey)
    lines.push(JSON.stringify(record))
  }

  if (lines.length > 0) {
    await appendFile(sourceFile(source), `${lines.join('\n')}\n`, 'utf8')
  }

  return { added: lines.length, skipped }
}

export async function writeSample(source: SourceId, records: NewsRecord[]): Promise<string> {
  await ensureDataDirs()
  const file = path.join(SAMPLES_DIR, `${source}.json`)
  await writeFile(file, `${JSON.stringify(records, null, 2)}\n`, 'utf8')
  return file
}

export function rawPathFor(source: SourceId, id: string, extension: string): string {
  const safeId = id.replace(/[^a-z0-9_-]/gi, '_')
  return path.join(RAW_DIR, source, `${safeId}.${extension}`)
}

export async function saveRaw(
  source: SourceId,
  id: string,
  extension: string,
  data: string | Uint8Array,
): Promise<string> {
  const file = rawPathFor(source, id, extension)
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, data)
  return path.relative(APP_DIR, file)
}

export async function readState(): Promise<State> {
  try {
    return JSON.parse(await readFile(STATE_FILE, 'utf8')) as State
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}
    throw error
  }
}

export async function writeStateEntry(source: SourceId, entry: SourceState): Promise<void> {
  await ensureDataDirs()
  const state = await readState()
  state.lastRun = entry.lastRun
  state.sources = { ...state.sources, [source]: entry }
  const temporary = `${STATE_FILE}.tmp`
  await writeFile(temporary, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
  await rename(temporary, STATE_FILE)
}
