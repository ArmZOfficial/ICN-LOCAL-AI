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
      <Logo className="brand-mark" />
      <span className="brand-text"><b>ICONNEX AI</b><small>{sub}</small></span>
    </div>
  );
}

/** โลโก้ ICONNEX WORLD — สีน้ำเงินบนพื้นสว่าง / สีขาวบนธีมมืด */
export function Logo({ className = '', alt = '' }: { className?: string; alt?: string }) {
  return (
    <span className={'logo ' + className}>
      <img className="logo-light" src="/brand/mark.png" alt={alt} draggable={false} />
      <img className="logo-dark" src="/brand/mark-white.png" alt="" aria-hidden draggable={false} />
    </span>
  );
}

export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={'logo wordmark ' + className}>
      <img className="logo-light" src="/brand/wordmark.png" alt="ICONNEX WORLD" draggable={false} />
      <img className="logo-dark" src="/brand/wordmark-white.png" alt="" aria-hidden draggable={false} />
    </span>
  );
}
