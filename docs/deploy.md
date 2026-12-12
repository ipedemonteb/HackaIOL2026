# Deploy

> **En producción desde el 12/12/2026: https://raglaton.onrender.com** (MCP: `/api/mcp`). Las búsquedas todavía devuelven datos de prueba.
>
> Todo con planes gratis. Lo marcado **sin verificar** hay que confirmarlo antes de depender de eso.

**Idea central:** lo pesado es el modelo de embeddings, así que no lo corremos nosotros. Lo usamos por API y el server queda chico.

```
Mac (carga inicial, una vez) ──┐
GitHub Actions (cada día) ─────┼──► Postgres de Render ────► Server en Render ◄── IA del usuario / web
                               │                              │
                               └──► Cloudflare Workers AI ◄───┘
                                    (convierte texto en vectores)
```

## 1. Piezas

| Pieza | Dónde | Límite gratis |
|---|---|---|
| API, MCP y web | Render, un solo servicio Node | 750 h/mes: alcanza para uno siempre prendido. 512 MB de memoria, **sin verificar** |
| Embeddings | Cloudflare Workers AI, `@cf/google/embeddinggemma-2` | 10.000 neuronas/día; gasta 154 por millón de tokens, unos 65 millones de tokens/día |
| Carga inicial | Una Mac, una vez | - |
| Documentos nuevos | GitHub Actions, una vez por día | Sin límite de minutos en repos públicos |
| Base vectorial | El mismo Postgres de Render, con `pgvector` (tabla `fragmentos`) | Ocupa entre 35 y 70 MB de 1 GB. El plan gratis permite `pgvector` |
| Sesiones, canastas y órdenes | Postgres de Render | 1 GB, una base por cuenta, **vence a los 30 días** |
| Noticias | El server, cada 15 min | No usan vectores |

- **El mismo modelo para todo:** carga, documentos nuevos y preguntas. Si se cambia, hay que rehacer la base.
- **Los documentos no se actualizan en el server:** su disco se borra en cada reinicio y procesar balances ahí sería lento.
- **La base y los textos nunca van al repo**, que es público. Tampoco como artefactos de Actions.

## 2. Cómo se actualiza la base
1. La Mac genera `apps/news/data/fragmentos.jsonl` y `pnpm --filter api cargar` lo limpia y lo carga en Postgres. Reemplaza todo en una transacción: se puede repetir.
2. El server consulta Postgres directamente: no baja nada ni hay que reiniciarlo.
3. **Pendiente:** sumar documentos nuevos cada día desde Actions, con las reglas de `base-vectorial.md`, sección 6.

## 3. Cuentas y accesos
**Cada persona opera con su cuenta de IOL.** Al conectar el MCP, su IA abre el login de IOL; en la web, "Entrar con IOL". Nunca vemos la contraseña.

| Qué | Con qué cuenta |
|---|---|
| MCP (`/api/mcp`): precios, órdenes, historial y canastas | La de quien conectó su IA |
| Web: cartera y canastas | La de quien entró |
| Web: precios e históricos | La del equipo, porque son datos públicos |
| MCP con `?clave=<TEAM_KEY>` | La del equipo. Plan B para la demo: esa URL es un secreto |

- **Cómo funciona:** nuestro server hace de OAuth para la IA (`oauth.ts`) y manda el login a IOL (`iol-mcp.ts`). El token que recibe la IA identifica la sesión de IOL de esa persona.
- **Confirmar una orden:** nuestro enlace pide entrar en la web con la misma cuenta de IOL que usa la IA. El enlace solo no alcanza, y sin costos estimados no se genera.
- **Canastas:** nacen con el dueño que las creó. Otra cuenta no las puede ver ni usar.
- **IAs habilitadas:** Claude, ChatGPT, Cursor, VS Code y las que corren en la propia computadora. La lista está en `oauth.ts`.
- **Qué se guarda (`almacen.ts`):** sesiones, canastas y órdenes confirmadas, cifradas con `TEAM_KEY`, en Postgres. Si se cambia `TEAM_KEY`, se pierde todo eso. En local va a `data/almacen.json`.
- **Costos:** el MCP de IOL no los informa. Se calculan con la cuenta de `IOL_USERNAME` y se avisa que son de referencia.

**Cuenta del equipo.** IOL solo da precios a alguien logueado, y la web la puede abrir cualquiera. Para esos casos se usa una cuenta fija nuestra. Se vincula una sola vez:
1. Copiar `TEAM_KEY` en Render: servicio `raglaton` > Environment.
2. Abrir `/api/iol/login`. La ventanita del navegador es nuestra, no de IOL: usuario cualquiera, contraseña la `TEAM_KEY`.
3. Entrar a IOL con la comitente de prueba, en modo Solo lectura.

Sin esto la web anda, pero quien no entró con su cuenta no ve precios ni gráficos.

## 4. Variables

| Variable | Dónde | Para qué |
|---|---|---|
| `TEAM_KEY` | Render (la genera sola) | Proteger la cuenta del equipo y cifrar lo guardado |
| `DATABASE_URL` | Render (la completa solo) | Postgres |
| `IOL_USERNAME`, `IOL_PASSWORD` | Render | Estimar costos por REST. Comitente de prueba |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Render, GitHub y `.env` | Embeddings. Token con permiso solo de Workers AI |
| `VECTOR_DATABASE_URL` | Solo `.env` | External Database URL de Render, para cargar los documentos y buscar en local. Necesita el puerto 5432: algunas redes wifi lo bloquean |
| `SEC_CONTACT` | GitHub y `.env` | Identificarnos ante la SEC |

`PUBLIC_URL` y `WEB_URL` no hacen falta en Render: se usa la dirección que asigna.

## 5. Cómo se deploya
1. En Render: New > Blueprint, elegir el repo y completar las variables. La configuración está en `render.yaml`.
2. Abrir `https://raglaton.onrender.com/api/iol/login` y entrar con la **comitente de prueba** del equipo. Una sola vez.
3. En Claude, agregar un conector personalizado con `https://raglaton.onrender.com/api/mcp` y entrar con la cuenta de IOL propia.
4. Configurar un monitor externo gratis (UptimeRobot o similar) que pida `/api/health` cada 10 minutos.

Los deploys siguientes son manuales, desde el panel de Render. Un reinicio no borra sesiones ni canastas.

**Para tener en cuenta en Render**
- El Blueprint tiene Auto Sync: pushear un cambio en `render.yaml` se aplica solo.
- Cambiar el `name` de un servicio no lo renombra, crea otro. Las sesiones y la URL cambian.
- Borrar un Blueprint no borra su servicio ni su base: se borran aparte, desde el Dashboard.
- Con una base gratis ya creada, la segunda falla y frena todo el sync.

## 6. Riesgos

| Riesgo | Qué hacemos |
|---|---|
| Render se duerme a los 15 min y tarda hasta 1 min en volver | El monitor externo |
| La base de Postgres vence a los 30 días | Alcanza para la hackathon. Después habría que crear otra o pagar |
| IOL no acepta la dirección de retorno pública | Ya aceptó registrar la nuestra y el login redirige bien; falta completarlo con una cuenta real. Si falla, la demo corre desde una Mac |
| Cloudflare no responde | No hay búsqueda por significado. Novedades, precios y citas siguen |

**Plan B:** Google Cloud Run con el modelo anterior (EmbeddingGemma 300M) adentro. Pide tarjeta y da unas 25 h/mes gratis con 4 GB. Obliga a rehacer la base.

## 7. Pasos
- [x] Login de IOL por usuario en el MCP, y sesiones y canastas persistentes
- [x] Clave del equipo, API sirviendo la web y `render.yaml`
- [x] Probar EmbeddingGemma 2 y escribir el cliente (`apps/api/src/embeddings.ts`)
- [x] Deployar en Render con datos de prueba
- [ ] Conectarlo a Claude y entrar con una cuenta de prueba real (hasta ahora se probó con un IOL simulado)
- [ ] Vincular la cuenta del equipo
- [ ] Monitor externo para que no se duerma
- [x] El server busca en Postgres con `pgvector`
- [x] Carga inicial: `VECTOR_DATABASE_URL` (External Database URL de Render) en `.env` y `pnpm --filter api cargar`. Antes de deployar
- [ ] Noticias cada 15 min en el server
- [ ] Action diario de documentos
