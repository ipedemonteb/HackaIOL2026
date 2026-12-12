# Base vectorial: diseño y qué necesitamos del dataset

> Para quien arma el dataset: alcanza con las secciones 1 a 3. El resto explica qué hacemos después con los datos.

**Para qué sirve.** El usuario escribe una idea ("la IA va a necesitar muchísima energía") y la base devuelve los párrafos de documentos de emisores (empresas, Estado, fiduciarios) que hablan de eso. Esos párrafos se muestran como cita, y sin una cita real de un documento del emisor no se prepara la orden de compra. Por eso importan el **texto literal, la fecha y el link** de cada fuente.

## 1. Qué buscar

| Fuente | Tipo | Qué sirve | Qué no |
|---|---|---|---|
| Balance anual (10-K, 20-F; o estados contables y memoria en CNV) | `documento` | Negocio, riesgos y comentario de resultados de la gerencia | Tablas, notas contables, firmas, texto legal |
| Avisos (8-K, 6-K, hechos relevantes de CNV/BYMA) | `documento` | Cuerpo y comunicado de prensa anexo | Carátula y formularios |
| Prospecto o condiciones de emisión (bonos, letras, ONs, ETFs) | `documento` | Destino de los fondos, moneda, amortización, garantías, riesgos | Formularios y anexos legales |
| Noticias de medios | `medio` | Título y resumen corto | La nota completa: no la guardamos, aunque esté disponible |

- **Activos:** cualquiera que opere IOL: acciones, CEDEARs, bonos, ONs, letras, ETFs, fondos. **Empezar con 5 de tipos distintos** (ej. un CEDEAR, una acción argentina, un bono) y probar todo el recorrido antes de sumar el resto.
- **Período:** el último balance anual de cada empresa y, como sugerencia, 1 año de avisos.
- **Idioma:** el original, sin traducir. El modelo busca en español sobre textos en inglés.
- **Formato:** HTML o texto antes que PDF, porque separar secciones de un PDF es mucho más difícil.

**Dónde están las secciones útiles**

| Nuestra sección | 10-K | 20-F |
|---|---|---|
| `negocio` | Item 1 | Item 4 |
| `riesgos` | Item 1A | Item 3.D |
| `resultados` | Item 7 | Item 5 |

## 2. Cómo entregarlo
Un archivo JSONL: un documento por línea, con esta forma (acá en varias líneas para que se lea; el contenido es inventado):

```json
{
  "tickers": ["VST"],
  "tipo": "documento",
  "fuente": "10-K",
  "fecha": "2026-02-27",
  "link": "https://www.sec.gov/Archives/...",
  "titulo": "Vistra 10-K 2025",
  "secciones": [
    { "nombre": "negocio", "texto": "Primer párrafo...\n\nSegundo párrafo..." },
    { "nombre": "riesgos", "texto": "..." }
  ]
}
```

| Campo | Regla |
|---|---|
| `tickers` | Lista, con el `ticker` de la lista `instrumentos` (en empresas, el de EE.UU.). Una noticia puede nombrar varias empresas y un prospecto cubrir varios bonos: listarlos todos. Vacía si es del mercado en general |
| `tipo` | `documento` (lo publicó la empresa) o `medio` |
| `fuente` | `10-K`, `20-F`, `8-K`, `6-K`, `CNV`, `BYMA`, `prospecto` o el nombre del medio |
| `fecha` | De publicación, `AAAA-MM-DD`. No la de descarga ni la del cierre del ejercicio |
| `link` | Al documento original, no a un buscador. Es único: con él evitamos duplicados |
| `secciones[].nombre` | `negocio`, `riesgos`, `resultados`, `emision` (condiciones de un bono, ON o ETF), `aviso` o `noticia` |
| `secciones[].texto` | Literal, con los párrafos separados por una línea en blanco |

**Si separar las secciones lleva mucho tiempo**, pasar el HTML original con `tickers`, `tipo`, `fuente`, `fecha` y `link`. Lo separamos nosotros.

## 3. Errores que rompen el producto
- **Resumir, traducir o corregir el texto de un documento.** La cita deja de ser literal y la verificación pierde sentido.
- **Perder los saltos de párrafo.** Es por donde cortamos.
- **Documentos sin fecha o sin link.** No se pueden mostrar como prueba.
- **Asignar una noticia a la empresa equivocada.** Ante la duda, no asignarla.
- **Subir los datos al repo.** Es público. Pasarlos por otro lado.

Para los documentos de la SEC: la SEC exige identificarse con un contacto para descargar documentos. Sin eso responde 403. El contacto va en `.env`, nunca en el código.

## 4. Del dataset a la base

```
dataset → normalizar → elegir secciones → cortar → embeber → guardar
```

1. **Normalizar.** Un lector por fuente lleva todo al formato de la sección 2.
2. **Elegir secciones.** Se descarta lo que figura en "Qué no".
3. **Cortar.** Se juntan párrafos enteros hasta unas 200 palabras, sin mezclar secciones ni solapar. Un párrafo más largo se corta al final de una oración. Se descartan fragmentos de menos de 30 palabras, salvo las noticias, que van siempre en uno solo.
4. **Embeber.** Al modelo (EmbeddingGemma 2, ver `deploy.md`) le pasamos el fragmento con un encabezado que le da contexto. Lo que guardamos para citar es solo el texto literal:
   ```
   Se embebe:  title: Vistra | 10-K 2025 | negocio | text: Data centers are increasing...
   Se guarda:  Data centers are increasing...
   ```
5. **Guardar.** Una fila por fragmento en Postgres con `pgvector` (`apps/api/src/cargar.ts`). Volver a correr la carga no duplica. Las noticias van en la misma tabla, sin vector: se buscan por ticker y fecha.

**Los números no se embeben.** Para el modelo, "ingresos 4.200" e "ingresos 1.300" son casi lo mismo. Si más adelante queremos mostrarlos, van a una tabla común (`ticker, período, métrica, valor`). Por ahora quedan afuera.

### Tabla `fragmentos`

| Campo | Para qué |
|---|---|
| `id` | Hash de link + sección + posición. Evita duplicados e identifica la cita |
| `tickers`, `tipo`, `fuente`, `seccion`, `fecha` | Filtrar y ordenar |
| `titulo` | Nombrar el documento o la noticia |
| `link` | Respaldar |
| `texto` | Mostrar y verificar la cita |
| `vector` | Buscar por significado (768 números) |

### Lista `instrumentos`
Un archivo aparte (`apps/api/src/instrumentos.ts`), con una fila por empresa, fondo o licitación. No cambia el formato del dataset. Se une a los fragmentos por `ticker`.

| Campo | Para qué |
|---|---|
| `ticker`, `nombre` | Identificar y mostrar. En empresas, el ticker de EE.UU. |
| `clase` | Acción, CEDEAR, fondo, bono o licitación |
| `rubros` | Filtro exacto, de una lista cerrada. Puede tener varios |
| `ficha` | 3 a 5 líneas: qué hace, qué vende, a quién y de qué depende |
| `iol` | Símbolo y mercado para operar. Puede diferir del ticker: YPF es YPFD en BYMA. Vacío si es solo informativo |
| `cierre` | Solo licitaciones. Las vencidas no se muestran |

**La ficha también se vectoriza**: va en la misma tabla como un fragmento más, con `tipo = ficha`. Sirve para encontrar empresas por su actividad y para separar lo central de una mención. **Nunca vale como prueba**, porque la escribimos nosotros.

## 5. Cómo se busca

| Pregunta | Búsqueda |
|---|---|
| "La IA va a necesitar mucha energía" | Por significado, en fichas y en documentos. Se junta por empresa, con sus 3 mejores fragmentos |
| "Energéticas que hablen de IA" | Primero filtro exacto por rubro con la lista `instrumentos`, después por significado solo entre esas |
| "¿Qué pasó con YPF?" | Filtro por ticker, ordenado por fecha. Sin vectores |
| "¿YPF confirmó esta nota?" | Por significado, solo entre documentos de YPF de esas fechas |
| ¿La cita existe? | Comparación de texto contra el fragmento. Sin vectores |

- La IA del usuario convierte su idea en 2 a 4 búsquedas concretas en inglés. Las preguntas se embeben con el mismo modelo y el formato `task: search result | query: ...`.
- **La búsqueda encuentra el tema, no la postura.** "La IA nos beneficia" y "la IA nos amenaza" quedan cerca. Si está a favor o en contra lo interpreta la IA del usuario.
- Siempre hay un resultado "más parecido", aunque sea malo. Hace falta un puntaje mínimo, a calibrar con datos reales, para poder responder "no encontramos evidencia".

## 6. Cómo se actualiza
Noticias cada 15 minutos, en el server. SEC y CNV/BYMA una vez por día, en GitHub Actions. Ver `deploy.md`.

**Cada corrida**
1. Consultar las fuentes de los emisores (SEC, CNV/BYMA) y los feeds.
2. Descartar los `link` que ya están en la base, **antes** de embeber.
3. Cortar y embeber solo lo nuevo. Las noticias no se embeben.
4. Insertar todos los fragmentos de un documento en una sola operación. Si el link está, el documento está completo; si algo falla, se reintenta en la corrida siguiente.
5. Borrar lo que ya no va, según la tabla. Siempre después de insertar.

Lo ya cargado no se recalcula: una corrección sale como documento nuevo, con otro link. Solo se rehace todo si cambia el modelo o la forma de cortar.

| Tipo | Qué se conserva | Cómo se borra |
|---|---|---|
| 10-K / 20-F | Solo el último por empresa | Misma `fuente` y ticker, con `fecha` anterior a la del nuevo |
| Estados contables anuales y memoria (CNV) | Solo los últimos por empresa | Igual que el 10-K, pero con `seccion != 'aviso'` |
| 8-K / 6-K | 1 año | Por `fecha` |
| Hechos relevantes (CNV/BYMA) | 1 año | Por `fecha`, con `seccion = 'aviso'` |
| Prospectos y condiciones de emisión | Mientras el activo esté vigente | Por `link`, cuando vencen todos los activos que cubre |
| Noticias | 30 días | Por `fecha` |
| Fichas | La versión actual | Se pisan por `id` con `mergeInsert` |

**Por qué un solo balance:** el nuevo repite párrafos casi iguales al anterior. Si conviven, compiten en la búsqueda y podríamos citar algo que la empresa ya no dice. A cambio, no podemos comparar el discurso entre años.

Se borra por columnas, nunca por vector:
```ts
await tabla.delete(`fuente = '10-K' AND array_has(tickers, 'VST') AND fecha < '2027-02-26'`)
```
- En CNV/BYMA la `fuente` no alcanza: balances y hechos relevantes pueden llegar con la misma. Por eso se filtra también por `seccion`.
- **A probar:** `array_has` sobre `tickers`. Si falla, buscar los `link` viejos de la empresa y borrar por `link`.
- Las canastas no se rompen: guardan su propia copia de la cita, la fecha y el link.
- `optimize()` una vez por día compacta los archivos y limpia versiones viejas. Con pocos miles de filas no hace falta índice vectorial.
- **La carga actual conserva dos balances por empresa, vengan de BYMA o de la SEC:** el último anual, que es el más completo, y el último trimestral (`corpus.ts`). Un 6-K cuenta como balance si repite al menos 15 veces la misma fecha de cierre; el período va al final del `titulo`.
- **Si la cita sale de un balance y hay uno posterior, se avisa con el link y no se bloquea** (`conPosterior` en `evidencia.ts`).
