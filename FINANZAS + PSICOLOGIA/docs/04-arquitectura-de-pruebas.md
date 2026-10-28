# Test Suite Ready — Hormiga Emocional Preview

**Project:** Hormiga Emocional (Web Preview & Expo San Buenaventura Presentation)  
**Location:** `FINANZAS + PSICOLOGIA/preview/`  
**Test Framework:** Native Node.js test runner (`node:test`, `node:assert/strict`)  
**Dependencies:** Zero external test libraries (no Jest, Mocha, or Vitest required)  

---

## 1. Test Suite Architecture & Command

The automated test suite is built exclusively with native Node.js built-ins and ES modules:

```bash
# Execute the entire test suite from FINANZAS + PSICOLOGIA/preview/
npm test

# Or directly via Node.js
node --test test/**/*.test.js
```

### Individual Suite Commands

```bash
# Tier 1: Canonical Section 4.9 Verification
node --test test/canonical-4-9.test.js

# Tier 2: Recurrence Detection, Low-Data Guardrail & Mood Repair Delta
node --test test/recurrence-guardrails.test.js

# Tier 3: CSV and Colombian Bank SMS Parsers
node --test test/parsers.test.js

# Tier 4: Automated CSS Saturation & Monochrome Design Audit
node --test test/css-saturation-audit.test.js
```

---

## 2. Test Coverage Matrix across Tiers 1–4

| Tier | Test File | Specification Source | Scope & Assertions |
|------|-----------|----------------------|--------------------|
| **Tier 1** | `test/canonical-4-9.test.js` | `03-modelo-emocional-financiero.md` §4.9 | **Exact Section 4.9 canonical dataset verification**:<br>• $T = \text{COP } 20.000$<br>• Expenses: A (8000, unplanned, $v=-2, a=5, \text{regret}=4$), B (12000, unplanned, $v=+1, a=2, \text{regret}=2$), C (25000, unplanned, $v=-1, a=4$), D (5000, planned, $v=-2, a=4$)<br>• **Exact assertions**: $H = 20.000$, $IGE = 0.40$, $share(\text{tension}) = 0.40$, $share(\text{calma}) = 0.60$, $share(\text{bajon}) = 0.0$, $share(\text{entusiasmo}) = 0.0$, $share(\text{neutral}) = 0.0$, $CA = 8.000$<br>• Circumplex quadrant mapping ($a_c = a - 3$) for A (tension), B (calma), C (tension), D (tension)<br>• Boundaries for $T$, $T+1$, $T-1$, planned toggle, non-positive amounts, zero division guards. |
| **Tier 2** | `test/recurrence-guardrails.test.js` | `03-modelo-emocional-financiero.md` §4.7, §4.8, §5 | **7-Day Rolling Recurrence & Guardrails**:<br>• Flags $\ge 3$ ant expenses in same category within 7 sliding days as recurring.<br>• Excludes planned expenses and amounts $> T$ from the 3-ant threshold.<br>• Exact boundary test: 7 days inclusive vs 7 days + 1 min exclusive.<br>• Low-data guardrail: $< 10$ check-in expenses triggers warning message ("Aún hay pocos datos") and suppresses percentage calculations.<br>• Mood repair delta $\Delta = valence\_after - valence$ for initial negative valence ($v < 0$). |
| **Tier 3** | `test/parsers.test.js` | `ORIGINAL_REQUEST.md` §R3, `02-plan-de-accion.md` §5 | **Data Ingestion Parsers**:<br>• Colombian Bank SMS: extracts COP amounts, payment channels, and merchant descriptions for Bancolombia, Nequi, Daviplata, and Dale!.<br>• Amount normalization: `$15.000`, `$ 20.000 COP`, `$8,500`, `$1.250.000` to integers.<br>• Automatic category inference for university student merchants (Tostao, Papelería, SITP, Oxxo, Corrientazo, Empanadas).<br>• CSV Importer: auto-detects delimiter (`,` or `;`), parses Colombian formats, handles quoted cells with commas, maps boolean variations (`si`/`no`, `true`/`false`, `1`/`0`).<br>• CSV Exporter: round-trip lossless export and re-import verification. |
| **Tier 4** | `test/css-saturation-audit.test.js` | `ORIGINAL_REQUEST.md` §R1, §R5 | **Zero-Saturation Achromatic Design Audit**:<br>• Static analysis of all CSS files in `preview/css/` (`variables.css`, `base.css`, `mobile.css`, `expo.css`, `components.css`) and inline styles in `index.html`.<br>• Enforces 0% saturation across hex (`#rgb`, `#rrggbb`), `rgb(x,x,x)`, `rgba(x,x,x,a)`, `hsl(_, 0%, _)`, `hsla(_, 0%, _, a)`.<br>• Enforces achromatic named colors only (`black`, `white`, `gray`, `silver`, `transparent`, `currentColor`).<br>• Adversarial tests verifying that chromatic colors (`#ff0000`, `coral`, `rgb(255,0,0)`) are strictly detected and rejected. |

---

## 3. Verification Instructions

1. **Environment Requirements**:
   - Node.js version 18.0.0 or newer (tested on Node.js v26.5.1).
   - No internet access required (zero telemetry, zero external dependencies).

2. **Run All Tests**:
   ```bash
   cd "FINANZAS + PSICOLOGIA/preview"
   node --test test/**/*.test.js
   ```

3. **Expected Results**:
   - Exit Code: `0`
   - All tests pass across all 4 suites.
   - Zero chromatic color violations detected across the entire stylesheet design system.
