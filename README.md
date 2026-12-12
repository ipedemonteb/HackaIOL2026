# Hacka IOL 2026

Requiere Node 22.12+ y pnpm 10.

```bash
pnpm install
cp .env.example .env   # completar credenciales si se usa la REST API
pnpm dev               # web: http://localhost:5173, api: http://localhost:3001/api
```

`pnpm check` corre tipos y lint. `pnpm build` compila el front.

Para usar el MCP de IOL en Claude Code: `/mcp`, elegir `iol` y autenticarse con la **comitente de prueba** de la hackathon, no con una cuenta personal.

Docs de IOL en [`docs/iol`](docs/iol/README.md).
