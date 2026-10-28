# Guía Operativa: Neurofinanzas del Gasto Hormiga + PostgreSQL (SQL)

**Proyecto Integrador:** *Neurofinanzas del gasto hormiga: cómo las compras impulsivas influyen en el bienestar de las finanzas personales*  
**Programas:** Psicología & Contaduría Pública · Universidad de San Buenaventura, Sede Bogotá (Pregrado 18–25 años)

---

## 1. Cómo iniciar la aplicación completa (Servidor + Base de Datos SQL)

Abre una terminal PowerShell en la carpeta `FINANZAS + PSICOLOGIA/preview` y ejecuta:

```powershell
cd "FINANZAS + PSICOLOGIA\preview"
node server.js
```

El servidor quedará activo en:
- **Dashboard Analítico + Regresión Múltiple + Consola SQL:** `http://localhost:3000`
- **Instrumento Móvil QR directo (3 Escalas + Voz Cualitativa):** `http://localhost:3000/?modo=stand`
- **Prototipo App de Seguimiento No Punitivo (Multi-cuenta + Pausa 10s):** `http://localhost:3000/?modo=app`

---

## 2. Cómo entran los estudiantes desde su celular (Código QR)

En la sección **2. Captura Móvil QR en Vivo** del Dashboard se genera automáticamente un **código QR escaneable**. Tienes **dos formas gratuitas** para que cualquier participante (18–25 años) entre desde su celular:

### Opción A — Celulares con datos móviles 4G/5G (Recomendada para el campus)
Abre una **segunda ventana de PowerShell** y ejecuta este comando gratuito (no requiere cuenta ni tarjeta):

```powershell
npx cloudflared tunnel --url http://localhost:3000
```

1. Aparecerá un enlace público seguro tipo `https://xxxx-xxxx.trycloudflare.com`.
2. En el Dashboard de `http://localhost:3000`, pega en la barra del QR:
   `https://xxxx-xxxx.trycloudflare.com/?modo=stand`
3. Pulsa **Generar QR**. Cualquier estudiante podrá escanearlo, responder en ~2 minutos los 3 instrumentos de la fase cuantitativa + reflexión cualitativa, recibir su **Perfil Neurofinanciero No Punitivo** y guardar sus datos automáticamente en SQL / PostgreSQL.

### Opción B — Misma Red Wi-Fi o Zona Portátil (Hotspot)
Si conectas el portátil al Hotspot Wi-Fi de tu celular y los participantes usan ese mismo Wi-Fi, el servidor detecta automáticamente tu IP local (ej. `http://192.168.x.x:3000/?modo=stand`) y genera el QR sin internet externo.

---

## 3. Cómo abrir y conectar PostgreSQL GRATIS (Supabase — 2 minutos)

La aplicación cuenta con **doble respaldo SQL**:
1. **Motor SQL Local Integrado (`db/neurofinanzas_expo.sqlite`)**: Funciona al instante sin instalar nada externo y ejecuta en tiempo real las correlaciones de Pearson ($r$), la regresión lineal múltiple ($R^2$, $\beta$), la selección de los 12–15 casos cualitativos de máxima variación y la consola SQL.
2. **PostgreSQL Real en la Nube Gratis con Supabase (`\$0 COP`)**: Ideal para ejecutar tus propias consultas SQL en **Supabase SQL Editor, pgAdmin 4 o DBeaver**.

### Paso a paso para activar PostgreSQL en Supabase:
1. Ingresa a [https://supabase.com](https://supabase.com) e inicia sesión gratis.
2. Crea un proyecto nuevo (ej. `neurofinanzas-usb`) en el **Free Plan**.
3. Ve a **SQL Editor → New Query**.
4. Pega el contenido de `FINANZAS + PSICOLOGIA/preview/sql/postgresql_supabase_setup.sql` (o pulsa **📋 Copiar Script SQL de Creación (DDL)** en el Dashboard) y haz clic en **Run**.
   - Se crearán la tabla `public.participantes_neurofinanzas`, los índices y las vistas `public.vw_emocion_por_categoria` y `public.vw_kpis_neurofinanzas`.
5. En Supabase ve a **Project Settings → API** y copia tu `Project URL` y tu clave `anon public`.
6. En el Dashboard (`http://localhost:3000`), despliega **🐘 Configurar Base de Datos PostgreSQL en la Nube Gratuita (Supabase)**, pega ambos valores y pulsa **🔌 Guardar y Probar Conexión PostgreSQL**.

> **¿Prefieres usar pgAdmin o DBeaver local?**  
> Haz clic en cualquier momento en **🐘 Descargar Dump .SQL (PostgreSQL)** (`http://localhost:3000/api/sql/export.sql`) para descargar el script `.sql` completo con el esquema y todos los `INSERT INTO public.participantes_neurofinanzas` recolectados.

---

## 4. Consultas SQL Clave para Sustentación (Objetivos 1, 2 y 3)

En `FINANZAS + PSICOLOGIA/preview/sql/consultas_presentacion_expo.sql` tienes las 8 consultas listas:

### Objetivo 1 — Brecha entre Percepción y Realidad Acumulativa
```sql
SELECT
  tramo_presupuesto,
  COUNT(*) AS estudiantes,
  ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM public.participantes_neurofinanzas), 1) AS porcentaje_muestra,
  SUM(CASE WHEN percepcion_impacto IN ('leve_moderado', 'nulo') THEN 1 ELSE 0 END) AS perciben_impacto_leve,
  SUM(CASE WHEN brecha_percepcion_realidad = TRUE THEN 1 ELSE 0 END) AS casos_con_brecha_subestimacion
FROM public.participantes_neurofinanzas
GROUP BY tramo_presupuesto
ORDER BY estudiantes DESC;
```

### Objetivo 2 — Gatillo Emocional × Categoría de Gasto Hormiga
```sql
SELECT
  emocion_detonante AS gatillo_emocional,
  categoria_gasto_hormiga AS producto_o_canal,
  COUNT(*) AS casos,
  ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM public.participantes_neurofinanzas), 1) AS porcentaje_muestra,
  ROUND(AVG(fuga_mensual_estimada_cop), 0) AS fuga_mensual_media_cop
FROM public.participantes_neurofinanzas
GROUP BY emocion_detonante, categoria_gasto_hormiga
ORDER BY casos DESC;
```

### Objetivo 3 — Selección de Submuestra Cualitativa de Máxima Variación (12–15 casos)
```sql
SELECT
  id, nivel_gasto_hormiga AS estrato_variacion, facultad, rango_edad,
  proporcion_presupuesto_pct AS pct_presupuesto,
  indice_bienestar_financiero AS bienestar_0a100,
  categoria_tematica, reflexion_posgasto
FROM public.participantes_neurofinanzas
WHERE candidato_fase_cualitativa = TRUE
ORDER BY nivel_gasto_hormiga ASC, proporcion_presupuesto_pct DESC
LIMIT 15;
```
