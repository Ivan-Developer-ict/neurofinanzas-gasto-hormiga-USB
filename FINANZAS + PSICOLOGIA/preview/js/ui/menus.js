/**
 * Menús desplegables "Más" (portada y barra superior).
 * Guardan los accesos secundarios para que la portada muestre solo lo esencial.
 *
 * - Botón disparador con aria-expanded y panel role="menu".
 * - Se cierra con Esc, clic fuera, Tab fuera del panel o al elegir una opción.
 * - Flechas arriba/abajo recorren las opciones visibles.
 * - Se abre hacia arriba cuando no hay espacio debajo (la barra puede estar al pie de la pantalla).
 */

const ITEM_SELECTOR = '.nf-menu-item';

function visibleItems(panel) {
  return [...panel.querySelectorAll(ITEM_SELECTOR)].filter((el) => el.offsetParent !== null);
}

export function initMenus(root = document) {
  const menus = [...root.querySelectorAll('[data-nf-menu]')];
  const closers = [];

  menus.forEach((menu) => {
    const trigger = menu.querySelector('.nf-menu-trigger');
    const panel = menu.querySelector('.nf-menu-panel');
    if (!trigger || !panel) return;

    const close = ({ focusTrigger = false } = {}) => {
      if (panel.hidden) return;
      panel.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      menu.classList.remove('is-open');
      if (focusTrigger) trigger.focus();
    };

    const open = ({ focusFirst = false } = {}) => {
      closers.forEach((fn) => fn());
      panel.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      menu.classList.add('is-open');

      // Dirección: fija hacia arriba (data-nf-menu="up", p. ej. el dock al pie de la portada,
      // que en el "marco de celular" recorta lo que sale por debajo) o según el espacio en pantalla
      menu.classList.remove('nf-menu-up');
      if (menu.dataset.nfMenu === 'up') {
        menu.classList.add('nf-menu-up');
      } else {
        const t = trigger.getBoundingClientRect();
        const needed = panel.offsetHeight + 12;
        const below = window.innerHeight - t.bottom;
        if (below < needed && t.top > below) menu.classList.add('nf-menu-up');
      }

      // Si al abrir hacia la izquierda se sale de la pantalla, se alinea al inicio del botón
      menu.classList.remove('nf-menu-start');
      if (panel.getBoundingClientRect().left < 8) menu.classList.add('nf-menu-start');

      if (focusFirst) {
        const first = visibleItems(panel)[0];
        if (first) first.focus();
      }
    };

    closers.push(() => close());

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      if (panel.hidden) open({ focusFirst: e.detail === 0 });
      else close();
    });

    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        open({ focusFirst: true });
      }
    });

    panel.addEventListener('keydown', (e) => {
      const items = visibleItems(panel);
      const idx = items.indexOf(document.activeElement);
      if (e.key === 'Escape') {
        e.preventDefault();
        close({ focusTrigger: true });
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        items[(idx + 1) % items.length]?.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        items[(idx - 1 + items.length) % items.length]?.focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        items[0]?.focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        items[items.length - 1]?.focus();
      }
    });

    // Al elegir una opción se cierra después de que la opción haga su trabajo
    panel.addEventListener('click', (e) => {
      if (e.target.closest(ITEM_SELECTOR)) setTimeout(() => close(), 0);
    });

    menu.addEventListener('focusout', (e) => {
      if (!menu.contains(e.relatedTarget) && e.relatedTarget !== null) close();
    });
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-nf-menu]')) closers.forEach((fn) => fn());
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closers.forEach((fn) => fn());
  });

  return { closeAll: () => closers.forEach((fn) => fn()) };
}
