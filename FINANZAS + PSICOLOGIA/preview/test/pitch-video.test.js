import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PITCH_VIDEO_ID, getPitchVideoEmbedUrl } from '../js/ui/pitch-video.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PREVIEW_ROOT = path.resolve(__dirname, '..');

describe('Video del proyecto (YouTube)', () => {
  it('usa el reproductor de privacidad mejorada de YouTube con el video del pitch', () => {
    const url = getPitchVideoEmbedUrl();
    assert.ok(url.startsWith('https://www.youtube-nocookie.com/embed/'));
    assert.ok(url.includes(PITCH_VIDEO_ID));
    assert.ok(url.includes('playsinline=1'), 'debe reproducirse dentro de la página en iPhone');
  });

  it('la portada tiene el botón y la ventana del video, sin cargar el iframe de entrada', () => {
    const html = fs.readFileSync(path.join(PREVIEW_ROOT, 'index.html'), 'utf8');
    assert.ok(html.includes('id="btn-hero-pitch-video"'));
    assert.ok(html.includes('id="pitch-video-dialog"'));
    assert.ok(!html.includes('youtube'), 'el iframe se inserta solo al abrir la ventana');
  });
});
