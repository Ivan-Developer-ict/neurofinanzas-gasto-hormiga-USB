# Directorio Técnico y Académico — Neurofinanzas del Gasto Hormiga

> Para la guía general, enlaces en vivo y arquitectura completa del repositorio, consulta el [**README principal de la raíz (`../README.md`)**](../README.md).

## Contenido de esta Carpeta

| Ruta | Descripción |
| :--- | :--- |
| [`preview/`](preview/) | Aplicación web Full-Stack en Node.js nativo (`server.js`, `index.html`, `poster.html`, motor SQLite + conector Supabase PostgreSQL y 152 pruebas automatizadas). |
| [`entregables_latex/poster_neurofinanzas.pdf`](entregables_latex/poster_neurofinanzas.pdf) | Póster científico divulgativo en alta resolución para pantalla o impresión. |
| [`entregables_latex/arquitectura_y_flujo_neurofinanzas_usb.pdf`](entregables_latex/arquitectura_y_flujo_neurofinanzas_usb.pdf) | Documento unificado de arquitectura Frontend, Backend, ciberseguridad y flujo SQL. |
| [`entregables_latex/anteproyecto_neurofinanzas.pdf`](entregables_latex/anteproyecto_neurofinanzas.pdf) | Documento formal del Proyecto Integrador (Expo San Buenaventura 2026). |
| [`preview/sql/postgresql_supabase_setup.sql`](preview/sql/postgresql_supabase_setup.sql) | Esquema DDL de PostgreSQL (`public.participantes_neurofinanzas`, `public.gastos_app_no_punitiva` y vistas analíticas). |
| [`GUIA_POSTGRESQL_Y_EXPO.md`](GUIA_POSTGRESQL_Y_EXPO.md) | Guía operativa paso a paso para el día de la Expo y configuración de Supabase. |
| [`docs/`](docs/) | Marco teórico neurocognitivo, formalización matemática y referencias APA verificadas. |

## Comandos Rápidos desde `preview/`

```bash
cd preview
npm test        # Ejecuta las 152 pruebas automatizadas (43 suites)
node server.js  # Levanta el servidor local en http://localhost:3000
```

## Equipo y Créditos Oficiales

- **Expositores e Investigación en el Stand:** Iván Peña · Luisa Fernanda Rubiano Maldonado · Andrés Felipe Joya Vargas.
- **Construcción App/Web y Software:** Psicología del Consumidor · Pensamiento Contable · Contabilidad para Pymes.
- **Dirección de Proyecto, Programa e Investigación:** Prof. José Harvey Sanabria Muñoz · Prof. Julio César Chamorro.
