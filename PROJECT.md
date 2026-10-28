# Project: Neurofinanzas del gasto hormiga: cómo las compras impulsivas influyen en el bienestar de las finanzas personales

## Overview
Interdisciplinary Integrative Project (**Psychology & Public Accounting**, 4th Semester, **Universidad de San Buenaventura — Bogotá**, **Expo San Buenaventura 2026**) studying how ant expenses (*gasto hormiga*) and impulsive purchases influence perceived financial well-being in undergraduate students aged **18–25** under a **sequential explanatory mixed-methods design** ($N = 250\text{–}300$ quantitative + $n = 12\text{–}15$ maximum-variation qualitative subsample).

## Architecture
Zero-dependency, local-first + PostgreSQL-ready web platform built with native Vanilla ES Modules and Node.js (`v26.5.1` native `node:http`, `node:sqlite`, `node:test`):

1. **Neurofinance Engine (`FINANZAS + PSICOLOGIA/preview/js/engine/neurofinanzas.js`)**:
   - Models Objective 1 (ant-expense categories: coffee, snacks, transport, digital subscriptions, online shopping; weekly frequency, ticket, monthly/annual leakage, budget share `%`, and perception-vs-reality gap against the 71.7% / 28.2% / 64.5% benchmarks).
   - Models Objective 2 (Cognitive Financial Biases scale: immediate gratification, present bias, social approval; Emotional Triggers: stress, anxiety, reward; Perceived Financial Well-Being scale: financial stress, tranquility, saving capacity, future planning; Limbic Impulse vs. Prefrontal Regulation scores).
   - Models Objective 3 (Self-control strategies, thematic coding of open reflections, and eligibility for the 12–15 maximum-variation qualitative phase across Low, Medium, and High ant-spending strata).
2. **Relational SQL & Statistical Backend (`FINANZAS + PSICOLOGIA/preview/db/database.js`, `server.js`, `sql/`)**:
   - Embedded `node:sqlite` (`db/neurofinanzas_expo.sqlite`) mirroring `public.participantes_neurofinanzas` in PostgreSQL (`sql/postgresql_supabase_setup.sql`), with live Supabase PostgreSQL sync and `.sql` / `.csv` export.
   - Real-time **Pearson correlations ($r$)** and **Ordinary Least Squares Multiple Linear Regression ($R^2$, raw & standardized $\beta$)** predicting Perceived Financial Well-Being.
3. **Three Coordinated Views (`FINANZAS + PSICOLOGIA/preview/index.html`, `js/ui/`)**:
   - `/?modo=stand` (`stand-mobile-view.js`): 2-minute mobile QR survey applying the 3 quantitative scales + qualitative prompt and returning a non-punitive Neurofinancial Profile.
   - `/?modo=app` (`mobile-view.js`): Non-punitive tracking prototype with 0% chromatic saturation, 10-second prefrontal cognitive friction pause, Russell circumplex check-in, and multi-account budgeting for limited student incomes (*becas, apoyo familiar, trabajo parcial*).
   - `/?modo=expo` (`expo-view.js`): Live Stand & Academic Defense Dashboard with ISO/IEC 18004 QR generator, sample progress (`N / 250–300` & `n / 12–15`), OLS regression panel, interactive SQL console (`sql/consultas_presentacion_expo.sql`), 15 factors catalog, H1–H6 evaluator, and Colombian mental health helplines (`106`, `192`, `123`).
4. **Academic Deliverables (`docs/00-anteproyecto-neurofinanzas.md`, `entregables_latex/anteproyecto_neurofinanzas.tex`)**:
   - Official proposal in Markdown and publication-ready APA/USB LaTeX.
