import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateNeurofinanzasSubmission,
  NEURO_PROFILES,
  inferQualitativeTheme
} from '../js/engine/neurofinanzas.js';
import { encodeQrMatrix, renderQrSvg } from '../js/ui/qr-generator.js';
import {
  NeurofinanzasDatabase,
  PILOT_SUBMISSIONS,
  computeNeurofinanzasInferentialStats
} from '../db/database.js';
import { createServer } from '../server.js';
import { SQL_PRESET_QUERIES } from '../js/ui/expo-view.js';
import { auditCssContent } from './css-saturation-audit.test.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PREVIEW_ROOT = path.resolve(__dirname, '..');

describe('Neurofinanzas del Gasto Hormiga — Instrumento QR, Regresión Múltiple y SQL/PostgreSQL Suite', () => {

  describe('1. Motor Neurofinanciero (Objetivos 1, 2 y 3 + Brecha Percepción-Realidad)', () => {
    it('clasifica correctamente un perfil Impulsivo-Límbico con brecha entre percepción y realidad', () => {
      const res = evaluateNeurofinanzasSubmission({
        facultad: 'Psicología',
        semestre: '3-4',
        rango_edad: '20-21',
        fuente_ingreso: 'Apoyo familiar',
        ingreso_mensual_cop: 500000,
        categoria_gasto_hormiga: 'Compras online / Microcompras',
        gasto_unitario_cop: 10000,
        frecuencia_semanal: 3,
        percepcion_impacto: 'leve_moderado',
        sesgo_gratificacion_inmediata: 5,
        sesgo_presente: 5,
        sesgo_aprobacion_social: 4,
        gatillo_estres: 2,
        gatillo_ansiedad: 2,
        gatillo_recompensa: 5,
        emocion_detonante: 'Recompensa / Disfrute',
        bf_estres_financiero: 2,
        bf_tranquilidad: 3,
        bf_capacidad_ahorro: 2,
        bf_planificacion_futura: 2,
        estrategia_autocontrol: 'Ninguna / Evito mirar el saldo',
        reflexion_posgasto: 'Compro por promociones en redes como premio inmediato después de estudiar.'
      });

      assert.equal(res.perfil_neurofinanciero, NEURO_PROFILES.IMPULSIVO_LIMBICO.id);
      assert.equal(res.brecha_percepcion_realidad, true);
      assert.ok(res.proporcion_presupuesto_pct >= 10);
      assert.equal(res.tramo_presupuesto, '10% a 35%');
      assert.ok(res.impulso_limbico_score >= 60);
      assert.equal(res.candidato_fase_cualitativa, true);
    });

    it('clasifica correctamente un perfil Ambivalente-Estresado ante estrés financiero y ansiedad elevada', () => {
      const res = evaluateNeurofinanzasSubmission({
        facultad: 'Ingeniería',
        semestre: '5-6',
        rango_edad: '22-23',
        fuente_ingreso: 'Beca / Subsidio',
        ingreso_mensual_cop: 450000,
        categoria_gasto_hormiga: 'Snacks / Comida rápida',
        gasto_unitario_cop: 8500,
        frecuencia_semanal: 4,
        percepcion_impacto: 'leve_moderado',
        sesgo_gratificacion_inmediata: 4,
        sesgo_presente: 4,
        sesgo_aprobacion_social: 3,
        gatillo_estres: 5,
        gatillo_ansiedad: 5,
        gatillo_recompensa: 4,
        emocion_detonante: 'Estrés / Cortisol académico',
        bf_estres_financiero: 5,
        bf_tranquilidad: 1,
        bf_capacidad_ahorro: 1,
        bf_planificacion_futura: 2,
        reflexion_posgasto: 'Siento mucha culpa y ansiedad después de gastar y evito mirar el saldo.'
      });

      assert.equal(res.perfil_neurofinanciero, NEURO_PROFILES.AMBIVALENTE_ESTRESADO.id);
      assert.equal(res.categoria_tematica, 'Tensión control vs. disfrute y culpa posgasto');
      assert.ok(res.indice_bienestar_financiero <= 35);
    });

    it('clasifica correctamente un perfil Autorregulado-Prefrontal con alta planificación y bajo gasto hormiga', () => {
      const res = evaluateNeurofinanzasSubmission({
        facultad: 'Contaduría Pública',
        semestre: '7-8',
        rango_edad: '22-23',
        fuente_ingreso: 'Trabajo parcial',
        ingreso_mensual_cop: 1000000,
        categoria_gasto_hormiga: 'Café / Bebidas',
        gasto_unitario_cop: 4000,
        frecuencia_semanal: 2,
        percepcion_impacto: 'leve_moderado',
        sesgo_gratificacion_inmediata: 2,
        sesgo_presente: 1,
        sesgo_aprobacion_social: 2,
        gatillo_estres: 2,
        gatillo_ansiedad: 1,
        gatillo_recompensa: 2,
        emocion_detonante: 'Aburrimiento / Rutina',
        bf_estres_financiero: 1,
        bf_tranquilidad: 5,
        bf_capacidad_ahorro: 4,
        bf_planificacion_futura: 5,
        estrategia_autocontrol: 'Bolsillos separados por ingreso',
        reflexion_posgasto: 'Separo mi bolsillo de ahorro apenas recibo mi pago del trabajo parcial.'
      });

      assert.equal(res.perfil_neurofinanciero, NEURO_PROFILES.AUTORREGULADO_PREFRONTAL.id);
      assert.equal(res.nivel_gasto_hormiga, 'Bajo');
      assert.equal(res.brecha_percepcion_realidad, false);
      assert.ok(res.indice_bienestar_financiero >= 75);
      assert.ok(res.regulacion_prefrontal_score >= 75);
      assert.equal(inferQualitativeTheme('Separo en bolsillo y planeo mi presupuesto'), 'Estrategia activa de autorregulación prefrontal');
    });
  });

  describe('2. Generador QR ISO/IEC 18004 SVG 100% Acromático', () => {
    it('genera matriz cuadrada válida con patrones buscadores 7x7 y SVG 0% saturación', () => {
      const testUrl = 'http://192.168.1.25:3000/?modo=stand';
      const matrix = encodeQrMatrix(testUrl);
      assert.ok(matrix.length >= 21 && matrix.length <= 49);
      assert.equal(matrix.length, matrix[0].length);

      assert.equal(matrix[0][0], true);
      assert.equal(matrix[0][6], true);
      assert.equal(matrix[6][0], true);
      assert.equal(matrix[6][6], true);
      assert.equal(matrix[3][3], true);
      assert.equal(matrix[1][1], false);

      const svg = renderQrSvg(testUrl, 210);
      assert.ok(svg.startsWith('<svg'));
      assert.ok(svg.includes('width="210"'));
      assert.equal(auditCssContent(svg, 'qr.svg').length, 0, 'QR SVG debe ser 100% acromático');
    });
  });

  describe('3. Motor SQL, Regresión Lineal Múltiple, Submuestra Cualitativa y Dump PostgreSQL', () => {
    it('inicializa muestra piloto, calcula regresión múltiple OLS, ejecuta las 8 consultas SQL y bloquea mutaciones', async () => {
      const db = new NeurofinanzasDatabase(':memory:');
      const initialStats = db.getStandDashboardStats({ includeSeed: true });
      assert.equal(initialStats.counts.totalSeed, PILOT_SUBMISSIONS.length);
      assert.equal(initialStats.counts.totalReal, 0);
      assert.equal(initialStats.counts.targetSampleRange, '250–300');
      assert.equal(initialStats.counts.qualitativeTargetRange, '12–15');
      assert.ok(initialStats.counts.qualitativeSelectedCount >= 12 && initialStats.counts.qualitativeSelectedCount <= 15);
      assert.equal(initialStats.inferential.sufficientSample, true);
      assert.ok(initialStats.inferential.regression.rSquared > 0.3, 'R² debe reflejar poder explicativo de sesgos y emociones');
      assert.ok(initialStats.inferential.correlations.sesgosVsBienestar < 0, 'Mayor sesgo cognitivo debe correlacionar negativamente con bienestar financiero');
      assert.ok(initialStats.conclusions.length >= 3, 'Debe generar conclusiones ejecutivas por objetivo');

      // Insertar participante real (no semilla)
      const inserted = await db.insertSubmission({
        es_semilla: false,
        consentimiento_aceptado: true,
        facultad: 'Contaduría Pública',
        semestre: '3-4',
        rango_edad: '20-21',
        fuente_ingreso: 'Trabajo parcial',
        ingreso_mensual_cop: 750000,
        categoria_gasto_hormiga: 'Snacks / Comida rápida',
        gasto_unitario_cop: 8500,
        frecuencia_semanal: 4,
        percepcion_impacto: 'leve_moderado',
        sesgo_gratificacion_inmediata: 4,
        sesgo_presente: 4,
        sesgo_aprobacion_social: 3,
        gatillo_estres: 4,
        gatillo_ansiedad: 3,
        gatillo_recompensa: 5,
        emocion_detonante: 'Tristeza / Bajón',
        bf_estres_financiero: 4,
        bf_tranquilidad: 2,
        bf_capacidad_ahorro: 2,
        bf_planificacion_futura: 3,
        estrategia_autocontrol: 'Presupuesto mental aproximado',
        reflexion_posgasto: 'Compro dulces después de clase de costos como alivio cuando salgo agotado.'
      }, { skipRemoteSync: true });

      assert.ok(inserted.record.session_uuid);

      const realOnlyStats = db.getStandDashboardStats({ includeSeed: false });
      assert.equal(realOnlyStats.counts.activeSampleN, 1);
      assert.equal(realOnlyStats.counts.totalReal, 1);
      assert.equal(computeNeurofinanzasInferentialStats([inserted.record]).sufficientSample, false);

      // Ejecutar las 8 consultas SQL oficiales (incluyendo sintaxis PostgreSQL public.participantes_neurofinanzas)
      for (const preset of SQL_PRESET_QUERIES) {
        const qRes = db.runSelectQuery(preset.sql);
        assert.ok(Array.isArray(qRes.rows), `Consulta ${preset.id} debe devolver filas`);
        assert.ok(qRes.rowCount >= 1, `Consulta ${preset.id} debe devolver al menos 1 fila`);
      }

      // Rechazar intentos de SQL destructivo, múltiples sentencias o acceso a tablas de sistema
      assert.throws(() => db.runSelectQuery('DROP TABLE participantes_neurofinanzas;'));
      assert.throws(() => db.runSelectQuery('DELETE FROM participantes_neurofinanzas WHERE 1=1'));
      assert.throws(() => db.runSelectQuery('UPDATE participantes_neurofinanzas SET indice_bienestar_financiero = 100'));
      assert.throws(() => db.runSelectQuery('SELECT 1; SELECT 2;'));
      assert.throws(() => db.runSelectQuery('SELECT * FROM sqlite_master'));
      assert.throws(() => db.runSelectQuery('SELECT * FROM sqlite_schema'));

      // Exportar Dump PostgreSQL (.sql) y CSV (.csv)
      const pgDump = db.exportPostgresSqlDump({ includeSeed: false });
      assert.ok(pgDump.includes('CREATE TABLE IF NOT EXISTS public.participantes_neurofinanzas'));
      assert.ok(pgDump.includes('INSERT INTO public.participantes_neurofinanzas'));
      assert.ok(pgDump.includes('ON CONFLICT (session_uuid) DO NOTHING;'));

      const csvDump = db.exportCsvDump({ includeSeed: false });
      assert.ok(csvDump.includes('Contaduría Pública'));

      // Limpiar semilla deja únicamente el participante real
      const deletedSeeds = db.clearSeedData();
      assert.equal(deletedSeeds, PILOT_SUBMISSIONS.length);
      const postClearStats = db.getStandDashboardStats({ includeSeed: true });
      assert.equal(postClearStats.counts.activeSampleN, 1);
    });
  });

  describe('4. Endpoints HTTP / REST End-to-End (Servidor + QR + SQL)', () => {
    let server;
    let baseUrl;

    before(async () => {
      const memDb = new NeurofinanzasDatabase(':memory:');
      server = createServer(memDb);
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
    });

    after(async () => {
      if (server) {
        await new Promise((resolve) => server.close(resolve));
      }
    });

    it('responde correctamente en /api/health, /api/network-info y ?modo=stand', async () => {
      const hRes = await fetch(`${baseUrl}/api/health`);
      assert.equal(hRes.status, 200);
      const hJson = await hRes.json();
      assert.equal(hJson.ok, true);
      assert.ok(hJson.app.includes('Neurofinanzas del gasto hormiga'));

      const nRes = await fetch(`${baseUrl}/api/network-info`);
      assert.equal(nRes.status, 200);
      const nJson = await nRes.json();
      assert.ok(nJson.recommendedQrUrl.includes('modo=stand'));

      const favRes = await fetch(`${baseUrl}/favicon.svg`);
      assert.equal(favRes.status, 200, 'favicon.svg debe servirse correctamente para la pestaña del navegador');
      const favSvg = await favRes.text();
      assert.ok(favSvg.includes('<svg'), 'favicon.svg debe contener un documento SVG válido');

      const pageRes = await fetch(`${baseUrl}/?modo=stand`);
      assert.equal(pageRes.status, 200);
      const html = await pageRes.text();
      assert.ok(html.includes('stand-mobile-mount'));
    });

    it('rechaza envíos sin consentimiento informado y acepta envíos válidos actualizando SQL', async () => {
      const badRes = await fetch(`${baseUrl}/api/stand/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consentimiento_aceptado: false })
      });
      assert.equal(badRes.status, 400);

      const okRes = await fetch(`${baseUrl}/api/stand/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consentimiento_aceptado: true,
          facultad: 'Psicología',
          semestre: '5-6',
          rango_edad: '20-21',
          fuente_ingreso: 'Beca / Subsidio',
          ingreso_mensual_cop: 600000,
          categoria_gasto_hormiga: 'Snacks / Comida rápida',
          gasto_unitario_cop: 9000,
          frecuencia_semanal: 4,
          percepcion_impacto: 'leve_moderado',
          sesgo_gratificacion_inmediata: 4,
          sesgo_presente: 4,
          sesgo_aprobacion_social: 3,
          gatillo_estres: 4,
          gatillo_ansiedad: 4,
          gatillo_recompensa: 5,
          emocion_detonante: 'Tristeza / Bajón',
          bf_estres_financiero: 4,
          bf_tranquilidad: 2,
          bf_capacidad_ahorro: 2,
          bf_planificacion_futura: 2,
          estrategia_autocontrol: 'Ninguna / Evito mirar el saldo',
          reflexion_posgasto: 'Compro paquetes para regular el estrés de parciales aunque sé que reduce mi ahorro.'
        })
      });
      assert.equal(okRes.status, 201);
      const okJson = await okRes.json();
      assert.equal(okJson.ok, true);
      assert.ok(okJson.record.perfil_neurofinanciero);

      const sqlRes = await fetch(`${baseUrl}/api/sql/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sql: 'SELECT COUNT(*) AS reales FROM public.participantes_neurofinanzas WHERE es_semilla = FALSE;'
        })
      });
      assert.equal(sqlRes.status, 200);
      const sqlJson = await sqlRes.json();
      assert.equal(sqlJson.rows[0].reales, 1);
    });

    it('blinda archivos de backend/base de datos (403), oculta credenciales y bloquea mutaciones de visitantes públicos', async () => {
      // 1. Ningún archivo interno de servidor, configuración ni base de datos puede descargarse por HTTP
      for (const forbiddenPath of [
        '/server.js',
        '/package.json',
        '/db/database.js',
        '/db/neurofinanzas_expo.sqlite',
        '/db/supabase-config.json',
        '/test/neurofinanzas-stand-sql.test.js'
      ]) {
        const fRes = await fetch(`${baseUrl}${forbiddenPath}`);
        assert.equal(fRes.status, 403, `La ruta ${forbiddenPath} debe responder 403 Forbidden`);
      }

      // 2. /api/supabase/config y /api/stand/stats jamás exponen supabaseAnonKey ni supabaseUrl
      const cfgRes = await fetch(`${baseUrl}/api/supabase/config`, {
        headers: { 'X-Forwarded-For': '181.50.10.25' }
      });
      assert.equal(cfgRes.status, 200);
      const cfgJson = await cfgRes.json();
      assert.equal(cfgJson.supabaseAnonKey, undefined, 'No debe exponer supabaseAnonKey');
      assert.equal(cfgJson.supabaseUrl, undefined, 'No debe exponer supabaseUrl');
      assert.equal(cfgJson.publicReadOnly, true, 'Petición externa debe marcar publicReadOnly = true');

      const statsRes = await fetch(`${baseUrl}/api/stand/stats`, {
        headers: { 'X-Forwarded-For': '181.50.10.25' }
      });
      const statsJson = await statsRes.json();
      assert.equal(statsJson.supabaseUrl, undefined, '/api/stand/stats no debe exponer supabaseUrl');

      // 3. Visitantes externos (con X-Forwarded-For) reciben 403 en todos los endpoints destructivos o administrativos
      for (const adminEndpoint of [
        '/api/stand/wipe-all',
        '/api/stand/clear-seed',
        '/api/stand/seed',
        '/api/supabase/config',
        '/api/supabase/sync',
        '/api/supabase/pull'
      ]) {
        const admRes = await fetch(`${baseUrl}${adminEndpoint}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Forwarded-For': '181.50.10.25'
          },
          body: JSON.stringify({})
        });
        assert.equal(admRes.status, 403, `Visitante externo en ${adminEndpoint} debe recibir 403 Forbidden`);
      }

      const spoofRes = await fetch(`${baseUrl}/api/stand/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': '181.50.10.25'
        },
        body: JSON.stringify({
          session_uuid: 'seed-001',
          es_semilla: true,
          consentimiento_aceptado: true,
          facultad: 'Ingeniería',
          ingreso_mensual_cop: 900000,
          gasto_unitario_cop: 10000,
          frecuencia_semanal: 3
        })
      });
      assert.equal(spoofRes.status, 201);
      const spoofJson = await spoofRes.json();
      assert.notEqual(spoofJson.record.session_uuid, 'seed-001', 'No debe permitir reutilizar ni sobrescribir seed-001');
      assert.equal(spoofJson.record.es_semilla, false, 'Un visitante público jamás puede inyectar es_semilla = true');

      // 5. Visitantes externos reciben 403 en /api/sql/query y /api/sql/export.sql sin X-Admin-Key,
      // pero obtienen 200 al autenticarse con X-Admin-Key: USB2026
      const extSqlDenied = await fetch(`${baseUrl}/api/sql/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': '181.50.10.25'
        },
        body: JSON.stringify({ sql: 'SELECT COUNT(*) AS n FROM public.participantes_neurofinanzas;' })
      });
      assert.equal(extSqlDenied.status, 403, 'Visitante externo sin X-Admin-Key no puede usar consola SQL');

      const extSqlAllowed = await fetch(`${baseUrl}/api/sql/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': '181.50.10.25',
          'X-Admin-Key': 'USB2026'
        },
        body: JSON.stringify({ sql: 'SELECT COUNT(*) AS n FROM public.participantes_neurofinanzas;' })
      });
      assert.equal(extSqlAllowed.status, 200, 'Docente/Admin con X-Admin-Key: USB2026 puede consultar SQL desde móvil');

      const verifyBad = await fetch(`${baseUrl}/api/admin/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '181.50.10.25' },
        body: JSON.stringify({ key: 'clave-incorrecta' })
      });
      assert.equal(verifyBad.status, 401);

      const verifyOk = await fetch(`${baseUrl}/api/admin/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '181.50.10.25' },
        body: JSON.stringify({ key: 'USB2026' })
      });
      assert.equal(verifyOk.status, 200);
    });

    it('registra y consulta gastos en la segunda tabla SQL (public.gastos_app_no_punitiva) vía /api/app/expense', async () => {
      const expRes = await fetch(`${baseUrl}/api/app/expense`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': '181.50.10.25'
        },
        body: JSON.stringify({
          amount: 12500,
          category: 'Cafetería / Tinto',
          description: 'Café americano antes de clase de auditoría',
          paymentMethod: 'Nequi',
          accountId: 'acc-nequi',
          planned: false,
          valence: -1,
          arousal: 4,
          emotion: 'Estrés',
          trigger: 'Parciales / Entrega',
          regret: 4,
          valence_after: 1
        })
      });
      assert.equal(expRes.status, 201);
      const expJson = await expRes.json();
      assert.equal(expJson.ok, true);
      assert.equal(expJson.record.monto_cop, 12500);
      assert.equal(expJson.record.es_gasto_hormiga, true);
      assert.equal(expJson.record.cuadrante_russell, 'tension');

      const listRes = await fetch(`${baseUrl}/api/app/expenses?includeSeed=true`);
      assert.equal(listRes.status, 200);
      const listJson = await listRes.json();
      assert.equal(listJson.ok, true);
      assert.ok(listJson.appExpenses.totalCount >= 1);

      const sqlViewRes = await fetch(`${baseUrl}/api/sql/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'USB2026' },
        body: JSON.stringify({
          sql: 'SELECT * FROM public.vw_resumen_gastos_app;'
        })
      });
      assert.equal(sqlViewRes.status, 200);
      const sqlViewJson = await sqlViewRes.json();
      assert.ok(sqlViewJson.rowCount >= 1);
    });
  });

  describe('5. Auditoría de Interfaz Pública y Profesionalismo (Cero Emojis, Contaduría Pública, Marca y Contacto)', () => {
    it('verifica ausencia de emojis, ausencia de controles de video/audio eliminados y presencia de enlaces de contacto e identidad Contaduría Pública', () => {
      const uiFiles = [
        'index.html',
        'js/app.js',
        'js/ui/hero-view.js',
        'js/ui/stand-mobile-view.js',
        'js/ui/mobile-view.js',
        'js/ui/expo-view.js'
      ];

      // Rango Unicode de pictografías/emojis decorativos
      const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{1FA70}-\u{1FAFF}]/u;

      for (const relPath of uiFiles) {
        const fullPath = path.resolve(PREVIEW_ROOT, relPath);
        const content = fs.readFileSync(fullPath, 'utf8');
        assert.equal(
          emojiRegex.test(content),
          false,
          `El archivo ${relPath} no debe contener emojis decorativos`
        );
      }

      const indexHtml = fs.readFileSync(path.resolve(PREVIEW_ROOT, 'index.html'), 'utf8');
      assert.ok(!indexHtml.includes('input-hero-video'), 'No debe existir #input-hero-video en index.html');
      assert.ok(!indexHtml.includes('btn-toggle-ambient'), 'No debe existir #btn-toggle-ambient en index.html');
      assert.ok(!indexHtml.includes('btn-toggle-mute'), 'No debe existir #btn-toggle-mute en index.html');
      assert.ok(!indexHtml.replace(/Psicología del Consumidor/g, '').includes('Psicología'), 'index.html debe estar enfocado en Contaduría Pública (solo se permite la asignatura Psicología del Consumidor)');
      assert.ok(indexHtml.includes('Psicología del Consumidor') && indexHtml.includes('Pensamiento Contable') && indexHtml.includes('Contabilidad para Pymes'), 'Debe listar las asignaturas asociadas a Desarrollo de Software');
      assert.ok(indexHtml.includes('Contaduría Pública'), 'index.html debe destacar Contaduría Pública');
      assert.ok(!/linkedin\.com|github\.com\/Ivan-Developer-ict/i.test(indexHtml), 'index.html no debe incluir enlaces personales de LinkedIn ni GitHub');
      assert.ok(!indexHtml.includes('USB2026'), 'index.html no debe mostrar la contraseña de administrador en el código ni en placeholders');
      assert.ok(indexHtml.includes('favicon.svg'), 'index.html debe vincular el favicon SVG para el navegador');
      assert.ok(fs.existsSync(path.resolve(PREVIEW_ROOT, 'favicon.svg')), 'favicon.svg debe existir en la raíz del frontend');
    });
  });
});

