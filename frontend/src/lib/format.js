// Small formatting helpers shared by pages.

export const kes = (n) =>
  `KES ${Math.round(Number(n || 0)).toLocaleString('en-KE')}`;

// 48200 -> "48.2k", 12500 -> "12.5k", 1250000 -> "1.3M"
export const kesCompact = (n) => {
  const v = Number(n || 0);
  const trim = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1));
  if (v >= 1_000_000) return `${trim(Math.round(v / 100_000) / 10)}M`;
  if (v >= 1_000)     return `${trim(Math.round(v / 100) / 10)}k`;
  return String(Math.round(v));
};

export const quantity = (n) =>
  Number(n || 0).toLocaleString('en-KE', { maximumFractionDigits: 1 });

export const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

export const clock = (iso) =>
  new Date(iso).toLocaleTimeString('en-KE', { hour: '2-digit', minute: '2-digit' });
