import type { Source } from '../types.ts'
import { ambito } from './ambito.ts'
import { byma } from './byma.ts'
import { bymaNotices } from './byma-notices.ts'
import { cnbc } from './cnbc.ts'
import { cnv } from './cnv.ts'
import { iol } from './iol.ts'
import { lanacion } from './lanacion.ts'
import { ppi } from './ppi.ts'
import { sec } from './sec.ts'

export const sources: Source[] = [ambito, lanacion, cnbc, bymaNotices, iol, ppi, cnv, byma, sec]
