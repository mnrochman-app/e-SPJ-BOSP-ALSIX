// Neutral dignified SVG emblems encoded as data URIs (offline-safe, zero broken images)

export const DEFAULT_LOGO_LEFT_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <circle cx="60" cy="60" r="56" fill="#065F46" stroke="#C8A045" stroke-width="4"/>
  <circle cx="60" cy="60" r="47" fill="none" stroke="#FFFFFF" stroke-width="1.5" stroke-opacity="0.65"/>
  <polygon points="60,18 71,36 92,36 81,54 92,72 71,72 60,90 49,72 28,72 39,54 28,36 49,36" fill="none" stroke="#C8A045" stroke-width="2.5"/>
  <circle cx="60" cy="54" r="16" fill="#FFFFFF" fill-opacity="0.14" stroke="#FFFFFF" stroke-width="1.5"/>
  <path d="M52 58 Q60 44 68 58 L60 66 Z" fill="#C8A045"/>
  <text x="60" y="102" font-family="Georgia, serif" font-size="9" font-weight="bold" fill="#FFFFFF" text-anchor="middle" letter-spacing="1.2">YWAM · YPI</text>
</svg>
`)}`;

export const DEFAULT_LOGO_RIGHT_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">
  <path d="M60 8 L104 26 L104 64 C104 88 84 106 60 114 C36 106 16 88 16 64 L16 26 Z" fill="#FFFFFF" stroke="#065F46" stroke-width="4"/>
  <path d="M60 16 L96 31 L96 62 C96 82 79 98 60 105 C41 98 24 82 24 62 L24 31 Z" fill="none" stroke="#C8A045" stroke-width="2"/>
  <path d="M38 66 L58 58 L60 72 L40 78 Z" fill="#065F46"/>
  <path d="M82 66 L62 58 L60 72 L80 78 Z" fill="#047857"/>
  <rect x="57" y="42" width="6" height="18" rx="1" fill="#C8A045"/>
  <circle cx="60" cy="36" r="5" fill="#065F46"/>
  <text x="60" y="92" font-family="Georgia, serif" font-size="10" font-weight="bold" fill="#065F46" text-anchor="middle" letter-spacing="1">SMPIA 6</text>
</svg>
`)}`;
