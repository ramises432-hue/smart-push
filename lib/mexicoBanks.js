export const MEXICO_BANKS = [
  { id: 'bbva', name: 'BBVA México', clabePrefix: '012', primary: '#004481', bgSoft: '#EFF6FF', borderSoft: '#BFDBFE', shortLabel: 'BBVA' },
  { id: 'banamex', name: 'Banamex', clabePrefix: '002', primary: '#004B8D', bgSoft: '#EFF6FF', borderSoft: '#BFDBFE', shortLabel: 'Banamex' },
  { id: 'banorte', name: 'Banorte', clabePrefix: '072', primary: '#EB0029', bgSoft: '#FEF2F2', borderSoft: '#FECACA', shortLabel: 'Banorte' },
  { id: 'santander', name: 'Santander', clabePrefix: '014', primary: '#EC0000', bgSoft: '#FEF2F2', borderSoft: '#FECACA', shortLabel: 'Santander' },
  { id: 'nu', name: 'Nu México', clabePrefix: '638', primary: '#820AD1', bgSoft: '#FAF5FF', borderSoft: '#E9D5FF', shortLabel: 'Nu' },
  { id: 'mercadopago', name: 'Mercado Pago', clabePrefix: '722', primary: '#009EE3', bgSoft: '#F0F9FF', borderSoft: '#BAE6FD', shortLabel: 'Mercado Pago' },
  { id: 'hsbc', name: 'HSBC México', clabePrefix: '021', primary: '#DB0011', bgSoft: '#FEF2F2', borderSoft: '#FECACA', shortLabel: 'HSBC' },
  { id: 'scotiabank', name: 'Scotiabank', clabePrefix: '044', primary: '#EC111A', bgSoft: '#FEF2F2', borderSoft: '#FECACA', shortLabel: 'Scotiabank' },
  { id: 'azteca', name: 'Banco Azteca', clabePrefix: '127', primary: '#008B45', bgSoft: '#F0FDF4', borderSoft: '#BBF7D0', shortLabel: 'Azteca' },
  { id: 'bancoppel', name: 'BanCoppel', clabePrefix: '137', primary: '#005596', bgSoft: '#EFF6FF', borderSoft: '#BFDBFE', shortLabel: 'BanCoppel' },
  { id: 'inbursa', name: 'Inbursa', clabePrefix: '036', primary: '#003366', bgSoft: '#F0F9FF', borderSoft: '#BAE6FD', shortLabel: 'Inbursa' },
  { id: 'banbajio', name: 'BanBajío', clabePrefix: '030', primary: '#5C2D91', bgSoft: '#FAF5FF', borderSoft: '#E9D5FF', shortLabel: 'BanBajío' },
  { id: 'afirme', name: 'Afirme', clabePrefix: '062', primary: '#007A33', bgSoft: '#F0FDF4', borderSoft: '#BBF7D0', shortLabel: 'Afirme' },
  { id: 'hey', name: 'Hey Banco / Banregio', clabePrefix: '058', primary: '#111827', bgSoft: '#F9FAFB', borderSoft: '#E5E7EB', shortLabel: 'Hey Banco' },
  { id: 'stp', name: 'STP (Transferencias)', clabePrefix: '646', primary: '#0F172A', bgSoft: '#F8FAFC', borderSoft: '#E2E8F0', shortLabel: 'STP' },
  { id: 'otro', name: 'Otro Banco / Fintech', clabePrefix: '', primary: '#18181B', bgSoft: '#FAFAFA', borderSoft: '#E4E4E7', shortLabel: 'Otro' },
];

export function getBankById(bankId) {
  return MEXICO_BANKS.find((b) => b.id === bankId) || MEXICO_BANKS[MEXICO_BANKS.length - 1];
}

export function detectBankFromClabe(clabeValue) {
  const digits = String(clabeValue || '').replace(/\D/g, '');
  if (digits.length < 3) return null;
  return MEXICO_BANKS.find((b) => b.clabePrefix === digits.slice(0, 3)) || null;
}

export function formatClabeDisplay(clabeValue) {
  const d = String(clabeValue || '').replace(/\D/g, '');
  if (!d) return '';
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 17), d.slice(17, 18)].filter(Boolean).join(' ');
}

export function BankVectorLogo({ bankId, customName = '', size = 'md' }) {
  const bank = getBankById(bankId);
  const hClass = size === 'lg' ? 'h-11 px-4 text-base' : 'h-8 px-3 text-xs';

  if (bank.id === 'bbva') {
    return <span className={`inline-flex items-center rounded-lg font-black tracking-wider text-white ${hClass}`} style={{ backgroundColor: '#004481' }}>BBVA</span>;
  }
  if (bank.id === 'banamex') {
    return (
      <span className={`inline-flex items-center gap-2 rounded-lg font-bold text-white ${hClass}`} style={{ backgroundColor: '#004B8D' }}>
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none"><circle cx="12" cy="12" r="9" stroke="#E41C23" strokeWidth="3.2" /><path d="M12 3v18M3 12h18" stroke="#FFF" strokeWidth="1.8" /></svg>
        <span>banamex</span>
      </span>
    );
  }
  if (bank.id === 'banorte') {
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-lg font-extrabold tracking-wide text-white ${hClass}`} style={{ backgroundColor: '#EB0029' }}>
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor"><path d="M12 2L4 7v10l8 5 8-5V7l-8-5zm0 4.2L16.5 9 12 11.8 7.5 9 12 6.2z" /></svg>
        <span>BANORTE</span>
      </span>
    );
  }
  if (bank.id === 'santander') {
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-lg font-bold text-white ${hClass}`} style={{ backgroundColor: '#EC0000' }}>
        <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor"><path d="M13.5 3c.4 2.6-1.4 4.2-2.7 5.8-1.2 1.5-1.8 3.2-.6 5.2-.9-.5-1.7-1.6-1.6-3-1.8 1.4-2.6 3.5-2.1 5.6.6 2.5 3 4.4 5.9 4.4 3.5 0 6.1-2.5 6.1-5.8 0-2.6-1.6-4.5-3.1-6.2-1.2-1.4-2.1-3.1-1.9-6z" /></svg>
        <span>Santander</span>
      </span>
    );
  }
  if (bank.id === 'nu') {
    return (
      <span className={`inline-flex items-center rounded-lg text-white ${hClass}`} style={{ backgroundColor: '#820AD1' }}>
        <svg viewBox="0 0 36 20" className="w-6 h-4" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round"><path d="M4 16V7a4 4 0 0 1 8 0v9M20 4v9a4 4 0 0 0 8 0V4" /></svg>
      </span>
    );
  }
  if (bank.id === 'hsbc') {
    return (
      <span className={`inline-flex items-center gap-2 rounded-lg font-extrabold text-zinc-900 bg-white border border-zinc-300 ${hClass}`}>
        <svg viewBox="0 0 28 16" className="w-5 h-3.5"><polygon points="7,0 21,0 14,8" fill="#DB0011" /><polygon points="7,16 21,16 14,8" fill="#DB0011" /><polygon points="0,8 7,0 7,16" fill="#DB0011" /><polygon points="28,8 21,0 21,16" fill="#DB0011" /></svg>
        <span>HSBC</span>
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-lg font-bold text-white ${hClass}`} style={{ backgroundColor: bank.primary }}>
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 18h18" strokeLinecap="round" /></svg>
      <span>{customName?.trim() || bank.name}</span>
    </span>
  );
}