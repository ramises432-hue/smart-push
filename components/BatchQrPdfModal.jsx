'use client';

import { useState, useEffect, useMemo } from 'react';
import QRCode from 'qrcode';
import { PDFDocument, rgb, StandardFonts, degrees, LineCapStyle, LineJoinStyle } from 'pdf-lib';

function normalizeCategory(val) {
  return String(val ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function isGoogleReviewCategory(val) {
  return normalizeCategory(val).includes('google');
}

// Validación estricta: solo lotes ya creados donde el 100% de tarjetas sean de Reseñas Google
export function validarLoteResenasGoogle(lote, tarjetasDelLote) {
  if (!lote || !lote.id || !Array.isArray(tarjetasDelLote) || tarjetasDelLote.length === 0) {
    return {
      permitido: false,
      motivo: 'Disponible únicamente dentro de un lote ya creado con tarjetas.',
    };
  }

  const noGoogle = tarjetasDelLote.filter((t) => {
    const cat = t.category ?? t.categoria ?? '';
    return !isGoogleReviewCategory(cat);
  });

  if (noGoogle.length > 0) {
    return {
      permitido: false,
      motivo: `Bloqueado: ${noGoogle.length} tarjeta(s) de este lote no son de "Reseñas Google".`,
    };
  }

  return { permitido: true, motivo: '' };
}

const TEMPLATE_OPTIONS = {
  nfc_margin: {
    id: 'nfc_margin',
    label: 'Definitiva con márgenes (NFC + QR — Vector)',
    subtitle: 'Carta (612×792 pt) • 4 tarjetas separadas con márgenes blancos, ícono NFC y QR vectorial',
    fileTag: 'Definitiva-NFC-Vector',
    pageSize: [612.0, 792.0],
    showNfc: true,
    showCutGuides: false,
    cards: [
      { x: 32.0,  y: 408.0, w: 267.0, h: 360.0 },
      { x: 313.0, y: 408.0, w: 267.0, h: 360.0 },
      { x: 32.0,  y: 28.0,  w: 267.0, h: 360.0 },
      { x: 313.0, y: 28.0,  w: 267.0, h: 360.0 },
    ],
  },
  nfc: {
    id: 'nfc',
    label: 'Base sin márgenes (NFC + QR — Vector)',
    subtitle: 'A4 (595×842 pt) • 4 tarjetas juntas con guía punteada de corte, ícono NFC y QR vectorial',
    fileTag: 'NFC-Vector',
    pageSize: [595.0, 842.0],
    showNfc: true,
    showCutGuides: true,
    cards: [
      { x: 0.0,   y: 421.0, w: 297.5, h: 421.0 },
      { x: 297.5, y: 421.0, w: 297.5, h: 421.0 },
      { x: 0.0,   y: 0.0,   w: 297.5, h: 421.0 },
      { x: 297.5, y: 0.0,   w: 297.5, h: 421.0 },
    ],
  },
  classic: {
    id: 'classic',
    label: 'Base anterior (Solo QR — Vector)',
    subtitle: 'A4 (595×842 pt) • Plantilla sin ícono NFC lateral con QR y gráficos vectoriales',
    fileTag: 'SoloQR-Vector',
    pageSize: [595.0, 842.0],
    showNfc: false,
    showCutGuides: true,
    cards: [
      { x: 0.0,   y: 421.0, w: 297.5, h: 421.0 },
      { x: 297.5, y: 421.0, w: 297.5, h: 421.0 },
      { x: 0.0,   y: 0.0,   w: 297.5, h: 421.0 },
      { x: 297.5, y: 0.0,   w: 297.5, h: 421.0 },
    ],
  },
};

const COLOR_HEADER_BLUE = rgb(27 / 255, 84 / 255, 209 / 255); // #1B54D1
const COLOR_STAR_GOLD = rgb(253 / 255, 187 / 255, 5 / 255);  // #FDBB05
const COLOR_INK_DARK = rgb(17 / 255, 17 / 255, 17 / 255);    // #111111
const COLOR_WHITE = rgb(1, 1, 1);

const GOOGLE_G_PATHS = [
  {
    color: rgb(234 / 255, 67 / 255, 53 / 255), // #EA4335 Rojo
    d: 'M 24 9.5 C 27.54 9.5 30.71 10.72 33.21 13.1 L 40.06 6.25 C 35.9 2.38 30.47 0 24 0 C 14.62 0 6.51 5.38 2.56 13.22 L 10.54 19.41 C 12.43 13.72 17.74 9.5 24 9.5 Z',
  },
  {
    color: rgb(66 / 255, 133 / 255, 244 / 255), // #4285F4 Azul
    d: 'M 46.98 24.55 C 46.98 22.98 46.83 21.46 46.6 20 L 24 20 L 24 29.02 L 36.94 29.02 C 36.36 31.98 34.68 34.5 32.16 36.2 L 39.89 42.2 C 44.4 38.02 46.98 31.84 46.98 24.55 Z',
  },
  {
    color: rgb(251 / 255, 188 / 255, 5 / 255), // #FBBC05 Amarillo
    d: 'M 10.53 28.59 C 10.05 27.14 9.77 25.6 9.77 24 C 9.77 22.4 10.04 20.86 10.53 19.41 L 2.55 13.22 C 0.92 16.46 0 20.12 0 24 C 0 27.88 0.92 31.54 2.56 34.78 L 10.53 28.59 Z',
  },
  {
    color: rgb(52 / 255, 168 / 255, 83 / 255), // #34A853 Verde
    d: 'M 24 48 C 30.48 48 35.93 45.85 39.89 42.19 L 32.16 36.19 C 30.01 37.64 27.24 38.49 24 38.49 C 17.74 38.49 12.43 34.27 10.53 28.58 L 2.55 34.77 C 6.51 42.62 14.62 48 24 48 Z',
  },
];

function buildRoundedRectSvgPath(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  return [
    `M ${x + rr} ${y}`,
    `L ${x + w - rr} ${y}`,
    `A ${rr} ${rr} 0 0 1 ${x + w} ${y + rr}`,
    `L ${x + w} ${y + h - rr}`,
    `A ${rr} ${rr} 0 0 1 ${x + w - rr} ${y + h}`,
    `L ${x + rr} ${y + h}`,
    `A ${rr} ${rr} 0 0 1 ${x} ${y + h - rr}`,
    `L ${x} ${y + rr}`,
    `A ${rr} ${rr} 0 0 1 ${x + rr} ${y}`,
    'Z',
  ].join(' ');
}

function buildArcSvgPath(cx, cy, r, startDeg, endDeg) {
  const sRad = (startDeg * Math.PI) / 180;
  const eRad = (endDeg * Math.PI) / 180;
  const x1 = cx + r * Math.cos(sRad);
  const y1 = cy + r * Math.sin(sRad);
  const x2 = cx + r * Math.cos(eRad);
  const y2 = cy + r * Math.sin(eRad);
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

function drawVectorStar(page, cx, cy, rOuter, rInner, color) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    // Coordenadas SVG (Y hacia abajo, punta superior en -90 grados)
    const angle = ((-90 + i * 36) * Math.PI) / 180;
    const r = i % 2 === 0 ? rOuter : rInner;
    const px = rOuter + r * Math.cos(angle);
    const py = rOuter + r * Math.sin(angle);
    pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(2)} ${py.toFixed(2)}`);
  }
  pts.push('Z');
  page.drawSvgPath(pts.join(' '), {
    x: cx - rOuter,
    y: cy + rOuter,
    color,
  });
}

function drawVectorGoogleG(page, cx, cy, radius) {
  const scale = (radius * 2) / 48;
  const originX = cx - radius;
  const originY = cy + radius;
  for (const part of GOOGLE_G_PATHS) {
    page.drawSvgPath(part.d, {
      x: originX,
      y: originY,
      scale,
      color: part.color,
    });
  }
}

function drawCurvedText(page, text, cx, cy, radius, startDeg, endDeg, font, fontSize, color) {
  const chars = Array.from(text);
  const widths = chars.map((ch) => font.widthOfTextAtSize(ch, fontSize));
  const totalW = widths.reduce((acc, w) => acc + w, 0);
  if (totalW <= 0) return;

  const totalRad = ((startDeg - endDeg) * Math.PI) / 180;
  let curRad = (startDeg * Math.PI) / 180;

  chars.forEach((ch, idx) => {
    const w = widths[idx];
    const halfStep = ((w / 2) / totalW) * totalRad;
    const midRad = curRad - halfStep;
    const rotDeg = (midRad * 180) / Math.PI - 90;
    const rotRad = (rotDeg * Math.PI) / 180;

    // Centrar horizontalmente el glifo sobre su punto tangente en el arco
    const arcX = cx + radius * Math.cos(midRad);
    const arcY = cy + radius * Math.sin(midRad);
    const drawX = arcX - (w / 2) * Math.cos(rotRad);
    const drawY = arcY - (w / 2) * Math.sin(rotRad);

    page.drawText(ch, {
      x: drawX,
      y: drawY,
      size: fontSize,
      font,
      color,
      rotate: degrees(rotDeg),
    });

    curRad -= (w / totalW) * totalRad;
  });
}

function drawVectorNfcIcon(page, x, y, width, fontBold) {
  // Caja local 100 x 60 en SVG y-down, anclada en esquina superior izquierda (x, y + height)
  const scale = width / 100;
  const height = 60 * scale;
  const ox = x;
  const oy = y + height;

  const strokeOpts = {
    x: ox,
    y: oy,
    scale,
    borderColor: COLOR_INK_DARK,
    borderWidth: 2.1,
    borderLineCap: LineCapStyle.Round,
    borderLineJoin: LineJoinStyle.Round,
  };

  // Óvalo/cápsula izquierda de zona contactless
  page.drawSvgPath(buildRoundedRectSvgPath(2, 12, 54, 36, 18), strokeOpts);

  // 3 ondas contactless )))
  [
    { r: 9, deg: 36 },
    { r: 16, deg: 38 },
    { r: 23, deg: 40 },
  ].forEach(({ r, deg }) => {
    page.drawSvgPath(buildArcSvgPath(14, 30, r, -deg, deg), strokeOpts);
  });

  // Cuerpo del teléfono con relleno blanco
  page.drawSvgPath(buildRoundedRectSvgPath(54, 5, 27, 45, 4.5), {
    ...strokeOpts,
    color: COLOR_WHITE,
  });

  // Auricular superior del teléfono
  page.drawLine({
    start: { x: ox + 63.5 * scale, y: oy - 8.5 * scale },
    end: { x: ox + 71.5 * scale, y: oy - 8.5 * scale },
    thickness: 1.6 * scale,
    color: COLOR_INK_DARK,
    lineCap: LineCapStyle.Round,
  });

  // Texto "NFC" vectorial dentro de la pantalla
  const nfcSize = 6.2 * scale;
  const nfcW = fontBold.widthOfTextAtSize('NFC', nfcSize);
  page.drawText('NFC', {
    x: ox + 67.5 * scale - nfcW / 2,
    y: oy - 18.5 * scale,
    size: nfcSize,
    font: fontBold,
    color: COLOR_INK_DARK,
  });

  // Palma y muñeca de la mano derecha
  page.drawSvgPath(
    'M 81 17 C 86 20 88 27 88 35 L 95 41 L 88 54 L 79 47 C 75 49 70 50 64 50',
    strokeOpts
  );

  // Pulgar izquierdo sujetando el teléfono
  page.drawSvgPath(buildRoundedRectSvgPath(49, 20, 8.5, 11, 4.2), {
    ...strokeOpts,
    color: COLOR_WHITE,
  });

  // 3 dedos envueltos en el borde izquierdo del teléfono
  [31.3, 36.6, 41.8].forEach((fy) => {
    page.drawSvgPath(buildRoundedRectSvgPath(49.5, fy, 8.0, 5.2, 2.6), {
      ...strokeOpts,
      color: COLOR_WHITE,
    });
  });
}

function drawVectorQrCode(page, targetUrl, qrX, qrY, qrSize) {
  const qrData = QRCode.create(targetUrl, { errorCorrectionLevel: 'M' });
  const modules = qrData.modules;
  const count = modules.size;
  const cellSize = qrSize / count;

  // Fondo blanco sólido detrás del QR
  page.drawRectangle({
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
    color: COLOR_WHITE,
  });

  // Dibujar cada módulo oscuro como rectángulo vectorial puro
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      const isDark = typeof modules.get === 'function'
        ? Boolean(modules.get(row, col))
        : Boolean(modules.data[row * count + col]);

      if (isDark) {
        page.drawRectangle({
          x: qrX + col * cellSize,
          y: qrY + (count - 1 - row) * cellSize,
          width: cellSize + 0.04,
          height: cellSize + 0.04,
          color: rgb(0, 0, 0),
        });
      }
    }
  }
}

function drawVectorCard(page, box, cardCode, targetUrl, options) {
  const { x: x0, y: y0, w: cw, h: ch } = box;
  const {
    showNfc,
    fontRegular,
    fontBold,
    fontMonoBold,
    markOpacity,
    offsetX,
    offsetY,
  } = options;

  // 1. Fondo blanco de tarjeta
  page.drawRectangle({
    x: x0,
    y: y0,
    width: cw,
    height: ch,
    color: COLOR_WHITE,
  });

  // 2. Cabecera azul con onda S vectorial (coordenadas SVG y-down ancladas arriba-izquierda)
  const waveLeftSvgY = ch * (1 - 0.345);
  const waveRightSvgY = ch * (1 - 0.365);
  const c1y = ch * (1 - 0.34);
  const c2y = ch * (1 - 0.435);
  const headerPath = [
    'M 0 0',
    `L ${cw.toFixed(2)} 0`,
    `L ${cw.toFixed(2)} ${waveRightSvgY.toFixed(2)}`,
    `C ${(cw * 0.68).toFixed(2)} ${c1y.toFixed(2)}, ${(cw * 0.36).toFixed(2)} ${c2y.toFixed(2)}, 0 ${waveLeftSvgY.toFixed(2)}`,
    'Z',
  ].join(' ');

  page.drawSvgPath(headerPath, {
    x: x0,
    y: y0 + ch,
    color: COLOR_HEADER_BLUE,
  });

  // 3. Círculo blanco + Logo Google "G" vectorial a 4 colores
  const circleCx = x0 + cw * 0.50;
  const circleCy = y0 + ch * 0.825;
  const circleR = cw * 0.145;
  page.drawCircle({
    x: circleCx,
    y: circleCy,
    size: circleR,
    color: COLOR_WHITE,
  });
  drawVectorGoogleG(page, circleCx, circleCy, circleR * 0.68);

  // 4. Textos de cabecera "¡Déjanos tu reseña / en Google!"
  const line1 = '¡Déjanos tu reseña';
  const line1Size = cw * 0.056;
  const line1W = fontRegular.widthOfTextAtSize(line1, line1Size);
  page.drawText(line1, {
    x: x0 + cw * 0.50 - line1W / 2,
    y: y0 + ch * 0.665,
    size: line1Size,
    font: fontRegular,
    color: COLOR_WHITE,
  });

  const line2 = 'en Google!';
  const line2Size = cw * 0.088;
  const line2W = fontBold.widthOfTextAtSize(line2, line2Size);
  page.drawText(line2, {
    x: x0 + cw * 0.50 - line2W / 2,
    y: y0 + ch * 0.585,
    size: line2Size,
    font: fontBold,
    color: COLOR_WHITE,
  });

  // 5. 5 Estrellas vectoriales
  const starY = y0 + ch * 0.515;
  const starSpacing = cw * 0.112;
  const starROut = cw * 0.044;
  const starRIn = starROut * 0.42;
  for (let i = 0; i < 5; i++) {
    const sx = x0 + cw * 0.50 + (i - 2) * starSpacing;
    drawVectorStar(page, sx, starY, starROut, starRIn, COLOR_STAR_GOLD);
  }

  // 6. Sección inferior: NFC + "o" + QR en corchetes
  if (showNfc) {
    drawCurvedText(
      page,
      'Acerca tu celular',
      x0 + cw * 0.255,
      y0 + ch * 0.165,
      cw * 0.26,
      118,
      62,
      fontBold,
      cw * 0.032,
      COLOR_INK_DARK
    );
    drawVectorNfcIcon(page, x0 + cw * 0.065, y0 + ch * 0.125, cw * 0.38, fontBold);
  }

  // Letra "o" central
  const oSize = cw * 0.036;
  const oW = fontBold.widthOfTextAtSize('o', oSize);
  page.drawText('o', {
    x: x0 + cw * 0.515 - oW / 2,
    y: y0 + ch * 0.195,
    size: oSize,
    font: fontBold,
    color: COLOR_INK_DARK,
  });

  // Encabezado "Escanea el código QR"
  const qrCx = x0 + cw * 0.755;
  const qrCy = y0 + ch * 0.195;
  const qrBox = cw * 0.275;
  const qrLabel = 'Escanea el código QR';
  const qrLabelSize = cw * 0.031;
  const qrLabelW = fontBold.widthOfTextAtSize(qrLabel, qrLabelSize);
  page.drawText(qrLabel, {
    x: qrCx - qrLabelW / 2,
    y: qrCy + qrBox * 0.5 + ch * 0.025,
    size: qrLabelSize,
    font: fontBold,
    color: COLOR_INK_DARK,
  });

  // 4 Corchetes redondeados vectoriales (en SVG y-down anclados en top-left de caja qrBox)
  const blen = qrBox * 0.17;
  const brad = qrBox * 0.08;
  const bracketsSvg = [
    // Superior izquierdo
    `M 0 ${blen.toFixed(2)} L 0 ${brad.toFixed(2)} A ${brad.toFixed(2)} ${brad.toFixed(2)} 0 0 1 ${brad.toFixed(2)} 0 L ${blen.toFixed(2)} 0`,
    // Superior derecho
    `M ${(qrBox - blen).toFixed(2)} 0 L ${(qrBox - brad).toFixed(2)} 0 A ${brad.toFixed(2)} ${brad.toFixed(2)} 0 0 1 ${qrBox.toFixed(2)} ${brad.toFixed(2)} L ${qrBox.toFixed(2)} ${blen.toFixed(2)}`,
    // Inferior izquierdo
    `M 0 ${(qrBox - blen).toFixed(2)} L 0 ${(qrBox - brad).toFixed(2)} A ${brad.toFixed(2)} ${brad.toFixed(2)} 0 0 0 ${brad.toFixed(2)} ${qrBox.toFixed(2)} L ${blen.toFixed(2)} ${qrBox.toFixed(2)}`,
    // Inferior derecho
    `M ${(qrBox - blen).toFixed(2)} ${qrBox.toFixed(2)} L ${(qrBox - brad).toFixed(2)} ${qrBox.toFixed(2)} A ${brad.toFixed(2)} ${brad.toFixed(2)} 0 0 0 ${qrBox.toFixed(2)} ${(qrBox - brad).toFixed(2)} L ${qrBox.toFixed(2)} ${(qrBox - blen).toFixed(2)}`,
  ].join(' ');

  page.drawSvgPath(bracketsSvg, {
    x: qrCx - qrBox * 0.5,
    y: qrCy + qrBox * 0.5,
    borderColor: COLOR_INK_DARK,
    borderWidth: 1.35,
    borderLineCap: LineCapStyle.Round,
  });

  // Código QR vectorial puro centrado dentro de los corchetes
  const qrSize = qrBox * 0.84;
  const finalQrX = qrCx - qrSize * 0.5 + Number(offsetX || 0);
  const finalQrY = qrCy - qrSize * 0.5 + Number(offsetY || 0);
  drawVectorQrCode(page, targetUrl, finalQrX, finalQrY, qrSize);

  // Número de ficha (#001, #002...) en esquina inferior derecha
  const idLabel = `#${cardCode}`;
  const idSize = 8;
  const idW = fontMonoBold.widthOfTextAtSize(idLabel, idSize);
  page.drawText(idLabel, {
    x: x0 + cw - 8 - idW + Number(offsetX || 0),
    y: y0 + 7 + Number(offsetY || 0),
    size: idSize,
    font: fontMonoBold,
    color: rgb(0, 0, 0),
    opacity: markOpacity,
  });
}

function drawCutGuides(page, pageSize) {
  const [pw, ph] = pageSize;
  const guideOpts = {
    thickness: 0.75,
    color: rgb(0.55, 0.55, 0.55),
    dashArray: [3, 2.5],
  };
  page.drawLine({
    start: { x: pw / 2, y: 0 },
    end: { x: pw / 2, y: ph },
    ...guideOpts,
  });
  page.drawLine({
    start: { x: 0, y: ph / 2 },
    end: { x: pw, y: ph / 2 },
    ...guideOpts,
  });
}

export function getCardNumberLabel(card, fallbackIndex = 0) {
  const rawId = String(card?.id ?? card?.numero ?? '').trim();
  if (rawId) {
    const numOnly = rawId.startsWith('#') ? rawId.slice(1) : rawId;
    const isAllDigits = numOnly.length > 0 && [...numOnly].every((ch) => ch >= '0' && ch <= '9');
    if (isAllDigits) {
      return numOnly.padStart(3, '0');
    }
    return numOnly;
  }
  return String(fallbackIndex + 1).padStart(3, '0');
}

function getCardKey(card, fallbackIndex = 0) {
  return String(card?.id ?? card?.numero ?? fallbackIndex);
}

export default function BatchQrPdfModal({
  isOpen,
  onClose,
  lote,
  tarjetas,
  baseUrl,
}) {
  const [templateKey, setTemplateKey] = useState('nfc_margin');
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState('');
  const [markOpacity, setMarkOpacity] = useState(0.75);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastRegisteredRange, setLastRegisteredRange] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [cardFilter, setCardFilter] = useState('');

  const sortedCards = useMemo(() => {
    return [...(tarjetas || [])].sort((a, b) =>
      String(a.id ?? a.numero ?? '').localeCompare(
        String(b.id ?? b.numero ?? ''),
        undefined,
        { numeric: true }
      )
    );
  }, [tarjetas]);

  useEffect(() => {
    if (isOpen) {
      const allKeys = [...(tarjetas || [])]
        .sort((a, b) =>
          String(a.id ?? a.numero ?? '').localeCompare(
            String(b.id ?? b.numero ?? ''),
            undefined,
            { numeric: true }
          )
        )
        .map((c, idx) => getCardKey(c, idx));
      setSelectedIds(allKeys);
      setCardFilter('');
      setErrorMsg('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, lote?.id]);

  if (!isOpen) return null;

  const activeTemplate = TEMPLATE_OPTIONS[templateKey] || TEMPLATE_OPTIONS.nfc_margin;
  const validacion = validarLoteResenasGoogle(lote, sortedCards);

  const selectedCards = sortedCards.filter((card, idx) =>
    selectedIds.includes(getCardKey(card, idx))
  );

  const filteredList = sortedCards
    .map((card, idx) => ({
      card,
      idx,
      key: getCardKey(card, idx),
      code: getCardNumberLabel(card, idx),
    }))
    .filter(({ code, card }) => {
      const q = cardFilter.trim().toLowerCase();
      if (!q) return true;
      const client = String(card.client_name ?? '').toLowerCase();
      return code.toLowerCase().includes(q) || `#${code}`.toLowerCase().includes(q) || client.includes(q);
    });

  const allSelected = sortedCards.length > 0 && selectedCards.length === sortedCards.length;
  const totalHojas = Math.ceil(selectedCards.length / 4);

  const handleSelectAll = () => {
    setSelectedIds(sortedCards.map((c, idx) => getCardKey(c, idx)));
  };

  const handleDeselectAll = () => {
    setSelectedIds([]);
  };

  const toggleCard = (key) => {
    setSelectedIds((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleGeneratePdf = async () => {
    if (!validacion.permitido || selectedCards.length === 0) return;
    setGenerating(true);
    setErrorMsg('');

    try {
      setProgress('Construyendo documento vectorial...');
      const outDoc = await PDFDocument.create();
      const fontRegular = await outDoc.embedFont(StandardFonts.Helvetica);
      const fontBold = await outDoc.embedFont(StandardFonts.HelveticaBold);
      const fontMonoBold = await outDoc.embedFont(StandardFonts.CourierBold);

      const registeredNumbers = [];
      let cleanBase = String(baseUrl || '').trim();
      while (cleanBase.endsWith('/')) {
        cleanBase = cleanBase.slice(0, -1);
      }

      const [pw, ph] = activeTemplate.pageSize;

      for (let pageIdx = 0; pageIdx < totalHojas; pageIdx++) {
        setProgress(`Vectorizando hoja ${pageIdx + 1} de ${totalHojas}...`);
        const page = outDoc.addPage([pw, ph]);
        const slice = selectedCards.slice(pageIdx * 4, pageIdx * 4 + 4);

        for (let slotIdx = 0; slotIdx < slice.length; slotIdx++) {
          const card = slice[slotIdx];
          const box = activeTemplate.cards[slotIdx];
          const globalIdx = pageIdx * 4 + slotIdx;
          const cardCode = getCardNumberLabel(card, globalIdx);
          registeredNumbers.push(cardCode);

          const qrTarget = `${cleanBase}/c/${cardCode}?m=qr`;

          drawVectorCard(page, box, cardCode, qrTarget, {
            showNfc: activeTemplate.showNfc,
            fontRegular,
            fontBold,
            fontMonoBold,
            markOpacity,
            offsetX,
            offsetY,
          });
        }

        if (activeTemplate.showCutGuides) {
          drawCutGuides(page, activeTemplate.pageSize);
        }
      }

      const firstCode = registeredNumbers[0] || '';
      const lastCode = registeredNumbers[registeredNumbers.length - 1] || '';
      setLastRegisteredRange(
        registeredNumbers.length > 1
          ? `#${firstCode} a #${lastCode} (${registeredNumbers.length} fichas vectoriales — ${activeTemplate.label})`
          : `#${firstCode} (1 ficha vectorial — ${activeTemplate.label})`
      );

      setProgress('Preparando descarga del PDF vectorial...');
      const pdfBytes = await outDoc.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const loteSlug = String(lote.name ?? lote.nombre ?? 'Lote')
        .trim()
        .split(' ')
        .filter(Boolean)
        .join('-');
      a.href = url;
      a.download = `SmartPush-${loteSlug}-ResenasGoogle-${activeTemplate.fileTag}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err.message || 'Error al generar el PDF vectorial.');
    } finally {
      setGenerating(false);
      setProgress('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between border-b border-zinc-800 pb-3.5">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
              Impresión Vectorial HD (4 tarjetas por hoja)
            </span>
            <h2 className="text-lg font-bold text-zinc-100 mt-0.5">
              {lote?.name ?? lote?.nombre}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-100 text-xs px-2.5 py-1.5 rounded-lg bg-zinc-800"
          >
            Cerrar
          </button>
        </div>

        {!validacion.permitido ? (
          <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-xs leading-relaxed p-4 rounded-xl">
            {validacion.motivo}
          </div>
        ) : (
          <div className="space-y-4">
            {/* SELECTOR DE DISEÑO VECTORIAL */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-200">
                  Diseño de plantilla vectorial
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  100% Vectores
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {Object.values(TEMPLATE_OPTIONS).map((tpl) => {
                  const isSelected = templateKey === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setTemplateKey(tpl.id)}
                      className={`text-left p-2.5 rounded-xl border transition ${
                        isSelected
                          ? 'bg-amber-500/15 border-amber-500 text-zinc-100'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold">{tpl.label}</span>
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            isSelected ? 'bg-amber-400' : 'bg-zinc-700'
                          }`}
                        />
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                        {tpl.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SELECTOR DE TARJETAS A INCLUIR */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-200">
                  Tarjetas a incluir ({selectedCards.length} de {sortedCards.length})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    disabled={allSelected}
                    className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 text-amber-400 border border-amber-500/30 transition"
                  >
                    Seleccionar todo
                  </button>
                  <button
                    type="button"
                    onClick={handleDeselectAll}
                    disabled={selectedCards.length === 0}
                    className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-300 border border-zinc-700 transition"
                  >
                    Quitar selección
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={cardFilter}
                onChange={(e) => setCardFilter(e.target.value)}
                placeholder="Filtrar por #ID o negocio para marcar/desmarcar..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-amber-500"
              />

              <div className="max-h-44 overflow-y-auto divide-y divide-zinc-800/70 border border-zinc-800/80 rounded-lg bg-zinc-900/50">
                {filteredList.length === 0 ? (
                  <p className="text-xs text-zinc-500 text-center py-4">
                    No hay tarjetas que coincidan con "{cardFilter}".
                  </p>
                ) : (
                  filteredList.map(({ card, key, code }) => {
                    const checked = selectedIds.includes(key);
                    return (
                      <label
                        key={key}
                        className={`flex items-center justify-between gap-2.5 px-3 py-2 cursor-pointer text-xs transition ${
                          checked
                            ? 'bg-amber-500/5 text-zinc-100 hover:bg-amber-500/10'
                            : 'text-zinc-500 hover:bg-zinc-800/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCard(key)}
                            className="w-3.5 h-3.5 accent-amber-500 rounded cursor-pointer shrink-0"
                          />
                          <span
                            className={`font-mono font-bold px-1.5 py-0.5 rounded text-[11px] shrink-0 ${
                              checked
                                ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                : 'bg-zinc-800 text-zinc-500'
                            }`}
                          >
                            #{code}
                          </span>
                          <span className="truncate">
                            {card.client_name || 'Disponible (Sin asignar)'}
                          </span>
                        </div>
                        <span className="text-[10px] shrink-0">
                          {checked ? 'Incluida' : 'Excluida'}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            {/* RESUMEN DEL PDF A GENERAR */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-1 text-xs text-zinc-300">
              <p>
                • <strong>Calidad de salida:</strong> 100% Vectorial (sin pérdida de resolución al imprimir)
              </p>
              <p>
                • <strong>Diseño activo:</strong> {activeTemplate.label}
              </p>
              <p>
                • <strong>Tarjetas seleccionadas:</strong> {selectedCards.length} de {sortedCards.length} ({totalHojas} hoja{totalHojas === 1 ? '' : 's'})
              </p>
              {selectedCards.length > 0 && (
                <p>
                  • <strong>Registro de número:</strong>{' '}
                  <code>#{getCardNumberLabel(selectedCards[0], 0)}</code>
                  {selectedCards.length > 1 && (
                    <>
                      {' '}a <code>#{getCardNumberLabel(selectedCards[selectedCards.length - 1], selectedCards.length - 1)}</code>
                    </>
                  )}{' '}
                  estampado en cada tarjeta.
                </p>
              )}
              {lastRegisteredRange && (
                <p className="text-emerald-400 pt-1">
                  ✓ <strong>Último lote generado:</strong> {lastRegisteredRange}
                </p>
              )}
            </div>

            {/* CONTROLES DE VISIBILIDAD Y AJUSTE FINO */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-3">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-zinc-400">
                  <span>Visibilidad del número (#ID)</span>
                  <span className="text-amber-400 font-semibold">
                    {Math.round(markOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.15"
                  max="1.0"
                  step="0.05"
                  value={markOpacity}
                  onChange={(e) => setMarkOpacity(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    Ajuste horizontal QR (pt)
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={offsetX}
                    onChange={(e) => setOffsetX(Number(e.target.value))}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    Ajuste vertical QR (pt)
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={offsetY}
                    onChange={(e) => setOffsetY(Number(e.target.value))}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100"
                  />
                </div>
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 p-3 rounded-lg">
                {errorMsg}
              </p>
            )}

            {progress && (
              <p className="text-xs text-amber-400 text-center">{progress}</p>
            )}

            <button
              type="button"
              onClick={handleGeneratePdf}
              disabled={generating || selectedCards.length === 0}
              className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-zinc-950 font-semibold text-sm py-2.5 rounded-xl transition"
            >
              {generating
                ? 'Generando PDF vectorial...'
                : selectedCards.length === 0
                ? 'Selecciona al menos 1 tarjeta'
                : `Descargar PDF Vectorial (${selectedCards.length} tarjeta${selectedCards.length === 1 ? '' : 's'})`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}