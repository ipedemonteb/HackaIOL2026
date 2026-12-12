# Hacka IOL 2026

Un MCP montado sobre el de IOL, más una web que lo acompaña. En producción: https://raglaton.onrender.com

## Conectar el MCP a tu IA

URL del MCP: `https://raglaton.onrender.com/api/mcp`

Al conectarlo, la IA abre el login de IOL. Entrá con tu cuenta, o con la **comitente de prueba** de la hackathon, en el mismo navegador donde empezó el login. Nosotros no vemos la contraseña.

- **Claude (web o escritorio):** Configuración > Conectores > Agregar conector personalizado, pegar la URL y conectar.
- **Claude Code:**
  ```bash
  claude mcp add --transport http raglaton https://raglaton.onrender.com/api/mcp
  ```
  Después, `/mcp`, elegir `raglaton` y autenticarse.
- **ChatGPT:** Configuración > Aplicaciones y conectores > Avanzado > activar Modo desarrollador. Después, crear un conector con la URL y autenticación OAuth.
- **Cursor:** en `~/.cursor/mcp.json`:
  ```json
  { "mcpServers": { "raglaton": { "url": "https://raglaton.onrender.com/api/mcp" } } }
  ```
- **VS Code (Copilot):** en `.vscode/mcp.json`:
  ```json
  { "servers": { "raglaton": { "type": "http", "url": "https://raglaton.onrender.com/api/mcp" } } }
  ```

Solo se aceptan las IAs de la lista de `apps/api/src/oauth.ts`. Las demás reciben "Esa IA no está habilitada para conectarse".

## Usar la web

1. Abrir https://raglaton.onrender.com
2. Sin entrar se ven precios e históricos.
3. Para ver tu cartera y tus canastas, tocá **Entrar con IOL**.
4. El MCP da dos tipos de links:
   - Uno a la canasta en la web (`/canasta/<id>`).
   - Otro para confirmar una orden (`/api/ordenes/<id>`), con los costos y las citas. Pide entrar en la web con la misma cuenta de IOL que usa la IA. Vence a los 5 minutos; si no se confirma, no se envía nada.

## Correr en local

Requiere Node 22.12+ y pnpm 10.

```bash
pnpm install
cp .env.example .env   # completar lo que se use (detalle en el archivo)
pnpm dev               # web: http://localhost:5173, api: http://localhost:3001/api
```

- **MCP local:** `http://localhost:3001/api/mcp`, conectado igual que arriba.
- **Cuenta del equipo:** sirve para que la web muestre precios sin login. Se vincula una sola vez, abriendo http://localhost:3001/api/iol/login y entrando con la comitente de prueba. Si hay `TEAM_KEY`, primero el navegador pide usuario y contraseña: el usuario puede ser cualquiera y la contraseña es la `TEAM_KEY`.

`pnpm check` corre tipos y lint. `pnpm build` compila el front.

El MCP de IOL también está en Claude Code como server `iol` para desarrollar: `/mcp`, elegir `iol` y entrar con la comitente de prueba, no con una cuenta personal.

Deploy en [`docs/deploy.md`](docs/deploy.md). Docs de IOL en [`docs/iol`](docs/iol/README.md).
