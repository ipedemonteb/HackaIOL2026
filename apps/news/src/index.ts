import path from 'node:path'
import { parseArgs } from 'node:util'
import { appendRecords, ensureDataDirs, writeSample, writeStateEntry } from './lib/store.ts'
import { sources } from './sources/index.ts'
import type { NewsRecord, SourceGroup, SourceId } from './types.ts'

const GROUPS: SourceGroup[] = ['media', 'research', 'official']

interface CliValues {
  source?: string[]
  group?: string[]
  'only-one'?: boolean
  list?: boolean
  help?: boolean
}

function usage(): void {
  console.log(`Uso: pnpm --filter news fetch-news -- [opciones]

Opciones:
  --source=<id>       Fuente puntual. Se puede repetir.
  --group=<grupo>     media | research | official. Se puede repetir.
  --only-one          Trae un registro por fuente, lo imprime y lo guarda en data/samples/.
  --list              Lista fuentes y grupos.
  -h, --help          Muestra esta ayuda.

Ejemplos:
  pnpm --filter news fetch-news -- --source=ambito --only-one
  pnpm --filter news fetch-news -- --group=media
  pnpm --filter news fetch-news -- --source=cnv --source=sec`)
}

function printRecord(record: NewsRecord): void {
  const preview = {
    ...record,
    text: record.text.length > 1200 ? `${record.text.slice(0, 1200)}…` : record.text,
  }
  console.log(JSON.stringify(preview, null, 2))
}

async function main(): Promise<void> {
  const rawArgs = process.argv.slice(2)
  const args = rawArgs[0] === '--' ? rawArgs.slice(1) : rawArgs
  const { values } = parseArgs({
    args,
    options: {
      source: { type: 'string', multiple: true },
      group: { type: 'string', multiple: true },
      'only-one': { type: 'boolean', default: false },
      list: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  }) as { values: CliValues }

  if (values.help) {
    usage()
    return
  }

  if (values.list) {
    console.log('Fuentes:')
    for (const source of sources) {
      console.log(`  ${source.id.padEnd(12)} ${source.group.padEnd(9)} ${source.label}`)
    }
    console.log(`\nGrupos: ${GROUPS.join(', ')}`)
    return
  }

  const selectedSources = (values.source ?? []) as SourceId[]
  const selectedGroups = (values.group ?? []) as SourceGroup[]

  const unknownSources = selectedSources.filter((id) => !sources.some((source) => source.id === id))
  const unknownGroups = selectedGroups.filter((group) => !GROUPS.includes(group))
  if (unknownSources.length > 0 || unknownGroups.length > 0) {
    if (unknownSources.length > 0) console.error(`Fuente desconocida: ${unknownSources.join(', ')}`)
    if (unknownGroups.length > 0) console.error(`Grupo desconocido: ${unknownGroups.join(', ')}`)
    usage()
    process.exitCode = 1
    return
  }

  const selected = sources.filter(
    (source) =>
      (selectedSources.length === 0 || selectedSources.includes(source.id)) &&
      (selectedGroups.length === 0 || selectedGroups.includes(source.group)),
  )

  if (selected.length === 0) {
    console.error('No hay fuentes seleccionadas.')
    process.exitCode = 1
    return
  }

  await ensureDataDirs()
  let errors = 0

  for (const source of selected) {
    const lastRun = new Date().toISOString()
    process.stdout.write(`\n[${source.id}] ${source.label}\n`)

    try {
      const records = await source.fetch({ onlyOne: values['only-one'] === true })

      if (values['only-one']) {
        if (records.length === 0) {
          console.log('  sin resultados')
        } else {
          const sample = records[0]
          const file = await writeSample(source.id, [sample])
          printRecord(sample)
          console.log(`  guardado en ${path.relative(process.cwd(), file)}`)
        }
        await writeStateEntry(source.id, {
          lastRun,
          ok: true,
          fetched: records.length,
          added: 0,
        })
      } else {
        const { added, skipped } = await appendRecords(source.id, records)
        console.log(`  ${records.length} leídos, ${added} nuevos, ${skipped} ya estaban`)
        await writeStateEntry(source.id, {
          lastRun,
          ok: true,
          fetched: records.length,
          added,
        })
      }
    } catch (error) {
      errors += 1
      const message = error instanceof Error ? error.message : String(error)
      console.error(`  error: ${message}`)
      await writeStateEntry(source.id, {
        lastRun,
        ok: false,
        fetched: 0,
        added: 0,
        error: message,
      })
    }
  }

  console.log(`\nListo: ${selected.length - errors}/${selected.length} fuentes sin error.`)
  if (errors === selected.length) process.exitCode = 1
}

await main()
