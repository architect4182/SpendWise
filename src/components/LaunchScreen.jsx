'use client';

import WalletLogo from './WalletLogo';

export default function LaunchScreen({ visible }) {
  if (!visible) return null;

  return (
    <div className="launch-screen" role="status" aria-label="Loading SpendWise">
      <div className="launch-inner">
        <WalletLogo size={56} />
        <strong>SpendWise</strong>
        <div className="launch-bar" aria-hidden="true">
          <i />
        </div>
      </div>
    </div>
  );
}
