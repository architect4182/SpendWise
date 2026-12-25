'use client';

import { Home, ArrowLeftRight, Calendar, BarChart3, Settings } from 'lucide-react';

export const NAV_ITEMS = [
  ['Dashboard', Home],
  ['Transactions', ArrowLeftRight],
  ['Calendar', Calendar],
  ['Analytics', BarChart3],
  ['Settings', Settings],
];

export const PAGES = NAV_ITEMS.map(([label]) => label);

export default function Navbar({ page, onNavigate, onAdd }) {
  const active = Math.max(
    0,
    NAV_ITEMS.findIndex(([label]) => label === page)
  );

  return (
    <>
      <nav className="dock-nav" aria-label="Main">
        <span
          aria-hidden="true"
          className="dock-pill"
          style={{ transform: `translateX(${active * 100}%)` }}
        />
        {NAV_ITEMS.map(([label, Icon], i) => (
          <button
            key={label}
            type="button"
            onClick={() => onNavigate(label)}
            aria-current={active === i ? 'page' : undefined}
          >
            <Icon size={22} strokeWidth={1.8} />
            {label}
          </button>
        ))}
      </nav>

      <button
        id="fab"
        type="button"
        className="p"
        aria-label="Add transaction"
        onClick={() => onAdd()}
      >
        +
      </button>
    </>
  );
}
