'use client';

import { useState, useEffect, useMemo } from 'react';
import QRCode from 'qrcode';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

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
    type: 'image',
    pageSize: [612.0, 792.0],
    label: 'Definitiva con márgenes (NFC + QR)',
    subtitle: '4 tarjetas separadas con márgenes blancos, ícono NFC y QR',
    url: '/templates/resenas-google-nfc-margen.jpg',
    fileTag: 'Definitiva-NFC',
    // Coordenadas exactas medidas sobre "Definitivo ahora si .jpg" (791 x 1023 px -> 612 x 792 pt)
    slots: [
      { qrX: 203.05, qrY: 431.20, qrSize: 62.0, markX: 292.0, markY: 409.0 },
      { qrX: 483.90, qrY: 431.20, qrSize: 62.0, markX: 573.0, markY: 409.0 },
      { qrX: 203.05, qrY: 35.20,  qrSize: 62.0, markX: 292.0, markY: 13.0 },
      { qrX: 483.90, qrY: 35.20,  qrSize: 62.0, markX: 573.0, markY: 13.0 },
    ],
  },
  nfc: {
    id: 'nfc',
    type: 'pdf',
    label: 'Base sin márgenes (NFC + QR)',
    subtitle: '4 tarjetas pegadas con línea punteada, ícono NFC y QR',
    url: '/templates/resenas-google-nfc.pdf',
    fileTag: 'NFC',
    // Coordenadas exactas medidas sobre "Diseño definitivo con imagen NFC (1).pdf" (595 x 842 pt)
    slots: [
      { qrX: 189.45, qrY: 468.49, qrSize: 64.0, markX: 290.0, markY: 428.0 },
      { qrX: 486.71, qrY: 468.49, qrSize: 64.0, markX: 587.0, markY: 428.0 },
      { qrX: 189.45, qrY: 46.41,  qrSize: 64.0, markX: 290.0, markY: 7.0 },
      { qrX: 486.71, qrY: 46.41,  qrSize: 64.0, markX: 587.0, markY: 7.0 },
    ],
  },
  classic: {
    id: 'classic',
    type: 'pdf',
    label: 'Base anterior (Solo QR)',
    subtitle: 'Plantilla anterior sin ícono NFC lateral',
    url: '/templates/resenas-google.pdf',
    fileTag: 'SoloQR',
    // Coordenadas exactas medidas sobre "Plantilla definitiva .pdf"
    slots: [
      { qrX: 189.87, qrY: 468.89, qrSize: 64.0, markX: 290.0, markY: 435.0 },
      { qrX: 487.38, qrY: 468.89, qrSize: 64.0, markX: 587.0, markY: 435.0 },
      { qrX: 190.29, qrY: 45.18,  qrSize: 64.0, markX: 290.0, markY: 14.0 },
      { qrX: 487.38, qrY: 46.38,  qrSize: 64.0, markX: 587.0, markY: 14.0 },
    ],
  },
};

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
      setProgress(`Cargando ${activeTemplate.label}...`);
      const templateRes = await fetch(activeTemplate.url, {
        cache: 'no-store',
      });
      if (!templateRes.ok) {
        throw new Error(
          `No se encontró /public${activeTemplate.url} en el proyecto.`
        );
      }

      const templateBytes = await templateRes.arrayBuffer();
      const outDoc = await PDFDocument.create();
      const font = await outDoc.embedFont(StandardFonts.CourierBold);

      let srcDoc = null;
      let bgImage = null;

      if (activeTemplate.type === 'image') {
        const headerBytes = new Uint8Array(templateBytes);
        const isPng = headerBytes[0] === 0x89 && headerBytes[1] === 0x50;
        bgImage = isPng
          ? await outDoc.embedPng(templateBytes)
          : await outDoc.embedJpg(templateBytes);
      } else {
        srcDoc = await PDFDocument.load(templateBytes);
      }

      const registeredNumbers = [];
      let cleanBase = String(baseUrl || '').trim();
      while (cleanBase.endsWith('/')) {
        cleanBase = cleanBase.slice(0, -1);
      }

      for (let pageIdx = 0; pageIdx < totalHojas; pageIdx++) {
        setProgress(`Procesando hoja ${pageIdx + 1} de ${totalHojas}...`);
        let targetPage;

        if (activeTemplate.type === 'image') {
          const [pw, ph] = activeTemplate.pageSize;
          targetPage = outDoc.addPage([pw, ph]);
          targetPage.drawImage(bgImage, { x: 0, y: 0, width: pw, height: ph });
        } else {
          const [copiedPage] = await outDoc.copyPages(srcDoc, [0]);
          outDoc.addPage(copiedPage);
          targetPage = copiedPage;
        }

        const slice = selectedCards.slice(pageIdx * 4, pageIdx * 4 + 4);

        for (let slotIdx = 0; slotIdx < slice.length; slotIdx++) {
          const card = slice[slotIdx];
          const slot = activeTemplate.slots[slotIdx];
          const globalIdx = pageIdx * 4 + slotIdx;
          const cardCode = getCardNumberLabel(card, globalIdx);
          registeredNumbers.push(cardCode);

          const qrTarget = `${cleanBase}/c/${cardCode}?m=qr`;

          const qrDataUrl = await QRCode.toDataURL(qrTarget, {
            width: 600,
            margin: 0,
            errorCorrectionLevel: 'M',
            color: { dark: '#000000', light: '#ffffff' },
          });

          const qrImage = await outDoc.embedPng(qrDataUrl);

          const finalQrX = slot.qrX + Number(offsetX || 0);
          const finalQrY = slot.qrY + Number(offsetY || 0);

          // Estampar QR centrado dentro de los 4 corchetes
          targetPage.drawImage(qrImage, {
            x: finalQrX,
            y: finalQrY,
            width: slot.qrSize,
            height: slot.qrSize,
          });

          // Registrar y estampar número de ficha (#001, #002...)
          const label = `#${cardCode}`;
          const fontSize = 8;
          const textWidth = font.widthOfTextAtSize(label, fontSize);
          const markX = slot.markX + Number(offsetX || 0);
          const markY = slot.markY + Number(offsetY || 0);

          targetPage.drawText(label, {
            x: markX - textWidth,
            y: markY,
            size: fontSize,
            font,
            color: rgb(0, 0, 0),
            opacity: markOpacity,
          });
        }
      }

      const firstCode = registeredNumbers[0] || '';
      const lastCode = registeredNumbers[registeredNumbers.length - 1] || '';
      setLastRegisteredRange(
        registeredNumbers.length > 1
          ? `#${firstCode} a #${lastCode} (${registeredNumbers.length} fichas registradas — ${activeTemplate.label})`
          : `#${firstCode} (1 ficha registrada — ${activeTemplate.label})`
      );

      setProgress('Preparando descarga del PDF...');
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
      setErrorMsg(err.message || 'Error al generar el PDF.');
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
              Impresión por lote (4 tarjetas por hoja)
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
            {/* SELECTOR DE DISEÑO BASE */}
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-2">
              <span className="block text-xs font-semibold text-zinc-200">
                Diseño de plantilla base
              </span>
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
                • <strong>Plantilla activa:</strong> {activeTemplate.label}
              </p>
              <p>
                • <strong>Tarjetas seleccionadas:</strong> {selectedCards.length} de {sortedCards.length}
              </p>
              <p>
                • <strong>Hojas a generar:</strong> {totalHojas} página(s)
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
                    Ajuste horizontal (pt)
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
                    Ajuste vertical (pt)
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
                ? 'Generando PDF...'
                : selectedCards.length === 0
                ? 'Selecciona al menos 1 tarjeta'
                : `Descargar PDF (${selectedCards.length} tarjeta${selectedCards.length === 1 ? '' : 's'})`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}