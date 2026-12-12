# Deploy

> Decidido el 12/12/2026. Todo con planes gratis. Lo marcado **sin verificar** hay que confirmarlo antes de depender de eso.

**Idea central:** lo pesado es el modelo de embeddings, así que no lo corremos nosotros. Lo usamos por API y el server queda chico.

```
Mac (carga inicial, una vez) ──┐
GitHub Actions (cada día) ─────┼──► Base en Hugging Face ──► Server en Render ◄── IA del usuario / web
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
| Base LanceDB | Dataset **privado** en Hugging Face | Límite de tamaño **sin verificar** |
| Noticias | El server, cada 15 min | No usan vectores |

- **El mismo modelo para todo:** carga, documentos nuevos y preguntas. Si se cambia, hay que rehacer la base.
- **Los documentos no se actualizan en el server:** su disco se borra en cada reinicio y procesar balances ahí sería lento.
- **La base y los textos nunca van al repo**, que es público. Tampoco como artefactos de Actions.

## 2. Cómo se actualiza la base
1. La Mac genera la base y la sube a Hugging Face.
2. El server la baja al arrancar.
3. Cada día, Actions baja la base, suma lo nuevo, borra lo viejo (reglas en `base-vectorial.md`, sección 6) y la vuelve a subir.
4. Actions le avisa al server, que baja la versión nueva sin reiniciarse.
5. Las noticias las trae el server. Si se reinicia, las vuelve a bajar de los feeds.

## 3. Accesos
`TEAM_KEY` es la clave del equipo. Sin ella, el server no arranca en el deploy. En local es opcional.

| Qué | Acceso |
|---|---|
| Web, canasta, evidencia, novedades y precios | Abierto |
| `preparar_orden` y `mis_ordenes` | Solo conectando el MCP con `/api/mcp?clave=...` |
| `/api/iol/login` y `/api/iol/portfolio` | El navegador pide contraseña: es la `TEAM_KEY`, con cualquier usuario |
| `/api/ordenes/:id` | Quien tenga el link. Es imposible de adivinar, vence a los 5 minutos y solo se crea con la clave |

La URL con la clave es un secreto: no mostrarla en pantalla durante la demo.

## 4. Variables

| Variable | Dónde | Para qué |
|---|---|---|
| `TEAM_KEY` | Render (la genera sola) | Proteger la cuenta de IOL |
| `IOL_USERNAME`, `IOL_PASSWORD` | Render | Estimar costos por REST. Comitente de prueba |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Render, GitHub y `.env` | Embeddings. Token con permiso solo de Workers AI |
| `HF_TOKEN`, `HF_DATASET` | Render (lectura), GitHub y `.env` (escritura) | Bajar y subir la base |
| `SEC_CONTACT` | GitHub y `.env` | Identificarnos ante la SEC |

`PUBLIC_URL` y `WEB_URL` no hacen falta en Render: se usa la dirección que asigna.

## 5. Cómo se deploya
1. En Render: New > Blueprint, elegir el repo y completar las variables. La configuración está en `render.yaml`.
2. Abrir `https://<servicio>.onrender.com/api/iol/login` y entrar con la **comitente de prueba**.
3. En Claude, agregar un conector personalizado con `https://<servicio>.onrender.com/api/mcp?clave=<TEAM_KEY>`.
4. Configurar un monitor externo gratis (UptimeRobot o similar) que pida `/api/health` cada 10 minutos.

Los deploys siguientes son manuales, desde el panel de Render. **Después de cada deploy o reinicio hay que repetir el paso 2.**

## 6. Riesgos

| Riesgo | Qué hacemos |
|---|---|
| Render se duerme a los 15 min y tarda hasta 1 min en volver | El monitor externo |
| Un reinicio borra la sesión de IOL, las canastas y el historial de órdenes | No deployar cerca de la demo y entrar a IOL antes de empezar |
| IOL no acepta la dirección de retorno pública | Ya aceptó registrar una de `onrender.com`; falta probar el login completo. Si falla, la demo corre desde una Mac |
| Cloudflare no responde | No hay búsqueda por significado. Novedades, precios y citas siguen |

**Plan B:** Google Cloud Run con el modelo anterior (EmbeddingGemma 300M) adentro. Pide tarjeta y da unas 25 h/mes gratis con 4 GB. Obliga a rehacer la base.

## 7. Pasos
- [x] Clave del equipo, API sirviendo la web y `render.yaml`
- [x] Probar EmbeddingGemma 2 y escribir el cliente (`apps/api/src/embeddings.ts`)
- [ ] Deployar en Render con datos de prueba, entrar a IOL y conectarlo a Claude
- [ ] Carga inicial desde la Mac y subida a Hugging Face
- [ ] El server baja la base y busca en LanceDB
- [ ] Noticias cada 15 min en el server
- [ ] Action diario de documentos
