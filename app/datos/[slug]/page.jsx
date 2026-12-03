'use client';

import { useState, useEffect, Suspense } from 'react';
import { useParams } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { BankVectorLogo, getBankById, formatClabeDisplay } from '../../../lib/mexicoBanks';

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? createClient(url, key) : null;
}

function CopyFieldCard({ label, displayValue, copyValue, highlight = false, brandColor = '#111827' }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const text = String(copyValue ?? displayValue ?? '');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`rounded-2xl border p-4 sm:p-5 flex items-center justify-between gap-3 ${highlight ? 'bg-zinc-50 border-zinc-300' : 'bg-white border-zinc-200'}`}>
      <div className="min-w-0 flex-1">
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{label}</span>
        <p className={`mt-1 text-zinc-900 break-all ${highlight ? 'font-mono text-lg sm:text-xl font-bold' : 'text-base sm:text-lg font-semibold'}`}>
          {displayValue}
        </p>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        style={{ backgroundColor: copied ? '#16A34A' : brandColor }}
        className="shrink-0 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white active:scale-95 transition cursor-pointer"
      >
        {copied ? '¡Copiado!' : 'Copiar'}
      </button>
    </div>
  );
}

function DatosBancariosContent() {
  const params = useParams();
  const slug = String(params?.slug ?? '');
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copiedAll, setCopiedAll] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      const supabase = getSupabase();
      if (!supabase || !slug) {
        if (active) setLoading(false);
        return;
      }
      const { data } = await supabase.from('bank_messages').select('*').eq('slug', slug).maybeSingle();
      if (active) {
        if (data) setRecord(data);
        setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [slug]);

  if (loading) {
    return <div className="min-h-screen bg-white flex items-center justify-center text-xs text-zinc-500">Cargando datos de transferencia...</div>;
  }

  if (!record) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6 text-center">
        <div className="border border-zinc-200 rounded-2xl p-6 max-w-sm">
          <p className="font-bold text-zinc-900">Enlace no disponible</p>
          <p className="text-xs text-zinc-500 mt-1">No existen datos registrados para /{slug}.</p>
        </div>
      </div>
    );
  }

  const bank = getBankById(record.bank_id);
  const bankTitle = record.bank_id === 'otro' && record.custom_bank_name ? record.custom_bank_name : bank.name;
  const cleanClabe = String(record.clabe || '').replace(/\D/g, '');
  const extras = Array.isArray(record.extra_fields) ? record.extra_fields : [];

  const handleCopyAll = async () => {
    const lines = [
      `Banco: ${bankTitle}`,
      `Beneficiario: ${record.beneficiary_name}`,
      `CLABE: ${cleanClabe}`,
      ...extras.map((f) => `${f.label}: ${f.value}`),
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2200);
  };

  return (
    <div className="min-h-screen bg-white text-zinc-900 flex flex-col">
      <header className="w-full border-b border-zinc-100 px-4 sm:px-8 py-3.5 flex items-center justify-between max-w-4xl mx-auto">
        <span className="text-xs font-semibold text-zinc-500">Transferencia SPEI</span>
        <BankVectorLogo bankId={record.bank_id} customName={record.custom_bank_name} size="sm" />
      </header>

      <main className="flex-1 w-full max-w-xl mx-auto px-4 sm:px-6 pt-7 pb-14 space-y-6">
        <section className="text-center space-y-4">
          {record.hero_image ? (
            <div className="w-full flex justify-center">
              <img
                src={record.hero_image}
                alt={record.title || 'Imagen'}
                className={
                  record.hero_style === 'logo'
                    ? 'h-28 sm:h-36 w-auto max-w-[260px] object-contain rounded-2xl'
                    : record.hero_style === 'square'
                    ? 'w-48 h-48 sm:w-56 sm:h-56 object-cover rounded-3xl border border-zinc-200 shadow-sm'
                    : 'w-full max-h-56 sm:max-h-64 object-cover rounded-3xl border border-zinc-200 shadow-sm'
                }
              />
            </div>
          ) : null}

          {record.title && <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-zinc-950">{record.title}</h1>}
          {record.custom_message && <p className="text-sm sm:text-base text-zinc-600 max-w-md mx-auto">{record.custom_message}</p>}
        </section>

        <div className="rounded-2xl border px-4 py-3.5 flex items-center justify-between" style={{ backgroundColor: bank.bgSoft, borderColor: bank.borderSoft }}>
          <div>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Banco</span>
            <span className="text-sm sm:text-base font-bold text-zinc-900">{bankTitle}</span>
          </div>
          <BankVectorLogo bankId={record.bank_id} customName={record.custom_bank_name} size="md" />
        </div>

        <section className="space-y-3">
          <CopyFieldCard label="Nombre del beneficiario" displayValue={record.beneficiary_name} copyValue={record.beneficiary_name} brandColor={bank.primary} />
          <CopyFieldCard label="CLABE Interbancaria" displayValue={formatClabeDisplay(cleanClabe)} copyValue={cleanClabe} highlight brandColor={bank.primary} />
          {extras.map((item, idx) =>
            item?.label && item?.value ? (
              <CopyFieldCard key={item.id || idx} label={item.label} displayValue={item.value} copyValue={item.value} brandColor={bank.primary} />
            ) : null
          )}
        </section>

        <button type="button" onClick={handleCopyAll} className="w-full py-3 px-4 rounded-2xl border border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-zinc-800 text-xs sm:text-sm font-semibold transition cursor-pointer">
          {copiedAll ? '✓ Todos los datos copiados' : 'Copiar todos los datos juntos'}
        </button>
      </main>
    </div>
  );
}

export default function DatosBancariosPublicPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white flex items-center justify-center text-xs text-zinc-500">Cargando...</div>}>
      <DatosBancariosContent />
    </Suspense>
  );
}