'use client';

import { useState } from 'react';

const BRAND_DOMAINS = {
  youtube: 'youtube.com',
  netflix: 'netflix.com',
  spotify: 'spotify.com',
  amazon: 'amazon.com',
  prime: 'amazon.com',
  apple: 'apple.com',
  icloud: 'apple.com',
  google: 'google.com',
  uber: 'uber.com',
  swiggy: 'swiggy.com',
  zomato: 'zomato.com',
  flipkart: 'flipkart.com',
  zerodha: 'zerodha.com',
  groww: 'groww.in',
  upstox: 'upstox.com',
  kite: 'zerodha.com',
  airtel: 'airtel.in',
  jio: 'jio.com',
  microsoft: 'microsoft.com',
  adobe: 'adobe.com',
  openai: 'openai.com',
  chatgpt: 'openai.com',
  hdfc: 'hdfcbank.com',
  icici: 'icicibank.com',
  sbi: 'sbi.co.in',
  axis: 'axisbank.com',
  kotak: 'kotak.com',
  paytm: 'paytm.com',
  phonepe: 'phonepe.com',
  cred: 'cred.club',
  hotstar: 'hotstar.com',
  disney: 'disneyplus.com',
  myntra: 'myntra.com',
  nykaa: 'nykaa.com',
  ola: 'olacabs.com',
  rapido: 'rapido.bike',
  steam: 'steampowered.com',
  notion: 'notion.so',
  figma: 'figma.com',
  github: 'github.com',
  vercel: 'vercel.com',
  supabase: 'supabase.com',
};

export function resolveCompanyDomain(text) {
  const raw = String(text || '').trim().toLowerCase();
  if (!raw) return null;

  const domainMatch = raw.match(/\b([a-z0-9-]+\.[a-z]{2,})\b/);
  if (domainMatch) return domainMatch[1];

  const words = raw.split(/[^a-z0-9]+/).filter(Boolean);
  for (const w of words) {
    if (BRAND_DOMAINS[w]) return BRAND_DOMAINS[w];
  }
  return null;
}

export default function CompanyLogo({
  name,
  size = 32,
  borderRadius = 10,
  style = {},
  fallback,
}) {
  const [failed, setFailed] = useState(false);
  const domain = resolveCompanyDomain(name);

  if (!domain || failed) {
    return fallback;
  }

  return (
    <img
      src={`https://api.companyenrich.com/logo/${encodeURIComponent(domain)}`}
      alt=""
      width={size}
      height={size}
      onError={() => setFailed(true)}
      style={{
        width: size,
        height: size,
        borderRadius,
        objectFit: 'contain',
        background: '#fff',
        padding: 3,
        flexShrink: 0,
        display: 'inline-block',
        verticalAlign: 'middle',
        ...style,
      }}
    />
  );
}
