'use client';

import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { MEXICO_BANKS, BankVectorLogo, getBankById, detectBankFromClabe, formatClabeDisplay } from '../lib/mexicoBanks';

function slugifyText(value) {
  return String(value ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > 960 ? 960 / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(file.type === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function BankTransferManagerModal({ isOpen, onClose, baseUrl = 'https://smart-push.vercel.app' }) {
  const [items, setItems] = useState([]);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [customMessage, setCustomMessage] = useState('Aqu\u00ed tienes los datos para realizar tu transferencia SPEI:');
  const [heroImage, setHeroImage] = useState('');
  const [heroStyle, setHeroStyle] = useState('banner');
  const [bankId, setBankId] = useState('bbva');
  const [customBankName, setCustomBankName] = useState('');
  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [clabe, setClabe] = useState('');
  const [extraFields, setExtraFields] = useState([{ id: 'f-1', label: 'Concepto / Referencia', value: '' }]);

  const cleanBase = String(baseUrl || 'https://smart-push.vercel.app').replace(/\/+$/, '');

  const loadMessages = async () => {
    try {
      const res = await fetch('/api/bank-messages');
      const data = await res.json();
      if (Array.isArray(data.items)) setItems(data.items);
    } catch {}
  };

  useEffect(() => {
    if (isOpen) {
      loadMessages();
      setStatusMsg('');
      setErrorMsg('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setSlugTouched(false);
    setCustomMessage('Aqu\u00ed tienes los datos para realizar tu transferencia SPEI:');
    setHeroImage('');
    setHeroStyle('banner');
    setBankId('bbva');
    setCustomBankName('');
    setBeneficiaryName('');
    setClabe('');
    setExtraFields([{ id: `f-${Date.now()}`, label: 'Concepto / Referencia', value: '' }]);
    setStatusMsg('');
    setErrorMsg('');
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setTitle(item.title || '');
    setSlug(item.slug || '');
    setSlugTouched(true);
    setCustomMessage(item.custom_message || '');
    setHeroImage(item.hero_image || '');
    setHeroStyle(item.hero_style || 'banner');
    setBankId(item.bank_id || 'bbva');
    setCustomBankName(item.custom_bank_name || '');
    setBeneficiaryName(item.beneficiary_name || '');
    setClabe(item.clabe || '');
    setExtraFields(Array.isArray(item.extra_fields) ? item.extra_fields : []);
    setStatusMsg('');
    setErrorMsg('');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    const finalSlug = slugifyText(slug || title || beneficiaryName);
    if (!finalSlug || !beneficiaryName.trim() || clabe.replace(/\D/g, '').length < 10) {
      setErrorMsg('Completa el enlace, beneficiario y CLABE (18 d\u00edgitos).');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/bank-messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId,
          slug: finalSlug,
          title: title.trim() || beneficiaryName.trim(),
          custom_message: customMessage.trim(),
          hero_image: heroImage,
          hero_style: heroStyle,
          bank_id: bankId,
          custom_bank_name: customBankName.trim(),
          beneficiary_name: beneficiaryName.trim(),
          clabe: clabe.replace(/\D/g, ''),
          extra_fields: extraFields.filter((f) => f.label.trim() && f.value.trim()),
        }),
      });
      const data = await res.json();
      setSaving(false);
      if (!res.ok || !data.item) {
        setErrorMsg(data.error || 'No se pudo guardar.');
        return;
      }
      setEditingId(data.item.id);
      setSlug(data.item.slug);
      setStatusMsg(`\u2713 Guardado: ${cleanBase}/datos/${data.item.slug}`);
      loadMessages();
    } catch (err) {
      setSaving(false);
      setErrorMsg(err.message || 'Error de conexi\u00f3n');
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`\u00bfEliminar la p\u00e1gina "/datos/${item.slug}"?`)) return;
    const res = await fetch(`/api/bank-messages?id=${item.id}`, { method: 'DELETE' });
    if (res.ok) {
      if (editingId === item.id) resetForm();
      loadMessages();
    }
  };

  const handleDownloadQr = async (targetSlug) => {
    const dataUrl = await QRCode.toDataURL(`${cleanBase}/datos/${targetSlug}`, { width: 900, margin: 2 });
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `QR-Transferencia-${targetSlug}.png`;
    a.click();
  };

  const activeBank = getBankById(bankId);
  const previewSlug = slugifyText(slug || title || 'ejemplo');
  const previewUrl = `${cleanBase}/datos/${previewSlug}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-5">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-6xl w-full max-h-[92vh] overflow-y-auto p-5 space-y-4 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3.5">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              Mensajes y Transferencias SPEI
            </span>
            <h2 className="text-lg font-bold text-zinc-100">
              {'P\u00e1ginas de Datos Bancarios (QR / NFC)'}
            </h2>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={resetForm} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 cursor-pointer">
              + Nuevo
            </button>
            <button type="button" onClick={onClose} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 cursor-pointer">
              Cerrar
            </button>
          </div>
        </div>

        {items.length > 0 && (
          <div className="flex flex-wrap gap-2 bg-zinc-950 border border-zinc-800 rounded-xl p-3">
            {items.map((item) => (
              <div key={item.id} className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs ${editingId === item.id ? 'bg-emerald-500/15 border-emerald-500 text-white' : 'bg-zinc-900 border-zinc-800 text-zinc-300'}`}>
                <button type="button" onClick={() => handleEdit(item)} className="font-semibold cursor-pointer">
                  {item.title} (/datos/{item.slug})
                </button>
                <a href={`/datos/${item.slug}`} target="_blank" rel="noreferrer" className="text-amber-400 underline">Abrir</a>
                <button type="button" onClick={() => handleDownloadQr(item.slug)} className="text-sky-400 underline cursor-pointer">QR</button>
                <button type="button" onClick={() => handleDelete(item)} className="text-red-400 font-bold cursor-pointer" title="Eliminar">{'\u00d7'}</button>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleSave} className="lg:col-span-7 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input type="text" value={title} onChange={(e) => { setTitle(e.target.value); if (!slugTouched) setSlug(slugifyText(e.target.value)); }} placeholder={'T\u00edtulo (ej. Pagos Mi Negocio)'} className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100" />
              <input type="text" value={slug} onChange={(e) => { setSlugTouched(true); setSlug(slugifyText(e.target.value)); }} placeholder="enlace-personalizado" className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-mono text-emerald-400" />
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-2">
              <div className="flex justify-between text-xs font-semibold text-zinc-200">
                <span>Imagen superior (zona principal)</span>
                {heroImage && <button type="button" onClick={() => setHeroImage('')} className="text-red-400 text-[11px] cursor-pointer">Quitar</button>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="px-3 py-2 rounded-xl bg-zinc-900 border border-dashed border-zinc-700 text-xs text-zinc-300 text-center cursor-pointer">
                  Subir imagen del equipo
                  <input type="file" accept="image/*" onChange={async (e) => { if (e.target.files?.[0]) setHeroImage(await compressImage(e.target.files[0])); }} className="hidden" />
                </label>
                <input type="text" value={heroImage.startsWith('data:') ? '' : heroImage} onChange={(e) => setHeroImage(e.target.value)} placeholder="O pegar URL https://..." className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-200" />
              </div>
              <div className="flex gap-2">
                {[['banner', 'Banner'], ['logo', 'Logo'], ['square', 'Cuadrado']].map(([id, lbl]) => (
                  <button key={id} type="button" onClick={() => setHeroStyle(id)} className={`text-[11px] px-2.5 py-1 rounded-lg border cursor-pointer ${heroStyle === id ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300' : 'bg-zinc-900 border-zinc-800 text-zinc-400'}`}>{lbl}</button>
                ))}
              </div>
            </div>

            <textarea rows={2} value={customMessage} onChange={(e) => setCustomMessage(e.target.value)} placeholder="Mensaje personalizado..." className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100" />

            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-semibold text-zinc-200">{'Banco (M\u00e9xico)'}</span>
                <BankVectorLogo bankId={bankId} customName={customBankName} size="sm" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-36 overflow-y-auto">
                {MEXICO_BANKS.map((b) => (
                  <button key={b.id} type="button" onClick={() => setBankId(b.id)} className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold text-left truncate cursor-pointer ${bankId === b.id ? 'bg-zinc-800 border-emerald-500 text-white' : 'bg-zinc-900 border-zinc-800 text-zinc-400'}`}>
                    {b.shortLabel}
                  </button>
                ))}
              </div>
              {bankId === 'otro' && <input type="text" value={customBankName} onChange={(e) => setCustomBankName(e.target.value)} placeholder="Nombre del banco..." className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-zinc-100" />}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input type="text" required value={beneficiaryName} onChange={(e) => setBeneficiaryName(e.target.value)} placeholder="Nombre del beneficiario *" className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-100" />
              <input type="text" required inputMode="numeric" value={clabe} onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 18); setClabe(d); const det = detectBankFromClabe(d); if (det) setBankId(det.id); }} placeholder={'CLABE Interbancaria (18 d\u00edgitos) *'} className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs font-mono text-zinc-100" />
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-semibold text-zinc-200">Apartados adicionales</span>
                <button type="button" onClick={() => setExtraFields((p) => [...p, { id: `f-${Date.now()}`, label: '', value: '' }])} className="text-[11px] px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30 cursor-pointer">+ Agregar apartado</button>
              </div>
              {extraFields.map((f, idx) => (
                <div key={f.id || idx} className="grid grid-cols-12 gap-2">
                  <input type="text" value={f.label} onChange={(e) => setExtraFields((p) => p.map((x, i) => i === idx ? { ...x, label: e.target.value } : x))} placeholder="Ej. No. Tarjeta" className="col-span-5 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200" />
                  <input type="text" value={f.value} onChange={(e) => setExtraFields((p) => p.map((x, i) => i === idx ? { ...x, value: e.target.value } : x))} placeholder="Dato a copiar" className="col-span-6 bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-zinc-100" />
                  <button type="button" onClick={() => setExtraFields((p) => p.filter((_, i) => i !== idx))} className="col-span-1 text-red-400 font-bold cursor-pointer">{'\u00d7'}</button>
                </div>
              ))}
            </div>

            {errorMsg && <p className="text-xs text-red-400 bg-red-500/10 p-2.5 rounded-xl">{errorMsg}</p>}
            {statusMsg && <p className="text-xs text-emerald-400 bg-emerald-500/10 p-2.5 rounded-xl break-all">{statusMsg}</p>}

            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={saving} className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs py-2.5 px-4 rounded-xl cursor-pointer">{saving ? 'Guardando...' : 'Guardar y activar enlace'}</button>
              {slug && <button type="button" onClick={() => navigator.clipboard.writeText(previewUrl)} className="px-3 py-2 rounded-xl bg-zinc-800 text-xs font-semibold text-zinc-200 cursor-pointer">Copiar URL (NFC)</button>}
              {slug && <button type="button" onClick={() => handleDownloadQr(previewSlug)} className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs font-semibold text-amber-300 cursor-pointer">Descargar QR</button>}
            </div>
          </form>

          <div className="lg:col-span-5 bg-zinc-950 border border-zinc-800 rounded-2xl p-3 space-y-2">
            <span className="block text-[11px] font-semibold uppercase text-zinc-400">Vista previa (/datos/{previewSlug})</span>
            <div className="bg-white text-zinc-900 rounded-2xl p-4 space-y-3 shadow">
              <div className="flex justify-between items-center border-b border-zinc-100 pb-2">
                <span className="text-[10px] font-semibold text-zinc-400">Transferencia SPEI</span>
                <BankVectorLogo bankId={bankId} customName={customBankName} size="sm" />
              </div>
              <div className="text-center space-y-2">
                {heroImage ? (
                  <img src={heroImage} alt="Preview" className={heroStyle === 'logo' ? 'h-20 mx-auto object-contain rounded-xl' : heroStyle === 'square' ? 'w-32 h-32 mx-auto object-cover rounded-2xl' : 'w-full max-h-36 object-cover rounded-2xl'} />
                ) : (
                  <div className="border border-dashed border-zinc-300 rounded-2xl py-6 text-[11px] text-zinc-400">Imagen superior elegida</div>
                )}
                {title && <h3 className="text-base font-extrabold text-zinc-950">{title}</h3>}
                {customMessage && <p className="text-xs text-zinc-600">{customMessage}</p>}
              </div>
              <div className="space-y-2">
                <div className="rounded-xl border border-zinc-200 p-2.5 flex justify-between items-center">
                  <div><span className="block text-[9px] font-bold uppercase text-zinc-400">Beneficiario</span><p className="text-xs font-bold">{beneficiaryName || 'Nombre del beneficiario'}</p></div>
                  <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-white" style={{ backgroundColor: activeBank.primary }}>Copiar</span>
                </div>
                <div className="rounded-xl border border-zinc-300 bg-zinc-50 p-2.5 flex justify-between items-center">
                  <div><span className="block text-[9px] font-bold uppercase text-zinc-400">CLABE</span><p className="text-xs font-mono font-bold">{formatClabeDisplay(clabe) || '012 180 00000000000 0'}</p></div>
                  <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-white" style={{ backgroundColor: activeBank.primary }}>Copiar</span>
                </div>
                {extraFields.filter((f) => f.label || f.value).map((f, i) => (
                  <div key={f.id || i} className="rounded-xl border border-zinc-200 p-2.5 flex justify-between items-center">
                    <div><span className="block text-[9px] font-bold uppercase text-zinc-400">{f.label || 'Extra'}</span><p className="text-xs font-semibold">{f.value || 'Valor'}</p></div>
                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-white" style={{ backgroundColor: activeBank.primary }}>Copiar</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}