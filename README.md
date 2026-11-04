# Neurofinanzas del Gasto Hormiga — Expo San Buenaventura 2026

> **Cómo las compras impulsivas influyen en el bienestar de las finanzas personales en jóvenes universitarios (18–25 años).**  
> **Universidad de San Buenaventura — Sede Bogotá** · Programa de Contaduría Pública

Plataforma web ligera (cero dependencias externas) de recolección cuantitativa/cualitativa mediante **Código QR**, **App de Seguimiento Financiero No Punitivo**, **Póster Científico para Pantalla** y **Dashboard Estadístico + Laboratorio SQL** con persistencia dual en **SQLite** y **PostgreSQL (Supabase)**.

> **Alcance ético y legal:** Herramienta académica y educativa de finanzas conductuales (Ley 1581 de 2012 de Protección de Datos y Ley 1090 de 2006). No realiza diagnósticos clínicos ni sustituye acompañamiento profesional.

---

## Enlaces en Vivo (Producción)

| Módulo | Acceso | URL en Vivo |
| :--- | :--- | :--- |
| **1. Cuestionario QR (Modo Stand)** | Público (Celular / QR) | [/?modo=stand](https://neurofinanzas-gasto-hormiga-usb.onrender.com/?modo=stand) |
| **2. App de Seguimiento No Punitivo** | Público | [/?modo=app](https://neurofinanzas-gasto-hormiga-usb.onrender.com/?modo=app) |
| **3. Póster Científico para Pantalla** | Público (TV / Monitor, tecla `F` pantalla completa) | [/poster.html](https://neurofinanzas-gasto-hormiga-usb.onrender.com/poster.html) |
| **4. Panel Docente y Laboratorio SQL** | Protegido (`ADMIN_SECRET` / `X-Admin-Key`) | [/?modo=expo](https://neurofinanzas-gasto-hormiga-usb.onrender.com/?modo=expo) |

---

## ¿Qué hace cada módulo?

### 1. Cuestionario QR — Modo Stand (`/?modo=stand`)
Instrumento móvil de ~2 minutos diseñado para el stand universitario:
- **Calidad metodológica rigurosa:** Exige consentimiento informado activo, inicia sin respuestas preseleccionadas y valida cada paso antes de avanzar.
- **Criterios de inclusión y atención:** Verifica estudiante de pregrado (18–25 años) y 2 ítems de control de atención (`incluir_en_analisis`), entregando siempre retroalimentación educativa al visitante.
- **Brecha percepción–realidad sin sesgo:** Pregunta la percepción subjetiva del impacto **antes** de revelar el cálculo mensual/anual en COP.
- **Microexperimento aleatorio entre sujetos:** Asigna 50/50 entre condición **Control** y condición **Escasez/Urgencia** (*"Solo hoy · quedan 3 unidades"*), midiendo intención de compra (1–7) con explicación (*debriefing*) al cierre y orientación preventiva a Bienestar Universitario cuando el estrés financiero es alto.

### 2. App de Seguimiento No Punitivo (`/?modo=app`)
Prototipo de educación financiera cotidiana sin lenguaje culpabilizante:
- **Diseño 100% acromático (`0%` saturación cromática):** Reduce estímulos visuales promocionales.
- **Bolsillos por fuente de ingreso:** Beca/Subsidio, Apoyo Familiar, Trabajo Parcial y Efectivo.
- **Fricción positiva (Pausa de 10 s) y Modelo Circumplejo de Russell:** Registra valencia y activación emocional al comprar, parsea notificaciones SMS de bancos/billeteras en Colombia y evalúa arrepentimiento a las 24 horas.

### 3. Panel Docente y Laboratorio SQL (`/?modo=expo`)
Visible únicamente tras validación de clave administrativa en el servidor (`POST /api/admin/verify`):
- **Monitoreo en vivo (auto-refresco cada 5 s):** Avance muestral cuantitativo ($N = 250\text{–}300$) y submuestra cualitativa ($n = 12\text{–}15$).
- **Estadística inferencial en tiempo real:** Correlaciones de Pearson ($r$), Regresión Lineal Múltiple OLS ($R^2, \beta$), calidad de datos (`onlyValid=true`) y gráfico comparativo SVG del microexperimento.
- **Consola SQL interactiva (solo lectura `SELECT`):** 12 consultas oficiales sobre las tablas y vistas SQL + exportación directa a `.sql` y `.csv`.

### 4. Póster Divulgativo (`/poster.html` y PDF)
Diseñado para proyectarse en pantalla junto al stand con telemetría en vivo o imprimirse en alta resolución desde LaTeX.

---

## Arquitectura y Seguridad de Datos

```text
[ Celular QR / Stand ] ──► POST /api/stand/submit ──► participantes_neurofinanzas (45 cols) ──┐
                                                                                              ├──► PostgreSQL (Supabase)
[ App No Punitiva ]    ──► POST /api/app/expense  ──► gastos_app_no_punitiva      (22 cols) ──┘
                                                               │
[ Panel Docente / SQL ] ◄── X-Admin-Key requerida ◄────────────┘ (SQLite local modo WAL)
```

- **Cero dependencias externas en producción:** Construido íntegramente con módulos nativos de Node.js (`node:http`, `node:sqlite`, `node:test`) y JavaScript ES Modules en el navegador.
- **Blindaje de seguridad:**
  - Persistencia pública estrictamente **Append-Only** (visitantes solo pueden insertar registros nuevos; nunca modificar ni borrar).
  - Bloqueo `403 Forbidden` sobre archivos internos del servidor (`server.js`, `db/`, `package.json`, `.sqlite`, `test/`).
  - Credenciales de Supabase y clave docente almacenadas exclusivamente en el backend (nunca expuestas en el HTML).
  - Consola SQL restringida a sentencias únicas de lectura (`SELECT` / `WITH`) y limitador de tasa (*rate limiting*) por IP.

---

## Estructura del Repositorio

```text
├── package.json                                       # Scripts raíz (start, test, compile:latex)
├── render.yaml                                        # Configuración de despliegue continuo en Render
└── FINANZAS + PSICOLOGIA/
    ├── preview/                                       # Aplicación Full-Stack (Servidor + Frontend + SQL + Tests)
    │   ├── server.js                                  # Servidor HTTP, API REST y seguridad
    │   ├── index.html                                 # Interfaz principal (Stand, App y acceso Docente)
    │   ├── poster.html                                # Póster interactivo de pantalla completa para el stand
    │   ├── db/database.js                             # Motor SQLite, regresión OLS y conector Supabase
    │   ├── js/                                        # Motores de cálculo, modelo de Russell y vistas UI
    │   ├── css/                                       # Sistema de diseño acromático (0% saturación auditada)
    │   ├── sql/postgresql_supabase_setup.sql          # Esquema DDL completo para PostgreSQL / Supabase
    │   └── test/                                      # 152 pruebas automatizadas + suite adversarial
    ├── entregables_latex/                             # Documentos académicos en LaTeX y PDFs compilados
    │   ├── poster_neurofinanzas.pdf                   # Póster científico divulgativo en PDF (1 página)
    │   ├── arquitectura_y_flujo_neurofinanzas_usb.pdf # Manual técnico de arquitectura Frontend/Backend/SQL
    │   └── anteproyecto_neurofinanzas.pdf             # Documento formal del Proyecto Integrador
    └── docs/                                          # Marco teórico, modelo matemático y referencias APA
```

---

## Ejecución Local Rápida (Requisitos: Node.js 22+)

```bash
# 1. Clonar el repositorio
git clone https://github.com/Ivan-Developer-ict/neurofinanzas-gasto-hormiga-USB.git
cd neurofinanzas-gasto-hormiga-USB

# 2. Ejecutar las 152 pruebas automatizadas (43 suites)
npm test

# 3. Iniciar el servidor en http://localhost:3000
npm start
```

### Variables de Entorno (Opcionales en Producción / Render)

| Variable | Uso |
| :--- | :--- |
| `PORT` | Puerto HTTP del servidor (por defecto `3000`). |
| `ADMIN_SECRET` | Clave secreta para desbloquear el Panel Docente y Laboratorio SQL (`X-Admin-Key`). |
| `SUPABASE_URL` | URL del proyecto en Supabase para sincronización automática con PostgreSQL. |
| `SUPABASE_ANON_KEY` | Clave API del proyecto en Supabase (leída únicamente desde el servidor). |

Para crear o actualizar las tablas en Supabase, ejecuta en el **SQL Editor** el archivo [`FINANZAS + PSICOLOGIA/preview/sql/postgresql_supabase_setup.sql`](FINANZAS%20+%20PSICOLOGIA/preview/sql/postgresql_supabase_setup.sql).

---

## Equipo del Proyecto y Autorías

- **Desarrollo Integral de la App / Web y Psicología del Consumidor (todas las fases excepto investigación contable):**
  - **Iván Peña**
  - **Prof. José Harvey Sanabria Muñoz**
  - Asignaturas articuladas al Desarrollo de Software:
    - Psicología del Consumidor — Prof. José Harvey Sanabria Muñoz
    - Pensamiento Contable
    - Contabilidad para Pymes
- **Investigación y Dirección del Programa (Contaduría Pública):**
  - **Prof. Julio César Chamorro**
- **Investigación y Exposición en el Stand:**
  - **Iván Peña**
  - **Luisa Fernanda Rubiano Maldonado**
  - **Andrés Felipe Joya Vargas**

---

## Licencia

Distribuido bajo licencia **Apache 2.0**. Consulta [`FINANZAS + PSICOLOGIA/LICENSE`](FINANZAS%20+%20PSICOLOGIA/LICENSE).
