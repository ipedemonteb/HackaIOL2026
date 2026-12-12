# Índice REST API IOL

Base: `https://api.iolinversiones.com`. Leé solo las líneas indicadas de `rest-api.md`, nunca el archivo entero.

| Método | Path | Qué hace | Líneas |
|---|---|---|---|
| GET | `/health` | Verificación de estado | 87-175 |
| POST | `/auth/token` | Obtener o refrescar token de autenticación | 176-302 |
| GET | `/broker/accounts/{country}/balances` | Obtener Saldos de Cuenta | 303-438 |
| GET | `/broker/accounts/{country}/positions` | Obtener Posiciones | 439-782 |
| GET | `/broker/accounts/activities` | Obtener Actividades de Cuenta | 783-996 |
| GET | `/broker/accounts/activities/operations` | Obtener Operaciones de Trading | 997-1266 |
| GET | `/broker/accounts/{country}/portfolio/history` | Obtener Evolución de la Cuenta | 1267-1488 |
| POST | `/broker/orders` | Crear Nueva Orden | 1489-1780 |
| POST | `/broker/orders/estimate` | Estimar Costos de Orden | 1781-2100 |
| DELETE | `/broker/orders/{order_id}` | Cancelar Orden | 2101-2207 |
| GET | `/broker/market-data/{symbol}/quote` | Obtener Cotización de Mercado | 2208-2414 |
| GET | `/broker/market-data/{symbol}/depth` | Obtener Order Book | 2415-2593 |
| GET | `/broker/market-data/screener` | Screener de Mercado | 2594-2817 |
| GET | `/broker/market-data/{symbol}/options` | Obtener Cadena de Opciones | 2818-3029 |
| GET | `/broker/market-data/repos/terms` | Obtener Plazos de Caución | 3030-3150 |
| GET | `/broker/market-data/repos/quotes` | Obtener Order Book de Cauciones | 3151-3289 |
| GET | `/broker/market-data/{symbol}/bars` | Obtener Datos Históricos OHLCV | 3290-3459 |
| GET | `/broker/assets/{symbol}` | Obtener Detalles del Asset | 3460-3613 |
| GET | `/broker/assets/types` | Obtener Tipos de Assets | 3614-3719 |
| GET | `/broker/assets/panels` | Obtener Paneles de Trading | 3720-3831 |
| POST | `/broker/repos/estimate` | Estimar Costos de Caución | 3832-4050 |
| POST | `/broker/repos` | Crear Caución | 4051-4257 |
| DELETE | `/broker/repos/{order_id}` | Cancelar Caución | 4258-4364 |
| POST | `/broker/mutual-funds/subscriptions` | Suscribirse a un FCI | 4365-4551 |
| POST | `/broker/mutual-funds/subscriptions/validate` | Validar Suscripción a un FCI | 4552-4721 |
| POST | `/broker/mutual-funds/redemptions` | Rescatar un FCI | 4722-4923 |
| POST | `/broker/mutual-funds/redemptions/validate` | Validar Rescate de un FCI | 4924-5108 |
| DELETE | `/broker/mutual-funds/{transaction_id}` | Cancelar Suscripción o Rescate de FCI | 5109-5215 |
| POST | `/broker/watchlists` | Crear Lista de Favoritos | 5216-5521 |
| GET | `/broker/watchlists` | Obtener Listas de Favoritos | 5522-5725 |
| GET | `/broker/watchlists/{watchlist_id}` | Obtener Lista de Favoritos | 5726-5943 |
| PUT | `/broker/watchlists/{watchlist_id}` | Renombrar Lista de Favoritos | 5944-6100 |
| DELETE | `/broker/watchlists/{watchlist_id}` | Eliminar Lista de Favoritos | 6101-6206 |
| POST | `/broker/watchlists/{watchlist_id}/items` | Agregar Asset a Lista de Favoritos | 6207-6383 |
| DELETE | `/broker/watchlists/{watchlist_id}/items/{symbol}` | Quitar Asset de Lista de Favoritos | 6384-6511 |
