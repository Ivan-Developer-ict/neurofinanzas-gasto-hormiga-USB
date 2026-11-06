import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getSharedDatabase } from './db/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.sql': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm'
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...SECURITY_HEADERS,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Key, X-Admin-Secret'
  });
  res.end(body);
}

function getExpectedAdminKey() {
  return String(process.env.ADMIN_SECRET || 'USB2026').trim();
}

function isLocalLoopbackAdmin(req, parsedUrl = null) {
  const expectedKey = getExpectedAdminKey();
  const headerKey = String(req.headers['x-admin-key'] || req.headers['x-admin-secret'] || '').trim();
  const queryKey = parsedUrl ? String(parsedUrl.searchParams.get('adminKey') || '').trim() : '';

  if ((headerKey && headerKey === expectedKey) || (queryKey && queryKey === expectedKey)) {
    return true;
  }

  const configuredSecret = String(process.env.ADMIN_SECRET || '').trim();
  if (configuredSecret) {
    return false;
  }
  if (req.headers['x-forwarded-for'] || req.headers['x-render-routing']) {
    return false;
  }
  const hostHeader = String(req.headers.host || '').split(':')[0].toLowerCase();
  const isLoopbackHost = hostHeader === 'localhost' || hostHeader === '127.0.0.1';
  const remoteAddr = String(req.socket?.remoteAddress || '');
  const isLoopbackSocket =
    remoteAddr === '127.0.0.1' ||
    remoteAddr === '::1' ||
    remoteAddr === '::ffff:127.0.0.1';
  return isLoopbackHost && isLoopbackSocket;
}

function isAllowedPublicStaticPath(reqPath) {
  const normalized = String(reqPath || '').replace(/\\/g, '/');
  if (normalized.includes('..') || normalized.includes('\0')) {
    return false;
  }
  if (normalized === '/index.html') return true;
  if (normalized === '/poster.html') return true;
  if (normalized === '/favicon.svg' || normalized === '/favicon.ico') return true;
  if (/^\/css\/[a-zA-Z0-9._/-]+\.css$/.test(normalized)) return true;
  if (/^\/js\/[a-zA-Z0-9._/-]+\.js$/.test(normalized)) return true;
  if (/^\/assets\/[a-zA-Z0-9._/-]+\.(png|jpg|jpeg|webp|svg|pdf)$/i.test(normalized)) return true;
  if (normalized === '/sql/postgresql_supabase_setup.sql') return true;
  return false;
}

const submitRateLimiter = new Map();
function checkSubmitRateLimit(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  if (!forwarded) return true; // En pruebas locales sin proxy no aplica bloqueo por IP compartida
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxPerWindow = 30;
  const entry = submitRateLimiter.get(forwarded);
  if (!entry || now - entry.start > windowMs) {
    submitRateLimiter.set(forwarded, { start: now, count: 1 });
    return true;
  }
  entry.count += 1;
  return entry.count <= maxPerWindow;
}

function readJsonBody(req, maxBytes = 256 * 1024) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk.toString('utf8');
      if (raw.length > maxBytes) {
        reject(new Error('Payload demasiado grande.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (_) {
        reject(new Error('Formato JSON inválido.'));
      }
    });
    req.on('error', reject);
  });
}

function getLocalLanIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if ((net.family === 'IPv4' || net.family === 4) && !net.internal) {
        ips.push({ interface: name, address: net.address });
      }
    }
  }
  return ips;
}

export function createServer(customDb = null) {
  const mindsDb = customDb || getSharedDatabase();

  return http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Key, X-Admin-Secret'
      });
      res.end();
      return;
    }

    const parsedUrl = new URL(req.url, `http://${req.headers.host || '127.0.0.1:3000'}`);
    let reqPath = decodeURIComponent(parsedUrl.pathname);

    // =========================================================================
    // API ENDPOINTS — NEUROFINANZAS DEL GASTO HORMIGA & SQL LAB
    // =========================================================================
    if (reqPath.startsWith('/api/')) {
      try {
        if (reqPath === '/api/health' && req.method === 'GET') {
          const pgCfg = mindsDb.getSupabaseConfig();
          sendJson(res, 200, {
            ok: true,
            app: 'Neurofinanzas del gasto hormiga — Expo San Buenaventura 2026',
            sqlEngine: 'SQLite nativo + Conector PostgreSQL (Supabase)',
            postgresConfigured: pgCfg.enabled
          });
          return;
        }

        if (reqPath === '/api/admin/verify' && req.method === 'POST') {
          const body = await readJsonBody(req, 8 * 1024);
          const provided = String(
            body.adminKey || body.key || req.headers['x-admin-key'] || req.headers['x-admin-secret'] || ''
          ).trim();
          const valid = provided.length > 0 && provided === getExpectedAdminKey();
          if (!valid) {
            sendJson(res, 401, {
              ok: false,
              adminAuthorized: false,
              error: 'Clave de acceso docente/administrador inválida.'
            });
            return;
          }
          sendJson(res, 200, {
            ok: true,
            adminAuthorized: true,
            message: 'Acceso Administrativo y Laboratorio SQL desbloqueados.'
          });
          return;
        }

        if (reqPath === '/api/network-info' && req.method === 'GET') {
          const hostHeader = req.headers.host || 'localhost:3000';
          const hostnameOnly = hostHeader.split(':')[0].toLowerCase();
          const portPart = hostHeader.includes(':') ? hostHeader.split(':')[1] : '3000';
          const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
          const proto = forwardedProto || 'http';
          const isLocalOrLanHost =
            !req.headers['x-forwarded-for'] &&
            (hostnameOnly === 'localhost' ||
              hostnameOnly === '127.0.0.1' ||
              /^192\.168\./.test(hostnameOnly) ||
              /^10\./.test(hostnameOnly) ||
              /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostnameOnly));

          const lanIps = isLocalOrLanHost ? getLocalLanIps() : [];
          const primaryIp = lanIps.length > 0 ? lanIps[0].address : null;
          const recommendedQrUrl = !isLocalOrLanHost
            ? `${proto}://${hostHeader}/?modo=stand`
            : primaryIp
              ? `http://${primaryIp}:${portPart}/?modo=stand`
              : `http://${hostHeader}/?modo=stand`;

          sendJson(res, 200, {
            ok: true,
            port: portPart,
            isCloudDomain: !isLocalOrLanHost,
            publicReadOnly: !isLocalLoopbackAdmin(req, parsedUrl),
            lanIps,
            recommendedQrUrl
          });
          return;
        }

        if (reqPath === '/api/stand/stats' && req.method === 'GET') {
          const includeSeed = parsedUrl.searchParams.get('includeSeed') !== 'false';
          const onlyValidSample = parsedUrl.searchParams.get('onlyValid') === 'true';
          const stats = mindsDb.getStandDashboardStats({ includeSeed, onlyValidSample });
          const pgCfg = mindsDb.getSupabaseConfig();
          sendJson(res, 200, {
            ok: true,
            postgresConfigured: pgCfg.enabled,
            publicReadOnly: !isLocalLoopbackAdmin(req, parsedUrl),
            ...stats
          });
          return;
        }

        if (reqPath === '/api/stand/submit' && req.method === 'POST') {
          if (!checkSubmitRateLimit(req)) {
            sendJson(res, 429, {
              ok: false,
              error: 'Demasiados envíos consecutivos desde esta dirección IP. Espera un minuto antes de registrar otro participante.'
            });
            return;
          }
          const body = await readJsonBody(req, 32 * 1024);
          if (body.consentimiento_aceptado !== true) {
            sendJson(res, 400, { ok: false, error: 'Se requiere aceptar el consentimiento informado (Ley 1581 de 2012 / Ley 1090 de 2006).' });
            return;
          }
          // Los datos de menores de edad requieren autorización de sus representantes (Ley 1581 de 2012, art. 7): no se almacenan.
          if (body.rango_edad === 'Menos de 18') {
            sendJson(res, 400, { ok: false, error: 'Este cuestionario es para personas de 18 años o más. No se guardaron datos.' });
            return;
          }
          const result = await mindsDb.insertSubmission(body);
          sendJson(res, 201, {
            ok: true,
            record: result.record,
            postgresSync: result.postgresSync
          });
          return;
        }

        if (reqPath === '/api/app/expense' && req.method === 'POST') {
          if (!checkSubmitRateLimit(req)) {
            sendJson(res, 429, {
              ok: false,
              error: 'Demasiados registros consecutivos desde esta dirección IP. Espera un minuto.'
            });
            return;
          }
          const body = await readJsonBody(req, 32 * 1024);
          const result = await mindsDb.insertAppExpense({ ...body, es_semilla: 0 });
          sendJson(res, 201, {
            ok: true,
            record: result.record,
            postgresSync: result.postgresSync
          });
          return;
        }

        if (reqPath === '/api/app/expenses' && req.method === 'GET') {
          if (!isLocalLoopbackAdmin(req, parsedUrl)) {
            sendJson(res, 403, {
              ok: false,
              error: 'Acceso reservado al Dashboard Docente / Admin (X-Admin-Key requerido).'
            });
            return;
          }
          const includeSeed = parsedUrl.searchParams.get('includeSeed') !== 'false';
          const appExpenses = mindsDb.getAppExpensesStats({ includeSeed });
          sendJson(res, 200, {
            ok: true,
            appExpenses,
            ...appExpenses
          });
          return;
        }

        if (reqPath === '/api/sql/query' && req.method === 'POST') {
          if (!isLocalLoopbackAdmin(req, parsedUrl)) {
            sendJson(res, 403, {
              ok: false,
              error: 'Laboratorio SQL reservado a Docente / Administrador. Ingresa la clave administrativa para ejecutar consultas.'
            });
            return;
          }
          const body = await readJsonBody(req, 16 * 1024);
          const queryResult = mindsDb.runSelectQuery(body.sql);
          sendJson(res, 200, { ok: true, ...queryResult });
          return;
        }

        if (reqPath === '/api/sql/export.sql' && req.method === 'GET') {
          if (!isLocalLoopbackAdmin(req, parsedUrl)) {
            sendJson(res, 403, {
              ok: false,
              error: 'Exportación SQL reservada al panel Docente / Administrador.'
            });
            return;
          }
          const includeSeed = parsedUrl.searchParams.get('includeSeed') !== 'false';
          const sqlDump = mindsDb.exportPostgresSqlDump({ includeSeed });
          res.writeHead(200, {
            'Content-Type': 'application/sql; charset=utf-8',
            'Content-Disposition': `attachment; filename="neurofinanzas_gasto_hormiga_${new Date().toISOString().slice(0, 10)}.sql"`,
            'Cache-Control': 'no-store',
            ...SECURITY_HEADERS
          });
          res.end(sqlDump);
          return;
        }

        if (reqPath === '/api/sql/export.csv' && req.method === 'GET') {
          if (!isLocalLoopbackAdmin(req, parsedUrl)) {
            sendJson(res, 403, {
              ok: false,
              error: 'Exportación CSV reservada al panel Docente / Administrador.'
            });
            return;
          }
          const includeSeed = parsedUrl.searchParams.get('includeSeed') !== 'false';
          const csvDump = mindsDb.exportCsvDump({ includeSeed });
          res.writeHead(200, {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="neurofinanzas_resultados_${new Date().toISOString().slice(0, 10)}.csv"`,
            'Cache-Control': 'no-store',
            ...SECURITY_HEADERS
          });
          res.end(csvDump);
          return;
        }

        if (reqPath === '/api/supabase/config' && req.method === 'GET') {
          const cfg = mindsDb.getSupabaseConfig();
          sendJson(res, 200, {
            ok: true,
            enabled: cfg.enabled,
            hasAnonKey: Boolean(cfg.supabaseAnonKey),
            publicReadOnly: !isLocalLoopbackAdmin(req, parsedUrl)
          });
          return;
        }

        if (reqPath === '/api/supabase/config' && req.method === 'POST') {
          if (!isLocalLoopbackAdmin(req, parsedUrl)) {
            sendJson(res, 403, {
              ok: false,
              error: 'Operación administrativa bloqueada en modo público. Las credenciales de base de datos solo pueden configurarse con clave de administrador.'
            });
            return;
          }
          const body = await readJsonBody(req, 16 * 1024);
          const saved = mindsDb.saveSupabaseConfig({
            supabaseUrl: body.supabaseUrl,
            supabaseAnonKey: body.supabaseAnonKey
          });
          const test = saved.enabled
            ? await mindsDb.testSupabaseConnection(body.supabaseUrl, body.supabaseAnonKey)
            : { ok: true, message: 'Configuración de Supabase limpiada (modo local activo).' };
          sendJson(res, 200, {
            ok: true,
            saved: { enabled: saved.enabled, hasAnonKey: Boolean(body.supabaseAnonKey) },
            connectionTest: test
          });
          return;
        }

        if (reqPath === '/api/supabase/sync' && req.method === 'POST') {
          if (!isLocalLoopbackAdmin(req, parsedUrl)) {
            sendJson(res, 403, {
              ok: false,
              error: 'Operación reservada al administrador. Los envíos de participantes y gastos de la app ya se sincronizan automáticamente.'
            });
            return;
          }
          const body = await readJsonBody(req, 16 * 1024);
          const syncRes = await mindsDb.syncAllPendingToSupabase({ includeSeed: Boolean(body.includeSeed) });
          sendJson(res, 200, syncRes);
          return;
        }

        if (reqPath === '/api/supabase/pull' && req.method === 'POST') {
          if (!isLocalLoopbackAdmin(req, parsedUrl)) {
            sendJson(res, 403, {
              ok: false,
              error: 'Operación reservada al administrador.'
            });
            return;
          }
          const pullRes = await mindsDb.pullFromSupabaseToLocal();
          sendJson(res, 200, pullRes);
          return;
        }

        if (reqPath === '/api/stand/seed' && req.method === 'POST') {
          if (!isLocalLoopbackAdmin(req, parsedUrl)) {
            sendJson(res, 403, {
              ok: false,
              error: 'Modo Público Blindado: no se permite alterar ni restaurar registros desde visitantes externos.'
            });
            return;
          }
          const count = mindsDb.seedPilotData();
          mindsDb.seedAppExpensesData();
          sendJson(res, 200, { ok: true, seeded: count, message: `Se restauraron ${count} registros piloto y transacciones semilla de la App.` });
          return;
        }

        if (reqPath === '/api/stand/clear-seed' && req.method === 'POST') {
          if (!isLocalLoopbackAdmin(req, parsedUrl)) {
            sendJson(res, 403, {
              ok: false,
              error: 'Modo Público Blindado: la eliminación de datos está deshabilitada para visitantes.'
            });
            return;
          }
          const deleted = mindsDb.clearSeedData();
          sendJson(res, 200, { ok: true, deleted, message: `Se eliminaron ${deleted} registros semilla. Base lista para datos reales de la Expo.` });
          return;
        }

        if (reqPath === '/api/stand/wipe-all' && req.method === 'POST') {
          if (!isLocalLoopbackAdmin(req, parsedUrl)) {
            sendJson(res, 403, {
              ok: false,
              error: 'Modo Público Blindado: el vaciado de la base de datos está bloqueado para cualquier visitante externo.'
            });
            return;
          }
          const deleted = mindsDb.wipeAllData();
          sendJson(res, 200, { ok: true, deleted, message: `Se eliminaron todos los registros (${deleted}).` });
          return;
        }

        sendJson(res, 404, { ok: false, error: `Ruta API no encontrada: ${reqPath}` });
        return;
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message || 'Error procesando solicitud API.' });
        return;
      }
    }

    // =========================================================================
    // ARCHIVOS ESTÁTICOS DEL FRONTEND (ALLOWLIST ESTRICTA — SIN FUGA DE BACKEND/DB)
    // =========================================================================
    if (reqPath === '/' || reqPath === '') {
      reqPath = '/index.html';
    }

    if (!isAllowedPublicStaticPath(reqPath)) {
      res.writeHead(403, {
        'Content-Type': 'text/plain; charset=utf-8',
        ...SECURITY_HEADERS
      });
      res.end('403 Forbidden: Acceso a archivos internos del servidor o base de datos bloqueado.');
      return;
    }

    const safePath = path.normalize(path.join(PUBLIC_DIR, reqPath));
    if (!safePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403, {
        'Content-Type': 'text/plain; charset=utf-8',
        ...SECURITY_HEADERS
      });
      res.end('403 Forbidden: Acceso no autorizado');
      return;
    }

    fs.stat(safePath, (err, stats) => {
      if (err || !stats.isFile()) {
        res.writeHead(404, {
          'Content-Type': 'text/plain; charset=utf-8',
          ...SECURITY_HEADERS
        });
        res.end(`404 Not Found: El recurso '${reqPath}' no fue encontrado.`);
        return;
      }

      const ext = path.extname(safePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';

      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'no-cache',
        ...SECURITY_HEADERS
      });

      const readStream = fs.createReadStream(safePath);
      readStream.pipe(res);
    });
  });
}

export function startServer(port = 3000, host = '0.0.0.0') {
  const sharedDb = getSharedDatabase();
  const server = createServer(sharedDb);
  return new Promise((resolve, reject) => {
    server.on('error', (err) => {
      reject(err);
    });
    server.listen(port, host, () => {
      const lanIps = getLocalLanIps();
      console.log(`[Neurofinanzas USB] Servidor activo en http://localhost:${port}`);
      if (lanIps.length > 0) {
        console.log(`[Neurofinanzas QR Móvil Red Local] http://${lanIps[0].address}:${port}/?modo=stand`);
      }
      if (sharedDb.getSupabaseConfig().enabled) {
        sharedDb.pullFromSupabaseToLocal().catch(() => {});
      }
      resolve(server);
    });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const port = parseInt(process.env.PORT || '3000', 10);
  startServer(port).catch((err) => {
    console.error('[Neurofinanzas USB] Error al iniciar el servidor:', err);
    process.exit(1);
  });
}
