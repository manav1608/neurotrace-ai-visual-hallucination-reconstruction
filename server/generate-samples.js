const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const samplesDir = path.join(__dirname, '..', 'public', 'samples');
if (!fs.existsSync(samplesDir)) fs.mkdirSync(samplesDir, { recursive: true });

async function createSamples() {
  // Sample 1: Original reference (composed landscape)
  const origSvg = `<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#1e3a8a" />
        <stop offset="60%" stop-color="#3b82f6" />
        <stop offset="100%" stop-color="#93c5fd" />
      </linearGradient>
      <linearGradient id="mount" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#334155" />
        <stop offset="100%" stop-color="#0f172a" />
      </linearGradient>
    </defs>
    <rect width="512" height="512" fill="url(#sky)" />
    <circle cx="390" cy="110" r="45" fill="#fef08a" />
    <polygon points="60,380 200,160 340,380" fill="url(#mount)" />
    <polygon points="220,380 370,190 480,380" fill="#1e293b" />
    <polygon points="180,190 200,160 220,190 210,185 200,192 190,185" fill="#f8fafc" />
    <rect x="0" y="360" width="512" height="152" fill="#15803d" />
    <rect x="130" y="320" width="90" height="70" fill="#78350f" rx="4" />
    <polygon points="115,320 175,270 235,320" fill="#991b1b" />
    <rect x="160" y="345" width="25" height="45" fill="#fbbf24" />
    <circle cx="140" cy="430" r="20" fill="#166534" />
    <circle cx="380" cy="420" r="35" fill="#14532d" />
  </svg>`;

  // Sample 2: Generated version with visual hallucinations
  const genSvg = `<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="sky2" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#172554" />
        <stop offset="60%" stop-color="#2563eb" />
        <stop offset="100%" stop-color="#bfdbfe" />
      </linearGradient>
      <linearGradient id="mount2" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#334155" />
        <stop offset="100%" stop-color="#0f172a" />
      </linearGradient>
    </defs>
    <rect width="512" height="512" fill="url(#sky2)" />
    <!-- Hallucinated dual moon/sun artifact -->
    <circle cx="370" cy="120" r="52" fill="#fef08a" opacity="0.9" />
    <circle cx="415" cy="95" r="28" fill="#fde047" opacity="0.45" />
    <!-- Mountain Background with slight warping -->
    <polygon points="50,380 205,150 350,380" fill="url(#mount2)" />
    <polygon points="220,380 375,185 490,380" fill="#1e293b" />
    <!-- Morphing peak -->
    <polygon points="180,185 205,150 230,185 215,180 205,190 195,180" fill="#f8fafc" />
    <!-- Foreground terrain with color shift -->
    <rect x="0" y="360" width="512" height="152" fill="#166534" />
    <!-- Cabin with hallucinated warped shape -->
    <rect x="130" y="315" width="95" height="75" fill="#854d0e" rx="8" />
    <polygon points="110,315 178,260 240,315" fill="#b91c1c" />
    <!-- Added mysterious extra windows (hallucination) -->
    <rect x="140" y="330" width="18" height="18" fill="#67e8f9" rx="2" />
    <rect x="195" y="330" width="18" height="18" fill="#67e8f9" rx="2" />
    <rect x="162" y="345" width="25" height="45" fill="#f59e0b" />
    <!-- Hallucinated floating crystal/rock artifact -->
    <polygon points="280,290 300,260 320,290 300,320" fill="#c084fc" opacity="0.85" />
    <circle cx="140" cy="430" r="25" fill="#15803d" />
    <!-- Extra hallucinated tree -->
    <circle cx="250" cy="440" r="22" fill="#047857" />
    <circle cx="380" cy="420" r="38" fill="#14532d" />
  </svg>`;

  // Sample 3: Reference-free hallucinated portrait (anatomical hand & eye anomaly)
  const freeAnomalySvg = `<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="faceGrad" cx="50%" cy="45%" r="50%">
        <stop offset="0%" stop-color="#fed7aa" />
        <stop offset="85%" stop-color="#ea580c" />
      </radialGradient>
      <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0f172a" />
        <stop offset="100%" stop-color="#312e81" />
      </linearGradient>
    </defs>
    <rect width="512" height="512" fill="url(#bgGrad)" />
    <!-- Conflicting light source lines (lighting anomaly) -->
    <path d="M0,0 L200,200" stroke="#38bdf8" stroke-width="2" opacity="0.3" />
    <path d="M512,0 L350,200" stroke="#f43f5e" stroke-width="3" opacity="0.4" />
    
    <!-- Torso -->
    <ellipse cx="256" cy="460" rx="130" ry="90" fill="#475569" />
    
    <!-- Head / Face -->
    <ellipse cx="256" cy="230" rx="105" ry="135" fill="url(#faceGrad)" />
    
    <!-- Hair -->
    <path d="M140,210 C140,110 372,110 372,210 C360,140 152,140 140,210 Z" fill="#1e1b4b" />
    
    <!-- Asymmetric Eyes (hallucination) -->
    <ellipse cx="215" cy="215" rx="16" ry="9" fill="#ffffff" />
    <circle cx="215" cy="215" r="6" fill="#0284c7" />
    <!-- Distorted melted second eye -->
    <ellipse cx="295" cy="225" rx="22" ry="14" fill="#ffffff" transform="rotate(15, 295, 225)" />
    <circle cx="298" cy="226" r="9" fill="#6366f1" />
    
    <!-- Nose -->
    <path d="M256,225 L250,265 L264,265" stroke="#c2410c" stroke-width="3" fill="none" stroke-linecap="round" />
    
    <!-- Distorted mouth -->
    <path d="M230,295 Q256,325 285,290" stroke="#991b1b" stroke-width="5" fill="none" stroke-linecap="round" />
    
    <!-- Hallucinated 6-finger hand in corner -->
    <g transform="translate(80, 340)">
      <rect x="20" y="40" width="70" height="50" fill="#fdba74" rx="12" />
      <rect x="18" y="0" width="11" height="45" fill="#fdba74" rx="5" />
      <rect x="32" y="-8" width="11" height="52" fill="#fdba74" rx="5" />
      <rect x="46" y="-12" width="11" height="56" fill="#fdba74" rx="5" />
      <rect x="60" y="-8" width="11" height="52" fill="#fdba74" rx="5" />
      <rect x="74" y="0" width="11" height="44" fill="#fdba74" rx="5" />
      <rect x="88" y="10" width="11" height="35" fill="#fdba74" rx="5" />
    </g>

    <!-- Pseudo-text / watermark gibberish hallucination -->
    <text x="310" y="470" font-family="monospace" font-size="16" fill="#e2e8f0" opacity="0.75">AI_GEN_DIFFUSION_RAW</text>
  </svg>`;

  await sharp(Buffer.from(origSvg)).png().toFile(path.join(samplesDir, 'reference_original.png'));
  await sharp(Buffer.from(genSvg)).png().toFile(path.join(samplesDir, 'reference_generated.png'));
  await sharp(Buffer.from(freeAnomalySvg)).png().toFile(path.join(samplesDir, 'reference_free_anomaly.png'));

  console.log('Sample images successfully generated in:', samplesDir);
}

createSamples().catch(err => {
  console.error(err);
  process.exit(1);
});
