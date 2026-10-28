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
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm'
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(body);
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
        'Access-Control-Allow-Headers': 'Content-Type'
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

        if (reqPath === '/api/network-info' && req.method === 'GET') {
          const hostHeader = req.headers.host || 'localhost:3000';
          const hostnameOnly = hostHeader.split(':')[0].toLowerCase();
          const portPart = hostHeader.includes(':') ? hostHeader.split(':')[1] : '3000';
          const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
          const proto = forwardedProto || 'http';
          const isLocalOrLanHost =
            hostnameOnly === 'localhost' ||
            hostnameOnly === '127.0.0.1' ||
            /^192\.168\./.test(hostnameOnly) ||
            /^10\./.test(hostnameOnly) ||
            /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostnameOnly);

          const lanIps = getLocalLanIps();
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
            lanIps,
            recommendedQrUrl
          });
          return;
        }

        if (reqPath === '/api/stand/stats' && req.method === 'GET') {
          const includeSeed = parsedUrl.searchParams.get('includeSeed') !== 'false';
          const stats = mindsDb.getStandDashboardStats({ includeSeed });
          const pgCfg = mindsDb.getSupabaseConfig();
          sendJson(res, 200, {
            ok: true,
            postgresConfigured: pgCfg.enabled,
            supabaseUrl: pgCfg.supabaseUrl || '',
            ...stats
          });
          return;
        }

        if (reqPath === '/api/stand/submit' && req.method === 'POST') {
          const body = await readJsonBody(req);
          if (body.consentimiento_aceptado === false) {
            sendJson(res, 400, { ok: false, error: 'Se requiere aceptar el consentimiento informado (Ley 1581 de 2012 / Ley 1090 de 2006).' });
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

        if (reqPath === '/api/sql/query' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const queryResult = mindsDb.runSelectQuery(body.sql);
          sendJson(res, 200, { ok: true, ...queryResult });
          return;
        }

        if (reqPath === '/api/sql/export.sql' && req.method === 'GET') {
          const includeSeed = parsedUrl.searchParams.get('includeSeed') !== 'false';
          const sqlDump = mindsDb.exportPostgresSqlDump({ includeSeed });
          res.writeHead(200, {
            'Content-Type': 'application/sql; charset=utf-8',
            'Content-Disposition': `attachment; filename="neurofinanzas_gasto_hormiga_${new Date().toISOString().slice(0, 10)}.sql"`,
            'Cache-Control': 'no-store'
          });
          res.end(sqlDump);
          return;
        }

        if (reqPath === '/api/sql/export.csv' && req.method === 'GET') {
          const includeSeed = parsedUrl.searchParams.get('includeSeed') !== 'false';
          const csvDump = mindsDb.exportCsvDump({ includeSeed });
          res.writeHead(200, {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="neurofinanzas_resultados_${new Date().toISOString().slice(0, 10)}.csv"`,
            'Cache-Control': 'no-store'
          });
          res.end(csvDump);
          return;
        }

        if (reqPath === '/api/supabase/config' && req.method === 'GET') {
          const cfg = mindsDb.getSupabaseConfig();
          sendJson(res, 200, {
            ok: true,
            enabled: cfg.enabled,
            supabaseUrl: cfg.supabaseUrl,
            hasAnonKey: Boolean(cfg.supabaseAnonKey),
            // Devolver la anon key pública para permitir fallback REST desde celulares si se requiere
            supabaseAnonKey: cfg.supabaseAnonKey || ''
          });
          return;
        }

        if (reqPath === '/api/supabase/config' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const saved = mindsDb.saveSupabaseConfig({
            supabaseUrl: body.supabaseUrl,
            supabaseAnonKey: body.supabaseAnonKey
          });
          const test = saved.enabled
            ? await mindsDb.testSupabaseConnection(body.supabaseUrl, body.supabaseAnonKey)
            : { ok: true, message: 'Configuración de Supabase limpiada (modo local activo).' };
          sendJson(res, 200, { ok: true, saved, connectionTest: test });
          return;
        }

        if (reqPath === '/api/supabase/sync' && req.method === 'POST') {
          const body = await readJsonBody(req);
          const syncRes = await mindsDb.syncAllPendingToSupabase({ includeSeed: Boolean(body.includeSeed) });
          sendJson(res, 200, syncRes);
          return;
        }

        if (reqPath === '/api/supabase/pull' && req.method === 'POST') {
          const pullRes = await mindsDb.pullFromSupabaseToLocal();
          sendJson(res, 200, pullRes);
          return;
        }

        if (reqPath === '/api/stand/seed' && req.method === 'POST') {
          const count = mindsDb.seedPilotData();
          sendJson(res, 200, { ok: true, seeded: count, message: `Se restauraron ${count} registros piloto de prueba.` });
          return;
        }

        if (reqPath === '/api/stand/clear-seed' && req.method === 'POST') {
          const deleted = mindsDb.clearSeedData();
          sendJson(res, 200, { ok: true, deleted, message: `Se eliminaron ${deleted} registros semilla. Base lista para datos reales de la Expo.` });
          return;
        }

        if (reqPath === '/api/stand/wipe-all' && req.method === 'POST') {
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
    // ARCHIVOS ESTÁTICOS DEL FRONTEND
    // =========================================================================
    if (reqPath === '/' || reqPath === '') {
      reqPath = '/index.html';
    }

    const safePath = path.normalize(path.join(PUBLIC_DIR, reqPath));
    if (!safePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('403 Forbidden: Acceso no autorizado');
      return;
    }

    fs.stat(safePath, (err, stats) => {
      if (err || !stats.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`404 Not Found: El recurso '${reqPath}' no fue encontrado.`);
        return;
      }

      const ext = path.extname(safePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';

      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff'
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
