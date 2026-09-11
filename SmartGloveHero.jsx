import { useState, useEffect, useRef } from "react";

// ─── Design tokens ───────────────────────────────────────────────────────────
const C = {
  bg:       "#050A14",       // near-black space background
  bgCard:   "rgba(255,255,255,0.04)",
  bgCardHover: "rgba(255,255,255,0.07)",
  border:   "rgba(255,255,255,0.08)",
  borderGlow:"rgba(56,189,248,0.35)",
  cyan:     "#38BDF8",
  cyanDim:  "#0EA5E9",
  teal:     "#2DD4BF",
  emerald:  "#34D399",
  blue:     "#60A5FA",
  blueDark: "#1D4ED8",
  white:    "#F0F9FF",
  muted:    "rgba(240,249,255,0.45)",
  glove:    "#0D1117",
  gloveEdge:"#1C2333",
  gloveMid: "#111827",
  sensor:   "#38BDF8",
  sensorGlow:"rgba(56,189,248,0.6)",
  wire:     "#22D3EE",
  arduino:  "#1E3A5F",
  arduinoAccent:"#3B82F6",
  hc05:     "#164E36",
  hc05Accent:"#10B981",
};

// ─── CSS keyframes injected once ─────────────────────────────────────────────
const KEYFRAMES = `
@keyframes breathe    { 0%,100%{opacity:.6;filter:blur(0px)} 50%{opacity:1;filter:blur(1px)} }
@keyframes pulse-ring { 0%{transform:scale(.85);opacity:.8} 70%{transform:scale(1.4);opacity:0} 100%{transform:scale(.85);opacity:0} }
@keyframes flow-down  { 0%{stroke-dashoffset:200} 100%{stroke-dashoffset:0} }
@keyframes flow-right { 0%{stroke-dashoffset:300} 100%{stroke-dashoffset:0} }
@keyframes float-y    { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px)} }
@keyframes fade-up    { from{opacity:0;transform:translateY(18px)} to{opacity:1;transform:translateY(0)} }
@keyframes blink-led  { 0%,100%{opacity:1} 45%,55%{opacity:.15} }
@keyframes bt-ripple  { 0%{transform:scale(1);opacity:.7} 100%{transform:scale(2.4);opacity:0} }
@keyframes particle   { 0%{transform:translateY(0) translateX(0);opacity:1} 100%{transform:translateY(-40px) translateX(var(--px,0px));opacity:0} }
@keyframes card-glow  { 0%,100%{box-shadow:0 0 0 0 transparent} 50%{box-shadow:0 0 18px 1px rgba(56,189,248,.18)} }
@keyframes scan-line  { 0%{top:0%} 100%{top:100%} }
@keyframes reveal     { from{clip-path:inset(0 100% 0 0)} to{clip-path:inset(0 0% 0 0)} }
`;

// ─── Tiny helpers ─────────────────────────────────────────────────────────────
const useInterval = (fn, delay) => {
  const saved = useRef(fn);
  useEffect(() => { saved.current = fn; }, [fn]);
  useEffect(() => {
    const id = setInterval(() => saved.current(), delay);
    return () => clearInterval(id);
  }, [delay]);
};

// LED indicator dot
function LED({ x, y, color = C.cyan, delay = 0, r = 3 }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r + 3} fill={color} opacity={0.15}
        style={{ animation: `breathe 2s ${delay}s ease-in-out infinite` }} />
      <circle cx={x} cy={y} r={r} fill={color}
        style={{ animation: `blink-led 2.4s ${delay}s ease-in-out infinite` }} />
      <circle cx={x} cy={y} r={r * 0.5} fill="#fff" opacity={0.8} />
    </g>
  );
}

// Glowing dashed wire path
function Wire({ d, delay = 0, color = C.wire, duration = 3 }) {
  return (
    <path d={d} fill="none" stroke={color} strokeWidth="1.2"
      strokeDasharray="6 4" strokeLinecap="round"
      style={{
        filter: `drop-shadow(0 0 3px ${color})`,
        animation: `flow-down ${duration}s ${delay}s linear infinite`,
        strokeDashoffset: 200,
      }} />
  );
}

// Sensor strip on a finger
function FingerSensor({ x, y, h = 55, bent = false, delay = 0 }) {
  return (
    <g style={{ animation: `breathe 3s ${delay}s ease-in-out infinite` }}>
      {/* glow halo */}
      <rect x={x - 5} y={y} width={10} height={h} rx={5}
        fill={C.sensor} opacity={0.08} />
      {/* sensor casing */}
      <rect x={x - 3} y={y} width={6} height={h} rx={3}
        fill="rgba(56,189,248,0.12)" stroke={C.sensor} strokeWidth="0.8"
        style={{ filter: `drop-shadow(0 0 4px ${C.sensorGlow})` }} />
      {/* segment marks */}
      {[0.25, 0.5, 0.75].map((frac, i) => (
        <line key={i} x1={x - 2.5} y1={y + h * frac} x2={x + 2.5} y2={y + h * frac}
          stroke={C.cyan} strokeWidth="0.6" opacity={0.6} />
      ))}
      {/* top and bottom LED nodes */}
      <LED x={x} y={y + 5}       color={C.cyan}    delay={delay}       r={2.5} />
      <LED x={x} y={y + h * 0.5} color={C.teal}    delay={delay + 0.4} r={2} />
      <LED x={x} y={y + h - 5}   color={C.emerald} delay={delay + 0.8} r={2.5} />
    </g>
  );
}

// The full glove SVG
function GloveSVG({ pattern = [0, 0, 0, 0, 0] }) {
  // bend transforms keyed by finger index
  const BENDS = [48, 70, 72, 70, 60];
  const ORIGINS = [
    "64px 168px",   // thumb
    "91px 132px",   // index
    "117px 128px",  // middle
    "143px 130px",  // ring
    "167px 136px",  // pinky
  ];

  return (
    <svg viewBox="0 0 240 360" width="100%" style={{ maxWidth: 260, overflow: "visible" }}>
      <defs>
        {/* Glove body gradient */}
        <radialGradient id="gloveBody" cx="45%" cy="40%">
          <stop offset="0%"   stopColor="#1C2333" />
          <stop offset="60%"  stopColor="#0D1117" />
          <stop offset="100%" stopColor="#080D15" />
        </radialGradient>
        {/* Edge highlight */}
        <linearGradient id="edgeHL" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%"   stopColor="rgba(56,189,248,0.25)" />
          <stop offset="50%"  stopColor="rgba(56,189,248,0)" />
          <stop offset="100%" stopColor="rgba(56,189,248,0.1)" />
        </linearGradient>
        {/* Wrist gradient */}
        <linearGradient id="wristG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor="#111827" />
          <stop offset="100%" stopColor="#0A0F1A" />
        </linearGradient>
        {/* Arduino board */}
        <linearGradient id="arduinoG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor="#1E3A5F" />
          <stop offset="100%" stopColor="#122040" />
        </linearGradient>
        {/* HC-05 */}
        <linearGradient id="hcG" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor="#164E36" />
          <stop offset="100%" stopColor="#0A2E20" />
        </linearGradient>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.5" result="blur"/>
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <filter id="softShadow">
          <feDropShadow dx="0" dy="6" stdDeviation="10" floodColor="#000" floodOpacity="0.7"/>
        </filter>
      </defs>

      {/* ── WRIST / CUFF ── */}
      <path d="M 58 275 Q 52 325 62 342 L 178 342 Q 188 325 182 275 Z"
        fill="url(#wristG)" stroke="rgba(56,189,248,0.15)" strokeWidth="1"/>
      {/* cuff stitch line */}
      <path d="M 65 305 Q 120 300 175 305" fill="none"
        stroke="rgba(255,255,255,0.06)" strokeWidth="1" strokeDasharray="4 3"/>

      {/* ── PALM ── */}
      <path d="M 58 148 Q 50 148 47 165 L 46 275 Q 48 284 58 284
               L 182 284 Q 192 284 194 275 L 193 165 Q 190 148 182 148 Z"
        fill="url(#gloveBody)" stroke="none" filter="url(#softShadow)"/>
      {/* edge highlight left */}
      <path d="M 47 165 L 46 275 Q 48 284 58 284 L 60 284 L 59 165 Z"
        fill="url(#edgeHL)" opacity={0.7}/>
      {/* subtle palm crease */}
      <path d="M 68 205 Q 120 200 172 205" fill="none"
        stroke="rgba(255,255,255,0.04)" strokeWidth="1.5"/>
      <path d="M 68 230 Q 120 226 172 230" fill="none"
        stroke="rgba(255,255,255,0.03)" strokeWidth="1.5"/>
      {/* knuckle bumps */}
      {[91, 117, 143, 167].map((cx, i) => (
        <ellipse key={i} cx={cx} cy={149} rx={12} ry={6}
          fill="#0D1117" stroke="rgba(56,189,248,0.12)" strokeWidth="0.8"/>
      ))}

      {/* ── FINGERS ── */}

      {/* Thumb */}
      <g style={{ transformOrigin: ORIGINS[0], transform: pattern[0] ? `rotate(${BENDS[0]}deg)` : "rotate(0deg)", transition: "transform .55s cubic-bezier(.4,0,.2,1)" }}>
        <path d="M 64 168 Q 26 158 18 138 Q 11 116 20 98 Q 27 84 42 87 Q 55 90 59 106 Q 66 132 64 168 Z"
          fill="url(#gloveBody)" stroke="rgba(56,189,248,0.12)" strokeWidth="1"/>
        {/* thumb tip */}
        <ellipse cx="29" cy="93" rx="13" ry="10" fill="#0F1825" stroke="rgba(56,189,248,0.15)" strokeWidth="0.8"/>
        {/* thumb sensor */}
        <FingerSensor x={40} y={100} h={50} delay={0} />
        {/* thumb nail hint */}
        <ellipse cx="29" cy="90" rx="7" ry="4" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.06)" strokeWidth="0.5"/>
      </g>

      {/* Index */}
      <g style={{ transformOrigin: ORIGINS[1], transform: pattern[1] ? `rotate(${BENDS[1]}deg)` : "rotate(0deg)", transition: "transform .55s cubic-bezier(.4,0,.2,1)" }}>
        <rect x={79} y={44} width={24} height={92} rx={12}
          fill="url(#gloveBody)" stroke="rgba(56,189,248,0.12)" strokeWidth="1"/>
        <ellipse cx={91} cy={48} rx={12} ry={9} fill="#0F1825" stroke="rgba(56,189,248,0.15)" strokeWidth="0.8"/>
        <ellipse cx={91} cy={45} rx={6} ry={3} fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.06)" strokeWidth="0.5"/>
        {/* knuckle lines */}
        <line x1={81} y1={96} x2={101} y2={96} stroke="rgba(255,255,255,0.04)" strokeWidth="1.2"/>
        <line x1={81} y1={111} x2={101} y2={111} stroke="rgba(255,255,255,0.03)" strokeWidth="1.2"/>
        <FingerSensor x={91} y={54} h={70} delay={0.3} />
      </g>

      {/* Middle */}
      <g style={{ transformOrigin: ORIGINS[2], transform: pattern[2] ? `rotate(${BENDS[2]}deg)` : "rotate(0deg)", transition: "transform .55s cubic-bezier(.4,0,.2,1)" }}>
        <rect x={105} y={28} width={24} height={106} rx={12}
          fill="url(#gloveBody)" stroke="rgba(56,189,248,0.12)" strokeWidth="1"/>
        <ellipse cx={117} cy={32} rx={12} ry={9} fill="#0F1825" stroke="rgba(56,189,248,0.15)" strokeWidth="0.8"/>
        <ellipse cx={117} cy={29} rx={6} ry={3} fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.06)" strokeWidth="0.5"/>
        <line x1={107} y1={96} x2={127} y2={96} stroke="rgba(255,255,255,0.04)" strokeWidth="1.2"/>
        <line x1={107} y1={112} x2={127} y2={112} stroke="rgba(255,255,255,0.03)" strokeWidth="1.2"/>
        <FingerSensor x={117} y={40} h={84} delay={0.6} />
      </g>

      {/* Ring */}
      <g style={{ transformOrigin: ORIGINS[3], transform: pattern[3] ? `rotate(${BENDS[3]}deg)` : "rotate(0deg)", transition: "transform .55s cubic-bezier(.4,0,.2,1)" }}>
        <rect x={131} y={36} width={24} height={98} rx={12}
          fill="url(#gloveBody)" stroke="rgba(56,189,248,0.12)" strokeWidth="1"/>
        <ellipse cx={143} cy={40} rx={12} ry={9} fill="#0F1825" stroke="rgba(56,189,248,0.15)" strokeWidth="0.8"/>
        <ellipse cx={143} cy={37} rx={6} ry={3} fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.06)" strokeWidth="0.5"/>
        <line x1={133} y1={96} x2={153} y2={96} stroke="rgba(255,255,255,0.04)" strokeWidth="1.2"/>
        <line x1={133} y1={112} x2={153} y2={112} stroke="rgba(255,255,255,0.03)" strokeWidth="1.2"/>
        <FingerSensor x={143} y={48} h={78} delay={0.9} />
      </g>

      {/* Pinky */}
      <g style={{ transformOrigin: ORIGINS[4], transform: pattern[4] ? `rotate(${BENDS[4]}deg)` : "rotate(0deg)", transition: "transform .55s cubic-bezier(.4,0,.2,1)" }}>
        <rect x={155} y={62} width={22} height={80} rx={11}
          fill="url(#gloveBody)" stroke="rgba(56,189,248,0.12)" strokeWidth="1"/>
        <ellipse cx={166} cy={66} rx={11} ry={8} fill="#0F1825" stroke="rgba(56,189,248,0.15)" strokeWidth="0.8"/>
        <ellipse cx={166} cy={63} rx={5} ry={2.5} fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.06)" strokeWidth="0.5"/>
        <line x1={157} y1={106} x2={175} y2={106} stroke="rgba(255,255,255,0.04)" strokeWidth="1.2"/>
        <FingerSensor x={166} y={74} h={58} delay={1.2} />
      </g>

      {/* ── WIRE TRACES from fingers → wrist ── */}
      <Wire d="M 40 156 Q 48 230 80 295" delay={0}   duration={2.5} />
      <Wire d="M 91 136 Q 91 230 100 295" delay={0.3} duration={2.5} />
      <Wire d="M 117 134 Q 117 230 120 295" delay={0.6} duration={2.5} />
      <Wire d="M 143 136 Q 143 230 140 295" delay={0.9} duration={2.5} />
      <Wire d="M 166 142 Q 163 230 158 295" delay={1.2} duration={2.5} />

      {/* ── ARDUINO NANO on wrist ── */}
      <g>
        <rect x={62} y={296} width={68} height={38} rx={4}
          fill="url(#arduinoG)" stroke={C.arduinoAccent} strokeWidth="0.8"
          style={{ filter: `drop-shadow(0 0 6px rgba(59,130,246,0.4))` }}/>
        {/* PCB traces */}
        <line x1={66} y1={304} x2={126} y2={304} stroke="rgba(59,130,246,0.2)" strokeWidth="0.5"/>
        <line x1={66} y1={310} x2={126} y2={310} stroke="rgba(59,130,246,0.15)" strokeWidth="0.5"/>
        <line x1={66} y1={316} x2={126} y2={316} stroke="rgba(59,130,246,0.2)" strokeWidth="0.5"/>
        {/* Main chip */}
        <rect x={82} y={303} width={28} height={22} rx={2}
          fill="#0A1628" stroke="rgba(59,130,246,0.5)" strokeWidth="0.6"/>
        <text x={96} y={318} textAnchor="middle" fontSize="4.5" fill={C.blue} fontFamily="monospace">ATmega328</text>
        {/* USB port */}
        <rect x={63} y={308} width={8} height={12} rx={1.5}
          fill="#0A0F1A" stroke="rgba(255,255,255,0.2)" strokeWidth="0.5"/>
        <rect x={64.5} y={309.5} width={5} height={9} rx={1}
          fill="rgba(255,255,255,0.06)"/>
        {/* header pins left */}
        {[0,1,2,3,4,5,6].map(i=>(
          <rect key={i} x={63} y={298+i*4.5} width={4} height={3} rx={0.5}
            fill="#888" stroke="rgba(255,255,255,0.15)" strokeWidth="0.3"/>
        ))}
        {/* header pins right */}
        {[0,1,2,3,4,5,6].map(i=>(
          <rect key={i} x={123} y={298+i*4.5} width={4} height={3} rx={0.5}
            fill="#888" stroke="rgba(255,255,255,0.15)" strokeWidth="0.3"/>
        ))}
        {/* LED on arduino */}
        <LED x={118} y={300} color={C.emerald} delay={0.5} r={2}/>
        <LED x={113} y={300} color={C.cyan}    delay={1.2} r={2}/>
        <text x={96} y={340} textAnchor="middle" fontSize="5.5"
          fill={C.blue} fontFamily="monospace" fontWeight="600"
          style={{ letterSpacing: "0.05em" }}>ARDUINO NANO</text>
      </g>

      {/* ── HC-05 BLUETOOTH MODULE ── */}
      <g>
        <rect x={136} y={296} width={52} height={38} rx={4}
          fill="url(#hcG)" stroke={C.hc05Accent} strokeWidth="0.8"
          style={{ filter: `drop-shadow(0 0 6px rgba(16,185,129,0.35))` }}/>
        {/* PCB texture */}
        <line x1={140} y1={304} x2={184} y2={304} stroke="rgba(16,185,129,0.15)" strokeWidth="0.5"/>
        <line x1={140} y1={310} x2={184} y2={310} stroke="rgba(16,185,129,0.1)" strokeWidth="0.5"/>
        <line x1={140} y1={316} x2={184} y2={316} stroke="rgba(16,185,129,0.15)" strokeWidth="0.5"/>
        {/* BT chip */}
        <rect x={149} y={302} width={24} height={18} rx={2}
          fill="#0A1A10" stroke="rgba(16,185,129,0.4)" strokeWidth="0.6"/>
        {/* Bluetooth logo simplified */}
        <text x={161} y={314} textAnchor="middle" fontSize="9"
          fill={C.emerald} fontFamily="sans-serif">⬡</text>
        {/* BT ripple animation */}
        <circle cx={161} cy={311} r={6} fill="none" stroke={C.emerald} strokeWidth="0.6"
          opacity={0.5} style={{ animation: "bt-ripple 2s 0s ease-out infinite" }}/>
        <circle cx={161} cy={311} r={6} fill="none" stroke={C.emerald} strokeWidth="0.6"
          opacity={0.5} style={{ animation: "bt-ripple 2s 0.7s ease-out infinite" }}/>
        {/* pins */}
        {[0,1,2,3].map(i=>(
          <rect key={i} x={137} y={299+i*8} width={3.5} height={2.5} rx={0.4}
            fill="#888" stroke="rgba(255,255,255,0.15)" strokeWidth="0.3"/>
        ))}
        <LED x={140} y={299} color={C.emerald} delay={0.2} r={2}/>
        <text x={162} y={340} textAnchor="middle" fontSize="5"
          fill={C.emerald} fontFamily="monospace" fontWeight="600"
          style={{ letterSpacing: "0.04em" }}>HC-05 BT</text>
      </g>

      {/* Connection wire: Arduino → HC-05 */}
      <path d="M 130 310 L 136 310" fill="none" stroke={C.wire}
        strokeWidth="1" style={{ filter: `drop-shadow(0 0 2px ${C.wire})` }}/>
    </svg>
  );
}

// ─── Phone mockup ────────────────────────────────────────────────────────────
function PhoneMockup({ gesture, label }) {
  const [wave, setWave] = useState(0);
  useInterval(() => setWave(w => (w + 1) % 3), 600);
  const WAVES = [1.0, 0.6, 0.3];

  return (
    <div style={{ position: "relative", width: 120, flexShrink: 0 }}>
      {/* BT signal arcs */}
      {[0,1,2].map(i => (
        <div key={i} style={{
          position: "absolute", right: -8 - i * 12, top: "30%",
          width: 10 + i * 8, height: 20 + i * 16,
          border: `1px solid ${C.emerald}`,
          borderLeft: "none", borderRadius: "0 20px 20px 0",
          opacity: WAVES[i] * 0.7,
          transition: "opacity .3s",
        }}/>
      ))}
      {/* Phone frame */}
      <div style={{
        background: "linear-gradient(145deg, #111827, #0D1117)",
        border: `1.5px solid rgba(56,189,248,0.2)`,
        borderRadius: 20, padding: 8, width: 110,
        boxShadow: "0 0 40px rgba(56,189,248,0.1), 0 20px 40px rgba(0,0,0,.5)",
      }}>
        {/* notch */}
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 6 }}>
          <div style={{ width: 30, height: 4, background: "#1C2333", borderRadius: 4 }}/>
        </div>
        {/* screen */}
        <div style={{
          background: "linear-gradient(160deg, #050A14, #070D1C)",
          borderRadius: 12, padding: "12px 8px",
          border: "0.5px solid rgba(255,255,255,0.06)",
          textAlign: "center",
        }}>
          <div style={{ fontSize: 28, marginBottom: 4 }}>{gesture}</div>
          <div style={{
            fontSize: 13, fontWeight: 700, letterSpacing: "0.12em",
            color: C.cyan,
            textShadow: `0 0 12px ${C.cyan}`,
          }}>{label}</div>
          {/* waveform bars */}
          <div style={{ display: "flex", justifyContent: "center", gap: 3, marginTop: 8 }}>
            {[0.4,0.7,1,0.7,0.4,0.6,0.9,0.5,0.8,0.3].map((h, i) => (
              <div key={i} style={{
                width: 3, height: `${h * 18}px`,
                background: `linear-gradient(to top, ${C.cyan}, ${C.teal})`,
                borderRadius: 2, opacity: 0.7,
                animation: `breathe ${1 + i * 0.15}s ${i * 0.1}s ease-in-out infinite`,
              }}/>
            ))}
          </div>
          {/* BT indicator */}
          <div style={{ marginTop: 8, display: "flex", alignItems: "center", justifyContent: "center", gap: 4 }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: C.emerald,
              boxShadow: `0 0 6px ${C.emerald}`, animation: "blink-led 1.8s ease-in-out infinite" }}/>
            <span style={{ fontSize: 9, color: C.emerald, fontFamily: "monospace" }}>BT CONNECTED</span>
          </div>
          {/* 🔊 speaker */}
          <div style={{ marginTop: 6, fontSize: 14, opacity: 0.7 }}>🔊</div>
          <div style={{ fontSize: 8, color: C.muted, marginTop: 2, fontFamily: "monospace" }}>TTS ACTIVE</div>
        </div>
        {/* home bar */}
        <div style={{ display: "flex", justifyContent: "center", marginTop: 6 }}>
          <div style={{ width: 24, height: 3, background: "rgba(255,255,255,0.1)", borderRadius: 3 }}/>
        </div>
      </div>
    </div>
  );
}

// ─── Flow step cards ──────────────────────────────────────────────────────────
const FLOW_STEPS = [
  { icon: "🧤", label: "Gesture",            sub: "Finger bends detected",       color: C.cyan    },
  { icon: "📡", label: "Sensor Detection",   sub: "Flex resistance measured",    color: C.blue    },
  { icon: "⚡", label: "Arduino Processing", sub: "Pattern matched at threshold", color: C.teal   },
  { icon: "📶", label: "BT Transmission",    sub: "HC-05 sends via BLE",         color: C.emerald },
  { icon: "🔊", label: "Voice Output",       sub: "TTS plays on device",         color: C.cyan    },
];

function FlowCard({ step, active, idx }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 0, flex: 1 }}>
      <div
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          background: active || hovered
            ? `linear-gradient(135deg, rgba(56,189,248,0.12), rgba(45,212,191,0.08))`
            : C.bgCard,
          border: `1px solid ${active ? step.color : "rgba(255,255,255,0.07)"}`,
          borderRadius: 14, padding: "12px 10px",
          textAlign: "center", cursor: "default", width: "100%",
          transition: "all .3s",
          boxShadow: active ? `0 0 20px rgba(56,189,248,0.15)` : "none",
          animation: active ? "card-glow 2s ease-in-out infinite" : "none",
        }}>
        <div style={{ fontSize: 20, marginBottom: 5 }}>{step.icon}</div>
        <div style={{ fontSize: 10.5, fontWeight: 700, color: active ? step.color : C.white,
          letterSpacing: "0.05em", marginBottom: 3 }}>{step.label}</div>
        <div style={{ fontSize: 9, color: C.muted, lineHeight: 1.4 }}>{step.sub}</div>
        {/* pulse ring when active */}
        {active && (
          <div style={{ width: 6, height: 6, borderRadius: "50%",
            background: step.color, margin: "6px auto 0",
            animation: "blink-led 1s ease-in-out infinite" }}/>
        )}
      </div>
      {/* connector arrow */}
      {idx < FLOW_STEPS.length - 1 && (
        <div style={{ fontSize: 14, color: active ? step.color : "rgba(255,255,255,0.15)",
          lineHeight: 1, margin: "0 0 0 0", transition: "color .3s" }}>↓</div>
      )}
    </div>
  );
}

// ─── Gesture pattern example row ─────────────────────────────────────────────
const GESTURES = [
  { id: "HELLO",    ic: "👋", p: [0,0,0,0,0], label: "HELLO",    color: "#34D399" },
  { id: "WATER",    ic: "💧", p: [1,0,0,1,1], label: "WATER",    color: "#38BDF8" },
  { id: "FOOD",     ic: "🍽️", p: [0,1,1,1,0], label: "FOOD",     color: "#60A5FA" },
  { id: "MEDICINE", ic: "💊", p: [0,0,1,1,1], label: "MEDICINE", color: "#A78BFA" },
  { id: "PAIN",     ic: "🚨", p: [1,1,1,1,1], label: "PAIN/SOS", color: "#F87171" },
];

// ─── Floating particle ────────────────────────────────────────────────────────
function Particle({ style }) {
  return (
    <div style={{
      position: "absolute", width: 3, height: 3, borderRadius: "50%",
      background: C.cyan, opacity: 0,
      animation: `particle 2.5s ease-out infinite`,
      ...style,
    }}/>
  );
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function SmartGloveHero() {
  const [selGesture, setSelGesture] = useState(0);
  const [activeFlow, setActiveFlow] = useState(-1);
  const [running, setRunning] = useState(false);
  const [particles, setParticles] = useState([]);

  const g = GESTURES[selGesture];

  // auto-cycle gestures
  useInterval(() => {
    if (!running) setSelGesture(g => (g + 1) % GESTURES.length);
  }, 3000);

  function triggerDemo() {
    if (running) return;
    setRunning(true);
    setActiveFlow(-1);
    let step = -1;
    const t = setInterval(() => {
      step++;
      setActiveFlow(step);
      if (step >= FLOW_STEPS.length - 1) {
        clearInterval(t);
        setTimeout(() => { setRunning(false); setActiveFlow(-1); }, 1400);
      }
    }, 620);
    // spawn particles
    const pts = Array.from({ length: 8 }, (_, i) => ({
      id: Date.now() + i,
      left: `${30 + Math.random() * 40}%`,
      top: `${40 + Math.random() * 20}%`,
      delay: `${i * 0.18}s`,
      "--px": `${(Math.random() - 0.5) * 30}px`,
    }));
    setParticles(pts);
    setTimeout(() => setParticles([]), 2800);
  }

  return (
    <div style={{
      background: C.bg, minHeight: "100vh",
      fontFamily: "'Inter', system-ui, sans-serif", color: C.white,
      padding: "0 0 60px",
      position: "relative", overflow: "hidden",
    }}>
      <style>{KEYFRAMES}</style>

      {/* ── ambient orb glow ── */}
      <div style={{
        position: "absolute", top: -120, left: "50%", transform: "translateX(-50%)",
        width: 600, height: 400, borderRadius: "50%",
        background: "radial-gradient(ellipse, rgba(56,189,248,0.07) 0%, transparent 70%)",
        pointerEvents: "none",
      }}/>
      <div style={{
        position: "absolute", bottom: -80, right: "10%",
        width: 300, height: 300, borderRadius: "50%",
        background: "radial-gradient(ellipse, rgba(45,212,191,0.06) 0%, transparent 70%)",
        pointerEvents: "none",
      }}/>

      {/* ── floating particles on demo ── */}
      {particles.map(p => (
        <Particle key={p.id} style={{ left: p.left, top: p.top, animationDelay: p.delay, "--px": p["--px"] }}/>
      ))}

      {/* ── NAV ── */}
      <nav style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "20px 40px", borderBottom: `1px solid ${C.border}`,
        backdropFilter: "blur(10px)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 8,
            background: `linear-gradient(135deg, ${C.cyan}, ${C.teal})`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 14,
          }}>🧤</div>
          <span style={{ fontWeight: 700, fontSize: 15, letterSpacing: "-0.01em" }}>SmartGlove</span>
          <span style={{ fontSize: 10, background: "rgba(56,189,248,0.12)", color: C.cyan,
            padding: "2px 8px", borderRadius: 20, border: `1px solid rgba(56,189,248,0.25)`,
            fontWeight: 600, letterSpacing: "0.05em" }}>BETA</span>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: C.emerald,
            animation: "blink-led 2s ease-in-out infinite" }}/>
          <span style={{ fontSize: 11, color: C.emerald, fontWeight: 600 }}>LIVE DEMO</span>
        </div>
      </nav>

      {/* ── HERO ── */}
      <div style={{
        display: "flex", flexDirection: "column", alignItems: "center",
        textAlign: "center", padding: "48px 24px 32px",
      }}>
        <div style={{
          fontSize: 11, fontWeight: 700, letterSpacing: "0.18em",
          color: C.cyan, marginBottom: 14, textTransform: "uppercase",
          animation: "fade-up .6s ease both",
        }}>Medical IoT · VTU Final Year Project</div>

        <h1 style={{
          fontSize: "clamp(26px, 5vw, 46px)", fontWeight: 800,
          lineHeight: 1.1, letterSpacing: "-0.03em", marginBottom: 16,
          background: `linear-gradient(135deg, ${C.white} 30%, ${C.cyan})`,
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          animation: "fade-up .6s .1s ease both", opacity: 0,
          animationFillMode: "forwards",
        }}>
          AI-Powered Smart Glove<br/>for Patient Assistance
        </h1>

        <p style={{
          fontSize: 14, color: C.muted, maxWidth: 480, lineHeight: 1.7,
          marginBottom: 28, animation: "fade-up .6s .2s ease both", opacity: 0,
          animationFillMode: "forwards",
        }}>
          Flex sensors detect hand gestures in real-time. Arduino Nano processes the signal
          and HC-05 sends it wirelessly — allowing patients to communicate without speech.
        </p>

        {/* CTA */}
        <button onClick={triggerDemo} style={{
          background: `linear-gradient(135deg, ${C.cyanDim}, ${C.teal})`,
          color: "#000", fontWeight: 700, fontSize: 13, border: "none",
          padding: "11px 28px", borderRadius: 100, cursor: "pointer",
          fontFamily: "inherit", letterSpacing: "0.03em",
          boxShadow: `0 0 24px rgba(56,189,248,0.35)`,
          animation: running ? "breathe .8s ease-in-out infinite" : "none",
          transition: "transform .2s",
          opacity: running ? 0.7 : 1,
        }}>
          {running ? "▶ Running..." : "▶ Run Full Demo"}
        </button>
      </div>

      {/* ── MAIN ILLUSTRATION ROW ── */}
      <div style={{
        display: "flex", justifyContent: "center", alignItems: "flex-start",
        gap: 32, padding: "0 24px", flexWrap: "wrap",
        animation: "fade-up .7s .3s ease both", opacity: 0,
        animationFillMode: "forwards",
      }}>

        {/* FLOW CARDS column */}
        <div style={{
          display: "flex", flexDirection: "column", gap: 0,
          width: 140, flexShrink: 0,
        }}>
          <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.12em",
            color: C.muted, marginBottom: 10, textTransform: "uppercase" }}>Signal Flow</div>
          {FLOW_STEPS.map((step, i) => (
            <FlowCard key={i} step={step} active={activeFlow >= i} idx={i} />
          ))}
        </div>

        {/* GLOVE + gesture picker */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          {/* Glove */}
          <div style={{
            background: `radial-gradient(ellipse at 50% 40%, rgba(56,189,248,0.06) 0%, transparent 70%)`,
            borderRadius: 24, padding: "20px 16px",
            border: `1px solid ${C.border}`,
            animation: "float-y 4s ease-in-out infinite",
            position: "relative",
          }}>
            {/* scanning line effect */}
            <div style={{
              position: "absolute", left: 0, right: 0, height: 1,
              background: `linear-gradient(90deg, transparent, ${C.cyan}, transparent)`,
              opacity: 0.3, animation: "scan-line 3s linear infinite",
            }}/>
            <GloveSVG pattern={g.p} />
          </div>

          {/* Pattern + label */}
          <div style={{ textAlign: "center" }}>
            <div style={{
              fontFamily: "monospace", fontSize: 13, color: C.cyan,
              background: "rgba(56,189,248,0.08)", padding: "6px 16px",
              borderRadius: 8, border: "1px solid rgba(56,189,248,0.2)",
              marginBottom: 8, letterSpacing: "0.05em",
            }}>[{g.p.join(", ")}]</div>
            <div style={{ fontSize: 22, marginBottom: 4 }}>{g.ic}</div>
            <div style={{
              fontSize: 15, fontWeight: 800, letterSpacing: "0.12em",
              color: g.color, textShadow: `0 0 16px ${g.color}`,
            }}>{g.label}</div>
          </div>

          {/* Gesture chips */}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
            {GESTURES.map((gg, i) => (
              <button key={gg.id} onClick={() => { setSelGesture(i); }}
                style={{
                  padding: "5px 10px", borderRadius: 20, border: `1px solid`,
                  borderColor: selGesture === i ? gg.color : "rgba(255,255,255,0.1)",
                  background: selGesture === i ? `${gg.color}18` : "transparent",
                  color: selGesture === i ? gg.color : C.muted,
                  fontSize: 11, fontWeight: 600, cursor: "pointer",
                  fontFamily: "inherit", transition: "all .2s",
                  letterSpacing: "0.04em",
                }}>
                {gg.ic} {gg.label}
              </button>
            ))}
          </div>
        </div>

        {/* PHONE + labels column */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
          <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.12em",
            color: C.muted, textTransform: "uppercase" }}>Device Output</div>
          <PhoneMockup gesture={g.ic} label={g.label} />

          {/* Component labels */}
          <div style={{ display: "flex", flexDirection: "column", gap: 8, width: 140 }}>
            {[
              { dot: C.cyan,    title: "Flex Sensors",    sub: "Detect finger bending" },
              { dot: C.blue,    title: "Arduino Nano",    sub: "Processes sensor data" },
              { dot: C.emerald, title: "HC-05 Bluetooth", sub: "Wireless transmission" },
            ].map((item, i) => (
              <div key={i} style={{
                display: "flex", alignItems: "flex-start", gap: 8,
                background: C.bgCard, borderRadius: 10,
                border: `1px solid ${C.border}`, padding: "8px 10px",
              }}>
                <div style={{
                  width: 6, height: 6, borderRadius: "50%",
                  background: item.dot, flexShrink: 0, marginTop: 4,
                  boxShadow: `0 0 6px ${item.dot}`,
                  animation: "blink-led 2s ease-in-out infinite",
                }}/>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: item.dot, letterSpacing: "0.04em" }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: 9, color: C.muted }}>{item.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── SENSOR VALUES TABLE ── */}
      <div style={{
        maxWidth: 580, margin: "40px auto 0",
        background: C.bgCard, border: `1px solid ${C.border}`,
        borderRadius: 16, padding: "20px 24px",
        animation: "fade-up .6s .5s ease both", opacity: 0,
        animationFillMode: "forwards",
      }}>
        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.12em",
          color: C.muted, marginBottom: 14, textTransform: "uppercase" }}>
          Live Sensor Readings — A0 → A4
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          {["Thumb","Index","Middle","Ring","Pinky"].map((name, i) => {
            const bent = g.p[i] === 1;
            const val = bent ? Math.floor(280 + Math.random() * 120) : Math.floor(700 + Math.random() * 200);
            return (
              <div key={name} style={{ flex: 1, textAlign: "center" }}>
                <div style={{
                  fontSize: 9, color: C.muted, marginBottom: 6, letterSpacing: "0.05em"
                }}>{name}</div>
                {/* vertical bar */}
                <div style={{
                  height: 60, background: "rgba(255,255,255,0.04)",
                  borderRadius: 4, position: "relative", overflow: "hidden", margin: "0 auto", width: "60%",
                }}>
                  <div style={{
                    position: "absolute", bottom: 0, left: 0, right: 0,
                    height: `${bent ? 30 : 85}%`,
                    background: bent
                      ? `linear-gradient(to top, ${C.cyan}, ${C.teal})`
                      : `linear-gradient(to top, rgba(56,189,248,0.2), rgba(56,189,248,0.05))`,
                    borderRadius: 4, transition: "height .55s cubic-bezier(.4,0,.2,1)",
                  }}/>
                </div>
                <div style={{
                  fontSize: 10, fontFamily: "monospace", marginTop: 5,
                  color: bent ? C.cyan : C.muted, fontWeight: bent ? 700 : 400,
                }}>{bent ? "~300" : "~820"}</div>
                <div style={{
                  fontSize: 8, marginTop: 2,
                  color: bent ? C.teal : "rgba(255,255,255,0.2)",
                  fontWeight: 600,
                }}>{bent ? "BENT" : "OPEN"}</div>
              </div>
            );
          })}
        </div>
        <div style={{
          marginTop: 14, paddingTop: 12, borderTop: `1px solid ${C.border}`,
          display: "flex", justifyContent: "space-between", alignItems: "center",
        }}>
          <div style={{ fontFamily: "monospace", fontSize: 11, color: C.cyan }}>
            [{g.p.join(", ")}] → matched: <span style={{ fontWeight: 700 }}>{g.label}</span>
          </div>
          <div style={{ fontSize: 10, color: C.muted }}>threshold: 600</div>
        </div>
      </div>

      {/* ── FOOTER TAG ── */}
      <div style={{
        textAlign: "center", marginTop: 40, fontSize: 10,
        color: "rgba(255,255,255,0.2)", letterSpacing: "0.08em",
      }}>
        JNNCE · SHIVAMOGGA · VTU AFFILIATED · 2025–26
      </div>
    </div>
  );
}
