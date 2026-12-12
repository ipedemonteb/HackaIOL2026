# news

```bash
pnpm --filter news fetch-news -- --only-one
pnpm --filter news fetch-news -- --source=ambito --only-one
pnpm --filter news fetch-news -- --group=media
pnpm --filter news fetch-news -- --source=cnv --source=sec
pnpm --filter news fetch-news -- --source=byma
pnpm --filter news fetch-news -- --source=byma-notices
pnpm --filter news fetch-news -- --source=byma --only-one
pnpm --filter news fetch-news -- --list
pnpm --filter news fetch-news -- --help
```

Sumar empresas: agregarlas en `apps/api/src/instrumentos.ts` y correr (necesita `SEC_CONTACT`, y una red que deje salir al puerto 5432):

```bash
pnpm --filter news fetch-news -- --source=sec
pnpm --filter news vector
pnpm --filter api cargar -- --dry-run
pnpm --filter api cargar
```
