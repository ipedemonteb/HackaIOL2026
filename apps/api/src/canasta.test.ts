import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Rechazo, verificarCita } from './canasta.ts'
import type { Fragmento } from './evidencia.ts'

const fragmento: Fragmento = {
  id: 'x',
  tickers: ['AAA'],
  tipo: 'documento',
  fuente: '10-K',
  seccion: 'negocio',
  fecha: '2026-01-01',
  link: 'https://example.com',
  titulo: 'AAA 10-K',
  texto: 'The company’s demand for electricity\nis increasing because of new data centers.',
}
const cita = "The company's demand for electricity is increasing"

test('acepta una cita literal, ignorando espacios y comillas tipográficas', () => {
  verificarCita(fragmento, 'AAA', cita)
})

test('acepta la cita si el PDF trae palabras partidas', () => {
  verificarCita({ ...fragmento, texto: 'The company’s dem and for electricity is increas ing in 202 6.' }, 'AAA', "The company's demand for electricity is increasing in 2026")
})

const rechaza = (nombre: string, f: Fragmento | undefined, ticker: string, texto: string, motivo: RegExp) =>
  test(`rechaza ${nombre}`, () => {
    assert.throws(() => verificarCita(f, ticker, texto), (e) => e instanceof Rechazo && motivo.test(e.message))
  })

rechaza('un fragmento que no existe', undefined, 'AAA', cita, /no existe/)
rechaza('una cita de un medio', { ...fragmento, tipo: 'medio' }, 'AAA', cita, /medio/)
rechaza('una cita de una ficha nuestra', { ...fragmento, tipo: 'ficha' }, 'AAA', cita, /ficha/)
rechaza('un ticker que no corresponde', fragmento, 'BBB', cita, /no es de BBB/)
rechaza('una cita muy corta', fragmento, 'AAA', 'demand for electricity', /corta/)
rechaza('una cita inventada', fragmento, 'AAA', cita.replace('increasing', 'decreasing'), /no aparece/)
