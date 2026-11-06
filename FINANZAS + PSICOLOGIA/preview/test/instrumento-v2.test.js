import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateNeurofinanzasSubmission } from '../js/engine/neurofinanzas.js';
import { NeurofinanzasDatabase } from '../db/database.js';
import { createServer } from '../server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PREVIEW_ROOT = path.resolve(__dirname, '..');

const V2 = {
  version_instrumento: 2,
  consentimiento_aceptado: true,
  es_estudiante_pregrado: 'si',
  facultad: 'Psicología',
  semestre: '5-6',
  rango_edad: '20-21',
  fuente_ingreso: 'Apoyo familiar',
  rango_ingreso: '400k_700k',
  ingreso_mensual_cop: 550000,
  experimento_condicion: 'escasez',
  experimento_intencion_compra: 6,
  experimento_chequeo: 'vio_mensaje',
  categoria_gasto_hormiga: 'Café / Bebidas',
  percepcion_impacto: 'leve_moderado',
  frecuencia_semanal: 12,
  gasto_unitario_cop: 5000,
  item_gratificacion_inverso: 2,
  sesgo_presente: 4,
  sesgo_aprobacion_social: 3,
  item_atencion_1: 2,
  emocion_detonante: 'Recompensa / Disfrute',
  gatillo_estres: 4,
  gatillo_ansiedad: 3,
  gatillo_recompensa: 4,
  bf_estres_financiero: 4,
  bf_tranquilidad: 2,
  bf_capacidad_ahorro: 2,
  bf_planificacion_futura: 3,
  item_atencion_2: 4,
  estrategia_autocontrol: 'Presupuesto mental aproximado',
  meta_personal_tipo: 'Tecnología / Laptop',
  meta_personal_monto_cop: 2000000
};

describe('Instrumento versión 2', () => {
  describe('Motor', () => {
    it('recodifica el ítem de gratificación redactado en sentido inverso (6 - x)', () => {
      const r = evaluateNeurofinanzasSubmission(V2);
      assert.equal(r.version_instrumento, 2);
      assert.equal(r.sesgo_gratificacion_inmediata, 4, 'responder 2 a "prefiero guardar" equivale a 4 de sesgo');
    });

    it('la versión 1 sigue usando el ítem original sin recodificar', () => {
      const r = evaluateNeurofinanzasSubmission({ ...V2, version_instrumento: 1, sesgo_gratificacion_inmediata: 5 });
      assert.equal(r.sesgo_gratificacion_inmediata, 5);
    });

    it('calcula el gasto hormiga total semanal y cuántas veces cabe la meta en un año', () => {
      const r = evaluateNeurofinanzasSubmission(V2);
      assert.equal(r.fuga_anual_estimada_cop, 12 * 5000 * 52);
      assert.equal(r.veces_meta_anual, Number(((12 * 5000 * 52) / 2000000).toFixed(2)));
    });

    it('acepta más de 25 compras por semana en la versión 2 (total de todas las categorías)', () => {
      const r = evaluateNeurofinanzasSubmission({ ...V2, frecuencia_semanal: 40 });
      assert.equal(r.frecuencia_semanal, 40);
    });

    it('evalúa el chequeo de manipulación según la condición asignada', () => {
      assert.equal(evaluateNeurofinanzasSubmission(V2).experimento_chequeo_correcto, true);
      assert.equal(evaluateNeurofinanzasSubmission({ ...V2, experimento_chequeo: 'sin_mensaje' }).experimento_chequeo_correcto, false);
      assert.equal(evaluateNeurofinanzasSubmission({ ...V2, experimento_condicion: 'control', experimento_chequeo: 'sin_mensaje' }).experimento_chequeo_correcto, true);
      assert.equal(evaluateNeurofinanzasSubmission({ ...V2, experimento_chequeo: 'otra' }).experimento_chequeo, null);
    });
  });

  describe('Base de datos', () => {
    it('guarda las columnas de la versión 2 y las exporta en el dump PostgreSQL', async () => {
      const db = new NeurofinanzasDatabase(':memory:');
      await db.insertSubmission({ ...V2, session_uuid: 'test-v2-001' }, { skipRemoteSync: true });
      const row = db.db.prepare(
        'SELECT version_instrumento, rango_ingreso, experimento_chequeo, experimento_chequeo_correcto, veces_meta_anual, sesgo_gratificacion_inmediata FROM participantes_neurofinanzas WHERE session_uuid = ?'
      ).get('test-v2-001');
      assert.equal(row.version_instrumento, 2);
      assert.equal(row.rango_ingreso, '400k_700k');
      assert.equal(row.experimento_chequeo, 'vio_mensaje');
      assert.equal(row.experimento_chequeo_correcto, 1);
      assert.ok(row.veces_meta_anual > 1);
      assert.equal(row.sesgo_gratificacion_inmediata, 4);
      const dump = db.exportPostgresSqlDump({ includeSeed: false });
      assert.ok(dump.includes('version_instrumento'));
      assert.ok(dump.includes("'vio_mensaje'"));
    });

    it('omite las columnas de la versión 2 en el formato heredado para Supabase sin migrar', () => {
      const db = new NeurofinanzasDatabase(':memory:');
      const ev = evaluateNeurofinanzasSubmission(V2);
      assert.ok('version_instrumento' in db.formatRowForPostgres(ev));
      const v1 = db.formatRowForPostgres(ev, { includeQualityCols: true, includeV2Cols: false });
      assert.ok(!('version_instrumento' in v1));
      assert.ok('incluir_en_analisis' in v1);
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

    it('no guarda respuestas de menores de 18 años', async () => {
      const res = await fetch(`${baseUrl}/api/stand/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...V2, rango_edad: 'Menos de 18' })
      });
      assert.equal(res.status, 400);
    });

    it('acepta un envío completo de la versión 2', async () => {
      const res = await fetch(`${baseUrl}/api/stand/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(V2)
      });
      assert.equal(res.status, 201);
      const json = await res.json();
      assert.equal(json.record.version_instrumento, 2);
      assert.equal(json.record.incluir_en_analisis, true);
    });
  });

  describe('Cuestionario en pantalla', () => {
    const src = fs.readFileSync(path.join(PREVIEW_ROOT, 'js/ui/stand-mobile-view.js'), 'utf8');

    it('no muestra el nombre de los constructos al participante', () => {
      assert.doesNotMatch(src, /'Sesgo \d ·|Factor Emocional ·|'Bienestar \d ·/);
    });

    it('usa una escala de acuerdo de 5 puntos rotulada', () => {
      for (const label of ['Totalmente en desacuerdo', 'En desacuerdo', 'Ni de acuerdo ni en desacuerdo', 'De acuerdo', 'Totalmente de acuerdo']) {
        assert.ok(src.includes(`'${label}'`), `falta el rótulo ${label}`);
      }
    });

    it('incluye Psicología entre las facultades y guarda la versión del instrumento', () => {
      assert.ok(src.includes("'Psicología'"));
      assert.match(src, /INSTRUMENT_VERSION = 2/);
    });
  });
});
