/**
 * Russell's Circumplex Model of Affect (Russell, 1980)
 * Mathematical quadrant classification with centered arousal: a_c = a - 3.
 *
 * Valence (v): [-2, -1, 0, +1, +2]
 * Arousal (a): [1, 2, 3, 4, 5] -> Centered (a_c): [-2, -1, 0, +1, +2]
 */

export const QUADRANTS = ['tension', 'bajon', 'entusiasmo', 'calma', 'neutral'];

export const QUADRANT_LABELS = {
  tension: 'Tensión (Estrés / Ansiedad)',
  bajon: 'Bajón (Tristeza / Aburrimiento)',
  entusiasmo: 'Entusiasmo (Euforia / Alegría)',
  calma: 'Calma (Tranquilidad / Serenidad)',
  neutral: 'Neutral (Estado Base)'
};

export const EMOTIONS_BY_QUADRANT = {
  tension: ['estrés', 'ansiedad', 'frustración', 'ira', 'angustia'],
  bajon: ['aburrimiento', 'tristeza', 'desánimo', 'soledad', 'apatía'],
  entusiasmo: ['alegría', 'euforia', 'emoción', 'celebración', 'orgullo'],
  calma: ['tranquilidad', 'paz', 'serenidad', 'satisfacción', 'alivio'],
  neutral: ['neutral', 'indiferente', 'habitual']
};

export const TRIGGER_CATALOG = [
  'estudio/exámenes',
  'social/amigos',
  'hambre/sed',
  'aburrimiento',
  'recompensa/premio',
  'publicidad/oferta',
  'hábito/rutina',
  'cansancio',
  'otro'
];

/**
 * Maps raw valence (-2..+2) and arousal (1..5) to circumplex quadrant.
 * Pure deterministic function.
 *
 * @param {number} valence - Integer in [-2, 2]
 * @param {number} arousal - Integer in [1, 5]
 * @returns {'neutral' | 'tension' | 'bajon' | 'entusiasmo' | 'calma'}
 */
export function getQuadrant(valence, arousal) {
  if (typeof valence !== 'number' || typeof arousal !== 'number' || isNaN(valence) || isNaN(arousal)) {
    return 'neutral';
  }

  const a_c = arousal - 3;

  // Axis boundary condition: null valence or centered arousal is neutral
  if (valence === 0 || a_c === 0) {
    return 'neutral';
  }

  // Oblique quadrant partitions
  if (valence < 0 && a_c > 0) {
    return 'tension';
  }
  if (valence < 0 && a_c < 0) {
    return 'bajon';
  }
  if (valence > 0 && a_c > 0) {
    return 'entusiasmo';
  }
  if (valence > 0 && a_c < 0) {
    return 'calma';
  }

  return 'neutral';
}
