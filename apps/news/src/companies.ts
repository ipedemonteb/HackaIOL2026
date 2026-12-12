import { normalizeSearch } from './lib/text.ts'

export interface Company {
  ticker: string
  name: string
  aliases: string[]
  cuit?: string
  bymaSymbol?: string
}

// Semilla para probar el circuito. Sumar acá las empresas que va a cubrir la demo.
export const companies: Company[] = [
  { ticker: 'NVDA', name: 'NVIDIA CORP', aliases: ['nvidia'] },
  { ticker: 'YPF', name: 'YPF SOCIEDAD ANONIMA', aliases: ['ypf'], cuit: '30546689979', bymaSymbol: 'YPFD' },
  { ticker: 'GGAL', name: 'GRUPO FINANCIERO GALICIA', aliases: ['galicia', 'grupo financiero galicia'], cuit: '30704962807', bymaSymbol: 'GGAL' },
  { ticker: 'PAM', name: 'PAMPA ENERGIA', aliases: ['pampa energia', 'pampa energía'], cuit: '30526552659', bymaSymbol: 'PAMP' },
  { ticker: 'TGS', name: 'TRANSPORTADORA DE GAS DEL SUR', aliases: ['transportadora de gas del sur', 'tgs'], cuit: '30657862068', bymaSymbol: 'TGSU2' },
  { ticker: 'BMA', name: 'BANCO MACRO', aliases: ['banco macro'], cuit: '30500010084', bymaSymbol: 'BMA' },
  { ticker: 'SUPV', name: 'GRUPO SUPERVIELLE', aliases: ['supervielle'], cuit: '30617442937', bymaSymbol: 'SUPV' },
  { ticker: 'BBAR', name: 'BANCO BBVA ARGENTINA', aliases: ['bbva argentina', 'banco bbva'], cuit: '30500003193', bymaSymbol: 'BBAR' },
  { ticker: 'CRESY', name: 'CRESUD', aliases: ['cresud'], cuit: '30509300700', bymaSymbol: 'CRES' },
  { ticker: 'LOMA', name: 'LOMA NEGRA', aliases: ['loma negra'], cuit: '30500530851', bymaSymbol: 'LOMA' },
]

export function matchTickers(...texts: string[]): string[] {
  const haystack = normalizeSearch(texts.join(' '))
  return companies
    .filter((company) => company.aliases.some((alias) => haystack.includes(normalizeSearch(alias))))
    .map((company) => company.ticker)
}
