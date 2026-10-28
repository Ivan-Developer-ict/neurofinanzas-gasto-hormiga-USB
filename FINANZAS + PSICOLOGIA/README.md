# Neurofinanzas del gasto hormiga: cómo las compras impulsivas influyen en el bienestar de las finanzas personales

Plataforma de investigación mixta explicativa secuencial, captura móvil QR con respaldo en **SQL / PostgreSQL** y prototipo de seguimiento financiero **no punitivo** para estudiantes universitarios de pregrado (**18 a 25 años**) en la **Universidad de San Buenaventura — Sede Bogotá** (*Psicología & Contaduría Pública*).

> **Ética y alcance:** Herramienta académica y educativa con enfoque neurocognitivo (Ley 1090 de 2006 y Ley 1581 de 2012). No realiza diagnósticos clínicos ni sustituye acompañamiento profesional.

## Ejes del Proyecto Integrador

1. **Fase Cuantitativa ($N = 250\text{ a }300$, captura móvil QR en `/?modo=stand`):**
   - *Cuestionario de hábitos de gasto hormiga:* café, snacks, transporte, suscripciones y compras online; frecuencia semanal, ticket promedio, proporción del ingreso mensual (becas, apoyo familiar, trabajo parcial) y brecha entre percepción (“leve o moderado”) y realidad acumulativa.
   - *Escala de sesgos cognitivos financieros y factores emocionales:* gratificación inmediata, sesgo de presente y aprobación social + estrés, ansiedad y recompensa (interacción sistema límbico vs. corteza prefrontal).
   - *Escala de bienestar financiero percibido:* estrés financiero, tranquilidad, capacidad de ahorro y planificación futura, evaluada mediante análisis descriptivo, correlacional ($r$) y regresión lineal múltiple ($R^2, \beta$).
2. **Fase Cualitativa ($n = 12\text{ a }15$, muestreo de máxima variación):**
   - Selección automatizada de perfiles de bajo, medio y alto gasto hormiga y codificación temática preliminar (*función emocional del gasto, “gatillos” percibidos y barreras para el autocontrol*).
3. **Prototipo de Intervención No Punitiva (`/?modo=app`):**
   - Interfaz 100% acromática (`0%` saturación por defecto) para reducir hiperestimulación límbica, pausa prefrontal de 10 segundos y organización presupuestal por fuente de ingreso sin lenguaje culpabilizante.

## Documentación y Entregables

| Archivo | Descripción |
|---|---|
| [docs/00-anteproyecto-neurofinanzas.md](docs/00-anteproyecto-neurofinanzas.md) | Documento oficial del Proyecto Integrador (Problema, Justificación, Objetivos y Metodología) |
| [entregables_latex/anteproyecto_neurofinanzas.tex](entregables_latex/anteproyecto_neurofinanzas.tex) | Versión editorial en **LaTeX** lista para compilar a PDF en Overleaf o Tectonic |
| [GUIA_POSTGRESQL_Y_EXPO.md](GUIA_POSTGRESQL_Y_EXPO.md) | Guía paso a paso del código QR móvil, conexión a PostgreSQL (Supabase) y consultas SQL |
| [preview/sql/postgresql_supabase_setup.sql](preview/sql/postgresql_supabase_setup.sql) | Esquema DDL de PostgreSQL (`public.participantes_neurofinanzas` y vistas analíticas) |
| [preview/sql/consultas_presentacion_expo.sql](preview/sql/consultas_presentacion_expo.sql) | 8 consultas SQL alineadas con los Objetivos Específicos 1, 2 y 3 |
| [docs/01-factores-psicologicos.md](docs/01-factores-psicologicos.md) | Marco teórico de 15 factores neurocognitivos, afectivos y conductuales |
| [docs/03-modelo-emocional-financiero.md](docs/03-modelo-emocional-financiero.md) | Formalización matemática de métricas afectivo-financieras |
| [docs/referencias.md](docs/referencias.md) | Bibliografía académica APA con DOI verificados |

## Ejecución Rápida

```powershell
cd "preview"
npm test
node server.js
```

## Licencia

Apache License 2.0. Ver [LICENSE](LICENSE).
