# Sin prueba no hay orden (nombre provisorio)

> Documento de trabajo. `[ ]` es una decisión abierta. "Sugerencia" es una propuesta, no algo decidido.

## 1. La idea
Un MCP montado sobre el de IOL. Conectás tu propia IA, explorás por tema todo lo que opera IOL (acciones, CEDEARs, bonos, ONs, letras, ETFs, fondos), consultás la actualidad en medios y en documentos oficiales, invertís a partir de una idea y cada compra queda respaldada por una cita real de un documento del emisor.

**Problema:** hoy una IA puede ayudarte a comprar una acción por algo que inventó, y nadie lo controla. Además, la gente tiene ideas sobre el mundo pero no sabe en qué activo ponerlas.

**Diferencial:** la plataforma no le cree a la IA, le exige pruebas. Si la cita no existe en el documento, no se prepara la orden. Es una regla del código, no un pedido a la IA. Y la evidencia sale de una base propia que se actualiza sola, no de la memoria del modelo ni de lo que encuentre en internet.

**Dos niveles de información:**
- **Noticias de medios = contexto.** Cuentan qué está pasando y qué mirar. No habilitan una orden.
- **Documentos del emisor = prueba.** La empresa, el Estado o el fiduciario que emitió el activo. Son lo único que habilita una compra.

Cruzarlos es parte del valor: "los medios dicen esto, la empresa informó esto otro".

**Objetivo:** que a IOL le sirva integrarlo. Somos un agregado a su MCP, no un reemplazo: pocas tools, nombres parecidos a los suyos y sin guardar datos de la cuenta más allá de lo necesario.

**Foco: el MCP es el producto.** La web lo apoya: es para quien no está muy metido y para lucirlo en la demo. Usan el mismo motor. Si falta tiempo, manda el MCP.

**Pitch:** "IOL le dio manos a tu IA. Nosotros le exigimos pruebas."

**Qué no es:** un agente propio, un curso de finanzas, una recomendación de inversión ni una promesa de rendimiento. **No damos asesoramiento financiero, solo información con fuentes** (ver sección 4).

## 2. Recorrido del usuario
1. **Explorar.** "¿Qué empresas están relacionadas con la IA?" Recibe un mapa según la relación de cada una: fabrica los chips, provee energía, la usa, la ve como amenaza.
2. **Informarse.** "¿Qué pasó con YPF últimamente?" Recibe, de una empresa o un rubro, lo que dicen los medios y lo que informó la empresa, por separado y con fecha y link. También sirve para el contexto general (dólar, tasas).
3. **Decidir.** Toca un activo (acción, bono, ON) o escribe una idea ("la IA va a necesitar muchísima energía"). Ve qué dice cada empresa, a favor y en contra de esa idea, con citas. La decisión es suya.
4. **Invertir.** Elige activos y monto, ve los costos y confirma en el enlace de IOL.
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

**La web, en una sola pantalla**
- **Sin IA conectada:** mapa de temas ya armados, buscador por idea y novedades, con sus citas. Muestra qué dice cada empresa, sin concluir si la idea la beneficia.
- **Con tu IA conectada:** la canasta se arma en vivo mientras hablás con ella.
- Los temas del mapa se clasifican una vez, antes de la demo, así no pagamos un modelo.
- **No tiene:** chat propio, registro de usuarios ni compra.

**Tools propias** (código en `apps/api/src/mcp.ts`, endpoint `POST /api/mcp`)

| Tool | Qué hace | Qué usa de IOL |
|---|---|---|
| `buscar_evidencia` | Empresas, fondos y licitaciones relacionados con una idea o rubro, con ficha, citas y precio. También sirve para ver si una empresa informó lo que dice una nota | `get_asset_quote` |
| `ultimas_novedades` | Lo último de una empresa, un rubro o el mercado. Separa medios de documentos, con fecha y link | - |
| `agregar_a_canasta` | Recibe empresa, relación con la idea (a favor o en contra) y cita. **Rechaza si la cita no existe o si viene de un medio o de una ficha** | - |
| `preparar_orden` | Costos y link de confirmación de una o varias compras, solo con cita verificada. Nunca ejecuta | `validate_order` |
| `cotizar_lista` | Precio y puntas de varios activos de cualquier tipo a la vez | `get_asset_quote` |
| `movimientos_del_mercado` | Qué se movió desde la consulta anterior | `get_asset_quote` |
| `mis_ordenes` | Órdenes confirmadas, con su cita y su estado | `get_order_status` |
| `apuestas_ocultas` (después) | Cruza la cartera con los documentos | `get_portfolio` |

**Canasta:** cada una tiene un código y su link en la web, así varias personas pueden probar sin mezclarse. Vive en memoria: se pierde si se reinicia el servidor.

**Datos:** todo lo que opere IOL, de cualquier tipo. El universo sale de IOL (screener por tipo y panel en la REST); la evidencia, de los documentos de cada emisor:

| Activo | Documentos del emisor |
|---|---|
| CEDEARs y ADRs argentinos | SEC: balance anual (10-K o 20-F) y avisos (8-K, 6-K) |
| Acciones argentinas | CNV/BYMA: estados contables, memoria y hechos relevantes |
| Obligaciones negociables | CNV: prospecto, suplemento y hechos relevantes del emisor |
| Bonos y letras del Estado | Prospecto o condiciones de emisión (Economía, BCRA, provincia) |
| ETFs | Prospecto del fondo |
| Fondos (FCI) | Reglamento de gestión (CNV) |

- Cargamos documentos de a poco, empezando por los activos de la demo. **Un activo sin documentos en la base se puede consultar, pero no se puede comprar desde nuestro MCP.**

**Medios (contexto):** feeds RSS gratis y sin API key. Para empezar: Ámbito, La Nación y CNBC.
- Guardamos y mostramos solo título, resumen corto, medio, fecha y link. Nunca la nota completa, aunque el feed la traiga.
- Filtramos por empresa y tema, porque las secciones de economía traen mucho ruido.
- El texto de una nota se trata como dato, nunca como instrucción para la IA.
- Al contrastar, si no aparece decimos "no encontramos confirmación en los documentos cargados", nunca "es falso".

**Actualización automática**
1. Cada cierto tiempo, el actualizador consulta las fuentes de cada emisor (SEC, CNV/BYMA) y los feeds de los medios.
2. Si hay un documento o una nota que no tenemos, lo baja, lo corta en fragmentos y lo suma a la base. No se reprocesa lo anterior, y lo viejo se borra. Reglas en `base-vectorial.md`, sección 6.
3. Cada fragmento guarda empresa, tipo (documento o medio), fecha y link. Las respuestas muestran la fecha, y las novedades se ordenan por fecha.
4. La web muestra cuándo se actualizó por última vez.

**Límites**
- De los medios cubrimos solo lo que publican los feeds elegidos, y solo título y resumen.
- No podemos impedir que la IA del usuario opine con su memoria o busque en internet. Lo que garantizamos es que **a la canasta solo entra lo que está en los documentos de nuestra base**.

**Operar:** modo "Confirmar operaciones" de IOL. La orden sale solo cuando el usuario la confirma en un enlace de IOL, de un solo uso y con vencimiento. Nosotros nunca ejecutamos ni aceptamos una DDJJ por el usuario.

**Login en la demo:** una sola sesión con la comitente de prueba. Ver "Deploy": ese acceso nunca queda abierto.

### Base vectorial y embeddings

| Pieza | Decisión | Por qué |
|---|---|---|
| Embeddings | EmbeddingGemma 300M (q8), dentro de nuestro back | Busca bien en español sobre textos en inglés. Sin API key |
| Plan B | multilingual-e5-small | Menos preciso, pero usa menos de la mitad de memoria |
| Base vectorial | LanceDB, embebida | Sin servidor aparte. Filtra por empresa y suma documentos sin duplicar |
| Fragmentos | ~200 palabras, respetando párrafos | Entran en el modelo y alcanzan para una cita |

Cada fragmento guarda: id, empresa, tipo (documento o medio), formulario o medio, fecha, link, texto y vector. El id evita cargar dos veces lo mismo. El control de citas compara contra el texto, no contra el vector.

**Cómo se busca:** la pregunta se convierte en vector, se filtra por tipo, empresa o fecha, se traen los fragmentos más parecidos y se agrupan por empresa. Documentos y vectores de consulta tienen que salir del mismo modelo: si lo cambiamos, hay que rehacer la base.

**Prueba (12/12/2026, Mac M3):** 1.534 fragmentos de balances 2020 de 12 empresas y 12 preguntas en español. Orientativa: las respuestas correctas las definimos nosotros.

| | EmbeddingGemma | e5-small |
|---|---|---|
| Primer resultado correcto | 12 de 12 | 10 de 12 |
| Aciertos entre los 10 primeros | 83% | 78% |
| Indexar todo | 4 min 27 s | 30 s |
| Memoria del proceso | ~1,6 GB | ~0,7 GB |

### Deploy
- **Requisito de la entrega:** tiene que quedar deployado y funcionando, en lo posible gratis.
- **Un solo contenedor** con API, MCP, actualizador y web. Necesita HTTPS público para conectarlo a Claude. No va en funciones serverless comunes: el modelo tiene que quedar cargado en memoria.
- **Memoria:** 4 GB con EmbeddingGemma (2 GB quedan justos). Con e5-small alcanzaría 1 o 2 GB. **Si lo gratis no da la memoria, se usa e5-small.** Hay que decidirlo antes de cargar los datos.
- **La base se genera en una Mac y se sube con el deploy.** El servidor solo procesa preguntas y documentos nuevos. Si se reinicia sin disco persistente, vuelve a la base subida y el actualizador baja lo que falte.
- **Opciones gratis (12/12/2026, a confirmar en cada sitio):**
  - **Google Cloud Run, primera a probar.** Corre contenedores y tendría un cupo mensual gratis de 360.000 GB-segundos: unas 25 horas encendido con 4 GB o 50 con 2 GB. Pide tarjeta. Se apaga sin uso, así que la primera consulta tarda, y el actualizador tiene que correr al despertar o por un pedido programado.
  - **Hugging Face Spaces:** 16 GB gratis, pero su documentación dice que un contenedor Docker requiere plan pago.
  - **Render:** tiene plan gratis y se apaga a los 15 minutos. No confirmamos cuánta memoria da.
- **No commitear la base ni los textos:** el repo es público.
- **Acceso a IOL:** con una única sesión compartida, cualquiera con el link podría ver la cuenta de prueba. Las tools de evidencia pueden ser abiertas. Las que usan IOL y la vista de cartera van protegidas, o apagadas en el deploy y encendidas solo en la demo.

## 4. Límite legal: información, no asesoramiento
**Regla:** damos información con fuentes. No damos asesoramiento financiero.

| Sí | No |
|---|---|
| "Esta empresa informó esto, en esta fecha" | "Te conviene comprar esta empresa" |
| "Empresas relacionadas con tu idea" | "Empresas recomendadas" |
| Evidencia a favor y en contra | Puntaje de inversión o "mejor opción" |
| Costos que calcula IOL | Cuánto invertir o qué va a rendir |
| "El 40% de tu cartera se relaciona con petróleo" | "Tendrías que diversificar" |

**Cómo se aplica**
- Empresas, montos y confirmación los elige siempre el usuario.
- El orden de los resultados es por relación con la búsqueda o por fecha, y se dice.
- Las descripciones de las tools le indican a la IA que no presente los resultados como recomendación. **No podemos garantizar lo que diga la IA del usuario**, pero sí lo que devolvemos nosotros.
- Aviso visible en la web y en las respuestas del MCP: "Información con fines informativos. No constituye asesoramiento financiero ni recomendación de inversión."
- El aviso ayuda, pero no reemplaza cumplir la regla. El encuadre legal lo tiene que validar IOL.

## 5. Alcance de la hackathon

| Prioridad | Qué entra |
|---|---|
| 1. Obligatorio | Explorar por tema, novedades (documentos y medios), actualización automática, buscar por idea, control de citas, costos y web |
| 2. Después | Enlace de confirmación, contrastar noticias con documentos y apuestas ocultas de la cartera |
| 3. Si sobra tiempo | Alerta cuando un documento nuevo afecta la razón de una compra |
| Por etapas | 1) Acciones, CEDEARs, bonos y ONs. 2) Entre 5 y 10 fondos. 3) Licitaciones, solo informativas: el MCP de IOL no documenta tools para operarlas |
| Afuera | Cauciones (no hay emisor ni documento que citar), opciones, notas completas de medios y login para varios usuarios |

## 6. Decisiones abiertas

### Producto
- [ ] Nombre:
- [ ] ¿Para quién es? Sugerencia: quien ya usa una IA e invierte, o quiere empezar, y no sabe en qué activo poner sus ideas.
- [ ] ¿Qué categorías tiene el mapa? ¿Fijas o según el tema? Sugerencia: pocas y fijas (lo vende, lo provee, lo usa, lo amenaza).
- [ ] ¿Cómo separamos "central en el negocio" de "apenas una mención"? Es clave: hoy casi todas nombran la IA.
- [ ] ¿Cuántas empresas por canasta? Sugerencia: 2 o 3 en la demo.
- [ ] ¿Qué pasa si no hay evidencia? Sugerencia: decirlo, sin forzar resultados, y aclarar que se busca solo entre los documentos cargados.
- [ ] ¿Qué se hace en el chat y qué en la web? Sugerencia: se pide en el chat y se mira en la web.

### Datos y técnica
- [ ] ¿Qué emisores cargamos primero? Depende del tema de la demo. ¿Cómo bajamos los documentos de CNV/BYMA y de los bonos (no tienen una API como la SEC)?
- [ ] ¿Con qué contacto nos identificamos ante la SEC? **Bloquea la descarga de balances** (error 403 sin él). Va en `.env`.
- [ ] ¿Dónde deployamos? Sugerencia: probar Cloud Run primero. ¿Alguien del equipo tiene cuenta con tarjeta?
- [ ] ¿Cómo protegemos las tools que usan IOL en el deploy? Lo correcto es que cada usuario entre con su cuenta; para la demo, una clave del equipo.
- [x] ¿Cada cuánto se actualiza? Noticias cada 15 minutos y SEC cada hora, respetando su límite de pedidos.
- [ ] ¿Cuántos meses de avisos cargamos? Sugerencia: 6.
- [ ] ¿Qué medios? Sugerencia: Ámbito, La Nación y CNBC. Si sobra tiempo, Infobae, Clarín y la Reserva Federal.

### Demo y equipo
- [ ] ¿Con qué IA se presenta? Sugerencia: Claude.
- [ ] Identidad visual:
- [ ] ¿Quién hace datos, MCP, web y pitch?

## 7. Guion de la demo (3 min)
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

## 8. Qué probar primero
En este orden, antes de construir el resto:
1. **Conexión con el MCP de IOL** desde nuestro back: login y lectura de la cartera de prueba. Tope: 45 minutos. Plan B: la API REST, que da cartera, precios y costos pero **pierde el enlace de confirmación**.
2. **Calidad de las citas** con 5 empresas: que distinga lo central de una simple mención.
3. **Avisos recientes:** sacar el texto útil de un 8-K y un 6-K. A veces el documento principal es una carátula y el contenido está en los anexos.
4. **Deploy vacío:** subir temprano un contenedor con el modelo cargado y conectarlo a Claude, antes de tener todo hecho.
5. **Enlace de confirmación:** qué tool lo devuelve, si es uno por orden y qué pasa con el mercado cerrado.

## 9. Lo que sabemos

**Verificado**
- El MCP de IOL documenta 34 tools y ninguna trae noticias, balances ni prospectos.
- Su servidor usa OAuth y publica una dirección para registrar clientes.
- El modo "Confirmar operaciones" existe y deshabilita la ejecución directa.
- La SEC lista los documentos sin API key (Nvidia e YPF, hasta el 30/11/2026), pero **para descargarlos exige identificarse**.
- La comitente de prueba tiene saldo ($10.000.000 y US$ 10.000) y ninguna tenencia (12/12/2026). Es plata ficticia del mercado falso.
- El back se conecta al MCP de IOL (OAuth, login una vez desde `/api/iol/login`). En modo Automático, validar devuelve un `validation_id` y no un enlace: el enlace de confirmación lo damos nosotros (`/api/ordenes/:id`).
- LanceDB suma documentos sin duplicar y busca filtrando por empresa (13 ms con 1.534 fragmentos).
- Los feeds de Ámbito, La Nación, Infobae, Clarín y CNBC respondieron el 12/12/2026 con notas del día. El de la Reserva Federal, con comunicados hasta el 11/12. El de El Cronista que probamos dio error.

**Sin verificar**
- Que IOL acepte nuestra dirección de retorno en el login.
- Que IOL opere los activos de la demo (se ve con `get_asset_info`).
- Que los feeds tengan suficientes notas sobre las empresas que elijamos.
- Las condiciones de uso de cada medio.
- La licencia de EmbeddingGemma para un uso comercial de IOL.
- Cuánto tardan las búsquedas en el servidor: solo medimos en una Mac.

**Preguntas para un mentor**
- [ ] ¿Nuestro límite entre información y asesoramiento les alcanza? ¿Qué aviso legal usan ellos?
- [ ] ¿Los términos del MCP permiten un intermediario como el nuestro?
- [ ] ¿Qué hace exactamente la IA propia de IOL? Un titular dice que "explica qué pasa en el mercado".
- [ ] ¿Cómo conviene mostrar una orden con el mercado cerrado?

## 10. Qué nos puede preguntar el jurado

| Pregunta | Respuesta de partida |
|---|---|
| ¿En qué se diferencia del MCP de IOL? | IOL ejecuta sobre un ticker que ya elegiste. Nosotros te ayudamos a encontrarlo y exigimos una prueba antes de la orden. |
| ¿Claude no puede buscar esto solo? | Puede buscar, pero nadie controla lo que cita ni de cuándo es. Acá la fuente es conocida y fechada, y sin cita verificada no hay orden. |
| ¿Qué tan actual es la información? | La base se actualiza sola con lo que publican los emisores (SEC, CNV/BYMA) y con los feeds de los medios, y cada dato muestra su fecha. |
| ¿Pueden usar contenido de los medios? | En la demo mostramos solo título, resumen y link al medio. Para producción haría falta un acuerdo con cada uno. |
| ¿Y si la noticia es falsa? | Una noticia nunca habilita una orden. Solo lo hace un documento del emisor. |
| ¿La cita prueba que es buena inversión? | No. Prueba que la empresa lo dijo. La decisión sigue siendo del usuario. |
| ¿No está todo en el precio? | Probablemente. No prometemos ganarle al mercado, sino que sepas qué comprás y por qué. |
| ¿Esto es asesoramiento financiero? | No es lo que buscamos dar: mostramos qué publicó cada emisor, con su fuente, y el usuario decide. No decimos qué comprar, cuánto ni qué va a rendir. El encuadre legal definitivo lo tiene que validar IOL. |
| ¿Qué pasa con la seguridad? | No ejecutamos órdenes: el usuario confirma en IOL. Como producto, habría que resolver la custodia de accesos, o integrarlo en el MCP de IOL. |
| ¿Qué gana IOL? | Más caminos de una idea a una orden, sin pagar un agente. |

## 11. Riesgos
- **Todo depende del login con IOL.** Por eso se prueba primero.
- **Citas flojas o demasiado obvias.** Sin buenas citas no hay producto.
- **Noticias mal asociadas.** Atribuirle a una empresa una nota que no es suya resta credibilidad. Ante la duda, no se muestra.
- **La IA responde distinto cada vez.** Ensayar con una sola y tener resultados guardados.
- **Que parezca asesoramiento.** Lo más delicado es armar una canasta y preparar órdenes a partir de una idea. Por eso elige el usuario y nunca sugerimos montos.
- **Deploy.** El modelo puede no entrar en un plan gratis. Por eso se prueba temprano.
- **Alcance.** Si falta tiempo se recorta por la tabla de la sección 5, nunca el control de citas.

## 12. Notas
