# Hacka IOL 2026

Hackathon de ~6 hs (12/12/2026): un producto sobre el MCP de IOL (preferido) o su API. Prioridad: demo que funcione, rápido y con pocos tokens.

**Producto:** un MCP montado sobre el de IOL. El usuario conecta su propia IA, explora por tema cualquier activo que opere IOL (acciones, CEDEARs, bonos, ONs, letras, ETFs), ve actualidad e invierte a partir de una idea.
Regla central: sin una cita verificada en un documento del emisor, no se prepara la orden de compra. Las noticias de medios son contexto, nunca prueba.
El foco es el MCP; la web lo apoya. Definición, decisiones abiertas y qué probar primero: `docs/producto.md`.

## Cómo trabajar
- Respuestas cortas, en español. Sin resúmenes largos, planes ni docs que nadie pidió.
- La solución más simple que sirva para la demo. Sin abstracciones "por las dudas", sin tests salvo lógica de plata o cálculos.
- Ante una duda menor, elegí y avisá en una línea. Preguntá solo si cambia el producto.
- No uses subagentes ni releas archivos que ya viste.
- Al terminar un cambio: `pnpm check`. Commits chicos, directo a `main`, solo cuando se pidan.

## Stack
Monorepo pnpm, todo TypeScript.
- `apps/web`: Vite + React + Tailwind 4, puerto 5173. Proxy de `/api` al back.
- UI: shadcn/ui (Base UI, estilo nova, íconos lucide) en `apps/web/src/components/ui`, import con `@/`. Ya están button, card, input, field, select, dialog, alert-dialog, table, tabs, badge, skeleton, spinner, chart y toast. Más: `pnpm dlx shadcn@latest add X -c apps/web`.
- `apps/api`: Hono en Node (tsx, sin build), puerto 3001. Rutas bajo `/api`.
- `apps/news`: recolector de documentos y noticias (SEC, CNV, BYMA, medios). Uso en su README.
- `apps/api/src/iol-mcp.ts`: sesiones del MCP de IOL. Adentro de `conSesion`, `iolMcp()` usa la cuenta de esa persona; afuera, la del equipo.
- `apps/api/src/oauth.ts`: login de la IA del usuario. `almacen.ts`: lo que sobrevive a un reinicio.
- `apps/api/src/iol.ts`: `iol<T>(path, method?, body?)`, cliente REST con login y refresh. Usa la cuenta del `.env`.

Comandos desde la raíz: `pnpm dev`, `pnpm check`, `pnpm build`. Dependencias: `pnpm --filter web add X`.

## Deploy
https://raglaton.onrender.com, en Render. Cuentas, variables y pasos en `docs/deploy.md`. No cambiar los `name` de `render.yaml` ni la `TEAM_KEY`.

## Skills
- `shadcn`: al armar UI con componentes. Para los ya instalados leé el archivo local en vez de bajar docs de la web. Registry por defecto: `@shadcn`, sin preguntar.
- `frontend-design`: una sola vez, al definir la identidad visual.
- `dataviz` para gráficos y `claude-api` si el producto usa Claude (vienen con Claude Code).

## IOL
- MCP: `docs/iol/mcp.md` (tools y auth). En Claude Code está como server `iol`.
- REST: buscá el endpoint en `docs/iol/README.md` y leé solo ese rango de líneas de `rest-api.md` (6500 líneas, nunca entero).
- WebSocket de market data: `docs/iol/websocket.md` (buscar con grep).
- No inventes endpoints, campos ni tools: verificalos en los docs.

## Reglas duras
- La cuenta del equipo opera en el mercado falso de la hackathon, con plata ficticia. No importa el rendimiento: si se pide comprar para probar el producto (cartera, gráficos), comprá sin miedo con `validate_order` + `place_order` (si pide DDJJ, `accept_ddjj` solo con OK del usuario). El resto de las operaciones (cauciones, FCI, stop loss) siguen bloqueadas en `.claude/settings.json`.
- En el producto, toda operación pasa por validar, mostrar costos y confirmación explícita del usuario.
- **No damos asesoramiento financiero: damos información con fuentes.** Es un límite legal. Ni las tools, ni la web, ni los textos dicen qué comprar, vender o mantener, cuánto poner ni qué va a rendir. No usar "recomendado", "conviene", "oportunidad" ni puntajes de inversión. Detalle en `docs/producto.md`, sección 4.
- **Todo tiene que poder deployarse para la entrega, en lo posible gratis.** Antes de sumar una dependencia o servicio, mirar memoria, costo y si funciona en un contenedor. Nada que solo ande en una Mac.
- Credenciales y tokens solo en el back y en `.env`. Nunca en el front, logs ni commits.
