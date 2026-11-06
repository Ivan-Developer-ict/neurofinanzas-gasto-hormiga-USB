import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NeurofinanzasDatabase } from '../db/database.js';
import { createServer } from '../server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PREVIEW_ROOT = path.resolve(__dirname, '..');
const theme = fs.readFileSync(path.join(PREVIEW_ROOT, 'css/theme-minds-official.css'), 'utf8');

describe('Identidad institucional USB', () => {
  it('la paleta institucional usa los colores de la USB a través de tokens', () => {
    assert.match(theme, /--usb-orange:\s*#EE7D00/i);
    assert.match(theme, /--usb-navy:\s*#1B2179/i);
    assert.doesNotMatch(theme, /#C46D4E|#5C2D46/i, 'no deben quedar el terracota ni el borgoña anteriores');
    const rules = theme.slice(theme.indexOf('/* --- Superficies de marca --- */'));
    const literals = (rules.match(/#[0-9A-Fa-f]{6}\b/g) || []).filter(h => !['#0A0A0A', '#05070F'].includes(h.toUpperCase()));
    assert.deepEqual(literals, [], 'las reglas deben usar tokens, no colores escritos a mano');
  });

  it('el texto sobre naranja es oscuro (el blanco no alcanza contraste AA)', () => {
    assert.match(theme, /--usb-on-orange:\s*#14161F/i);
    assert.doesNotMatch(theme, /background(-color)?:\s*var\(--usb-orange\);\s*[^}]*color:\s*#FFFFFF/i);
  });

  it('la mascota existe en WebP y PNG y es gris fuera de la paleta institucional', () => {
    for (const f of ['assets/mascota-usb.webp', 'assets/mascota-usb.png']) {
      assert.ok(fs.existsSync(path.join(PREVIEW_ROOT, f)), `falta ${f}`);
    }
    const iface = fs.readFileSync(path.join(PREVIEW_ROOT, 'css/interface.css'), 'utf8');
    assert.match(iface, /\.usb-mascot\s*{[^}]*grayscale\(1\)/);
    assert.match(theme, /\.usb-mascot\s*{\s*filter:\s*none/);
  });

  it('la página abre con la paleta institucional y ofrece el modo blanco y negro', () => {
    const html = fs.readFileSync(path.join(PREVIEW_ROOT, 'index.html'), 'utf8');
    assert.match(html, /<body class="theme-minds-official">/);
    assert.ok(html.includes('Ver en blanco y negro (0% color)'));
  });

  describe('Servidor', () => {
    let server;
    let baseUrl;
    before(async () => {
      server = createServer(new NeurofinanzasDatabase(':memory:'));
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      baseUrl = `http://127.0.0.1:${server.address().port}`;
    });
    after(() => new Promise((resolve) => server.close(resolve)));

    it('entrega la mascota en WebP con su tipo MIME', async () => {
      const res = await fetch(`${baseUrl}/assets/mascota-usb.webp`);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('content-type'), 'image/webp');
    });
  });
});
