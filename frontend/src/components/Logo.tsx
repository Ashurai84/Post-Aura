interface LogoProps {
  variant: "horizontal" | "icon" | "orbital";
  className?: string;
}

export function Logo({ variant, className = "" }: LogoProps) {
  if (variant === "horizontal") {
    return (
      <svg width="200" height="40" viewBox="0 0 200 40" aria-hidden="true" className={className}>
        <defs>
          <style>{`
            .miniring1{transform-origin:20px 20px;animation:minispin1 6s linear infinite}
            .miniring2{transform-origin:20px 20px;animation:minispin2 4s linear infinite}
            @keyframes minispin1{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
            @keyframes minispin2{from{transform:rotate(0deg)}to{transform:rotate(-360deg)}}
          `}</style>
        </defs>
        <g className="miniring1">
          <circle cx="20" cy="20" r="16" fill="none" stroke="rgba(212,82,42,0.2)" strokeWidth="1" strokeDasharray="3 5" />
        </g>
        <g className="miniring2">
          <circle cx="20" cy="20" r="11" fill="none" stroke="rgba(212,82,42,0.35)" strokeWidth="1" strokeDasharray="2 4" />
        </g>
        <circle cx="20" cy="20" r="7" fill="#D4522A" />
        <text x="20" y="23.5" textAnchor="middle" fill="#F5F0E8" fontFamily="Georgia,serif" fontStyle="italic" fontSize="9">P</text>
        <text x="38" y="23" fill="currentColor" fontFamily="Georgia,serif" fontStyle="italic" fontSize="20" letterSpacing="-0.02em">Post<tspan fill="#D4522A">Aura</tspan></text>
      </svg>
    );
  }

  if (variant === "icon") {
    return (
      <svg width="60" height="60" viewBox="0 0 60 60" aria-hidden="true" className={className}>
        <defs>
          <style>{`
            .ripple1{transform-origin:30px 30px;animation:ripple 2.5s ease-out infinite}
            .ripple2{transform-origin:30px 30px;animation:ripple 2.5s ease-out 0.8s infinite}
            .ripple3{transform-origin:30px 30px;animation:ripple 2.5s ease-out 1.6s infinite}
            @keyframes ripple{0%{opacity:0.8;transform:scale(0.5)}100%{opacity:0;transform:scale(1.5)}}
          `}</style>
        </defs>
        <circle className="ripple1" cx="30" cy="30" r="25" fill="none" stroke="#D4522A" strokeWidth="1.5" />
        <circle className="ripple2" cx="30" cy="30" r="25" fill="none" stroke="#D4522A" strokeWidth="1.5" />
        <circle className="ripple3" cx="30" cy="30" r="25" fill="none" stroke="#D4522A" strokeWidth="1.5" />
        <circle cx="30" cy="30" r="14" fill="#D4522A" />
        <text x="30" y="34.5" textAnchor="middle" fill="#F5F0E8" fontFamily="Georgia,serif" fontStyle="italic" fontSize="16">P</text>
      </svg>
    );
  }

  if (variant === "orbital") {
    return (
      <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true" className={className}>
        <defs>
          <style>{`
            .orbit1{transform-origin:60px 60px;animation:orb1 10s linear infinite}
            .orbit2{transform-origin:60px 60px;animation:orb2 7s linear infinite}
            .orbit3{transform-origin:60px 60px;animation:orb3 4s linear infinite}
            .dot1{animation:dotpulse 10s linear infinite}
            .dot2{animation:dotpulse 7s linear infinite}
            .dot3{animation:dotpulse 4s linear infinite}
            .coreglow{animation:corepulse 2s ease-in-out infinite}
            @keyframes orb1{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
            @keyframes orb2{from{transform:rotate(0deg)}to{transform:rotate(-360deg)}}
            @keyframes orb3{from{transform:rotate(45deg)}to{transform:rotate(405deg)}}
            @keyframes dotpulse{0%,100%{opacity:1;r:3}50%{opacity:0.5;r:2}}
            @keyframes corepulse{0%,100%{r:14}50%{r:12}}
          `}</style>
        </defs>
        <circle cx="60" cy="60" r="56" fill="none" stroke="rgba(212,82,42,0.06)" strokeWidth="1" />
        <g className="orbit1">
          <circle cx="60" cy="60" r="46" fill="none" stroke="rgba(212,82,42,0.12)" strokeWidth="1" strokeDasharray="8 14" />
          <circle cx="60" cy="14" r="3" fill="#D4522A" opacity="0.6" className="dot1" />
        </g>
        <g className="orbit2">
          <circle cx="60" cy="60" r="34" fill="none" stroke="rgba(212,82,42,0.2)" strokeWidth="1.5" strokeDasharray="5 10" />
          <circle cx="60" cy="26" r="3" fill="#D4522A" opacity="0.8" className="dot2" />
        </g>
        <g className="orbit3">
          <circle cx="60" cy="60" r="22" fill="none" stroke="rgba(212,82,42,0.35)" strokeWidth="1" strokeDasharray="3 7" />
          <circle cx="60" cy="38" r="2.5" fill="#D4522A" className="dot3" />
        </g>
        <circle cx="60" cy="60" fill="#D4522A" className="coreglow" />
        <text x="60" y="65" textAnchor="middle" fill="#F5F0E8" fontFamily="Georgia,serif" fontStyle="italic" fontSize="18">P</text>
      </svg>
    );
  }

  return null;
}
