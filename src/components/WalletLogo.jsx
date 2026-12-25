export default function WalletLogo({ size = 24, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
      style={{ width: size, height: size, flexShrink: 0, display: 'inline-block' }}
    >
      <rect width="32" height="32" rx="9" fill="var(--ink)" />
      <path
        d="M8 11.5A2.5 2.5 0 0 1 10.5 9H22v3H10.5A2.5 2.5 0 0 0 8 14.5v-3Z"
        fill="var(--card)"
        fillOpacity="0.35"
      />
      <rect
        x="8"
        y="11.5"
        width="16"
        height="11.5"
        rx="2.5"
        stroke="var(--card)"
        strokeWidth="1.8"
      />
      <path
        d="M19.75 15.5H24v3.5h-4.25a1.75 1.75 0 1 1 0-3.5Z"
        fill="var(--card)"
      />
    </svg>
  );
}
