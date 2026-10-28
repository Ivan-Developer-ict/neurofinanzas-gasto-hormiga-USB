# 02 · Plan de acción paso a paso

**Proyecto:** Hormiga Emocional (nombre provisional) · **Versión:** 1.0 · **Creado:** 16-oct-2026
**Ventana total:** 28 días (16-oct → 12-nov-2026) · **Reparto:** ≈ 79 % planeación (D1–D22) / ≈ 21 % construcción (D23–D28)

## 1. Visión y alcance

**Visión.** Una app móvil **open source** que ayuda a universitarios a entender cómo sus emociones se relacionan con sus gastos hormiga, **sin salir del teléfono** (local-first).

**Pregunta central.** ¿Cómo puede cuantificarse la emoción de forma simple y conectarla con la conducta de gasto, para que la persona gane autoconocimiento?

**Dentro del alcance v0.1 (prototipo para la Expo):** registro rápido de gastos, check-in emocional, panel emoción × gasto, importación CSV, datos locales, exportar/borrar.
**Fuera del alcance v0.1:** Open Banking, wearables, IA/NLP, nube, iOS, intervenciones avanzadas, validación clínica.

## 2. Decisiones tomadas

| Tema | Decisión | Estado |
|---|---|---|
| Plazo | < 1 mes | Confirmada |
| Fuente de datos financieros | Registro manual + CSV/SMS pegado | Confirmada |
| Medición de emoción | Check-in de ~5 s (valencia + activación + etiqueta) | Confirmada |
| Tecnología | Flutter (Dart), Android primero, Flutter Web como respaldo de demo | Confirmada |
| Público / moneda | Universitarios en Colombia, COP | Confirmada |
| Idioma de documentos | Español, APA | Confirmada |
| Privacidad | Local-first, sin cuentas ni servidor | Confirmada |
| Nombre | *Hormiga Emocional* (provisional) | **Por confirmar** |
| Licencia | Apache-2.0 | **Por confirmar** (alternativa: AGPL-3.0) |
| Dispositivo de demo | Android por USB; respaldo en navegador | **Por confirmar** |
| Revisión de psicología | Docs 01 y 03 | **Por asignar** |
| Intervención en MVP | Una pausa de reflexión opcional de 10 s | **Por confirmar** |
| Formato de la Expo | Póster / demo en vivo / video | **Por definir** |

## 3. Roles sugeridos

| Rol | Responsabilidad | Quién |
|---|---|---|
| Líder de producto | Alcance, prioridades, decisiones | *por asignar* |
| Psicología | Validar factores, emociones, lenguaje, ética | *por asignar* |
| Finanzas / economía | Definición de gasto hormiga, categorías, métricas | *por asignar* |
| Desarrollo | Arquitectura, app, pruebas, CI | *por asignar* |
| Diseño / UX | Flujos, wireframes, accesibilidad | *por asignar* |

## 4. Cronograma

### Fase 0 · Alineación y base (D1–D2, 16–17 oct)

| Paso | Entregable | Hecho cuando | Estado |
|---|---|---|---|
| 0.1 | Respuestas a preguntas de alcance | Decisiones registradas | ✅ |
| 0.2 | Plan de implementación aprobado | Aprobado | ✅ |
| 0.3 | Estructura del repositorio + README + licencia | Carpeta creada | ✅ |

### Fase 1 · Fundamentos psicológicos (D3–D8, 18–23 oct)

| Paso | Entregable | Hecho cuando | Estado |
|---|---|---|---|
| 1.1 | Bibliografía verificada ([referencias.md](referencias.md)) | DOI comprobados | ✅ (34 con DOI verificado + 3 por verificar) |
| 1.2 | Borrador de [01-factores-psicologicos.md](01-factores-psicologicos.md) | 15 factores completos | ✅ v0.9 |
| 1.3 | Fuentes primarias sobre gasto hormiga en Colombia | ≥ 3 fuentes citables | ⏳ |
| 1.4 | Revisión por psicología y versión 1.0 | Comentarios incorporados | ⏳ (D8) |

### Fase 2 · Modelo emocional y producto (D9–D15, 24–30 oct)

| Paso | Entregable | Hecho cuando | Estado |
|---|---|---|---|
| 2.1 | [03-modelo-emocional-financiero.md](03-modelo-emocional-financiero.md) | Variables, fórmulas y ejemplo de prueba | ✅ v0.9 |
| 2.2 | `04-producto-ux.md`: personas, recorridos, wireframes de 5 pantallas | Wireframes revisados | ⏳ |
| 2.3 | Revisión de psicología (emociones) y finanzas (hormiga) | Modelo congelado v1 | ⏳ (D15) |

### Fase 3 · Arquitectura, validación y backlog (D16–D22, 31 oct–6 nov)

| Paso | Entregable | Hecho cuando | Estado |
|---|---|---|---|
| 3.1 | `05-arquitectura-tecnica.md` + esquema de datos | Diagrama y tablas aprobados | ⏳ |
| 3.2 | `06-validacion-etica-privacidad.md`, consentimiento, guion de pruebas | Documentos listos | ⏳ |
| 3.3 | `07-backlog-mvp.md`: historias, criterios de aceptación, estimación | Backlog priorizado | ⏳ |
| 3.4 | **Preparar entorno:** Flutter, Android SDK, emulador, "hola mundo", CI base | `flutter doctor` sin errores | ⏳ (D22) |
| 3.5 | `08-guia-demo-expo.md` | Guion de 3 min | ⏳ |

### Fase 4 · Construcción del MVP (D23–D28, 7–12 nov)

| Día | Foco | Hecho cuando |
|---|---|---|
| D23 | Proyecto Flutter, Drift, tema, navegación | La app arranca |
| D24 | Registro de gasto + check-in emocional | Flujo ≤ 10 s |
| D25 | Panel emoción × gasto + datos de demostración | Gráficas con datos semilla |
| D26 | Importar CSV / SMS pegado + recordatorio 24 h | Importa un extracto de ejemplo |
| D27 | Pruebas, pulido, exportar/borrar, APK | Pruebas pasan; APK instalable |
| D28 | Ensayo de demo, póster/video, publicar repositorio | Demo de 3 min ensayada |

## 5. MVP (MoSCoW)

- **Must:** registrar gasto; check-in valencia/activación/emoción/disparador; marcar planeado; panel por cuadrante emocional y por hora; datos 100 % locales; exportar y borrar todo.
- **Should:** importar CSV; recordatorio a 24 h (arrepentimiento y `valence_after`); pausa de reflexión de 10 s.
- **Could:** metas de ahorro; modo oscuro; insignias.
- **Won't (v0.1):** Open Banking, wearables, IA/NLP, nube, iOS.

## 6. Criterios de "hecho" por tipo de entregable

- **Documento:** claims con cita verificada o marcados como hipótesis; límites declarados; revisado por al menos una persona del área.
- **Código:** `flutter analyze` sin errores; pruebas unitarias de métricas y del parser; sin llamadas de red.
- **Demo:** recorrido registrar → check-in → panel en < 1 min en dispositivo real.

## 7. Riesgos y mitigación

| Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|
| Solo 6 días para construir | Alta | Alto | MVP mínimo, datos semilla, Flutter Web de respaldo |
| Falla el entorno Flutter/Android | Media | Alto | Instalar en D22; probar en navegador |
| No hay cifras colombianas confiables | Alta | Medio | Declarar el vacío; no usar fuentes secundarias como dato duro |
| Emoción autorreportada es ruidosa | Alta | Medio | Declarar límites; arrepentimiento diferido |
| Fatiga del check-in | Media | Alto | ≤ 2 campos obligatorios; valores recordados |
| Datos emocionales sensibles | Media | Alto | Local-first; exportar/borrar; sin analítica |
| Sin revisor de psicología a tiempo | Media | Alto | Asignar persona en D1–D2; revisión en D8 y D15 |
| Alcance crece (scope creep) | Alta | Alto | Backlog MoSCoW; cambios solo con decisión explícita |

## 8. Ética, privacidad y seguridad (resumen; detalle en doc 06)

- Sin cuentas, sin red, sin analítica de terceros en v0.1.
- Los datos emocionales se tratan como **sensibles**; consultar el alcance de la **Ley 1581 de 2012** (Habeas Data) con asesoría antes de recolectar datos de terceros.
- Si se prueba con personas, **consentimiento informado** y consulta con el comité de ética de la universidad.
- Aviso de **no diagnóstico** y recursos de ayuda en pantalla. Líneas informadas públicamente (⚠️ verificar vigencia antes de publicar): **Línea 106** (Bogotá) y **Línea 192, opción 4** (Ministerio de Salud); **123** para emergencias.

## 9. Gobernanza open source

- Licencia: Apache-2.0 (por confirmar). Archivos: `LICENSE`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`.
- Ramas: `main` estable; trabajo en ramas `feat/...`, `docs/...`; revisión por *pull request*.
- Issues con etiquetas: `psicología`, `finanzas`, `ux`, `app`, `docs`, `good first issue`.
- Contribuciones de contenido psicológico deben incluir **cita verificable**.

## 10. Roadmap posterior a la Expo

| Versión | Contenido | Condición |
|---|---|---|
| v0.2 | Metas de ahorro, pausa de reflexión mejorada, accesibilidad, inglés | Retroalimentación de la Expo |
| v0.3 | Prueba piloto de 1–2 semanas con universitarios | Aval ético |
| v0.4 | Intervenciones adaptativas simples (JITAI) basadas en patrones | Resultados del piloto |
| v0.5 | iOS; exportar datos anonimizados *voluntarios* para investigación | Revisión legal/ética |
| v1.0 | Validación psicométrica de escalas; sincronización cifrada opcional | Equipo de investigación |

## 11. Registro de decisiones

| Fecha | Decisión | Motivo |
|---|---|---|
| 16-oct-2026 | Local-first, sin servidor | Privacidad de datos emocionales y plazo corto |
| 16-oct-2026 | Drift (SQLite) sobre Isar | Mantenimiento más estable y migraciones robustas |
| 16-oct-2026 | Tratar "agotamiento del ego" como hipótesis disputada | Replicación multicentro sin efecto consistente (Hagger et al., 2016) |
| 16-oct-2026 | No usar cifras colombianas de fuentes secundarias | Falta de fuente primaria verificable |
