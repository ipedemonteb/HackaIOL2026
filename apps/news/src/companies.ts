import { normalizeSearch } from './lib/text.ts'

export interface Company {
  ticker: string
  name: string
  aliases: string[]
}

// Semilla para probar el circuito. Sumar acá las empresas que va a cubrir la demo.
export const companies: Company[] = [
  { ticker: 'NVDA', name: 'NVIDIA CORP', aliases: ['nvidia'] },
  { ticker: 'YPF', name: 'YPF SOCIEDAD ANONIMA', aliases: ['ypf'] },
  { ticker: 'GGAL', name: 'GRUPO FINANCIERO GALICIA', aliases: ['galicia', 'grupo financiero galicia'] },
  { ticker: 'PAM', name: 'PAMPA ENERGIA', aliases: ['pampa energia', 'pampa energía'] },
  { ticker: 'TGS', name: 'TRANSPORTADORA DE GAS DEL SUR', aliases: ['transportadora de gas del sur', 'tgs'] },
  { ticker: 'BMA', name: 'BANCO MACRO', aliases: ['banco macro'] },
  { ticker: 'SUPV', name: 'GRUPO SUPERVIELLE', aliases: ['supervielle'] },
  { ticker: 'BBAR', name: 'BANCO BBVA ARGENTINA', aliases: ['bbva argentina', 'banco bbva'] },
  { ticker: 'CRESY', name: 'CRESUD', aliases: ['cresud'] },
  { ticker: 'LOMA', name: 'LOMA NEGRA', aliases: ['loma negra'] },
]

export function matchTickers(...texts: string[]): string[] {
  const haystack = normalizeSearch(texts.join(' '))
  return companies
    .filter((company) => company.aliases.some((alias) => haystack.includes(normalizeSearch(alias))))
    .map((company) => company.ticker)
}
