# Evaluación de la búsqueda y del RAG

Medido el 12/12/2026 sobre los 6.714 fragmentos de documentos que se cargan a la base (10 empresas, mitad en español y mitad en inglés).
Se repite con `pnpm --filter api evaluar` y `pnpm --filter api evaluar:citas`. Preguntas, juicios y respuestas en `apps/api/evaluacion/`.

## Para la presentación

> "Buscás con tus palabras y encuentra la prueba en documentos oficiales. Si no hay prueba, te lo dice. Y si la cita no es textual, no pasa."

| Qué mostrar | Número |
|---|---|
| Entiende la idea aunque no uses las palabras del documento | Mejor que la búsqueda por palabras en **16 de 20** ideas escritas en español |
| Sabe decir "no encontré nada" | **10 de 10** temas que no están |
| La IA consigue citas comprobables | Sola (sin internet) **1 de 20**, con nuestra base **13 de 20** |
| No se cuelan citas alteradas | **0 de 500** por cada tipo de cambio, y acepta las 500 originales |

**No decir:**
- "El embedder siempre es mejor": con la consulta ya en inglés, la diferencia no es concluyente.
- "La IA sola inventa citas": en 17 de 20 casos admitió que no podía darla.

**Si preguntan cómo se midió:** contra BM25, la búsqueda por palabras clásica, con preguntas escritas antes de ver resultados y un modelo que puntuó sin saber qué buscador trajo cada fragmento.

## Método
El estándar para evaluar buscadores (TREC, BEIR), en chico:
- **Punto de comparación:** BM25, la búsqueda por palabras clásica, con raíces de palabras. Mismos fragmentos y mismas preguntas.
- **Preguntas:** 20 con tema en los documentos y 10 sin tema, escritas antes de ver resultados. Cada una como la diría un usuario (español) y como la busca su IA (inglés, lo que pide `buscar_evidencia`).
- **Juicio a ciegas:** se juntan los 5 primeros de cada sistema y un modelo (Claude Sonnet 5.5) puntúa cada fragmento de 0 a 2 sin saber quién lo trajo. 517 juicios.
- **Métricas:** primer resultado útil, P@5 (cuántos de los 5 primeros son evidencia directa) y nDCG@5 (calidad del orden, de 0 a 1). Intervalos del 95% por bootstrap.

## 1. ¿Sirve el embedder?

| | Primer resultado útil | P@5 | nDCG@5 |
|---|---|---|---|
| BM25, pregunta en español | 15% | 0,08 | 0,19 |
| **Embeddings, pregunta en español** | 30% | 0,36 | **0,53** |
| BM25, consulta en inglés | 60% | 0,48 | 0,70 |
| **Embeddings, consulta en inglés** | 65% | 0,56 | **0,77** |

- **Con las palabras del usuario, la diferencia es clara:** +0,35 de nDCG@5 (0,21 a 0,48). Gana en 16 de 20 preguntas.
- **Con la consulta en inglés que arma la IA, no es concluyente:** +0,07 (-0,03 a 0,17). Con 20 preguntas no podemos decir que sea mejor que BM25.

## 2. ¿Sabe callarse?
Con el puntaje mínimo de 0,68 no devuelve nada en 10 de 10 preguntas sin tema, en los dos idiomas. Con tema, responde 19 de 20 en español y 19 o 20 en inglés: una queda justo en el mínimo y los vectores de la API varían apenas entre corridas.

## 3. ¿Sirve el RAG?
Le pedimos a la misma IA 20 citas textuales de documentos oficiales, con permiso para decir que no puede.

| | Cita verificada | No está en los documentos | Dice que no puede |
|---|---|---|---|
| IA sola (sin internet) | 1 | 2 | 17 |
| **IA con nuestra base** | **13** | 1 | 6 |

La que falla cambió una mayúscula. La primera medición dio 11: el control rechazaba 2 citas reales porque el PDF trae palabras partidas ("pu rchasing") y la IA las corrige. Desde entonces compara sin espacios, y se volvió a medir sobre las mismas respuestas.

## 4. ¿Frena las citas falsas?
Sobre 500 fragmentos: acepta 500 de 500 citas textuales y ninguna con un dígito cambiado, una palabra menos, otra empresa o sacada de un medio. Es una regla del código, no una estimación.

## Límites
- 20 preguntas son pocas y las escribimos nosotros. Los intervalos son anchos.
- El juez es un modelo. Falta que una persona revise una muestra.
- nDCG@5 compara contra lo mejor que encontró alguno de los cuatro, no contra todo lo que hay en la base.
- Se mide la búsqueda en documentos con una sola consulta. El producto usa hasta 4 y suma las fichas.
- Las palabras partidas de los PDF también perjudican a BM25.
- "No está en los documentos" no prueba que la IA la haya inventado: puede venir de uno que no bajamos.
