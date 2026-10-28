# 01 · Factores psicológicos que afectan las finanzas personales y los gastos hormiga

**Proyecto:** Hormiga Emocional (nombre provisional) · **Versión:** 0.9 (borrador para revisión por psicología) · **Fecha:** 16-oct-2026
**Público de referencia:** universitarios en Colombia (COP) · **Referencias:** ver [referencias.md](referencias.md)

---

## 1. Propósito y alcance

Este documento reúne los principales factores de la psicología (y de la economía conductual) que ayudan a explicar **por qué las personas hacen pequeños gastos repetidos que no habían planeado**, conocidos como *gastos hormiga*. Es la base teórica para:

1. Definir **qué variables** debe capturar la app (documento 03).
2. Formular **hipótesis comprobables** con los datos que genere la propia app.
3. Evitar prometer lo que la evidencia no respalda.

> [!IMPORTANT]
> Este material es **divulgativo y de diseño de producto**, no clínico. La app propone herramientas de autoconocimiento y **no diagnostica ni trata** ningún trastorno. Pendiente: revisión por una persona de psicología (D8).

### Definición operativa de "gasto hormiga" (propuesta)

> Gasto **pequeño** (≤ un umbral configurable; por defecto COP 20.000) y **no planificado**. Es *recurrente* cuando el mismo tipo de gasto se repite ≥ 3 veces en 7 días.

La definición es operativa (sirve para medir), no una verdad universal; debe validarse con el equipo de psicología/finanzas.

### Cómo leer cada factor

Cada ficha sigue el mismo esquema: **Idea → Mecanismo → Cómo aparece en gastos hormiga → Cómo medirlo en la app → Límites**.

---

## 2. Resumen de los 15 factores

| # | Factor | Tipo | Fuerza de evidencia (para esta app) |
|---|---|---|---|
| 1 | Emoción y gasto | Afecto | Alta (experimental) |
| 2 | Regulación emocional | Afecto | Media (marco teórico; aplicación al gasto es interpretativa) |
| 3 | Sesgo del presente | Tiempo | Alta |
| 4 | Brecha caliente–frío | Tiempo / estado | Alta (teoría); aplicación al gasto es extrapolada |
| 5 | Contabilidad mental | Cognición | Alta |
| 6 | Dolor de pagar | Cognición / pago | Media–alta |
| 7 | Encuadre y aversión a pérdidas | Cognición | Alta |
| 8 | Autocontrol | Rasgo / estado | **Mixta** (ver nota de replicación) |
| 9 | Escasez | Contexto | Media (extrapolar con cautela) |
| 10 | Impulsividad y compra impulsiva | Rasgo | Media–alta |
| 11 | Influencia social y FOMO | Social | Media |
| 12 | Hábito y disparadores | Conducta | Alta |
| 13 | Yo futuro | Tiempo / identidad | Media |
| 14 | Fricción de pago y diseño digital | Entorno | Media (evidencia sobre pagos; vacío en "1 clic" y suscripciones) |
| 15 | Contexto colombiano | Contexto | **Por completar** (faltan fuentes primarias) |

---

## 3. Fichas de factores

### Factor 1 · Emoción y gasto

- **Idea.** El estado emocional cambia cuánto y en qué gastamos, incluso cuando la emoción *no tiene nada que ver* con la compra.
- **Mecanismo.** Cryder et al. (2008) mostraron que personas inducidas a sentir tristeza y que además estaban centradas en sí mismas estaban dispuestas a pagar más por un mismo producto: el consumo funciona como intento de "reparar" el ánimo y el yo. Atalay y Meloy (2011) describen la *terapia de compras* como un esfuerzo estratégico para mejorar el ánimo. Lerner et al. (2015) revisan cómo las emociones —incluso las incidentales— sesgan decisiones, y Lerner y Keltner (2001) muestran que **emociones distintas de igual valencia negativa no actúan igual** (por ejemplo, la ira se asocia con mayor optimismo y toma de riesgos; el miedo, con mayor cautela).
- **En gastos hormiga.** El café "para animarme", el domicilio tras un mal día, la compra dentro de una app por aburrimiento.
- **Cómo medirlo.** Valencia y activación al registrar el gasto, etiqueta de emoción y disparador (ver doc 03).
- **Límites.** Los estudios clásicos son de laboratorio; el tamaño del efecto en la vida diaria y con montos pequeños es una **pregunta abierta**, justamente la que la app puede ayudar a explorar.

### Factor 2 · Regulación emocional

- **Idea.** Las personas intentan modular lo que sienten; el gasto puede ser una de esas estrategias.
- **Mecanismo.** El modelo de proceso de Gross (1998) distingue momentos en que se regula la emoción: selección y modificación de la situación, despliegue de la atención, cambio cognitivo y modulación de la respuesta. *Interpretación del proyecto:* comprar o navegar tiendas puede funcionar como modificación de la situación o distracción de la atención. Esta lectura es una **hipótesis de trabajo**, no un hallazgo de Gross.
- **En gastos hormiga.** Compras pequeñas, rápidas y frecuentes como "micro-regulación" inmediata.
- **Cómo medirlo.** Emoción antes del gasto y (opcional) valencia a las 24 h para ver si el ánimo realmente mejoró.
- **Límites.** Se infiere la intención reguladora; no se observa directamente.

### Factor 3 · Sesgo del presente (descuento hiperbólico)

- **Idea.** Valoramos de forma desproporcionada lo inmediato frente a lo futuro y somos inconsistentes en el tiempo.
- **Mecanismo.** Modelos de descuento hiperbólico (Laibson, 1997) y el enfoque *planificador–hacedor* de Thaler y Shefrin (1981): un "yo planificador" quiere ahorrar y un "yo hacedor" cede a la gratificación inmediata.
- **En gastos hormiga.** "Hoy me lo merezco; mañana ahorro".
- **Cómo medirlo.** Hora y día del gasto, cercanía al día de pago, planeado/no planeado.
- **Límites.** La app no mide la tasa de descuento individual; solo patrones de conducta compatibles con ella.

### Factor 4 · Brecha caliente–frío

- **Idea.** Cuando estamos "fríos" predecimos mal cómo actuaremos "calientes" (con hambre, estrés, excitación).
- **Mecanismo.** Loewenstein (1996) propone que los factores viscerales pueden dominar la conducta y que subestimamos su influencia futura; Ariely y Loewenstein (2006) lo demostraron en un contexto de excitación, con predicciones de los participantes claramente inferiores a su conducta en estado "caliente".
- **En gastos hormiga.** Quien se propone no gastar y cede ante el hambre o el estrés.
- **Cómo medirlo.** Comparar la valoración "en caliente" (check-in) con el **arrepentimiento a las 24 h** ("en frío").
- **Límites.** La evidencia clásica no es sobre gasto cotidiano; se **extrapola**.

### Factor 5 · Contabilidad mental

- **Idea.** Clasificamos mentalmente el dinero en "cuentas" y no lo tratamos como fungible.
- **Mecanismo.** Thaler (1985) describe cómo la categorización y el encuadre de transacciones alteran la decisión de compra.
- **En gastos hormiga.** "Solo son 3.000 pesos": cada compra pequeña se evalúa sola y nunca se suma.
- **Cómo medirlo.** Mostrar el **acumulado semanal/mensual** por categoría y comparar con la percepción del usuario (estimación vs. real).
- **Límites.** Requiere buen registro; los gastos no anotados distorsionan el cuadro.

### Factor 6 · Dolor de pagar

- **Idea.** Pagar duele, y ese dolor varía según la persona y la forma de pago.
- **Mecanismo.** Prelec y Loewenstein (1998) formularon la teoría del *acoplamiento* entre consumo y pago. Rick et al. (2008) mostraron diferencias individuales estables entre quienes sienten mucho dolor al gastar ("tacaños") y quienes sienten poco ("derrochadores"), con consecuencias en cuánto gastan.
- **En gastos hormiga.** Con montos bajos el "dolor" casi desaparece, y por eso se acumulan sin que la persona los sienta.
- **Cómo medirlo.** Método de pago y una autoevaluación inicial opcional de "cuánto me duele gastar" (escala breve, no clínica).
- **Límites.** La escala completa de Rick et al. no se incluirá sin revisar licencia y validación en español.

### Factor 7 · Encuadre y aversión a las pérdidas

- **Idea.** La forma de presentar la misma información cambia la decisión.
- **Mecanismo.** Teoría de las perspectivas (Kahneman & Tversky, 1979) y efectos de encuadre (Tversky & Kahneman, 1981).
- **En gastos hormiga.** "$5.000 al día" suena a poco; "$150.000 al mes" suena a mucho.
- **Cómo medirlo / usarlo.** Probar en la UI varios encuadres del mismo dato (diario, mensual, anual) y registrar cuál genera más reflexión (puede quedar como prueba A/B en roadmap).
- **Límites.** El efecto depende del contexto y de cómo se formule el mensaje; evitar mensajes que generen culpa o vergüenza.

### Factor 8 · Autocontrol (y "agotamiento del ego")

- **Idea.** La capacidad de resistir impulsos varía entre personas y, según una hipótesis influyente, se agota con el uso.
- **Mecanismo.** Baumeister et al. (1998) propusieron el *agotamiento del ego*. Tangney et al. (2004) asociaron un mayor autocontrol *como rasgo* con mejor ajuste y rendimiento. Baumeister (2002) vinculó fallas de autocontrol con compras impulsivas.
- **Nota de replicación.** Un estudio multicentro preregistrado (Hagger et al., 2016) **no encontró evidencia consistente** del efecto de agotamiento del ego. En este proyecto el agotamiento del ego se trata como **hipótesis disputada**: no se basarán funciones del producto en ella.
- **Cómo medirlo.** Indicadores indirectos: hora del día, carga académica declarada (opcional).
- **Límites.** Es un factor controversial; presentarlo con cautela ante el público.

### Factor 9 · Escasez

- **Idea.** Tener poco dinero captura la atención y puede empeorar otras decisiones.
- **Mecanismo.** Mani et al. (2013) hallaron menor rendimiento cognitivo cuando las preocupaciones económicas se activaban; Mullainathan y Shafir (2013) lo desarrollan como la *mentalidad de escasez*.
- **En gastos hormiga.** Con mesadas ajustadas, la atención está en "llegar a fin de mes", y los pequeños gastos pasan desapercibidos.
- **Cómo medirlo.** Rango de ingreso/mesada, **saldo restante del periodo**, gasto en la última semana antes del próximo ingreso.
- **Límites.** Extrapolar a universitarios requiere cautela; la app no debe estigmatizar a quien tiene menos recursos.

### Factor 10 · Impulsividad y compra impulsiva

- **Idea.** Comprar sin planificar es un fenómeno específico, con componentes afectivos y cognitivos.
- **Mecanismo.** Rook (1987) describe la compra impulsiva como un impulso repentino, poderoso y persistente. Verplanken y Herabadi (2001) distinguen un componente **afectivo** ("sentir") y uno **cognitivo** ("no pensar") en la tendencia a comprar por impulso.
- **En gastos hormiga.** Compras en caja, en apps o tiendas, tomadas en segundos.
- **Cómo medirlo.** Planeado/no planeado, tiempo entre el "antojo" y la compra (opcional), emoción de disparo.
- **Límites.** La tendencia es un rasgo, pero se manifiesta según la situación; la app mide episodios, no personalidad.

### Factor 11 · Influencia social y FOMO

- **Idea.** Gastamos según lo que hacen los demás y por miedo a quedar fuera.
- **Mecanismo.** La influencia de grupos de referencia sobre la compra (Bearden & Etzel, 1982) y el miedo a perderse experiencias (Przybylski et al., 2013), asociado a mayor uso de redes y emociones negativas.
- **En gastos hormiga.** Salidas, antojos compartidos, "vaca" para un detalle, compras por moda o por redes.
- **Cómo medirlo.** Disparador "social"; registrar "con quién".
- **Límites.** La literatura sobre universitarios colombianos queda por revisar.

### Factor 12 · Hábito y disparadores

- **Idea.** Mucho gasto hormiga es **rutina** disparada por señales del contexto, no una decisión consciente.
- **Mecanismo.** Wood y Neal (2007) explican los hábitos como asociaciones contexto–respuesta. El modelo de Fogg (2009) propone que la conducta ocurre cuando coinciden motivación, capacidad y un *disparador*. Gollwitzer (1999) muestra que las **intenciones de implementación** ("si pasa X, entonces haré Y") ayudan a cumplir metas.
- **En gastos hormiga.** Café a las 10:00, domicilio los viernes, snack tras la clase.
- **Cómo medirlo.** Recurrencia por hora/día/categoría; "si-entonces" que el usuario elija como plan.
- **Límites.** Cambiar hábitos requiere tiempo; el MVP solo hará visible el patrón.

### Factor 13 · Yo futuro

- **Idea.** Cuanto más conectado se siente alguien con su yo futuro, más tiende a ahorrar.
- **Mecanismo.** Hershfield et al. (2011) usaron imágenes del "yo envejecido" y encontraron mayor intención de ahorro.
- **En gastos hormiga.** Convertir lo gastado en "lo que podría ser" (meta concreta).
- **Cómo medirlo.** Metas de ahorro con nombre y fecha; progreso.
- **Límites.** Los resultados son sobre intención y condiciones experimentales; la realidad es más compleja.

### Factor 14 · Fricción de pago y diseño digital

- **Idea.** Cuanto más fácil e "invisible" es pagar, más fácil es gastar.
- **Mecanismo.** Soman (2001) estudió cómo el mecanismo de pago afecta la memoria del gasto y la conducta; Raghubir y Srivastava (2008) hallaron que la **forma de pago** (efectivo frente a otras formas) modifica cuánto se gasta.
- **En gastos hormiga.** Billeteras digitales, pagos con un toque, suscripciones y compras dentro de apps.
- **Cómo medirlo.** Canal (efectivo, tarjeta, billetera digital/QR, transferencia) y recurrencia.
- **Vacío de evidencia.** No se verificó en este documento evidencia primaria específica sobre "compra con un clic" ni sobre suscripciones; se anota como pendiente.

### Factor 15 · Contexto colombiano

- **Idea.** El comportamiento financiero ocurre en un contexto específico de ingresos, bancarización y cultura financiera.
- **Datos disponibles (a confirmar).**
  - Según el *Reporte de Inclusión Financiera 2023* (Banca de las Oportunidades y Superfinanciera), alrededor del **94,6 %** de los adultos tenía algún producto financiero y cerca del **72 %** un depósito de bajo monto (billeteras y monederos digitales). ⚠️ Cifras obtenidas por búsqueda web; **confirmar con el PDF oficial** antes de publicar.
  - Lusardi y Mitchell (2014) documentan, a nivel internacional, que la alfabetización financiera influye en el ahorro y la planeación.
- **Qué NO se afirma.** No se cita aquí un porcentaje de ingresos destinado a gastos hormiga en universitarios colombianos: las cifras halladas provienen de fuentes secundarias no verificables. **Este es un vacío de investigación** y un posible aporte del proyecto (con datos anónimos y voluntarios, si se decide).
- **Cómo medirlo.** Rango de ingreso/mesada y su fuente (mesada, empleo parcial, beca).

---

## 4. Mapa: factor → variable en la app

| Factor | Variable / dato | Fuente de captura |
|---|---|---|
| 1, 2 | Valencia, activación, emoción, valencia a 24 h | Check-in |
| 3 | Hora, día, días desde el último ingreso | Automático |
| 4 | Arrepentimiento a 24 h vs. check-in | Recordatorio diferido |
| 5 | Acumulado por categoría; estimación del usuario vs. real | Panel |
| 6, 14 | Método de pago | Registro |
| 7 | Encuadre mostrado (diario/mensual/anual) | UI (v2) |
| 8 | Hora del día | Automático |
| 9 | Saldo restante del periodo; rango de ingreso | Ajustes |
| 10 | Planeado / no planeado | Registro |
| 11 | Disparador "social"; con quién | Check-in |
| 12 | Recurrencia (categoría × hora × día) | Cálculo |
| 13 | Meta de ahorro y progreso | Metas (could) |
| 15 | Fuente de ingreso | Ajustes |

## 5. Hipótesis que la app permitirá explorar

Son **hipótesis**, no resultados esperados. Se probarán únicamente de forma descriptiva con los datos del usuario.

- **H1.** El gasto hormiga no planificado se concentra en estados de **valencia negativa**.
- **H2.** El arrepentimiento a 24 h es mayor para gastos en estados de **alta activación**.
- **H3.** El gasto hormiga aumenta en la **semana previa al próximo ingreso**.
- **H4.** Una parte importante del gasto hormiga es **recurrente** (mismo contexto, misma hora).
- **H5.** Ver el **acumulado** (no solo cada compra) reduce la percepción de "es poquito".
- **H6.** Emociones distintas con la misma valencia (p. ej., aburrimiento vs. ira) se asocian a **patrones de gasto distintos**.

## 6. Límites generales del enfoque

1. **Correlación no es causalidad.** La app no puede establecer que la emoción cause el gasto.
2. **Autorreporte.** Es subjetivo, sujeto a olvido, deseabilidad social y a la propia *reactividad* (medir cambia la conducta).
3. **Muestra no representativa.** Un grupo de universitarios voluntarios no representa a toda la población.
4. **Emoción ≠ diagnóstico.** Etiquetas como "ansiedad" o "tristeza" son *estados momentáneos* y no condiciones clínicas.
5. **Evidencia mayormente de laboratorio y de otros países.** Se debe validar en el contexto local.
6. **Riesgo de culpa.** Los mensajes deben ser neutros, curiosos y compasivos para no aumentar la vergüenza financiera.

## 7. Pendientes antes de la versión 1.0

- [ ] Revisión del equipo de psicología (terminología, factores 1, 2, 8, 10).
- [ ] Revisión de finanzas/economía (definición de gasto hormiga y factor 15).
- [ ] Buscar y citar fuentes primarias sobre gasto hormiga en Colombia.
- [ ] Buscar evidencia sobre suscripciones y compra con un clic (factor 14).
- [ ] Confirmar cifras del Reporte de Inclusión Financiera 2023 contra el PDF.
