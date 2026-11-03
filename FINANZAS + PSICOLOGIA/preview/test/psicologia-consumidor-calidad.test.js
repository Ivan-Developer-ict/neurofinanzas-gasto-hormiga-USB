import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateNeurofinanzasSubmission, NEURO_PROFILES } from '../js/engine/neurofinanzas.js';
import { NeurofinanzasDatabase } from '../db/database.js';
import { createServer } from '../server.js';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Control de calidad de datos y microexperimento (Psicología del Consumidor):
 * consentimiento activo, criterios de inclusión, ítems de atención y
 * asignación de condición experimental.
 */

const BASE_RESPONSE = {
  consentimiento_aceptado: true,
  es_estudiante_pregrado: 'si',
  facultad: 'Contaduría Pública',
  semestre: '3-4',
  rango_edad: '20-21',
  fuente_ingreso: 'Apoyo familiar',
  ingreso_mensual_cop: 600000,
  categoria_gasto_hormiga: 'Café / Bebidas',
  gasto_unitario_cop: 6000,
  frecuencia_semanal: 3,
  percepcion_impacto: 'leve_moderado',
  sesgo_gratificacion_inmediata: 3,
  sesgo_presente: 3,
  sesgo_aprobacion_social: 2,
  item_atencion_1: 2,
  gatillo_estres: 3,
  gatillo_ansiedad: 2,
  gatillo_recompensa: 4,
  emocion_detonante: 'Recompensa / Disfrute',
  bf_estres_financiero: 2,
  bf_tranquilidad: 4,
  bf_capacidad_ahorro: 3,
  bf_planificacion_futura: 4,
  item_atencion_2: 4,
  estrategia_autocontrol: 'Bolsillos separados por ingreso',
  meta_personal_tipo: 'Tecnología / Laptop',
  meta_personal_monto_cop: 2200000,
  experimento_condicion: 'escasez',
  experimento_intencion_compra: 5
};

describe('Psicología del Consumidor — Calidad de datos y microexperimento', () => {
  describe('Motor de evaluación', () => {
    it('incluye en el análisis a un estudiante de 18–25 años que pasa ambos ítems de atención', () => {
      const r = evaluateNeurofinanzasSubmission(BASE_RESPONSE);
      assert.equal(r.es_estudiante_pregrado, true);
      assert.equal(r.cumple_criterios_inclusion, true);
      assert.equal(r.paso_control_atencion, true);
      assert.equal(r.incluir_en_analisis, true);
      assert.equal(r.experimento_condicion, 'escasez');
      assert.equal(r.experimento_intencion_compra, 5);
    });

    it('excluye del análisis a quien falla un ítem de atención, sin bloquear su retroalimentación', () => {
      const r = evaluateNeurofinanzasSubmission({ ...BASE_RESPONSE, item_atencion_2: 3 });
      assert.equal(r.paso_control_atencion, false);
      assert.equal(r.incluir_en_analisis, false);
      assert.ok(r.perfil_neurofinanciero, 'el participante igual recibe su perfil orientativo');
    });

    it('excluye a visitantes que no son estudiantes de pregrado o están fuera de 18–25 años', () => {
      const noEstudiante = evaluateNeurofinanzasSubmission({ ...BASE_RESPONSE, es_estudiante_pregrado: 'no' });
      assert.equal(noEstudiante.cumple_criterios_inclusion, false);
      assert.equal(noEstudiante.incluir_en_analisis, false);

      const mayor = evaluateNeurofinanzasSubmission({ ...BASE_RESPONSE, rango_edad: 'Más de 25' });
      assert.equal(mayor.cumple_criterios_inclusion, false);
    });

    it('no asume consentimiento: solo cuenta cuando es explícitamente true', () => {
      const { consentimiento_aceptado, ...sinConsentimiento } = BASE_RESPONSE;
      assert.equal(evaluateNeurofinanzasSubmission(sinConsentimiento).consentimiento_aceptado, false);
      assert.equal(evaluateNeurofinanzasSubmission(BASE_RESPONSE).consentimiento_aceptado, true);
    });

    it('descarta condiciones experimentales desconocidas y acota la intención de compra a 1..7', () => {
      const raro = evaluateNeurofinanzasSubmission({ ...BASE_RESPONSE, experimento_condicion: 'otra' });
      assert.equal(raro.experimento_condicion, null);
      assert.equal(raro.experimento_intencion_compra, null);

      const fuera = evaluateNeurofinanzasSubmission({ ...BASE_RESPONSE, experimento_condicion: 'control', experimento_intencion_compra: 12 });
      assert.equal(fuera.experimento_intencion_compra, 7);
    });

    it('sugiere orientación de Bienestar solo con estrés financiero alto y ansiedad o estrés al comprar', () => {
      assert.equal(evaluateNeurofinanzasSubmission(BASE_RESPONSE).sugerir_orientacion_bienestar, false);
      const alto = evaluateNeurofinanzasSubmission({ ...BASE_RESPONSE, bf_estres_financiero: 5, gatillo_ansiedad: 4 });
      assert.equal(alto.sugerir_orientacion_bienestar, true);
    });

    it('los perfiles tienen un título educativo sin lenguaje neuro-clínico', () => {
      for (const perfil of Object.values(NEURO_PROFILES)) {
        assert.ok(perfil.displayTitle);
        assert.doesNotMatch(perfil.displayTitle, /límbic|prefrontal|diagn/i);
        assert.doesNotMatch(perfil.diagnosis, /límbic|prefrontal|cortisol|dopamin/i);
      }
    });
  });

  describe('Base de datos SQL', () => {
    it('guarda las columnas de calidad y experimento, y las incluye en el dump PostgreSQL', async () => {
      const db = new NeurofinanzasDatabase(':memory:');
      await db.insertSubmission({ ...BASE_RESPONSE, session_uuid: 'test-calidad-001' }, { skipRemoteSync: true });
      const row = db.db
        .prepare('SELECT incluir_en_analisis, experimento_condicion, experimento_intencion_compra, item_atencion_1 FROM participantes_neurofinanzas WHERE session_uuid = ?')
        .get('test-calidad-001');
      assert.equal(row.incluir_en_analisis, 1);
      assert.equal(row.experimento_condicion, 'escasez');
      assert.equal(row.experimento_intencion_compra, 5);
      assert.equal(row.item_atencion_1, 2);

      const dump = db.exportPostgresSqlDump({ includeSeed: false });
      assert.ok(dump.includes('experimento_condicion'));
      assert.ok(dump.includes("'escasez'"));
    });

    it('migra una base SQLite existente creada sin las columnas nuevas', () => {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nf-migracion-'));
      const dbPath = path.join(tmpDir, 'vieja.sqlite');
      // Simula una base de la versión anterior: esquema actual sin las columnas nuevas.
      new NeurofinanzasDatabase(dbPath).db.close();
      const legacy = new DatabaseSync(dbPath);
      for (const c of ['incluir_en_analisis', 'experimento_condicion', 'experimento_intencion_compra', 'paso_control_atencion']) {
        legacy.exec(`ALTER TABLE participantes_neurofinanzas DROP COLUMN ${c}`);
      }
      legacy.close();

      const db = new NeurofinanzasDatabase(dbPath);
      const cols = db.db.prepare('PRAGMA table_info(participantes_neurofinanzas)').all().map(c => c.name);
      for (const c of ['incluir_en_analisis', 'experimento_condicion', 'experimento_intencion_compra', 'paso_control_atencion']) {
        assert.ok(cols.includes(c), `debe existir la columna ${c}`);
      }
      db.db.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });
  });

  describe('API', () => {
    let server;
    let baseUrl;

    before(async () => {
      server = createServer(new NeurofinanzasDatabase(':memory:'));
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      baseUrl = `http://127.0.0.1:${server.address().port}`;
    });

    after(() => new Promise((resolve) => server.close(resolve)));

    it('rechaza envíos donde el consentimiento no viene marcado explícitamente', async () => {
      const { consentimiento_aceptado, ...sinConsentimiento } = BASE_RESPONSE;
      const res = await fetch(`${baseUrl}/api/stand/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sinConsentimiento)
      });
      assert.equal(res.status, 400);
    });

    it('acepta un envío completo y devuelve los campos de calidad', async () => {
      const res = await fetch(`${baseUrl}/api/stand/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(BASE_RESPONSE)
      });
      assert.equal(res.status, 201);
      const json = await res.json();
      assert.equal(json.record.incluir_en_analisis, true);
      assert.equal(json.record.experimento_condicion, 'escasez');
    });

    it('expone métricas de calidad muestral y microexperimento entre sujetos en /api/stand/stats y soporta onlyValid=true', async () => {
      // Envía un registro que falla el control de atención (incluir_en_analisis = false)
      await fetch(`${baseUrl}/api/stand/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...BASE_RESPONSE, item_atencion_1: 5, experimento_condicion: 'control', experimento_intencion_compra: 2 })
      });

      const resAll = await fetch(`${baseUrl}/api/stand/stats?includeSeed=true`);
      assert.equal(resAll.status, 200);
      const statsAll = await resAll.json();
      assert.ok(statsAll.qualityControl, 'debe incluir qualityControl');
      assert.ok(statsAll.scarcityExperiment, 'debe incluir scarcityExperiment');
      assert.equal(statsAll.qualityControl.excludedCount, 1);
      assert.ok(statsAll.scarcityExperiment.escasez.meanIntention > statsAll.scarcityExperiment.control.meanIntention);

      const resValidOnly = await fetch(`${baseUrl}/api/stand/stats?includeSeed=true&onlyValid=true`);
      assert.equal(resValidOnly.status, 200);
      const statsValid = await resValidOnly.json();
      assert.equal(statsValid.counts.onlyValidSample, true);
      assert.equal(statsValid.counts.activeSampleN, statsAll.qualityControl.validForAnalysisCount);
    });
  });
});
