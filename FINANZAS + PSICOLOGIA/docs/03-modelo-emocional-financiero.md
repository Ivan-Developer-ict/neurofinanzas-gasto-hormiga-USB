# 03 · Modelo emocional-financiero

**Versión:** 0.9 (borrador para revisión por psicología) · Depende de [01-factores-psicologicos.md](01-factores-psicologicos.md)

## 1. Objetivo

Definir **cómo se cuantifica la emoción** asociada a cada gasto y **qué métricas** derivadas conectan emoción con conducta de gasto, de forma que sean:

- **Rápidas** de capturar (≤ 5 s por gasto).
- **Fundamentadas** en modelos conocidos de la psicología.
- **Calculables** de manera determinista (probables con pruebas unitarias).
- **Honestas** sobre sus límites.

## 2. Base teórica de la medición

| Elemento | Fuente | Uso en la app |
|---|---|---|
| Modelo circumplejo del afecto: toda emoción se ubica en dos ejes, **valencia** (agrado–desagrado) y **activación** (calma–energía) | Russell (1980) | Estructura del check-in |
| Escalas pictográficas tipo SAM (rápidas, poco dependientes del idioma) | Bradley & Lang (1994) | Iconografía de las escalas |
| Muestreo ecológico momentáneo: registrar el estado **en el momento**, en la vida real, reduce el sesgo de recuerdo | Shiffman et al. (2008) | Check-in inmediato al gasto |
| Intervenciones adaptativas "justo a tiempo" | Nahum-Shani et al. (2018) | Roadmap (v2) |

> Nota: se usa una **adaptación propia, simplificada**, inspirada en SAM; no es el instrumento SAM original ni está validada psicométricamente en esta versión.

## 3. Check-in emocional (por gasto)

| Campo | Tipo | Valores | Obligatorio | Nota |
|---|---|---|---|---|
| `valence` | entero | −2, −1, 0, +1, +2 | Sí | 😖 muy mal → 😄 muy bien |
| `arousal` | entero | 1 … 5 | Sí | 😴 muy tranquilo → ⚡ muy activado |
| `emotion` | texto (catálogo) | ver sec. 3.1 | No | Granularidad en lenguaje cotidiano |
| `trigger` | texto (catálogo) | ver sec. 3.2 | No | Qué lo motivó |
| `planned` | booleano | sí / no | Sí | ¿Estaba planeado? |
| `regret` | entero | 1 … 5 | No (a las 24 h) | 1 = sin arrepentimiento |
| `valence_after` | entero | −2 … +2 | No (a las 24 h) | ¿Cómo me siento ahora? (prueba de "reparación del ánimo") |

### 3.1 Catálogo de emociones (propuesto, por validar con psicología)

Se centra la activación en 0 (`a = arousal − 3`). Las etiquetas se asignan a un cuadrante **por defecto** y el usuario ya marca valencia/activación; la etiqueta no sobrescribe esos valores.

| Cuadrante | Valencia | Activación | Etiquetas |
|---|---|---|---|
| **Tensión** | < 0 | > 0 | estrés, ansiedad, frustración/ira |
| **Bajón** | < 0 | < 0 | tristeza, soledad, aburrimiento, cansancio |
| **Entusiasmo** | > 0 | > 0 | emoción, celebración/premio, antojo alegre |
| **Calma** | > 0 | < 0 | tranquilidad, contento, gratitud |

Si la valencia es 0 o la activación es 3, el gasto se clasifica como **neutral** en ese eje (no se fuerza a un cuadrante).

### 3.2 Catálogo de disparadores (propuesto)

`estudio/exámenes`, `social/amigos`, `hambre/sed`, `aburrimiento`, `recompensa/premio`, `publicidad/oferta`, `hábito/rutina`, `cansancio`, `otro`.

## 4. Definiciones y fórmulas

Sea `T` el umbral de gasto hormiga (por defecto **COP 20.000**, configurable).

**4.1 Gasto hormiga**

```
hormiga(e) = (e.amount ≤ T) AND (e.planned = false)
```

**4.2 Cuadrante emocional** de un gasto con check-in `(v, a)` donde `a_c = a − 3`:

```
si v = 0 o a_c = 0  →  "neutral"
v < 0 y a_c > 0     →  "tension"
v < 0 y a_c < 0     →  "bajon"
v > 0 y a_c > 0     →  "entusiasmo"
v > 0 y a_c < 0     →  "calma"
```

**4.3 Gasto hormiga total** (periodo P):

```
H = Σ amount(e)  para e en P con hormiga(e)
```

**4.4 Índice de gasto emocional (IGE).** Proporción del gasto hormiga hecha con valencia negativa:

```
IGE = Σ amount(e) | hormiga(e) ∧ v(e) ≤ −1   /   H        (si H = 0, IGE = 0)
```

**4.5 Distribución por cuadrante:**

```
share(q) = Σ amount(e) | hormiga(e) ∧ cuadrante(e) = q   /   H
```

**4.6 Coste del arrepentimiento:**

```
CA = Σ amount(e) | regret(e) ≥ 4
```

**4.7 Recurrencia.** Un gasto pertenece a un patrón *recurrente* si existen ≥ 3 gastos hormiga de la misma `category` en una ventana móvil de 7 días.

**4.8 Reparación del ánimo (opcional).** `Δ = valence_after − valence`. Un `Δ` promedio positivo para gastos de valencia negativa es *compatible con* la hipótesis de reparación del ánimo (no la prueba).

### 4.9 Ejemplo de verificación (caso para pruebas unitarias)

`T = 20.000`

| Gasto | Monto | Planeado | v | a | regret |
|---|---|---|---|---|---|
| A | 8.000 | no | −2 | 5 | 4 |
| B | 12.000 | no | +1 | 2 | 2 |
| C | 25.000 | no | −1 | 4 | — |
| D | 5.000 | sí | −2 | 4 | — |

- Hormiga: A y B (C supera `T`; D es planeado) → `H = 20.000`.
- `IGE = 8.000 / 20.000 = 0,40`.
- `share(tension) = 8.000/20.000 = 0,40`; `share(calma) = 12.000/20.000 = 0,60`.
- `CA = 8.000` (solo A tiene regret ≥ 4).

## 5. Reglas de interpretación (guardarraíles)

1. Se muestran **patrones**, nunca "diagnósticos" ni juicios ("sufres de ansiedad por compras" **no** es un mensaje válido).
2. Con **pocos datos** (< 10 gastos con check-in en el periodo) la app muestra "aún hay pocos datos" en vez de porcentajes.
3. El lenguaje es **neutral y compasivo**; sin culpa ni vergüenza.
4. Toda gráfica de relación emoción–gasto incluye un texto de límites ("esto es una asociación en tus datos, no una causa").
5. El usuario puede **editar o borrar** cualquier registro y **todos** sus datos.

## 6. Amenazas a la validez y mitigación

| Amenaza | Mitigación |
|---|---|
| Fatiga del check-in | Máximo 2 campos obligatorios + 1 tap; recordar el último valor; campos opcionales |
| Reactividad (medir cambia la conducta) | Declararlo; mantenerlo como beneficio de autoconocimiento |
| Deseabilidad social | Datos privados en el dispositivo; sin compartir |
| Olvido de registrar gastos | Importación CSV/SMS pegado; recordatorio suave |
| Etiquetas ambiguas | Valencia/activación son la medida principal; la etiqueta es complementaria |
| Escalas no validadas | Declararlo; plan de validación en doc 06 |

## 7. Pendientes

- [ ] Revisión del catálogo de emociones y disparadores por psicología.
- [ ] Decidir si `valence_after` entra en el MVP (propuesta: *should*).
- [ ] Definir con finanzas si `T` debe ser fijo o relativo al ingreso (p. ej., % del presupuesto semanal).
