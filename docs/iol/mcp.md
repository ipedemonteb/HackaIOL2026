# MCP de IOL

Fuente: https://mcp.invertironline.com/documentacion-tecnica

- En la hackathon la cuenta opera en un mercado falso, con plata ficticia (12/12/2026: $10.000.000 y US$ 10.000, sin tenencias).
- URL: `https://mcp.invertironline.com` (Streamable HTTP)
- Auth: OAuth 2.0 authorization code + PKCE (S256), cliente público (sin secret), refresh token. Registro dinámico en `/register`. Metadata en `/.well-known/oauth-authorization-server`.
- Modo de acceso, lo elige el usuario al vincular: Automático, Confirmar operaciones (se ejecuta desde un link de un solo uso) o Solo lectura. En los dos últimos, las tools de ejecución directa no están disponibles.

## Solo lectura (22)
- Cuenta: `get_portfolio`, `get_balance` (T0-T3, ARS/USD), `get_activities`, `get_order_status`, `get_stop_loss_and_take_profit`
- Mercado: `get_asset_quote` (precio + puntas), `get_asset_info`, `get_price_history` (OHLCV), `get_options_chain` (con griegas), `get_next_corporate_events` (dividendos)
- Caución: `get_caucion_rates` (próximos 3 días hábiles), `get_caucion_rate` (plazo puntual)
- Renta fija: `get_fixed_income_analytics` (TIR, duration, paridad, flujos), `simulate_fixed_income_by_amount`, `simulate_fixed_income_by_nominals`
- Curvas: `get_yield_curves`, `get_yield_curve`, `get_yield_curve_history`, `get_yield_curve_instruments`, `simulate_yield_curve`
- Otros: `get_fci_funds`, `get_ddjj`

## Validación, no envían nada (4)
`validate_order`, `validate_caucion`, `validate_fci_subscription`, `validate_fci_redemption`

## Operativas, ejecutan de verdad en el mercado falso (8)
`accept_ddjj`, `place_order`, `cancel_order`, `place_caucion`, `subscribe_fci`, `redeem_fci`, `create_stop_loss_or_take_profit`, `delete_stop_loss_or_take_profit`

Flujo: validar, mostrar costos y DDJJ al usuario, confirmación explícita, ejecutar.
