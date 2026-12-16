export function Orb({ size = 96 }: { size?: number }) {
  return (
    <div className="orb" style={{ width: size + 16, height: size + 16 }} aria-hidden>
      <div className="orb-glow" />
      <div className="orb-core" style={{ width: size, height: size }} />
      <div className="orb-shine" style={{ width: size, height: size }} />
    </div>
  );
}

export function Brand({ sub = 'ICONNEX WORLD' }: { sub?: string }) {
  return (
    <div className="brand">
      <span className="brand-mark">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.7" aria-hidden>
          <circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18" />
        </svg>
      </span>
      <span className="brand-text"><b>ICONNEX AI</b><small>{sub}</small></span>
    </div>
  );
}
