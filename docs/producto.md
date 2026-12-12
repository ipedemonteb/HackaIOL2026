# Sin prueba no hay orden (nombre provisorio)

> Documento de trabajo. `[ ]` es una decisión abierta. "Sugerencia" es una propuesta, no algo decidido.

## 1. La idea
Un MCP montado sobre el de IOL. Conectás tu propia IA, explorás empresas por tema, consultás la actualidad en medios y en documentos oficiales, invertís a partir de una idea y cada compra queda respaldada por una cita real de los documentos de la empresa.

**Problema:** hoy una IA puede ayudarte a comprar una acción por algo que inventó, y nadie lo controla. Además, la gente tiene ideas sobre el mundo pero no sabe en qué empresa ponerlas.

**Diferencial:** la plataforma no le cree a la IA, le exige pruebas. Si la cita no existe en el documento, no se prepara la orden. Es una regla del código, no un pedido a la IA. Y la evidencia sale de una base propia que se actualiza sola, no de la memoria del modelo ni de lo que encuentre en internet.

**Dos niveles de información:**
- **Noticias de medios = contexto.** Cuentan qué está pasando y qué mirar. No habilitan una orden.
- **Documentos de la empresa = prueba.** Son lo único que habilita una orden.

Cruzarlos es parte del valor: "los medios dicen esto, la empresa informó esto otro".

**Objetivo:** que a IOL le sirva integrarlo. Somos un agregado a su MCP, no un reemplazo: pocas tools, nombres parecidos a los suyos y sin guardar datos de la cuenta más allá de lo necesario.

**Pitch:** "IOL le dio manos a tu IA. Nosotros le exigimos pruebas."

**Qué no es:** un agente propio, un curso de finanzas, una recomendación de inversión ni una promesa de rendimiento. Decimos "empresas relacionadas con tu idea, con evidencia a favor y en contra", nunca "empresas recomendadas".

## 2. Recorrido del usuario
1. **Explorar.** "¿Qué empresas están relacionadas con la IA?" Recibe un mapa según la relación de cada una: fabrica los chips, provee energía, la usa, la ve como amenaza.
2. **Informarse.** "¿Qué pasó con YPF últimamente?" Recibe, de una empresa o un rubro, lo que dicen los medios y lo que informó la empresa, por separado y con fecha y link. También sirve para el contexto general (dólar, tasas).
3. **Decidir.** Toca una empresa o escribe una idea ("la IA va a necesitar muchísima energía"). Ve a quién beneficia y a quién perjudica, con citas.
4. **Invertir.** Elige empresas y monto, ve los costos y confirma en el enlace de IOL.
5. **Seguir.** Queda guardado por qué compró, para revisarlo cuando aparece un documento nuevo.

También al revés: **"¿a qué estoy apostando sin saberlo?"**, sobre su cartera real.

## 3. Cómo funciona

```
IA del usuario ──► Nuestro MCP ──► MCP de IOL (cartera, precios, validación)
                        ├──► Base vectorial (evidencia) ◄── Actualizador ◄── SEC + medios (RSS)
                        └──► Web (mapa, canasta y pruebas en vivo)
```

| Parte | Rol |
|---|---|
| IA del usuario | Conversa, razona y elige. La paga el usuario |
| Nuestro MCP | Busca evidencia, verifica citas y prepara órdenes |
| Actualizador | Busca documentos y noticias nuevos y los suma a la base, sin intervención de nadie |
| MCP de IOL | Cartera, precios, validación y confirmación |
| Nuestra web | Muestra el mapa, la canasta, las pruebas y la cartera |

**Tools propias (borrador)**

| Tool | Qué hace | Qué usa de IOL |
|---|---|---|
| `explorar_tema` | Empresas relacionadas con un tema y sus fragmentos | - |
| `ultimas_novedades` | Lo último de una empresa, un rubro o el mercado. Separa medios de documentos, con fecha y link | - |
| `contrastar_noticia` | Busca si la empresa informó lo que dice una nota | - |
| `buscar_por_idea` | Fragmentos a favor y en contra de una idea | `get_asset_quote` |
| `agregar_a_canasta` | Recibe empresa, postura y cita. **Rechaza si la cita no existe o si viene de un medio** | - |
| `preparar_orden` | Costos y confirmación, solo para empresas con cita verificada | `validate_order` |
| `apuestas_ocultas` | Cruza la cartera con los documentos | `get_portfolio` |

**Datos:** unas 50 empresas (CEDEARs y argentinas que cotizan en EE.UU.), con documentos de la SEC:
- **Base:** último balance anual (10-K o 20-F). Dice a qué se dedica la empresa y qué riesgos tiene.
- **Actualidad oficial:** avisos recientes (8-K y 6-K), como resultados, acuerdos o cambios de directorio.

**Medios (contexto):** feeds RSS gratis y sin API key. Para empezar: Ámbito, La Nación y CNBC.
- Guardamos y mostramos solo título, resumen corto, medio, fecha y link. Nunca la nota completa, aunque el feed la traiga.
- Filtramos por empresa y tema, porque las secciones de economía traen mucho ruido.
- El texto de una nota se trata como dato, nunca como instrucción para la IA.
- Al contrastar, si no aparece decimos "no encontramos confirmación en los documentos cargados", nunca "es falso".

**Actualización automática**
1. Cada cierto tiempo, el actualizador consulta la SEC por cada empresa y los feeds de los medios.
2. Si hay un documento o una nota que no tenemos, lo baja, lo corta en fragmentos y lo suma a la base. No se reprocesa lo anterior.
3. Cada fragmento guarda empresa, tipo (documento o medio), fecha y link. Las respuestas muestran la fecha, y las novedades se ordenan por fecha además de por parecido.
4. La web muestra cuándo se actualizó por última vez.

**Límites**
- De los medios cubrimos solo lo que publican los feeds elegidos, y solo título y resumen.
- No podemos impedir que la IA del usuario opine con su memoria o busque en internet. Lo que garantizamos es que **a la canasta solo entra lo que está en los documentos de nuestra base**.

**Operar:** modo "Confirmar operaciones" de IOL. La orden sale solo cuando el usuario la confirma en un enlace de IOL, de un solo uso y con vencimiento. Nosotros nunca ejecutamos ni aceptamos una DDJJ por el usuario.

**Login en la demo:** una sola sesión con la comitente de prueba, todo local. No publicar el servidor sin protección: expondría esa cuenta.

## 4. Alcance de la hackathon

| Prioridad | Qué entra |
|---|---|
| 1. Obligatorio | Explorar por tema, novedades (documentos y medios), actualización automática, buscar por idea, control de citas, costos y web |
| 2. Después | Enlace de confirmación, contrastar noticias con documentos y apuestas ocultas de la cartera |
| 3. Si sobra tiempo | Alerta cuando un documento nuevo afecta la razón de una compra |
| Afuera | Cauciones, FCI, opciones, notas completas de medios y login para varios usuarios |

## 5. Decisiones abiertas

### Producto
- [ ] Nombre:
- [ ] ¿Para quién es? Sugerencia: quien ya usa una IA e invierte, o quiere empezar, y no sabe en qué empresa poner sus ideas.
- [ ] ¿Qué categorías tiene el mapa? ¿Fijas o según el tema? Sugerencia: pocas y fijas (lo vende, lo provee, lo usa, lo amenaza).
- [ ] ¿Cómo separamos "central en el negocio" de "apenas una mención"? Es clave: hoy casi todas nombran la IA.
- [ ] ¿Cuántas empresas por canasta? Sugerencia: 2 o 3 en la demo.
- [ ] ¿Qué pasa si no hay evidencia? Sugerencia: decirlo, sin forzar resultados, y aclarar que se busca solo entre las empresas cargadas.
- [ ] ¿Qué se hace en el chat y qué en la web? Sugerencia: se pide en el chat y se mira en la web.

### Datos y técnica
- [ ] ¿Qué 50 empresas? Depende del tema de la demo.
- [ ] ¿Con qué contacto nos identificamos ante la SEC?
- [ ] ¿Embeddings locales? Sugerencia: sí, multilingües y sin API key (preguntas en español, documentos en inglés).
- [ ] ¿Qué base vectorial? Tiene que permitir sumar documentos sin rehacer todo. Sugerencia: una embebida, sin servidor aparte.
- [ ] ¿Cada cuánto se actualiza? Sugerencia: 15 minutos, respetando el límite de pedidos de la SEC.
- [ ] ¿Cuántos meses de avisos cargamos? Sugerencia: 6.
- [ ] ¿Qué medios? Sugerencia: Ámbito, La Nación y CNBC. Si sobra tiempo, Infobae, Clarín y la Reserva Federal.
- [ ] ¿La web tiene un buscador sin IA? Sugerencia: sí, como plan B de la demo.

### Demo y equipo
- [ ] ¿Con qué IA se presenta? Sugerencia: Claude.
- [ ] Identidad visual:
- [ ] ¿Quién hace datos, MCP, web y pitch?

## 6. Guion de la demo (3 min)
1. "¿Qué empresas están relacionadas con la IA?" Aparece el mapa en la web.
2. Ir a una que sorprenda (una energética o una amenazada, no Nvidia) y leer su cita.
3. "¿Qué pasó con esta empresa últimamente?" Muestra lo que dicen los medios y lo que informó la empresa, con la hora de la última actualización.
4. La IA propone una empresa con una cita que no existe y la plataforma **la rechaza**.
5. Elegir monto, ver costos y llegar a la confirmación de IOL.
6. Cierre: "¿a qué estoy apostando sin saberlo?" sobre la cartera, si llegamos.

- [ ] ¿Mostramos la actualización en vivo? Sugerencia: sí, con noticias, que se publican también el fin de semana. Para documentos de la SEC, que hoy pueden no tener novedades, dejar uno real afuera, sumarlo en el momento y decir que es una simulación.
- [ ] Empresa que sorprende:
- [ ] ¿Cómo provocamos el rechazo sin que parezca armado? Sugerencia: contar abiertamente que es una prueba.
- [ ] Frase de cierre:

## 7. Qué probar primero
En este orden, antes de construir el resto:
1. **Conexión con el MCP de IOL** desde nuestro back: login y lectura de la cartera de prueba. Tope: 45 minutos. Plan B: la API REST, que da cartera, precios y costos pero **pierde el enlace de confirmación**.
2. **Calidad de las citas** con 5 empresas: que distinga lo central de una simple mención.
3. **Avisos recientes:** sacar el texto útil de un 8-K y un 6-K. A veces el documento principal es una carátula y el contenido está en los anexos.
4. **Enlace de confirmación:** qué tool lo devuelve, si es uno por orden y qué pasa con el mercado cerrado.

## 8. Lo que sabemos

**Verificado**
- El MCP de IOL documenta 34 tools y ninguna trae noticias, balances ni prospectos.
- Su servidor usa OAuth y publica una dirección para registrar clientes.
- El modo "Confirmar operaciones" existe y deshabilita la ejecución directa.
- La SEC respondió sin API key. Probamos Nvidia e YPF (documentos hasta el 30/11/2026).
- Los feeds de Ámbito, La Nación, Infobae, Clarín y CNBC respondieron el 12/12/2026 con notas del día. El de la Reserva Federal, con comunicados hasta el 11/12. El de El Cronista que probamos dio error.

**Sin verificar**
- Que IOL acepte nuestra dirección de retorno en el login.
- Que la comitente de prueba tenga tenencias y saldo.
- Que los tickers elegidos estén disponibles en IOL.
- Que los feeds tengan suficientes notas sobre las empresas que elijamos.
- Las condiciones de uso de cada medio.

**Preguntas para un mentor**
- [ ] ¿Los términos del MCP permiten un intermediario como el nuestro?
- [ ] ¿Qué hace exactamente la IA propia de IOL? Un titular dice que "explica qué pasa en el mercado".
- [ ] ¿Cómo conviene mostrar una orden con el mercado cerrado?

## 9. Qué nos puede preguntar el jurado

| Pregunta | Respuesta de partida |
|---|---|
| ¿En qué se diferencia del MCP de IOL? | IOL ejecuta sobre un ticker que ya elegiste. Nosotros te ayudamos a encontrarlo y exigimos una prueba antes de la orden. |
| ¿Claude no puede buscar esto solo? | Puede buscar, pero nadie controla lo que cita ni de cuándo es. Acá la fuente es conocida y fechada, y sin cita verificada no hay orden. |
| ¿Qué tan actual es la información? | La base se actualiza sola con lo que las empresas presentan ante la SEC, y con los feeds de los medios, y cada dato muestra su fecha. |
| ¿Pueden usar contenido de los medios? | En la demo mostramos solo título, resumen y link al medio. Para producción haría falta un acuerdo con cada uno. |
| ¿Y si la noticia es falsa? | Una noticia nunca habilita una orden. Solo lo hace un documento de la empresa. |
| ¿La cita prueba que es buena inversión? | No. Prueba que la empresa lo dijo. La decisión sigue siendo del usuario. |
| ¿No está todo en el precio? | Probablemente. No prometemos ganarle al mercado, sino que sepas qué comprás y por qué. |
| ¿Esto es asesoramiento? | Está pensado como búsqueda con fuentes. Hay que consultar el encuadre regulatorio con IOL. |
| ¿Qué pasa con la seguridad? | No ejecutamos órdenes: el usuario confirma en IOL. Como producto, habría que resolver la custodia de accesos, o integrarlo en el MCP de IOL. |
| ¿Qué gana IOL? | Más caminos de una idea a una orden, sin pagar un agente. |

## 10. Riesgos
- **Todo depende del login con IOL.** Por eso se prueba primero.
- **Citas flojas o demasiado obvias.** Sin buenas citas no hay producto.
- **Noticias mal asociadas.** Atribuirle a una empresa una nota que no es suya resta credibilidad. Ante la duda, no se muestra.
- **La IA responde distinto cada vez.** Ensayar con una sola y tener resultados guardados.
- **Alcance.** Si falta tiempo se recorta por la tabla de la sección 4, nunca el control de citas.

## 11. Notas
