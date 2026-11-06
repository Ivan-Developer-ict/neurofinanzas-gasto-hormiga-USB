import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PREVIEW_ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(PREVIEW_ROOT, 'index.html'), 'utf8');

/** Devuelve el HTML del elemento con ese id hasta su cierre aproximado (para ubicar botones). */
const between = (startMarker, endMarker) => {
  const i = html.indexOf(startMarker);
  const j = html.indexOf(endMarker, i);
  return i >= 0 && j > i ? html.slice(i, j) : '';
};

describe('Portada limpia y menús "Más"', () => {
  it('la acción principal es responder el cuestionario', () => {
    const dock = between('<footer class="hero-dock">', '</footer>');
    assert.match(dock, /id="btn-hero-jump-stand" class="btn-solid btn-cta-primary"/);
    assert.ok(dock.includes('Responder el cuestionario'));
  });

  it('los accesos secundarios viven dentro de los menús desplegables', () => {
    const heroMenu = between('id="menu-hero-more"', '</footer>');
    for (const id of ['btn-hero-jump-mobile', 'btn-hero-jump-expo', 'btn-toggle-mode']) {
      assert.ok(heroMenu.includes(`id="${id}"`), `${id} debe estar en el menú de la portada`);
    }
    const navMenu = between('id="menu-nav-more"', '</header>');
    for (const id of ['btn-toggle-hero-banner', 'btn-toggle-minds-theme', 'btn-rationale-badge', 'admin-nav-tools']) {
      assert.ok(navMenu.includes(`id="${id}"`), `${id} debe estar en el menú de la barra`);
    }
  });

  it('las herramientas docentes siguen ocultas hasta ingresar la clave', () => {
    assert.match(html, /id="admin-nav-tools" class="[^"]*\bhidden\b/);
  });

  it('las métricas de la portada se presentan como datos de ejemplo', () => {
    assert.ok(html.includes('datos de ejemplo'));
  });

  it('la portada no usa lenguaje neuroanatómico en lo que ve el público', () => {
    assert.doesNotMatch(html, /Sistema Límbico|Fricción Prefrontal|autorregulación prefrontal/i);
  });
});
