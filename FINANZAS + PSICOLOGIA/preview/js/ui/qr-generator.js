/**
 * Generador nativo de Códigos QR (ISO/IEC 18004) en SVG 100% Acromático
 * Cero dependencias externas, 100% offline. Soporta Versiones 1 a 8 (ECC Nivel L, modo Byte).
 */

const QR_VERSIONS_L = [
  null,
  { version: 1, size: 21, totalCodewords: 26, ecPerBlock: 7, blocks: 1, align: [] },
  { version: 2, size: 25, totalCodewords: 44, ecPerBlock: 10, blocks: 1, align: [6, 18] },
  { version: 3, size: 29, totalCodewords: 70, ecPerBlock: 15, blocks: 1, align: [6, 22] },
  { version: 4, size: 33, totalCodewords: 100, ecPerBlock: 20, blocks: 1, align: [6, 26] },
  { version: 5, size: 37, totalCodewords: 134, ecPerBlock: 26, blocks: 1, align: [6, 30] },
  { version: 6, size: 41, totalCodewords: 172, ecPerBlock: 18, blocks: 2, align: [6, 34] },
  { version: 7, size: 45, totalCodewords: 196, ecPerBlock: 20, blocks: 2, align: [6, 22, 38], verInfo: 0x07C94 },
  { version: 8, size: 49, totalCodewords: 242, ecPerBlock: 24, blocks: 2, align: [6, 24, 42], verInfo: 0x085BC }
];

// Tablas cuerpo finito GF(256) con polinomio primitivo 0x11D
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(function initGaloisField() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11D;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsComputeRemainder(data, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecLen - 1; j++) {
      rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
    }
    rem[ecLen - 1] = gfMul(gen[ecLen], factor);
  }
  return rem;
}

function computeFormatBitsLevelL(maskPattern) {
  const data = (0b01 << 3) | (maskPattern & 0b111);
  let rem = data << 10;
  for (let bit = 14; bit >= 10; bit--) {
    if ((rem >>> bit) & 1) {
      rem ^= 0x537 << (bit - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function applyMaskBit(mask, r, c) {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function scorePenalty(matrix) {
  const n = matrix.length;
  let penalty = 0;
  for (let r = 0; r < n; r++) {
    let runLen = 1;
    for (let c = 1; c < n; c++) {
      if (matrix[r][c] === matrix[r][c - 1]) {
        runLen++;
        if (runLen === 5) penalty += 3;
        else if (runLen > 5) penalty += 1;
      } else {
        runLen = 1;
      }
    }
  }
  for (let c = 0; c < n; c++) {
    let runLen = 1;
    for (let r = 1; r < n; r++) {
      if (matrix[r][c] === matrix[r - 1][c]) {
        runLen++;
        if (runLen === 5) penalty += 3;
        else if (runLen > 5) penalty += 1;
      } else {
        runLen = 1;
      }
    }
  }
  return penalty;
}

/**
 * Codifica cualquier texto UTF-8 (hasta 190 bytes) en una matriz booleana QR válida.
 * @param {string} text
 * @returns {boolean[][]}
 */
export function encodeQrMatrix(text) {
  const bytes = new TextEncoder().encode(String(text || ''));
  let spec = null;

  for (let v = 1; v < QR_VERSIONS_L.length; v++) {
    const candidate = QR_VERSIONS_L[v];
    const dataCodewords = candidate.totalCodewords - candidate.ecPerBlock * candidate.blocks;
    // Modo Byte: 4 bits indicador + 8 bits longitud + 8*N bits
    const capacityBytes = dataCodewords - 2;
    if (bytes.length <= capacityBytes) {
      spec = candidate;
      break;
    }
  }

  if (!spec) {
    throw new Error('Texto demasiado largo para el generador QR local (máx. 190 bytes).');
  }

  const dataCodewordsCount = spec.totalCodewords - spec.ecPerBlock * spec.blocks;
  const bitBuffer = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) {
      bitBuffer.push((val >>> i) & 1);
    }
  };

  // Modo Byte = 0100
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) {
    pushBits(b, 8);
  }

  // Terminador hasta 4 ceros
  const maxDataBits = dataCodewordsCount * 8;
  for (let i = 0; i < 4 && bitBuffer.length < maxDataBits; i++) {
    bitBuffer.push(0);
  }
  while (bitBuffer.length % 8 !== 0) {
    bitBuffer.push(0);
  }

  const dataBytes = new Uint8Array(dataCodewordsCount);
  let byteIdx = 0;
  for (let i = 0; i < bitBuffer.length; i += 8) {
    let val = 0;
    for (let b = 0; b < 8; b++) val = (val << 1) | bitBuffer[i + b];
    dataBytes[byteIdx++] = val;
  }

  const padBytes = [0xEC, 0x11];
  let padToggle = 0;
  while (byteIdx < dataCodewordsCount) {
    dataBytes[byteIdx++] = padBytes[padToggle % 2];
    padToggle++;
  }

  // División en bloques e intercalado Reed-Solomon
  const blockDataLen = dataCodewordsCount / spec.blocks;
  const dataBlocks = [];
  const ecBlocks = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = dataBytes.slice(b * blockDataLen, (b + 1) * blockDataLen);
    dataBlocks.push(slice);
    ecBlocks.push(rsComputeRemainder(slice, spec.ecPerBlock));
  }

  const finalCodewords = [];
  for (let i = 0; i < blockDataLen; i++) {
    for (let b = 0; b < spec.blocks; b++) {
      finalCodewords.push(dataBlocks[b][i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) {
      finalCodewords.push(ecBlocks[b][i]);
    }
  }

  const size = spec.size;
  const baseMatrix = Array.from({ length: size }, () => Array(size).fill(false));
  const isFunction = Array.from({ length: size }, () => Array(size).fill(false));

  const setFuncModule = (r, c, dark) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      baseMatrix[r][c] = Boolean(dark);
      isFunction[r][c] = true;
    }
  };

  // Patrones de búsqueda (Finder 7x7 + separador blanco)
  const placeFinder = (topR, leftC) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = topR + dr;
        const c = leftC + dc;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFuncModule(r, c, inOuter && (onBorder || inCenter));
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Patrones de sincronización (Timing en fila 6 y columna 6)
  for (let i = 8; i < size - 8; i++) {
    setFuncModule(6, i, i % 2 === 0);
    setFuncModule(i, 6, i % 2 === 0);
  }

  // Patrones de alineación (5x5)
  for (const ar of spec.align) {
    for (const ac of spec.align) {
      if (
        (ar <= 8 && ac <= 8) ||
        (ar <= 8 && ac >= size - 9) ||
        (ar >= size - 9 && ac <= 8)
      ) {
        continue;
      }
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFuncModule(ar + dr, ac + dc, dist !== 1);
        }
      }
    }
  }

  // Reservar áreas de formato y módulo oscuro fijo
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      isFunction[8][i] = true;
      isFunction[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    isFunction[8][size - 1 - i] = true;
  }
  for (let i = 0; i < 7; i++) {
    isFunction[size - 1 - i][8] = true;
  }
  setFuncModule(size - 8, 8, true);

  // Información de versión para V7+
  if (spec.verInfo) {
    for (let i = 0; i < 18; i++) {
      const bit = ((spec.verInfo >>> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFuncModule(b, a, bit);
      setFuncModule(a, b, bit);
    }
  }

  // Colocación en zig-zag de los bits de datos y corrección
  const allBits = [];
  for (const cw of finalCodewords) {
    for (let b = 7; b >= 0; b--) {
      allBits.push(((cw >>> b) & 1) === 1);
    }
  }

  let bitIdx = 0;
  let upward = true;
  for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = rightCol - dc;
        if (!isFunction[r][c]) {
          baseMatrix[r][c] = bitIdx < allBits.length ? allBits[bitIdx++] : false;
        }
      }
    }
    upward = !upward;
  }

  // Evaluar las 8 máscaras y elegir la de menor penalización
  let bestMatrix = null;
  let bestScore = Infinity;

  const writeFormatInfo = (mat, mask) => {
    const fmt = computeFormatBitsLevelL(mask);
    const tlCoords = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    for (let i = 0; i < 15; i++) {
      const bit = ((fmt >>> (14 - i)) & 1) === 1;
      const [r, c] = tlCoords[i];
      mat[r][c] = bit;
    }
    for (let i = 0; i < 7; i++) {
      mat[size - 1 - i][8] = ((fmt >>> (14 - i)) & 1) === 1;
    }
    for (let i = 0; i < 8; i++) {
      mat[8][size - 8 + i] = ((fmt >>> (7 - i)) & 1) === 1;
    }
  };

  for (let mask = 0; mask < 8; mask++) {
    const candidate = baseMatrix.map((row, r) =>
      row.map((val, c) => (!isFunction[r][c] && applyMaskBit(mask, r, c) ? !val : val))
    );
    writeFormatInfo(candidate, mask);
    const score = scorePenalty(candidate);
    if (score < bestScore) {
      bestScore = score;
      bestMatrix = candidate;
    }
  }

  return bestMatrix;
}

/**
 * Renderiza un código QR escaneable como cadena SVG 100% acromática (#000000 sobre #ffffff).
 * @param {string} urlText
 * @param {number} pixelSize
 * @returns {string}
 */
export function renderQrSvg(urlText, pixelSize = 180) {
  const matrix = encodeQrMatrix(urlText);
  const quietZone = 4;
  const modules = matrix.length;
  const total = modules + quietZone * 2;

  let pathData = '';
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      if (matrix[r][c]) {
        pathData += `M${c + quietZone},${r + quietZone}h1v1h-1z`;
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelSize}" height="${pixelSize}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="Código QR del instrumento Neurofinanzas del gasto hormiga">` +
    `<rect width="${total}" height="${total}" fill="#ffffff"/>` +
    `<path d="${pathData}" fill="#000000"/>` +
    `</svg>`;
}
