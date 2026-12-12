# Raglaton: cómo usar el MCP

**IOL le dio manos a tu IA. Nosotros le exigimos pruebas.**

Raglaton es un MCP montado sobre el de IOL. Lo conectás a la IA que ya usás (Claude, ChatGPT, Cursor, etc.) y podés explorar ideas de inversión, leer qué informó cada empresa y preparar una compra.

La regla central: **sin una cita textual de un documento oficial, no se prepara la orden.** Lo controla nuestro servidor, no la IA.

| | |
|---|---|
| **URL del MCP** | `https://raglaton.onrender.com/api/mcp` |
| **Web** | https://raglaton.onrender.com |
| **Qué necesitás** | Una cuenta de IOL y una IA que acepte conectores MCP remotos |

## 1. Conectarlo

**Claude (web o escritorio)**
1. En la configuración, entrá a **Conectores** y elegí agregar un conector personalizado.
2. Nombre: `Raglaton`. URL: `https://raglaton.onrender.com/api/mcp`.
3. Tocá **Conectar** y entrá con tu cuenta de IOL.

**Claude Code**
```bash
claude mcp add --transport http raglaton https://raglaton.onrender.com/api/mcp
```
Después escribí `/mcp`, elegí `raglaton` y autenticate.

**Cursor** (`~/.cursor/mcp.json`)
```json
{
  "mcpServers": {
    "raglaton": { "url": "https://raglaton.onrender.com/api/mcp" }
  }
}
```

**ChatGPT, VS Code y otras:** agregá un servidor MCP remoto (HTTP) con la misma URL. No hace falta ninguna API key.

**Sobre el login**
- La contraseña se escribe en la página de IOL. Nosotros nunca la vemos.
- IOL te pide elegir un modo de acceso. Para preparar compras, elegí **Confirmar operaciones** o **Automático**. Para consultar alcanza con **Solo lectura**.
- En cualquiera de los modos, Raglaton no compra nada sin que confirmes en un enlace.

## 2. Probarlo en 5 minutos

Copiá estos mensajes en tu IA, en orden:

| # | Escribí | Qué vas a ver |
|---|---|---|
| 1 | "Creo que la IA va a necesitar muchísima energía. ¿Qué empresas están relacionadas?" | Empresas con citas de sus documentos, a favor y en contra, y su precio en IOL |
| 2 | "¿Qué pasó con YPF últimamente?" | Lo que dicen los medios y lo que informó la empresa, por separado, con fecha y link |
| 3 | "Agregá Pampa a una canasta con esa idea, usando una cita de su documento" | La cita verificada y un link para ver la canasta en la web |
| 4 | "Ahora agregá YPF usando como cita el título de una noticia" | **Rechazo:** una noticia es contexto, no prueba |
| 5 | "Prepará una compra de $50.000 de Galicia" | **Rechazo:** no tiene una cita verificada en la canasta |
| 6 | "Prepará una compra de $50.000 de Pampa" | Costos estimados, la cita que la respalda y el enlace para confirmar |

La IA también puede frenar los pasos 4 y 5 por su cuenta, antes de llamar a Raglaton. Si querés ver el rechazo del servidor, pedile que lo intente igual.

## 3. Cómo se llega a una compra

```
Idea ──► Evidencia ──► Canasta ──► Orden preparada ──► Confirmás vos ──► IOL
                          │               │
                 ¿la cita existe?   ¿tiene cita?
                  si no, rechaza    si no, rechaza
```

1. **Buscás** por idea, rubro o empresa.
2. **Elegís** qué agregar a la canasta. El servidor compara la cita con el documento: tiene que ser textual, de al menos 40 caracteres y de un documento de esa empresa.
3. **Decís el monto.** La IA tiene la instrucción de no sugerirlo ni completarlo.
4. **Revisás** costos y citas en el enlace.
5. **Confirmás**, con la misma cuenta de IOL. Nuestro enlace vence a los 5 minutos y sirve una sola vez. Si no confirmás, no se envía nada.

Si tu cuenta está en modo Confirmar operaciones, el enlace es el de IOL. Si está en Automático, es el nuestro.

## 4. Herramientas

No hace falta saber los nombres: la IA elige cuál usar según lo que pidas.

**Explorar e informarse**

| Herramienta | Para qué | Ejemplo |
|---|---|---|
| `buscar_evidencia` | Empresas relacionadas con una idea o rubro, con citas y precio | "¿Qué dicen las empresas sobre el precio del petróleo?" |
| `ultimas_novedades` | Lo último de una empresa, un rubro o el mercado | "¿Qué novedades hay en finanzas?" |
| `cotizar_lista` | Precio y puntas de hasta 20 activos a la vez | "¿A cuánto están GD30, AL30 y NVDA?" |
| `movimientos_del_mercado` | Qué se movió desde tu consulta anterior | "¿Qué cambió en esa lista desde recién?" |

**Canastas**

| Herramienta | Para qué | Ejemplo |
|---|---|---|
| `agregar_a_canasta` | Guardar una empresa con su cita verificada | "Agregala con esa cita" |
| `mis_canastas`, `ver_canasta` | Listar tus canastas o abrir una | "Mostrame mis canastas" |
| `editar_canasta` | Cambiar la idea | "Cambiale la idea a 'energía para la IA'" |
| `quitar_de_canasta` | Sacar una cita o una empresa | "Sacá NVIDIA" |
| `eliminar_canastas` | Borrar canastas, con tu confirmación | "Borrá la canasta de energía" |

**Cartera y órdenes**

| Herramienta | Para qué | Ejemplo |
|---|---|---|
| `mi_cartera` | Tus tenencias y saldos en IOL | "¿Qué tengo comprado?" |
| `evidencia_de_mi_cartera` | Lo último publicado sobre lo que tenés | "¿Qué informaron mis empresas este mes?" |
| `preparar_orden` | Costos y enlace de confirmación. Nunca ejecuta | "Prepará $50.000 de Pampa" |
| `mis_ordenes` | Lo que confirmaste desde nuestro enlace, con sus citas y su estado | "¿Por qué compré Pampa?" |

## 5. Qué cubre hoy

- **Con documentos (se pueden comprar desde Raglaton):** YPF, Pampa, TGS, Galicia, Macro, BBVA Argentina, Supervielle, Cresud, Loma Negra y NVIDIA.
- **Solo precios:** los demás activos de IOL que se puedan cotizar, como bonos, ONs, letras, CEDEARs y ETFs.
- **Prueba:** documentos oficiales publicados en la SEC y en CNV/BYMA.
- **Contexto:** título, resumen y link de notas de medios. Nunca habilitan una compra.
- **Desde Raglaton solo se prepara la compra.** Para vender, se usa IOL.
- **Costos:** son estimados con una cuenta de referencia. Tu comisión puede ser distinta.

## 6. Si algo falla

| Qué pasa | Qué hacer |
|---|---|
| Tarda en responder la primera vez | El servidor gratuito se duerme si nadie lo usa. Esperá hasta un minuto y probá de nuevo |
| Pide entrar otra vez | Venció la sesión de IOL. Volvé a conectar |
| "Conexión inválida" | Quitá el conector y agregalo de nuevo |
| "La cita no aparece en el documento" | La IA la tradujo o la resumió. Pedile que la copie textual, en el idioma original |
| "La orden no existe o venció" | Pasaron los 5 minutos o ya se usó. Pedile a la IA que la prepare de nuevo |
| "Esa IA no está habilitada" | Aceptamos Claude, ChatGPT, Cursor, VS Code y las que corren en tu computadora |

---

Información con fines informativos. No constituye asesoramiento financiero ni recomendación de inversión. Una cita prueba que la empresa lo dijo, no que sea una buena inversión: la decisión es siempre del usuario.
