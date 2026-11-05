/**
 * Video del proyecto (pitch de 50 s) alojado en YouTube.
 * El reproductor se inserta solo al abrir la ventana y se retira al cerrarla,
 * para no cargar la portada ni dejar el audio sonando en segundo plano.
 * También se abre directamente con el enlace #video.
 */

export const PITCH_VIDEO_ID = 'MCA31OnNpdo';

export function getPitchVideoEmbedUrl(videoId = PITCH_VIDEO_ID) {
  return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1&modestbranding=1`;
}

export function initPitchVideo() {
  const dialog = document.getElementById('pitch-video-dialog');
  const frameMount = document.getElementById('pitch-video-frame');
  const openBtn = document.getElementById('btn-hero-pitch-video');
  const closeBtn = document.getElementById('btn-close-pitch-video');
  if (!dialog || !frameMount || !openBtn) return;

  const open = () => {
    frameMount.innerHTML = `
      <iframe
        src="${getPitchVideoEmbedUrl()}"
        title="Video del proyecto Neurofinanzas del gasto hormiga"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        referrerpolicy="strict-origin-when-cross-origin"
        allowfullscreen></iframe>`;
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  };

  const close = () => {
    frameMount.innerHTML = '';
    if (typeof dialog.close === 'function' && dialog.open) {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
  };

  // Al cerrar (botón, tecla Esc o clic fuera) se retira el iframe para detener el video.
  dialog.addEventListener('close', () => {
    frameMount.innerHTML = '';
  });
  dialog.addEventListener('cancel', () => {
    frameMount.innerHTML = '';
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dialog.open) frameMount.innerHTML = '';
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) close();
  });

  openBtn.addEventListener('click', open);
  if (closeBtn) closeBtn.addEventListener('click', close);

  if (window.location.hash === '#video') {
    open();
  }
}
