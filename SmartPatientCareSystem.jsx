import { useState, useEffect, useRef, useCallback } from "react";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONSTANTS & DATA
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const PATIENT = {
  name: "Ravi Kumar", age: 46, bed: "5", ward: "3",
  doctor: "Dr. Suresh M.", specialty: "Cardiology",
  guardianPhone: "9876543210",
  vitals: { bp: "148/92", sugar: 210, pulse: 78, temp: 98.6 },
  medicines: [
    { name: "Paracetamol 500mg", times: ["8:00 AM", "2:00 PM", "9:00 PM"], taken: [true, false, false] },
    { name: "Amoxicillin 250mg", times: ["8:30 AM", "2:30 PM", "9:30 PM"], taken: [true, false, false] },
  ],
  appointment: { doctor: "Dr. Suresh M.", hospital: "City Hospital OPD", date: "28 June 2026", time: "10:30 AM", days: 4 },
};

const HOSPITALS = [
  { name: "Columbia Asia Hospital", dist: "0.8 km", spec: "Multi-specialty", open: true, phone: "919876500001" },
  { name: "JSS Hospital Mysuru", dist: "1.2 km", spec: "Govt · Cardiology", open: true, phone: "919876500002" },
  { name: "Narayana Multispecialty", dist: "2.1 km", spec: "Private · 24hr", open: true, phone: "919876500003" },
  { name: "KR Hospital Mysuru", dist: "3.5 km", spec: "Govt · General", open: true, phone: "919876500004" },
];

const GESTURES = [
  { id: "HELLO", label: "Hello", emoji: "👋", fingers: "0,0,0,0,0", priority: "info", routes: ["guardian"] },
  { id: "WATER", label: "Water", emoji: "💧", fingers: "1,0,0,1,1", priority: "normal", routes: ["nurse", "guardian"] },
  { id: "FOOD", label: "Food", emoji: "🍽️", fingers: "0,1,1,1,0", priority: "normal", routes: ["nurse", "guardian"] },
  { id: "MEDICINE", label: "Medicine", emoji: "💊", fingers: "0,0,1,1,1", priority: "medium", routes: ["nurse", "guardian"] },
  { id: "I AM FINE", label: "I Am Fine", emoji: "👍", fingers: "0,1,1,0,0", priority: "info", routes: ["guardian"] },
  { id: "WASHROOM", label: "Washroom", emoji: "🚽", fingers: "1,0,1,1,1", priority: "normal", routes: ["sanitation", "guardian"] },
  { id: "CLEAN BED", label: "Clean Bed", emoji: "🧹", fingers: "0,1,0,1,1", priority: "normal", routes: ["sanitation", "guardian"] },
  { id: "PAIN", label: "Pain / SOS", emoji: "🚨", fingers: "1,1,1,1,1", priority: "urgent", routes: ["nurse", "doctor", "guardian"] },
];

const PLATFORMS = [
  { id: "blinkit", name: "Blinkit", emoji: "⚡", color: "#E8A800", bg: "#FFF8E1", time: "10 min", discount: "18%", price: 0.82 },
  { id: "zepto", name: "Zepto", emoji: "🟣", color: "#8B2FC9", bg: "#F3E8FF", time: "10 min", discount: "27%", price: 0.73 },
  { id: "swiggy", name: "Swiggy Instamart", emoji: "🟠", color: "#FC8019", bg: "#FFF0E6", time: "15 min", discount: "9%", price: 0.91 },
  { id: "1mg", name: "1mg", emoji: "🔴", color: "#E74040", bg: "#FFEBEB", time: "2 hrs", discount: "32%", price: 0.68 },
  { id: "netmeds", name: "Netmeds", emoji: "🟢", color: "#1B8A5A", bg: "#E6F5EE", time: "Next day", discount: "36%", price: 0.64 },
];

const QUICK_WORDS = ["I", "need", "want", "help", "water", "food", "please", "thank you", "yes", "no", "hello", "stop", "pain", "doctor"];
const AI_QUICK = ["Is BP improving?", "Is sugar level ok?", "Should I be worried?", "What should patient eat?"];
const VITALS_HISTORY = [
  { time: "8:00 AM", bp: "148/92", sugar: 126, pulse: 80, temp: 98.4 },
  { time: "11:00 AM", bp: "145/90", sugar: 180, pulse: 78, temp: 98.5 },
  { time: "2:00 PM", bp: "142/88", sugar: 210, pulse: 78, temp: 98.6 },
];
const INIT_HISTORY = [
  { gesture: "HELLO", emoji: "👋", time: "9:00 AM", priority: "info" },
  { gesture: "WATER", emoji: "💧", time: "9:45 AM", priority: "normal" },
  { gesture: "I AM FINE", emoji: "👍", time: "11:00 AM", priority: "info" },
  { gesture: "MEDICINE", emoji: "💊", time: "2:00 PM", priority: "medium" },
];

// BLE UUIDs for HM-10 / HC-05 BLE
const BLE_SERVICE = "0000ffe0-0000-1000-8000-00805f9b34fb";
const BLE_CHAR = "0000ffe1-0000-1000-8000-00805f9b34fb";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// STYLES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const C = {
  urgent: { bg: "#FCEBEB", border: "#E24B4A", text: "#791F1F", badge: "#E24B4A" },
  medium: { bg: "#FAEEDA", border: "#EF9F27", text: "#633806", badge: "#EF9F27" },
  normal: { bg: "#E6F1FB", border: "#378ADD", text: "#0C447C", badge: "#378ADD" },
  info: { bg: "#EAF3DE", border: "#639922", text: "#27500A", badge: "#639922" },
};
const getPriorityColor = (p) => C[p] || C.normal;

function card(extra = {}) {
  return { background: "#fff", borderRadius: 12, border: "1px solid #E8E8E8", padding: "1rem 1.25rem", marginBottom: 12, boxShadow: "0 1px 4px rgba(0,0,0,0.06)", ...extra };
}
function btn(color = "#3C3489", bg = "#EEEDFE", extra = {}) {
  return { padding: "8px 16px", borderRadius: 8, border: `1px solid ${color}40`, background: bg, color, fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "inherit", ...extra };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// UTILITIES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function speak(text, voice = null, rate = 1) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = rate;
  if (voice) u.voice = voice;
  window.speechSynthesis.speak(u);
}
function playBeep(freq = 880, duration = 300, vol = 0.3) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value = freq; gain.gain.value = vol;
    osc.start(); osc.stop(ctx.currentTime + duration / 1000);
  } catch (e) { }
}
function now() { return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }
function timeAgo(ts) {
  const d = Math.floor((Date.now() - ts) / 1000);
  if (d < 60) return `${d}s ago`;
  if (d < 3600) return `${Math.floor(d / 60)}m ago`;
  return `${Math.floor(d / 3600)}h ago`;
}
function waLink(phone, msg) { return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`; }

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BLUETOOTH CONNECT PANEL
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function BluetoothPanel({ btStatus, btDevice, btLog, sensorVals, lastBtGesture, onConnect, onDisconnect, dark }) {
  const statusColors = { idle: "#64748B", scanning: "#F59E0B", connected: "#10B981", error: "#EF4444" };
  const statusBg = { idle: "#F8F9FA", scanning: "#FFFBEB", connected: "#ECFDF5", error: "#FEF2F2" };
  const statusLabels = { idle: "Not Connected", scanning: "Scanning for glove...", connected: "Glove Connected ✓", error: "Connection Failed" };
  const sc = statusColors[btStatus];

  return (
    <div style={{ background: dark ? "#1E1B4B" : "linear-gradient(135deg,#0F172A,#1E1B4B)", borderRadius: 16, padding: "1.25rem", marginBottom: 14 }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: "#E2E8F0" }}>🧤 Smart Glove Connection</div>
          <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 2 }}>Web Bluetooth — no app needed</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, background: "rgba(255,255,255,0.1)", borderRadius: 20, padding: "4px 12px" }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: sc, boxShadow: btStatus === "connected" ? `0 0 8px ${sc}` : undefined }} />
          <span style={{ fontSize: 11, color: "#E2E8F0", fontWeight: 600 }}>{statusLabels[btStatus]}</span>
        </div>
      </div>

      {/* Connect Button */}
      {btStatus === "idle" || btStatus === "error" ? (
        <button onClick={onConnect} style={{ width: "100%", padding: "14px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#6366F1,#8B5CF6)", color: "#fff", fontWeight: 700, fontSize: 15, cursor: "pointer", fontFamily: "inherit", boxShadow: "0 4px 20px rgba(99,102,241,0.4)", marginBottom: 10 }}>
          🔵 Connect Smart Glove
        </button>
      ) : btStatus === "scanning" ? (
        <button disabled style={{ width: "100%", padding: "14px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#F59E0B,#EF4444)", color: "#fff", fontWeight: 700, fontSize: 15, fontFamily: "inherit", marginBottom: 10, opacity: 0.9 }}>
          🔄 Scanning for HC-05... Please wait
        </button>
      ) : (
        <button onClick={onDisconnect} style={{ width: "100%", padding: "14px", borderRadius: 12, border: "none", background: "linear-gradient(135deg,#10B981,#059669)", color: "#fff", fontWeight: 700, fontSize: 15, cursor: "pointer", fontFamily: "inherit", boxShadow: "0 4px 20px rgba(16,185,129,0.4)", marginBottom: 10 }}>
          ✅ {btDevice?.name || "HC-05"} Connected — Tap to Disconnect
        </button>
      )}

      {/* Sensor Bars */}
      {btStatus === "connected" && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 11, color: "#94A3B8", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>Live Flex Sensor Values</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 8 }}>
            {["Thumb", "Index", "Middle", "Ring", "Pinky"].map((label, i) => {
              const colors = ["#6366F1", "#8B5CF6", "#EC4899", "#F59E0B", "#10B981"];
              const pct = Math.min(100, Math.round((sensorVals[i] / 1023) * 100));
              return (
                <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                  <div style={{ width: "100%", height: 56, background: "rgba(255,255,255,0.1)", borderRadius: 6, display: "flex", alignItems: "flex-end", overflow: "hidden" }}>
                    <div style={{ width: "100%", height: `${pct}%`, background: colors[i], borderRadius: 6, transition: "height 0.4s" }} />
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: colors[i] }}>{sensorVals[i]}</div>
                  <div style={{ fontSize: 9, color: "#94A3B8" }}>{label}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Last Gesture Received */}
      {lastBtGesture && (
        <div style={{ background: "rgba(255,255,255,0.08)", borderRadius: 10, padding: "10px 14px", marginBottom: 10, display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 24 }}>{GESTURES.find(g => g.id === lastBtGesture)?.emoji || "🤚"}</span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: "#E2E8F0" }}>Last: {lastBtGesture}</div>
            <div style={{ fontSize: 11, color: "#94A3B8" }}>Received via Bluetooth · {now()}</div>
          </div>
        </div>
      )}

      {/* Connection Log */}
      <div>
        <div style={{ fontSize: 11, color: "#64748B", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Connection Log</div>
        <div style={{ background: "rgba(0,0,0,0.4)", borderRadius: 8, padding: "8px 12px", maxHeight: 100, overflowY: "auto" }}>
          {btLog.length === 0
            ? <div style={{ fontSize: 11, color: "#475569" }}>No activity yet...</div>
            : btLog.map((l, i) => (
              <div key={i} style={{ fontSize: 11, color: l.type === "success" ? "#34D399" : l.type === "error" ? "#F87171" : l.type === "gesture" ? "#818CF8" : "#94A3B8", padding: "2px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                [{l.time}] {l.msg}
              </div>
            ))
          }
        </div>
      </div>

      {/* Help text */}
      <div style={{ marginTop: 10, fontSize: 11, color: "#475569", textAlign: "center" }}>
        ⚠️ Use <b style={{ color: "#94A3B8" }}>Chrome</b> or <b style={{ color: "#94A3B8" }}>Android Chrome</b> for Web Bluetooth support
      </div>
    </div>
  );
}

// ── Interactive 3D Glove Flex Simulator Component ──
function GloveSimulator({ activeGesture, onFireGesture }) {
  const [fingerBends, setFingerBends] = useState([0, 0, 0, 0, 0]);
  const [activeId, setActiveId] = useState("HELLO");
  const [transmitting, setTransmitting] = useState(false);
  const [manualMode, setManualMode] = useState(false);

  useEffect(() => {
    if (!manualMode && activeGesture) {
      const pat = activeGesture.fingers.split(',').map(Number);
      setFingerBends(pat);
      setActiveId(activeGesture.id);
      setTransmitting(true);
      const t = setTimeout(() => setTransmitting(false), 1200);
      return () => clearTimeout(t);
    }
  }, [activeGesture, manualMode]);

  const triggerPreset = (g) => {
    setManualMode(false);
    const pat = g.fingers.split(',').map(Number);
    setFingerBends(pat);
    setActiveId(g.id);
    setTransmitting(true);
    setTimeout(() => setTransmitting(false), 1200);
    if (onFireGesture) onFireGesture(g);
  };

  const setBend = (idx, val) => {
    setManualMode(true);
    const next = [...fingerBends];
    next[idx] = parseFloat(val);
    setFingerBends(next);
    const patStr = next.map(v => (v > 0.5 ? 1 : 0)).join(',');
    const found = GESTURES.find(g => g.fingers === patStr);
    setActiveId(found ? found.id : "CUSTOM");
  };

  const fingerNames = ["Thumb", "Index", "Middle", "Ring", "Pinky"];
  const activeObj = GESTURES.find(g => g.id === activeId);

  return (
    <div style={{ background: "linear-gradient(135deg, #1E1B4B 0%, #2E1065 50%, #312E81 100%)", borderRadius: 16, padding: "18px 20px", color: "#fff", boxShadow: "0 12px 30px rgba(0,0,0,0.25)", border: "1px solid rgba(255,255,255,0.12)", marginBottom: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, borderBottom: "1px solid rgba(255,255,255,0.15)", paddingBottom: 10 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 24, display: "inline-block", transform: transmitting ? "scale(1.25)" : "scale(1)", transition: "transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)" }}>🧤</span>
            <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: "0.03em" }}>3D Smart Glove Flex Simulator</span>
          </div>
          <div style={{ fontSize: 11, color: "#C7D2FE", marginTop: 2 }}>Interactive 5-finger flex sensor animation & signal transmitter</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, background: transmitting ? "rgba(16, 185, 129, 0.25)" : "rgba(255,255,255,0.08)", padding: "4px 12px", borderRadius: 20, border: `1px solid ${transmitting ? "#10B981" : "rgba(255,255,255,0.2)"}` }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: transmitting ? "#10B981" : "#818CF8", boxShadow: transmitting ? "0 0 10px #10B981" : "none" }}></span>
          <span style={{ fontSize: 10, fontWeight: 700, color: transmitting ? "#6EE7B7" : "#A5B4FC" }}>{transmitting ? "TRANSMITTING..." : "FLEX SENSORS READY"}</span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 16, alignItems: "center" }}>
        <div style={{ background: "rgba(15, 23, 42, 0.75)", borderRadius: 14, border: "1px solid rgba(255,255,255,0.1)", padding: 12, display: "flex", flexDirection: "column", alignItems: "center", position: "relative", minHeight: 250 }}>
          <svg viewBox="0 0 300 290" style={{ width: "100%", maxHeight: 230, filter: "drop-shadow(0 6px 16px rgba(0,0,0,0.4))" }}>
            <defs>
              <linearGradient id="gloveBg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4338CA" />
                <stop offset="100%" stopColor="#1E1B4B" />
              </linearGradient>
              <linearGradient id="flexGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#EF4444" />
              </linearGradient>
            </defs>

            <rect x="90" y="235" width="120" height="50" rx="8" fill="#1E1B4B" stroke="#6366F1" strokeWidth="2" />
            <rect x="110" y="240" width="80" height="40" rx="6" fill="#064E3B" stroke="#10B981" strokeWidth="2" />
            <text x="150" y="256" textAnchor="middle" fill="#A7F3D0" fontSize="9" fontWeight="800">ATmega328P</text>
            <text x="150" y="268" textAnchor="middle" fill="#6EE7B7" fontSize="8">HC-05 BLE</text>
            <circle cx="123" cy="256" r="3" fill={transmitting ? "#10B981" : "#EF4444"} />

            <path d="M 85 145 Q 70 205 90 235 L 210 235 Q 230 205 215 145 Z" fill="url(#gloveBg)" stroke="#818CF8" strokeWidth="2" />

            {/* Thumb */}
            <g transform={`translate(85, 175) rotate(${20 + fingerBends[0] * 45}, 0, 0)`} style={{ transition: "transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)" }}>
              <rect x="-24" y="-55" width="18" height="60" rx="9" fill="#312E81" stroke="#F59E0B" strokeWidth={2 + fingerBends[0] * 2} />
              <line x1="-15" y1="-50" x2="-15" y2="-5" stroke="#FBBF24" strokeWidth="3" strokeDasharray="3 2" />
              <circle cx="-15" cy="-28" r="4" fill={fingerBends[0] > 0.5 ? "#EF4444" : "#10B981"} />
            </g>

            {/* Index */}
            <g transform={`translate(108, 145) rotate(${-6 + fingerBends[1] * 65}, 0, 0)`} style={{ transition: "transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)" }}>
              <rect x="-10" y="-85" width="20" height="90" rx="10" fill="url(#gloveBg)" stroke="#818CF8" strokeWidth="2" />
              <rect x="-5" y="-75" width="10" height="70" rx="4" fill="url(#flexGold)" />
              <circle cx="0" cy="-40" r="4" fill={fingerBends[1] > 0.5 ? "#EF4444" : "#10B981"} />
            </g>

            {/* Middle */}
            <g transform={`translate(145, 140) rotate(${fingerBends[2] * 65}, 0, 0)`} style={{ transition: "transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)" }}>
              <rect x="-10" y="-95" width="20" height="100" rx="10" fill="url(#gloveBg)" stroke="#818CF8" strokeWidth="2" />
              <rect x="-5" y="-85" width="10" height="80" rx="4" fill="url(#flexGold)" />
              <circle cx="0" cy="-45" r="4" fill={fingerBends[2] > 0.5 ? "#EF4444" : "#10B981"} />
            </g>

            {/* Ring */}
            <g transform={`translate(182, 145) rotate(${6 + fingerBends[3] * 65}, 0, 0)`} style={{ transition: "transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)" }}>
              <rect x="-10" y="-85" width="20" height="90" rx="10" fill="url(#gloveBg)" stroke="#818CF8" strokeWidth="2" />
              <rect x="-5" y="-75" width="10" height="70" rx="4" fill="url(#flexGold)" />
              <circle cx="0" cy="-40" r="4" fill={fingerBends[3] > 0.5 ? "#EF4444" : "#10B981"} />
            </g>

            {/* Pinky */}
            <g transform={`translate(212, 160) rotate(${16 + fingerBends[4] * 60}, 0, 0)`} style={{ transition: "transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)" }}>
              <rect x="-9" y="-70" width="18" height="75" rx="9" fill="url(#gloveBg)" stroke="#818CF8" strokeWidth="2" />
              <rect x="-4" y="-60" width="8" height="55" rx="4" fill="url(#flexGold)" />
              <circle cx="0" cy="-30" r="3.5" fill={fingerBends[4] > 0.5 ? "#EF4444" : "#10B981"} />
            </g>

            <rect x="45" y="10" width="210" height="34" rx="17" fill="rgba(15, 23, 42, 0.9)" stroke="#818CF8" strokeWidth="1.5" />
            <text x="150" y="32" textAnchor="middle" fill="#F3F4F6" fontSize="13" fontWeight="800">
              {activeObj?.emoji || "🧤"} {activeObj?.label || "Custom Hand Flex"}
            </text>
          </svg>

          <div style={{ marginTop: 4, background: "rgba(99, 102, 241, 0.15)", border: "1px solid rgba(129, 140, 248, 0.4)", padding: "3px 12px", borderRadius: 20, fontSize: 11, fontFamily: "monospace", color: "#C7D2FE" }}>
            Pattern: [{fingerBends.map(v => (v > 0.5 ? 1 : 0)).join(',')}]
          </div>
        </div>

        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#E0E7FF", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>
            Flex Sensors (ADC Values)
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {fingerNames.map((name, i) => {
              const isBent = fingerBends[i] > 0.5;
              const ohm = Math.round(350 + fingerBends[i] * 500);
              return (
                <div key={name} style={{ background: "rgba(255,255,255,0.06)", borderRadius: 8, padding: "5px 10px", border: `1px solid ${isBent ? "rgba(239, 68, 68, 0.4)" : "rgba(255,255,255,0.1)"}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, marginBottom: 2 }}>
                    <span style={{ fontWeight: 700, color: "#C7D2FE" }}>{name}</span>
                    <span style={{ fontWeight: 800, color: isBent ? "#FCA5A5" : "#6EE7B7", fontFamily: "monospace" }}>
                      {ohm} Ω · {isBent ? "BENT" : "STRAIGHT"}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={fingerBends[i]}
                    onChange={e => setBend(i, e.target.value)}
                    style={{ width: "100%", accentColor: isBent ? "#EF4444" : "#10B981", cursor: "pointer", height: 4 }}
                  />
                </div>
              );
            })}
          </div>

          <div style={{ marginTop: 10 }}>
            <div style={{ fontSize: 11, color: "#A5B4FC", marginBottom: 6, fontWeight: 600 }}>Simulate Gesture Preset:</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
              {GESTURES.map(g => {
                const isSel = activeId === g.id;
                return (
                  <button
                    key={g.id}
                    onClick={() => triggerPreset(g)}
                    style={{
                      padding: "6px 4px",
                      borderRadius: 8,
                      border: `1px solid ${isSel ? "#818CF8" : "rgba(255,255,255,0.15)"}`,
                      background: isSel ? "#4F46E5" : "rgba(255,255,255,0.08)",
                      color: "#fff",
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: "pointer",
                      textAlign: "center",
                      transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
                      transform: isSel ? "scale(1.04)" : "scale(1)",
                    }}
                  >
                    <span style={{ fontSize: 14 }}>{g.emoji}</span>
                    <div style={{ fontSize: 9, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{g.label}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SMALL COMPONENTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function Badge({ label, color = "#3C3489", bg = "#EEEDFE", small }) {
  return (
    <span style={{ display: "inline-block", padding: small ? "1px 6px" : "3px 10px", borderRadius: 20, background: bg, color, fontWeight: 600, fontSize: small ? 10 : 11 }}>
      {label}
    </span>
  );
}
function SectionLabel({ children }) {
  return <div style={{ fontSize: 11, fontWeight: 700, color: "#888", textTransform: "uppercase", letterSpacing: "0.06em", margin: "1.25rem 0 0.6rem" }}>{children}</div>;
}
function AlertCard({ alert, onAttend, attendLabel = "Attend →" }) {
  const pc = getPriorityColor(alert.priority);
  return (
    <div style={{ ...card(), borderLeft: `4px solid ${pc.border}`, background: pc.bg, display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
      <div>
        <Badge label={alert.priority === "urgent" ? "🚨 URGENT" : alert.priority.toUpperCase()} color={pc.text} bg={`${pc.badge}22`} small />
        <div style={{ fontWeight: 700, fontSize: 15, color: "#1a1a1a", margin: "4px 0 2px" }}>{alert.emoji} {alert.gesture} — Bed {alert.bed}</div>
        <div style={{ fontSize: 12, color: "#666" }}>{alert.patient} · {timeAgo(alert.ts)}</div>
      </div>
      {onAttend && (
        <button style={btn("#3C3489", "#fff", { whiteSpace: "nowrap", flexShrink: 0 })} onClick={() => onAttend(alert.id)}>
          {attendLabel}
        </button>
      )}
    </div>
  );
}
function VitalCard({ label, value, unit, status, icon }) {
  const sc = status === "critical" ? C.urgent : status === "warning" ? C.medium : C.info;
  return (
    <div style={{ ...card({ marginBottom: 0 }), background: sc.bg, border: `1px solid ${sc.border}` }}>
      <div style={{ fontSize: 20, marginBottom: 4 }}>{icon}</div>
      <div style={{ fontSize: 11, fontWeight: 600, color: sc.text, marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color: sc.text, lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: 11, color: sc.text, marginTop: 2 }}>{unit}</div>
      <div style={{ height: 4, borderRadius: 2, background: "#fff3", marginTop: 8 }}>
        <div style={{ height: "100%", borderRadius: 2, background: sc.border, width: status === "critical" ? "85%" : status === "warning" ? "60%" : "35%" }} />
      </div>
      <Badge label={status === "critical" ? "🚨 High" : status === "warning" ? "⚠️ Elevated" : "✓ Normal"} color={sc.text} bg={`${sc.badge}22`} small />
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PATIENT DASHBOARD
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function PatientDash({ alerts, onGesture, dark, btStatus, btDevice, btLog, sensorVals, lastBtGesture, onConnect, onDisconnect }) {
  const [sentence, setSentence] = useState([]);
  const [manualInput, setManualInput] = useState("");
  const [voices, setVoices] = useState([]);
  const [selVoice, setSelVoice] = useState(null);
  const [rate, setRate] = useState(1);
  const [history, setHistory] = useState(INIT_HISTORY);
  const [autoDemo, setAutoDemo] = useState(false);
  const autoRef = useRef(null);

  useEffect(() => {
    const load = () => setVoices(window.speechSynthesis.getVoices());
    window.speechSynthesis.onvoiceschanged = load;
    load();
  }, []);

  const fireGesture = useCallback((g) => {
    onGesture(g);
    setSentence(s => [...s, { word: g.label, source: "glove" }]);
    setHistory(h => [{ gesture: g.id, emoji: g.emoji, time: now(), priority: g.priority }, ...h.slice(0, 19)]);
    speak(g.label, selVoice, rate);
    if (g.priority === "urgent") { playBeep(440, 500); setTimeout(() => playBeep(440, 500), 600); }
  }, [onGesture, selVoice, rate]);

  useEffect(() => {
    if (autoDemo) {
      autoRef.current = setInterval(() => {
        const g = GESTURES[Math.floor(Math.random() * GESTURES.length)];
        fireGesture(g);
      }, 8000);
    }
    return () => clearInterval(autoRef.current);
  }, [autoDemo, fireGesture]);

  // When real glove sends gesture update history
  useEffect(() => {
    if (lastBtGesture) {
      const g = GESTURES.find(x => x.id === lastBtGesture);
      if (g) {
        setHistory(h => [{ gesture: g.id, emoji: g.emoji, time: now(), priority: g.priority }, ...h.slice(0, 19)]);
      }
    }
  }, [lastBtGesture]);

  function addManual() {
    if (!manualInput.trim()) return;
    setSentence(s => [...s, { word: manualInput.trim(), source: "manual" }]);
    setManualInput("");
  }

  const lastGesture = history[0];

  return (
    <div>
      {/* BLUETOOTH PANEL */}
      <BluetoothPanel
        btStatus={btStatus} btDevice={btDevice} btLog={btLog}
        sensorVals={sensorVals} lastBtGesture={lastBtGesture}
        onConnect={onConnect} onDisconnect={onDisconnect} dark={dark}
      />
      <GloveSimulator activeGesture={GESTURES.find(g => g.id === lastBtGesture)} onFireGesture={fireGesture} />

      {/* Last Gesture */}
      <div style={{ ...card({ background: lastGesture ? getPriorityColor(lastGesture.priority).bg : "#F8F9FA", border: `2px solid ${lastGesture ? getPriorityColor(lastGesture.priority).border : "#E8E8E8"}` }), textAlign: "center", padding: "2rem" }}>
        <div style={{ fontSize: 48 }}>{lastGesture?.emoji || "🖐️"}</div>
        <div style={{ fontSize: 32, fontWeight: 800, color: "#1a1a1a", margin: "8px 0 4px" }}>{lastGesture?.gesture || "Waiting for gesture..."}</div>
        <div style={{ fontSize: 13, color: "#888" }}>{lastGesture?.time || "No gesture yet"}</div>
        {btStatus === "connected" && <Badge label="● Live from Glove" color="#10B981" bg="#ECFDF5" />}
        {btStatus !== "connected" && <Badge label="● Demo Mode" color="#378ADD" bg="#E6F1FB" />}
      </div>

      {/* Voice Settings */}
      <div style={card()}>
        <SectionLabel>🔊 Voice Settings</SectionLabel>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <select value={selVoice?.name || ""} onChange={e => setSelVoice(voices.find(v => v.name === e.target.value) || null)}
            style={{ flex: 1, padding: "7px 10px", borderRadius: 8, border: "1px solid #ddd", fontSize: 13, minWidth: 150 }}>
            <option value="">Default Voice</option>
            {voices.map(v => <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>)}
          </select>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
            <span>Speed:</span>
            <input type="range" min="0.5" max="1.5" step="0.1" value={rate} onChange={e => setRate(+e.target.value)} style={{ width: 80 }} />
            <span>{rate}x</span>
          </div>
        </div>
      </div>

      {/* Sentence Builder */}
      <div style={card()}>
        <SectionLabel>📝 Sentence Builder</SectionLabel>
        <div style={{ minHeight: 56, background: "#F8F9FA", borderRadius: 10, border: "1px solid #E8E8E8", padding: "10px 14px", display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", marginBottom: 10 }}>
          {sentence.length === 0
            ? <span style={{ color: "#aaa", fontSize: 14 }}>Your sentence appears here...</span>
            : sentence.map((w, i) => (
              <button key={i} onClick={() => setSentence(s => s.filter((_, j) => j !== i))}
                style={{ display: "inline-flex", alignItems: "center", gap: 5, background: w.source === "glove" ? "#E1F5EE" : "#EEEDFE", color: w.source === "glove" ? "#085041" : "#3C3489", border: "none", borderRadius: 8, padding: "4px 10px", fontWeight: 600, fontSize: 14, cursor: "pointer" }}>
                {w.word}
                <span style={{ fontSize: 10 }}>{w.source === "glove" ? "🧤" : "✏️"}</span>
                <span style={{ fontSize: 11, opacity: 0.6 }}>✕</span>
              </button>
            ))
          }
        </div>
        <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
          <input value={manualInput} onChange={e => setManualInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && addManual()}
            placeholder="Type a word and press Enter..."
            style={{ flex: 1, padding: "8px 12px", borderRadius: 8, border: "1px solid #ddd", fontSize: 14, fontFamily: "inherit" }} />
          <button style={btn()} onClick={addManual}>+ Add</button>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
          {QUICK_WORDS.map(w => (
            <button key={w} onClick={() => setSentence(s => [...s, { word: w, source: "manual" }])}
              style={{ padding: "5px 12px", borderRadius: 20, border: "1px solid #ddd", background: "#F8F9FA", fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>{w}</button>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button style={btn("#1A5C2A", "#E1F5EE")} onClick={() => speak(sentence.map(w => w.word).join(" "), selVoice, rate)}>🔊 Speak Sentence</button>
          <button style={btn()} onClick={() => setSentence(s => s.slice(0, -1))}>↩ Undo</button>
          <button style={btn("#A32D2D", "#FCEBEB")} onClick={() => setSentence([])}>✕ Clear</button>
          <button style={btn("#185FA5", "#E6F1FB")} onClick={() => navigator.clipboard?.writeText(sentence.map(w => w.word).join(" "))}>⎘ Copy</button>
        </div>
      </div>

      {/* Demo Buttons */}
      <div style={card()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <SectionLabel>🎮 Demo — Simulate Gesture</SectionLabel>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, cursor: "pointer" }}>
            <input type="checkbox" checked={autoDemo} onChange={e => setAutoDemo(e.target.checked)} />
            Auto Demo
          </label>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(130px,1fr))", gap: 8 }}>
          {GESTURES.map(g => {
            const pc = getPriorityColor(g.priority);
            return (
              <button key={g.id} onClick={() => fireGesture(g)}
                style={{ padding: "10px 8px", borderRadius: 10, border: `1px solid ${pc.border}`, background: pc.bg, color: pc.text, fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "inherit", textAlign: "center" }}>
                <div style={{ fontSize: 20 }}>{g.emoji}</div>
                <div>{g.label}</div>
                <div style={{ fontSize: 10, opacity: 0.7 }}>{g.fingers}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* History */}
      <div style={card()}>
        <SectionLabel>📋 Gesture History</SectionLabel>
        {history.map((h, i) => {
          const pc = getPriorityColor(h.priority);
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0", borderBottom: i < history.length - 1 ? "1px solid #F0F0F0" : "none" }}>
              <span style={{ fontSize: 18 }}>{h.emoji}</span>
              <span style={{ flex: 1, fontWeight: 600, fontSize: 13 }}>{h.gesture}</span>
              <Badge label={h.priority} color={pc.text} bg={pc.bg} small />
              <span style={{ fontSize: 11, color: "#888" }}>{h.time}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// NURSE DASHBOARD
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function NurseDash({ alerts, onAttend, btStatus, btLog, onConnect, onDisconnect, dark }) {
  const [vitals, setVitals] = useState({ sys: "", dia: "", sugar: "", pulse: "", temp: "" });
  const [vitalLog, setVitalLog] = useState(VITALS_HISTORY);
  const [attended, setAttended] = useState([]);
  const [soundOn, setSoundOn] = useState(true);
  const nurseAlerts = alerts.filter(a => a.routes.includes("nurse"));

  function saveVitals() {
    const { sys, dia, sugar, pulse, temp } = vitals;
    if (!sys) return;
    setVitalLog(l => [{ time: now(), bp: `${sys}/${dia}`, sugar: +sugar, pulse: +pulse, temp: +temp }, ...l]);
    setVitals({ sys: "", dia: "", sugar: "", pulse: "", temp: "" });
    if (+sys > 150 || +sugar > 200) { if (soundOn) playBeep(440, 400); }
  }

  function handleAttend(id) {
    const alert = nurseAlerts.find(a => a.id === id);
    if (alert) setAttended(a => [{ ...alert, attendedAt: now() }, ...a]);
    onAttend(id);
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ fontWeight: 700, fontSize: 16 }}>👩‍⚕️ Nurse Dashboard — Ward {PATIENT.ward}</div>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, cursor: "pointer" }}>
          <input type="checkbox" checked={soundOn} onChange={e => setSoundOn(e.target.checked)} />
          Sound
        </label>
      </div>

      {/* Mini BT Status for nurse */}
      <div onClick={btStatus === "connected" ? onDisconnect : onConnect}
        style={{ ...card({ background: btStatus === "connected" ? "#ECFDF5" : "#0F172A", border: `1px solid ${btStatus === "connected" ? "#10B981" : "#6366F1"}`, cursor: "pointer", marginBottom: 12 }), display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 36, height: 36, borderRadius: "50%", background: btStatus === "connected" ? "#10B981" : "#6366F1", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>🧤</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: btStatus === "connected" ? "#065F46" : "#E2E8F0" }}>
            {btStatus === "connected" ? "✅ Glove Connected" : "🔵 Connect Smart Glove"}
          </div>
          <div style={{ fontSize: 11, color: btStatus === "connected" ? "#059669" : "#94A3B8" }}>
            {btStatus === "connected" ? "Receiving live gestures" : "Tap to connect via Bluetooth"}
          </div>
        </div>
        {btStatus === "scanning" && <div style={{ fontSize: 12, color: "#F59E0B", fontWeight: 600 }}>Scanning...</div>}
      </div>

      <SectionLabel>🔔 Active Alerts ({nurseAlerts.length})</SectionLabel>
      {nurseAlerts.length === 0
        ? <div style={{ ...card({ background: "#F8F9FA" }), textAlign: "center", color: "#888", padding: "2rem" }}>✓ No pending alerts</div>
        : nurseAlerts.map(a => <AlertCard key={a.id} alert={a} onAttend={handleAttend} />)
      }

      <SectionLabel>🩺 Log Vitals</SectionLabel>
      <div style={card()}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
          {[["Systolic BP", "sys", "e.g. 120"], ["Diastolic BP", "dia", "e.g. 80"], ["Blood Sugar (mg/dL)", "sugar", "e.g. 140"], ["Pulse (bpm)", "pulse", "e.g. 75"], ["Temperature (°F)", "temp", "e.g. 98.6"]].map(([label, key, ph]) => (
            <div key={key}>
              <div style={{ fontSize: 11, color: "#666", marginBottom: 4 }}>{label}</div>
              <input type="number" placeholder={ph} value={vitals[key]}
                onChange={e => setVitals(v => ({ ...v, [key]: e.target.value }))}
                style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #ddd", fontSize: 14, fontFamily: "inherit", boxSizing: "border-box" }} />
            </div>
          ))}
        </div>
        <button style={btn()} onClick={saveVitals}>+ Save Reading</button>
      </div>

      <SectionLabel>📊 Vitals Log</SectionLabel>
      <div style={card()}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: "2px solid #F0F0F0" }}>
                {["Time", "BP", "Sugar", "Pulse", "Temp"].map(h => (
                  <th key={h} style={{ padding: "6px 10px", textAlign: "left", fontSize: 11, color: "#888", fontWeight: 600 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {vitalLog.map((v, i) => (
                <tr key={i} style={{ borderBottom: "1px solid #F8F8F8" }}>
                  <td style={{ padding: "7px 10px", color: "#888", fontSize: 12 }}>{v.time}</td>
                  <td style={{ padding: "7px 10px", fontWeight: 600, color: +v.bp?.split("/")[0] > 130 ? "#A32D2D" : "#27500A" }}>{v.bp}</td>
                  <td style={{ padding: "7px 10px", fontWeight: 600, color: v.sugar > 200 ? "#A32D2D" : v.sugar > 126 ? "#854F0B" : "#27500A" }}>{v.sugar}</td>
                  <td style={{ padding: "7px 10px" }}>{v.pulse}</td>
                  <td style={{ padding: "7px 10px" }}>{v.temp}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {attended.length > 0 && <>
        <SectionLabel>✅ Attended Today</SectionLabel>
        {attended.map((a, i) => (
          <div key={i} style={{ ...card({ background: "#EAF3DE", border: "1px solid #97C459" }), display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontWeight: 600, fontSize: 13 }}>{a.emoji} {a.gesture} — Bed {a.bed}</span>
            <span style={{ fontSize: 12, color: "#3B6D11" }}>Attended {a.attendedAt}</span>
          </div>
        ))}
      </>}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SANITATION DASHBOARD
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function SanitationDash({ alerts, onAttend, btStatus, onConnect, onDisconnect }) {
  const [done, setDone] = useState([]);
  const myAlerts = alerts.filter(a => a.routes.includes("sanitation"));

  function markDone(id) {
    const alert = myAlerts.find(a => a.id === id);
    if (alert) setDone(d => [{ ...alert, doneAt: now() }, ...d]);
    onAttend(id);
  }

  return (
    <div>
      <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 12 }}>🧹 Sanitation Dashboard — Ward {PATIENT.ward}</div>

      <div onClick={btStatus === "connected" ? onDisconnect : onConnect}
        style={{ ...card({ background: btStatus === "connected" ? "#ECFDF5" : "#0F172A", border: `1px solid ${btStatus === "connected" ? "#10B981" : "#6366F1"}`, cursor: "pointer" }), display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 36, height: 36, borderRadius: "50%", background: btStatus === "connected" ? "#10B981" : "#6366F1", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>🧤</div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 13, color: btStatus === "connected" ? "#065F46" : "#E2E8F0" }}>
            {btStatus === "connected" ? "✅ Glove Connected" : "🔵 Connect Smart Glove"}
          </div>
          <div style={{ fontSize: 11, color: btStatus === "connected" ? "#059669" : "#94A3B8" }}>
            {btStatus === "connected" ? "Receiving washroom / clean bed alerts" : "Tap to connect"}
          </div>
        </div>
      </div>

      <SectionLabel>🔔 Tasks Pending ({myAlerts.length})</SectionLabel>
      {myAlerts.length === 0
        ? <div style={{ ...card({ background: "#EAF3DE", border: "1px solid #97C459" }), textAlign: "center", padding: "2.5rem" }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
          <div style={{ fontWeight: 700, color: "#27500A" }}>All tasks completed!</div>
        </div>
        : myAlerts.map(a => <AlertCard key={a.id} alert={a} onAttend={markDone} attendLabel="Mark Done ✓" />)
      }

      {done.length > 0 && <>
        <SectionLabel>✅ Completed Today</SectionLabel>
        {done.map((d, i) => (
          <div key={i} style={{ ...card({ background: "#EAF3DE", border: "1px solid #97C459" }), display: "flex", justifyContent: "space-between" }}>
            <span style={{ fontWeight: 600 }}>{d.emoji} {d.gesture} — Bed {d.bed}</span>
            <span style={{ fontSize: 12, color: "#3B6D11" }}>Done {d.doneAt}</span>
          </div>
        ))}
      </>}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DOCTOR DASHBOARD
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function DoctorDash({ alerts, onAttend, btStatus, onConnect, onDisconnect }) {
  const myAlerts = alerts.filter(a => a.routes.includes("doctor"));
  const v = PATIENT.vitals;

  return (
    <div>
      <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 12 }}>👨‍⚕️ Doctor Dashboard</div>

      <div onClick={btStatus === "connected" ? onDisconnect : onConnect}
        style={{ ...card({ background: btStatus === "connected" ? "#ECFDF5" : "#0F172A", border: `1px solid ${btStatus === "connected" ? "#10B981" : "#6366F1"}`, cursor: "pointer" }), display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 36, height: 36, borderRadius: "50%", background: btStatus === "connected" ? "#10B981" : "#6366F1", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>🧤</div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 13, color: btStatus === "connected" ? "#065F46" : "#E2E8F0" }}>
            {btStatus === "connected" ? "✅ Glove Connected" : "🔵 Connect Smart Glove"}
          </div>
          <div style={{ fontSize: 11, color: btStatus === "connected" ? "#059669" : "#94A3B8" }}>
            {btStatus === "connected" ? "Receiving PAIN / SOS alerts" : "Tap to connect"}
          </div>
        </div>
      </div>

      <SectionLabel>🚨 Critical Alerts ({myAlerts.length})</SectionLabel>
      {myAlerts.length === 0
        ? <div style={{ ...card({ background: "#F8F9FA" }), textAlign: "center", color: "#888", padding: "1.5rem" }}>No critical alerts</div>
        : myAlerts.map(a => <AlertCard key={a.id} alert={a} onAttend={onAttend} attendLabel="Acknowledge" />)
      }

      <SectionLabel>🩺 Patient Vitals — {PATIENT.name}</SectionLabel>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
        <VitalCard label="Blood Pressure" value={v.bp} unit="mmHg" icon="❤️" status={parseInt(v.bp) > 150 ? "critical" : "warning"} />
        <VitalCard label="Blood Sugar" value={v.sugar} unit="mg/dL" icon="🩸" status="warning" />
        <VitalCard label="Pulse Rate" value={v.pulse} unit="bpm" icon="💓" status="normal" />
        <VitalCard label="Temperature" value={v.temp} unit="°F" icon="🌡️" status="normal" />
      </div>

      <SectionLabel>📈 BP Trend</SectionLabel>
      <div style={card()}>
        {VITALS_HISTORY.map((v, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "5px 0", borderBottom: i < VITALS_HISTORY.length - 1 ? "1px solid #F0F0F0" : "none" }}>
            <span style={{ fontSize: 12, color: "#888", minWidth: 60 }}>{v.time}</span>
            <div style={{ flex: 1, height: 8, borderRadius: 4, background: "#F0F0F0", overflow: "hidden" }}>
              <div style={{ height: "100%", borderRadius: 4, background: parseInt(v.bp) > 130 ? "#E24B4A" : "#639922", width: `${Math.min((parseInt(v.bp) / 180) * 100, 100)}%`, transition: "width 0.3s" }} />
            </div>
            <span style={{ fontSize: 13, fontWeight: 700, color: parseInt(v.bp) > 130 ? "#A32D2D" : "#27500A", minWidth: 60 }}>{v.bp}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GUARDIAN DASHBOARD
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function GuardianDash({ alerts, dark, btStatus, btDevice, btLog, sensorVals, lastBtGesture, onConnect, onDisconnect }) {
  const [tab, setTab] = useState("overview");
  const [medicines, setMedicines] = useState(PATIENT.medicines);
  const [aiChat, setAiChat] = useState([]);
  const [aiInput, setAiInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [pharmSearch, setPharmSearch] = useState("Paracetamol 500mg");
  const [pharmFilter, setPharmFilter] = useState("all");
  const [prescScanned, setPrescScanned] = useState(false);
  const [emergMsg, setEmergMsg] = useState("");
  const [hospitalCity, setHospitalCity] = useState("Mysuru");
  const [cityInput, setCityInput] = useState("Mysuru");
  const [hospitalsList, setHospitalsList] = useState([
    { name: "JSS Hospital", area: "MG Road", phone: "08212548362", spec: "Multi-specialty", type: "Govt", emergency: true },
    { name: "Columbia Asia Hospital", area: "Hebbal", phone: "08213989000", spec: "Multi-specialty", type: "Private", emergency: true },
    { name: "Apollo BGS Hospital", area: "Kuuvempunagar", phone: "08212568888", spec: "Cardiology & Multi", type: "Private", emergency: true },
    { name: "KR Hospital (Government)", area: "Irwin Road", phone: "08212423100", spec: "General & Emergency", type: "Govt", emergency: true },
    { name: "Narayana Multispecialty", area: "Devanur", phone: "08217122222", spec: "Cardiology", type: "Private", emergency: true },
    { name: "Cauvery Heart & Multi-specialty", area: "Siddhartha Layout", phone: "08212435555", spec: "Cardiology & Multi", type: "Private", emergency: false }
  ]);
  const [hospLoading, setHospLoading] = useState(false);
  const [hospFilter, setHospFilter] = useState("all");
  const [savedHospitals, setSavedHospitals] = useState(() => {
    try { return JSON.parse(localStorage.getItem("glove_saved_hospitals") || "[]"); } catch { return []; }
  });

  async function searchHospitals(city) {
    if (!city || !city.trim()) return;
    const targetCity = city.trim();
    setHospitalCity(targetCity);
    setHospLoading(true);

    const cityFallbacks = {
      "mysuru": [
        { name: "JSS Hospital", area: "MG Road", phone: "08212548362", spec: "Multi-specialty", type: "Govt", emergency: true },
        { name: "Columbia Asia Hospital", area: "Hebbal", phone: "08213989000", spec: "Multi-specialty", type: "Private", emergency: true },
        { name: "Apollo BGS Hospital", area: "Kuuvempunagar", phone: "08212568888", spec: "Cardiology & Multi", type: "Private", emergency: true },
        { name: "KR Hospital (Government)", area: "Irwin Road", phone: "08212423100", spec: "General & Emergency", type: "Govt", emergency: true },
        { name: "Narayana Multispecialty", area: "Devanur", phone: "08217122222", spec: "Cardiology", type: "Private", emergency: true },
        { name: "Cauvery Heart & Multi-specialty", area: "Siddhartha Layout", phone: "08212435555", spec: "Cardiology & Multi", type: "Private", emergency: false }
      ],
      "ranebennur": [
        { name: "Government General Hospital", area: "PB Road", phone: "08373266222", spec: "General", type: "Govt", emergency: true },
        { name: "KLE Society Hospital", area: "Station Road", phone: "08373267100", spec: "Multi-specialty", type: "Private", emergency: true },
        { name: "Lifeline Hospital", area: "Neelagund Road", phone: "08373268899", spec: "Orthopedics & General", type: "Private", emergency: true },
        { name: "Shri Guru Hospital", area: "MR Colony", phone: "", spec: "Pediatrics & General", type: "Private", emergency: false },
        { name: "Basaveshwara Nursing Home", area: "Bus Stand Road", phone: "", spec: "Gynecology & Multi", type: "Private", emergency: false },
        { name: "Taluk Public Health Hospital", area: "Court Road", phone: "08373266100", spec: "General", type: "Govt", emergency: true }
      ],
      "haveri": [
        { name: "District Government Hospital", area: "PBM Road", phone: "08375232300", spec: "Multi-specialty", type: "Govt", emergency: true },
        { name: "Vikas Hospital & Trauma Centre", area: "Vidya Nagar", phone: "08375234567", spec: "Trauma & Orthopedics", type: "Private", emergency: true },
        { name: "KLE Rural Health Centre", area: "Ashok Nagar", phone: "", spec: "General & Maternity", type: "Private", emergency: false },
        { name: "City Care Hospital", area: "Station Road", phone: "08375235888", spec: "Pediatrics & General", type: "Private", emergency: true },
        { name: "Shiva Maternity & General", area: "Subhash Nagar", phone: "", spec: "Gynecology", type: "Private", emergency: false },
        { name: "Haveri Cardiac Center", area: "Main Road", phone: "", spec: "Cardiology", type: "Private", emergency: true }
      ],
      "bijapur": [
        { name: "BLDE Shri B.M. Patil Medical College Hospital", area: "Ashram Road", phone: "08352262770", spec: "Multi-specialty", type: "Govt", emergency: true },
        { name: "District Civil Hospital", area: "Station Road", phone: "08352250200", spec: "General & Surgery", type: "Govt", emergency: true },
        { name: "Al-Ameen Medical College Hospital", area: "Athani Road", phone: "08352270055", spec: "Multi-specialty", type: "Private", emergency: true },
        { name: "Danamma Devi Hospital", area: "Solapur Road", phone: "", spec: "Gynecology & Pediatrics", type: "Private", emergency: false },
        { name: "Bijapur Kidney & Trauma Centre", area: "Golgumbaz Road", phone: "08352254400", spec: "Urology & Trauma", type: "Private", emergency: true },
        { name: "City Multispecialty Hospital", area: "MG Road", phone: "", spec: "General Medicine", type: "Private", emergency: false }
      ],
      "mumbai": [
        { name: "KEM Hospital", area: "Parel", phone: "02224107000", spec: "Multi-specialty", type: "Govt", emergency: true },
        { name: "Lilavati Hospital & Research Centre", area: "Bandra West", phone: "02226751000", spec: "Multi-specialty", type: "Private", emergency: true },
        { name: "Tata Memorial Hospital", area: "Parel", phone: "02224177000", spec: "Oncology", type: "Govt", emergency: true },
        { name: "Kokilaben Dhirubhai Ambani Hospital", area: "Andheri West", phone: "02230999999", spec: "Multi-specialty", type: "Private", emergency: true },
        { name: "Bombay Hospital & Medical Research Centre", area: "Marine Lines", phone: "02222067676", spec: "Cardiology & Neurology", type: "Private", emergency: true },
        { name: "Sion Hospital (LTMG)", area: "Sion", phone: "02224076381", spec: "General & Trauma", type: "Govt", emergency: true }
      ],
      "bengaluru": [
        { name: "Manipal Hospital", area: "Old Airport Road", phone: "08025024444", spec: "Multi-specialty", type: "Private", emergency: true },
        { name: "Victoria Hospital", area: "Fort Road", phone: "08026701150", spec: "Multi-specialty", type: "Govt", emergency: true },
        { name: "Narayana Health City", area: "Bommasandra", phone: "08071222222", spec: "Cardiology & Multi", type: "Private", emergency: true },
        { name: "Jayadeva Institute of Cardiovascular Sciences", area: "Jayanagar", phone: "08022977400", spec: "Cardiology", type: "Govt", emergency: true },
        { name: "Fortis Hospital", area: "Bannerghatta Road", phone: "08066214444", spec: "Multi-specialty", type: "Private", emergency: true },
        { name: "Bowring & Lady Curzon Hospital", area: "Shivajinagar", phone: "08025591325", spec: "General & Emergency", type: "Govt", emergency: true }
      ]
    };

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1500,
          system: `You are a hospital directory for India. Return a JSON array of 6 real hospitals for the given city. Each object must have: name (string), area (string), phone (string - real Indian phone number if confident, else ""), spec (string), type ("Govt" or "Private"), emergency (boolean). Return ONLY the raw JSON array, no markdown.`,
          messages: [{ role: "user", content: `Hospitals in ${targetCity}, India. JSON only.` }]
        })
      });
      const data = await res.json();
      const text = data.content?.[0]?.text || "[]";
      const match = text.match(/\[[\s\S]*\]/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setHospitalsList(parsed);
          setHospLoading(false);
          return;
        }
      }
    } catch (e) {
      console.warn("AI Hospital directory fetch error, using city fallback:", e);
    }

    const key = targetCity.toLowerCase().trim();
    if (cityFallbacks[key]) {
      setHospitalsList(cityFallbacks[key]);
    } else {
      setHospitalsList([
        { name: `${targetCity} District Government Hospital`, area: "Main Road", phone: "", spec: "Multi-specialty", type: "Govt", emergency: true },
        { name: `${targetCity} City Care Hospital`, area: "Station Road", phone: "", spec: "Multi-specialty", type: "Private", emergency: true },
        { name: `${targetCity} LifeLine Medical Centre`, area: "MG Road", phone: "", spec: "General & Surgery", type: "Private", emergency: true },
        { name: `${targetCity} Community Health Center`, area: "Civil Lines", phone: "", spec: "General Medicine", type: "Govt", emergency: false },
        { name: `${targetCity} Apex Cardiac & Trauma Center`, area: "Bypass Road", phone: "", spec: "Cardiology & Trauma", type: "Private", emergency: true }
      ]);
    }
    setHospLoading(false);
  }

  function toggleSaveHospital(hospitalName) {
    setSavedHospitals(prev => {
      let next = prev.includes(hospitalName) ? prev.filter(n => n !== hospitalName) : [...prev, hospitalName];
      try { localStorage.setItem("glove_saved_hospitals", JSON.stringify(next)); } catch (e) { }
      return next;
    });
  }

  const myAlerts = alerts.filter(a => a.routes.includes("guardian"));
  const v = PATIENT.vitals;

  async function askAI(q) {
    if (!q.trim()) return;
    const userMsg = { role: "user", content: q };
    setAiChat(c => [...c, userMsg]);
    setAiInput(""); setAiLoading(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6", max_tokens: 1000,
          system: `You are a helpful medical assistant. Patient: ${PATIENT.name}, ${PATIENT.age} yrs, Bed ${PATIENT.bed}. Doctor: ${PATIENT.doctor}. Vitals: BP ${v.bp} (HIGH), Sugar ${v.sugar} mg/dL (ELEVATED), Pulse ${v.pulse} bpm (normal), Temp ${v.temp}°F. Answer in 2-3 sentences, simply. Respond in same language as user (Kannada or English).`,
          messages: [...aiChat, userMsg],
        }),
      });
      const data = await res.json();
      setAiChat(c => [...c, { role: "assistant", content: data.content?.[0]?.text || "Sorry, couldn't get a response." }]);
    } catch (e) {
      setAiChat(c => [...c, { role: "assistant", content: "Unable to connect to AI. Please check connection." }]);
    }
    setAiLoading(false);
  }

  function callAmbulance() {
    const msg = `🚨 EMERGENCY: ${PATIENT.name}, Bed ${PATIENT.bed}, Ward ${PATIENT.ward} needs ambulance. Time: ${now()}. Hospital: City Hospital.`;
    setEmergMsg(msg);
    window.open("tel:108");
  }

  // Custom Emergency Contacts State
  const [customContacts, setCustomContacts] = useState(() => {
    try {
      const saved = localStorage.getItem('glove_custom_contacts');
      return saved ? JSON.parse(saved) : [
        { name: "Primary Guardian", phone: PATIENT.guardianPhone || "9876543210" },
        { name: "Secondary Contact", phone: "9876500002" }
      ];
    } catch (e) {
      return [
        { name: "Primary Guardian", phone: PATIENT.guardianPhone || "9876543210" },
        { name: "Secondary Contact", phone: "9876500002" }
      ];
    }
  });
  const [newContactName, setNewContactName] = useState("");
  const [newContactPhone, setNewContactPhone] = useState("");
  const [showAddContactForm, setShowAddContactForm] = useState(false);

  function handleAddEmergencyContact(e) {
    e.preventDefault();
    if (!newContactPhone.trim()) return;
    const newContact = {
      name: newContactName.trim() || `Contact ${customContacts.length + 1}`,
      phone: newContactPhone.trim()
    };
    const updated = [...customContacts, newContact];
    setCustomContacts(updated);
    try { localStorage.setItem('glove_custom_contacts', JSON.stringify(updated)); } catch (e) { }
    setNewContactName("");
    setNewContactPhone("");
    setShowAddContactForm(false);
  }

  function handleDeleteContact(indexToDelete) {
    const updated = customContacts.filter((_, idx) => idx !== indexToDelete);
    setCustomContacts(updated);
    try { localStorage.setItem('glove_custom_contacts', JSON.stringify(updated)); } catch (e) { }
  }

  const TABS = [
    { id: "overview", label: "Overview", emoji: "🏠" },
    { id: "glove", label: "Glove", emoji: "🧤" },
    { id: "medicines", label: "Medicines", emoji: "💊" },
    { id: "pharmacy", label: "Pharmacy", emoji: "🛒" },
    { id: "hospitals", label: "Hospitals", emoji: "🏥" },
    { id: "ai", label: "AI Chat", emoji: "🤖" },
    { id: "emergency", label: "Emergency", emoji: "🚨" },
  ];

  const touchStartX = useRef(0);
  const touchEndX = useRef(0);
  let tabIndex = Math.max(0, TABS.findIndex(t => t.id === tab));

  function handleNextTab() {
    if (tabIndex < TABS.length - 1) {
      setTab(TABS[tabIndex + 1].id);
    }
  }

  function handlePrevTab() {
    if (tabIndex > 0) {
      setTab(TABS[tabIndex - 1].id);
    }
  }

  function handleTouchStart(e) {
    touchStartX.current = e.touches[0].clientX;
  }

  function handleTouchMove(e) {
    touchEndX.current = e.touches[0].clientX;
  }

  function handleTouchEnd() {
    if (!touchStartX.current || !touchEndX.current) return;
    const diffX = touchEndX.current - touchStartX.current;
    if (diffX < -50) {
      handleNextTab();
    } else if (diffX > 50) {
      handlePrevTab();
    }
    touchStartX.current = 0;
    touchEndX.current = 0;
  }

  return (
    <div>
      {/* Patient Profile Card Header */}
      <div style={{ ...card({ background: "linear-gradient(135deg,#EEEDFE,#E6F1FB)", border: "1px solid #AFA9EC" }), display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 52, height: 52, borderRadius: "50%", background: "#CECBF6", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>👨</div>
        <div>
          <div style={{ fontWeight: 800, fontSize: 17, color: "#26215C" }}>{PATIENT.name}</div>
          <div style={{ fontSize: 12, color: "#534AB7" }}>Bed {PATIENT.bed} · Ward {PATIENT.ward} · {PATIENT.doctor}</div>
          {myAlerts.length > 0 && <Badge label={`${myAlerts.length} new alerts`} color="#A32D2D" bg="#FCEBEB" />}
          {btStatus === "connected" && <Badge label="🧤 Glove Live" color="#065F46" bg="#ECFDF5" />}
        </div>
      </div>

      {/* Sliding Section Header & Progress Bar */}
      <div style={{ background: dark ? "#1E293B" : "#F8FAFC", borderRadius: 14, border: dark ? "1px solid #334155" : "1px solid #E2E8F0", padding: "12px 14px", marginBottom: 12, marginTop: 10 }}>
        {/* Progress Line */}
        <div style={{ height: 4, width: "100%", background: dark ? "#334155" : "#E2E8F0", borderRadius: 2, overflow: "hidden", marginBottom: 10 }}>
          <div style={{ height: "100%", width: `${((tabIndex + 1) / TABS.length) * 100}%`, background: "linear-gradient(90deg, #6366F1, #8B5CF6)", transition: "width 0.4s ease", borderRadius: 2 }} />
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: "#6366F1", background: dark ? "#312E81" : "#EEEDFE", padding: "4px 10px", borderRadius: 12, border: dark ? "1px solid #4338CA" : "1px solid #C7D2FE" }}>
              Slide {tabIndex + 1} of {TABS.length}
            </span>
            <span style={{ fontSize: 14, fontWeight: 800, color: dark ? "#F8FAFC" : "#1E1B4B" }}>
              {TABS[tabIndex].emoji} {TABS[tabIndex].label} Section
            </span>
          </div>

          {/* Navigation Controls */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              onClick={handlePrevTab}
              disabled={tabIndex === 0}
              style={{
                display: "flex", alignItems: "center", justifyContent: "center",
                width: 34, height: 34, borderRadius: "50%",
                border: dark ? "1px solid #475569" : "1px solid #CBD5E1",
                background: dark ? "#334155" : "#FFFFFF",
                color: dark ? "#F8FAFC" : "#334155",
                fontSize: 14, fontWeight: 700, cursor: tabIndex === 0 ? "not-allowed" : "pointer",
                opacity: tabIndex === 0 ? 0.35 : 1
              }}
              title="Previous Section (Swipe Right)"
            >
              ❮
            </button>
            <button
              onClick={handleNextTab}
              disabled={tabIndex === TABS.length - 1}
              style={{
                display: "flex", alignItems: "center", justifyContent: "center",
                width: 34, height: 34, borderRadius: "50%",
                border: dark ? "1px solid #475569" : "1px solid #CBD5E1",
                background: dark ? "#334155" : "#FFFFFF",
                color: dark ? "#F8FAFC" : "#334155",
                fontSize: 14, fontWeight: 700, cursor: tabIndex === TABS.length - 1 ? "not-allowed" : "pointer",
                opacity: tabIndex === TABS.length - 1 ? 0.35 : 1
              }}
              title="Next Section (Swipe Left)"
            >
              ❯
            </button>
          </div>
        </div>

        {/* Scrollable Tab Strip Navigation */}
        <div style={{ display: "flex", gap: 6, overflowX: "auto", padding: "8px 2px 2px 2px", scrollbarWidth: "none", marginTop: 8 }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{
                padding: "7px 14px",
                borderRadius: 20,
                border: "1px solid",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
                fontFamily: "inherit",
                whiteSpace: "nowrap",
                borderColor: tab === t.id ? "#6366F1" : dark ? "#475569" : "#E2E8F0",
                background: tab === t.id ? dark ? "#3730A3" : "linear-gradient(135deg,#EEEDFE,#E0E7FF)" : dark ? "#1E293B" : "#FFFFFF",
                color: tab === t.id ? dark ? "#E0E7FF" : "#3730A3" : dark ? "#94A3B8" : "#64748B",
                boxShadow: tab === t.id ? "0 2px 8px rgba(99,102,241,0.18)" : "none",
                transform: tab === t.id ? "scale(1.02)" : "scale(1)",
                transition: "all 0.25s ease"
              }}
            >
              {t.emoji} {t.label}
              {t.id === "glove" && btStatus === "connected" && (
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#10B981", display: "inline-block", marginLeft: 4 }} />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* MAIN SLIDING VIEWPORT TRACK */}
      <div style={{ position: "relative", width: "100%", overflow: "hidden", borderRadius: 16, background: dark ? "#0F172A" : "#FFFFFF", border: dark ? "1px solid #334155" : "1px solid #E2E8F0", boxShadow: "0 4px 20px rgba(0,0,0,0.05)", marginTop: 12 }}>
        <div
          style={{ display: "flex", width: `${TABS.length * 100}%`, transform: `translateX(-${tabIndex * (100 / TABS.length)}%)`, transition: "transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)", touchAction: "pan-y" }}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {/* SLIDE 0: OVERVIEW */}
          <div style={{ width: `${100 / TABS.length}%`, flexShrink: 0, padding: 16, boxSizing: "border-box", opacity: tab === "overview" ? 1 : 0, pointerEvents: tab === "overview" ? "auto" : "none", visibility: tab === "overview" ? "visible" : "hidden", maxHeight: tab === "overview" ? "10000px" : "0px", overflow: tab === "overview" ? "visible" : "hidden", transition: "opacity 0.3s ease" }}>
            {myAlerts.length > 0 && <>
              <SectionLabel>🔔 Patient Alerts</SectionLabel>
              {myAlerts.map(a => <AlertCard key={a.id} alert={a} />)}
            </>}

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <SectionLabel>🩺 Live Vitals Carousel (Slide horizontally ↔)</SectionLabel>
              <span style={{ fontSize: 11, color: dark ? "#94A3B8" : "#64748B", fontWeight: 600 }}>4 Vitals</span>
            </div>

            <div style={{ display: "flex", gap: 12, overflowX: "auto", padding: "6px 2px 14px 2px", scrollSnapType: "x mandatory", scrollbarWidth: "none" }}>
              <div style={{ scrollSnapAlign: "start", flex: "0 0 min(240px, 75vw)", minWidth: 170 }}>
                <VitalCard label="Blood Pressure" value={v.bp} unit="mmHg" icon="❤️" status="warning" />
              </div>
              <div style={{ scrollSnapAlign: "start", flex: "0 0 min(240px, 75vw)", minWidth: 170 }}>
                <VitalCard label="Blood Sugar" value={v.sugar} unit="mg/dL" icon="🩸" status="warning" />
              </div>
              <div style={{ scrollSnapAlign: "start", flex: "0 0 min(240px, 75vw)", minWidth: 170 }}>
                <VitalCard label="Pulse Rate" value={v.pulse} unit="bpm" icon="💓" status="normal" />
              </div>
              <div style={{ scrollSnapAlign: "start", flex: "0 0 min(240px, 75vw)", minWidth: 170 }}>
                <VitalCard label="Body Temp" value={v.temp} unit="°F" icon="🌡️" status="normal" />
              </div>
            </div>

            <SectionLabel>📅 Next Appointment</SectionLabel>
            <div style={{ ...card({ background: "#E6F1FB", border: "1px solid #85B7EB", borderLeft: "4px solid #378ADD" }), display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div>
                <div style={{ fontWeight: 700, color: "#0C447C" }}>{PATIENT.appointment.doctor} — {PATIENT.appointment.hospital}</div>
                <div style={{ fontSize: 12, color: "#185FA5", marginTop: 3 }}>{PATIENT.appointment.date} · {PATIENT.appointment.time}</div>
              </div>
              <Badge label={`${PATIENT.appointment.days} days away`} color="#185FA5" bg="#B5D4F4" />
            </div>
          </div>

          {/* SLIDE 1: GLOVE */}
          <div style={{ width: `${100 / TABS.length}%`, flexShrink: 0, padding: 16, boxSizing: "border-box", opacity: tab === "glove" ? 1 : 0, pointerEvents: tab === "glove" ? "auto" : "none", visibility: tab === "glove" ? "visible" : "hidden", maxHeight: tab === "glove" ? "10000px" : "0px", overflow: tab === "glove" ? "visible" : "hidden", transition: "opacity 0.3s ease" }}>
            <BluetoothPanel
              btStatus={btStatus} btDevice={btDevice} btLog={btLog}
              sensorVals={sensorVals} lastBtGesture={lastBtGesture}
              onConnect={onConnect} onDisconnect={onDisconnect} dark={dark}
            />
          </div>

          {/* SLIDE 2: MEDICINES */}
          <div style={{ width: `${100 / TABS.length}%`, flexShrink: 0, padding: 16, boxSizing: "border-box", opacity: tab === "medicines" ? 1 : 0, pointerEvents: tab === "medicines" ? "auto" : "none", visibility: tab === "medicines" ? "visible" : "hidden", maxHeight: tab === "medicines" ? "10000px" : "0px", overflow: tab === "medicines" ? "visible" : "hidden", transition: "opacity 0.3s ease" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <SectionLabel>💊 Today's Medicine Schedule</SectionLabel>
              <button style={btn("#0C447C", "#E6F1FB", { fontSize: 12 })} onClick={() => setPrescScanned(true)}>📷 Scan Prescription</button>
            </div>
            {prescScanned && (
              <div style={{ ...card({ background: "#EAF3DE", border: "1px solid #97C459" }) }}>
                <div style={{ fontWeight: 700, color: "#27500A", marginBottom: 8 }}>✓ Prescription Scanned</div>
                {[["Patient", PATIENT.name], ["Doctor", PATIENT.doctor], ["Medicine 1", "Paracetamol 500mg · 3x daily"], ["Medicine 2", "Amoxicillin 250mg · after food 3x"], ["Next Visit", PATIENT.appointment.date]].map(([k, val]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "4px 0", borderBottom: "1px solid #C0DD97" }}>
                    <span style={{ color: "#3B6D11" }}>{k}</span><span style={{ fontWeight: 600 }}>{val}</span>
                  </div>
                ))}
              </div>
            )}
            {medicines.map((med, mi) => (
              <div key={mi} style={card()}>
                <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>💊 {med.name}</div>
                {med.times.map((t, ti) => (
                  <div key={ti} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 0", borderBottom: ti < med.times.length - 1 ? "1px solid #F5F5F5" : "none" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{ width: 8, height: 8, borderRadius: "50%", background: med.taken[ti] ? "#639922" : ti === 1 ? "#378ADD" : "#888" }} />
                      <span style={{ fontSize: 13 }}>{t}</span>
                    </div>
                    {med.taken[ti]
                      ? <Badge label="✓ Taken" color="#27500A" bg="#EAF3DE" small />
                      : <button style={btn("#0C447C", "#E6F1FB", { fontSize: 11, padding: "4px 10px" })} onClick={() => setMedicines(ms => ms.map((m, i) => i === mi ? { ...m, taken: m.taken.map((t2, j) => j === ti ? true : t2) } : m))}>Mark Taken</button>
                    }
                  </div>
                ))}
              </div>
            ))}
          </div>

          {/* SLIDE 3: PHARMACY */}
          <div style={{ width: `${100 / TABS.length}%`, flexShrink: 0, padding: 16, boxSizing: "border-box", opacity: tab === "pharmacy" ? 1 : 0, pointerEvents: tab === "pharmacy" ? "auto" : "none", visibility: tab === "pharmacy" ? "visible" : "hidden", maxHeight: tab === "pharmacy" ? "10000px" : "0px", overflow: tab === "pharmacy" ? "visible" : "hidden", transition: "opacity 0.3s ease" }}>
            <SectionLabel>🛒 Find Medicine — Fast Delivery</SectionLabel>
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <input value={pharmSearch} onChange={e => setPharmSearch(e.target.value)} placeholder="Search medicine..."
                style={{ flex: 1, padding: "9px 12px", borderRadius: 8, border: "1px solid #ddd", fontSize: 14, fontFamily: "inherit" }} />
              <button style={btn()}>🔍 Search</button>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
              {["all", ...PLATFORMS.map(p => p.id)].map(f => (
                <button key={f} onClick={() => setPharmFilter(f)}
                  style={{ padding: "5px 12px", borderRadius: 20, border: "1px solid", fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", borderColor: pharmFilter === f ? "#3C3489" : "#ddd", background: pharmFilter === f ? "#EEEDFE" : "#fff", color: pharmFilter === f ? "#3C3489" : "#666" }}>
                  {f === "all" ? "All" : PLATFORMS.find(p => p.id === f)?.name}
                </button>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(160px,1fr))", gap: 8 }}>
              {PLATFORMS.filter(p => pharmFilter === "all" || p.id === pharmFilter).map(p => {
                const base = pharmSearch.toLowerCase().includes("amox") ? 75 : 22;
                const price = Math.round(base * p.price);
                return (
                  <div key={p.id} style={{ borderRadius: 10, padding: "10px 12px", border: `1px solid ${p.color}44`, background: p.bg }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <span style={{ fontSize: 15 }}>{p.emoji}</span>
                      <span style={{ fontSize: 10, fontWeight: 700, background: "#fff8", borderRadius: 6, padding: "2px 6px", color: "#1A5C2A" }}>🕐 {p.time}</span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{p.name}</div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: 16 }}>₹{price}</div>
                        <div style={{ fontSize: 11, color: "#888", textDecoration: "line-through" }}>₹{base}</div>
                      </div>
                      <span style={{ fontSize: 10, fontWeight: 700, background: p.color, color: "#fff", borderRadius: 4, padding: "2px 6px" }}>{p.discount} off</span>
                    </div>
                    <button onClick={() => window.open(`https://${p.id === "blinkit" ? "blinkit.com/s/?q=" : p.id === "zepto" ? "www.zeptonow.com/search?query=" : p.id === "swiggy" ? "www.swiggy.com/instamart/search?query=" : p.id === "1mg" ? "www.1mg.com/search/all?name=" : "www.netmeds.com/catalogsearch/result?q="}${encodeURIComponent(pharmSearch)}`, "_blank")}
                      style={{ width: "100%", padding: "7px", borderRadius: 8, border: "none", background: p.color, color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>
                      Buy →
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* SLIDE 4: HOSPITALS */}
          <div style={{ width: `${100 / TABS.length}%`, flexShrink: 0, padding: 16, boxSizing: "border-box", opacity: tab === "hospitals" ? 1 : 0, pointerEvents: tab === "hospitals" ? "auto" : "none", visibility: tab === "hospitals" ? "visible" : "hidden", maxHeight: tab === "hospitals" ? "10000px" : "0px", overflow: tab === "hospitals" ? "visible" : "hidden", transition: "opacity 0.3s ease" }}>
            <SectionLabel>🏥 Indian Hospital Directory Search</SectionLabel>
            <div style={{ ...card(), marginBottom: 14 }}>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8, color: dark ? "#E2E8F0" : "#26215C" }}>📍 Find 6 Real Hospitals by City (India)</div>
              <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                <input value={cityInput} onChange={e => setCityInput(e.target.value)} onKeyDown={e => e.key === "Enter" && searchHospitals(cityInput)} placeholder="Enter Indian city (e.g. Mysuru, Ranebennur, Mumbai...)" style={{ flex: 1, padding: "10px 14px", borderRadius: 8, border: dark ? "1px solid #475569" : "1px solid #ccc", background: dark ? "#1E293B" : "#fff", color: dark ? "#fff" : "#000", fontSize: 13, fontFamily: "inherit" }} />
                <button onClick={() => searchHospitals(cityInput)} disabled={hospLoading} style={btn("#2563EB", "#EFF6FF", { padding: "10px 16px", fontWeight: 700, fontSize: 13 })}>{hospLoading ? "🔍 Searching..." : "🔍 Search City"}</button>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 11, color: dark ? "#94A3B8" : "#64748B", fontWeight: 600 }}>Quick Select:</span>
                {["Mysuru", "Ranebennur", "Haveri", "Bijapur", "Mumbai", "Bengaluru", "Delhi"].map(c => (
                  <button key={c} onClick={() => { setCityInput(c); searchHospitals(c); }} style={{ padding: "4px 10px", borderRadius: 14, border: hospitalCity.toLowerCase() === c.toLowerCase() ? "1px solid #2563EB" : dark ? "1px solid #475569" : "1px solid #CBD5E1", background: hospitalCity.toLowerCase() === c.toLowerCase() ? "#EFF6FF" : dark ? "#1E293B" : "#F8FAFC", color: hospitalCity.toLowerCase() === c.toLowerCase() ? "#1D4ED8" : dark ? "#CBD5E1" : "#475569", fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>📍 {c}</button>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", gap: 6, marginBottom: 12, overflowX: "auto", paddingBottom: 4 }}>
              {[{ id: "all", label: `All (${hospitalsList.length})` }, { id: "emergency", label: "🚨 24hr Emergency" }, { id: "govt", label: "🏛 Govt" }, { id: "private", label: "🏢 Private" }].map(f => (
                <button key={f.id} onClick={() => setHospFilter(f.id)} style={{ padding: "6px 12px", borderRadius: 20, border: hospFilter === f.id ? "1px solid #1E293B" : "1px solid #E2E8F0", background: hospFilter === f.id ? "#1E293B" : dark ? "#1E293B" : "#FFFFFF", color: hospFilter === f.id ? "#FFFFFF" : dark ? "#CBD5E1" : "#64748B", fontSize: 12, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit" }}>{f.label}</button>
              ))}
            </div>

            {hospLoading ? (
              <div style={{ ...card(), textAlign: "center", padding: "2.5rem" }}><div style={{ fontSize: 32, marginBottom: 8 }}>🏥</div><div style={{ fontWeight: 700, color: dark ? "#E2E8F0" : "#1E293B" }}>Searching hospitals in {hospitalCity}...</div><div style={{ fontSize: 12, color: "#64748B", marginTop: 4 }}>Fetching 6 verified hospitals via AI directory prompt</div></div>
            ) : (
              <div>
                {hospitalsList.filter(h => {
                  if (hospFilter === "emergency") return h.emergency;
                  if (hospFilter === "govt") return h.type === "Govt";
                  if (hospFilter === "private") return h.type === "Private";
                  return true;
                }).map((h, i) => {
                  const isSaved = savedHospitals.includes(h.name);
                  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(h.name + " " + (h.area || "") + " " + hospitalCity)}`;
                  const bookingMsg = `Hello! Booking appointment for ${PATIENT.name} (Bed ${PATIENT.bed}) at ${h.name}. BP: ${v.bp}, Sugar: ${v.sugar} mg/dL. Contact: ${PATIENT.guardianPhone}.`;
                  const waUrl = h.phone ? waLink(h.phone.replace(/\D/g, ''), bookingMsg) : waLink(PATIENT.guardianPhone, bookingMsg);

                  return (
                    <div key={i} style={{ ...card(), marginBottom: 12, padding: "14px 16px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 6 }}>
                        <div>
                          <div style={{ fontWeight: 800, fontSize: 15, color: dark ? "#F8FAFC" : "#0F172A" }}>🏥 {h.name}</div>
                          <div style={{ fontSize: 12, color: dark ? "#94A3B8" : "#64748B", marginTop: 2 }}>📍 {h.area ? `${h.area}, ${hospitalCity}` : hospitalCity}</div>
                        </div>
                        <button onClick={() => toggleSaveHospital(h.name)} title={isSaved ? "Saved" : "Save hospital"} style={{ border: "none", background: isSaved ? "#FEF3C7" : dark ? "#334155" : "#F1F5F9", color: isSaved ? "#D97706" : dark ? "#CBD5E1" : "#64748B", borderRadius: "50%", width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: 16, flexShrink: 0 }}>{isSaved ? "⭐" : "☆"}</button>
                      </div>

                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "8px 0 10px 0" }}>
                        <Badge label={`🩺 ${h.spec || "Multi-specialty"}`} color="#1E40AF" bg="#DBEAFE" small />
                        <Badge label={h.type === "Govt" ? "🏛 Govt" : "🏢 Private"} color={h.type === "Govt" ? "#065F46" : "#5B21B6"} bg={h.type === "Govt" ? "#D1FAE5" : "#EDE9FE"} small />
                        {h.emergency && <Badge label="🚨 24hr Emergency" color="#991B1B" bg="#FEE2E2" small />}
                      </div>

                      <div style={{ fontSize: 13, color: dark ? "#CBD5E1" : "#334155", marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
                        <span>📞</span>
                        {h.phone ? <span style={{ fontWeight: 600 }}>+91 {h.phone}</span> : <span style={{ color: "#94A3B8", fontStyle: "italic" }}>Phone number not verified</span>}
                      </div>

                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, paddingTop: 8, borderTop: dark ? "1px solid #334155" : "1px solid #F1F5F9" }}>
                        <button onClick={() => window.open(waUrl, "_blank")} style={btn("#166534", "#DCFCE7", { fontSize: 12, padding: "6px 12px", flex: "1 1 auto" })}>📱 WhatsApp</button>
                        {h.phone ? <button onClick={() => window.open(`tel:${h.phone}`)} style={btn("#1E40AF", "#DBEAFE", { fontSize: 12, padding: "6px 12px", flex: "1 1 auto" })}>📞 Call</button> : null}
                        <button onClick={() => window.open(mapsUrl, "_blank")} style={btn("#9A3412", "#FFEDD5", { fontSize: 12, padding: "6px 12px", flex: "1 1 auto" })}>🗺 Google Maps</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* SLIDE 5: AI CHAT */}
          <div style={{ width: `${100 / TABS.length}%`, flexShrink: 0, padding: 16, boxSizing: "border-box", opacity: tab === "ai" ? 1 : 0, pointerEvents: tab === "ai" ? "auto" : "none", visibility: tab === "ai" ? "visible" : "hidden", maxHeight: tab === "ai" ? "10000px" : "0px", overflow: tab === "ai" ? "visible" : "hidden", transition: "opacity 0.3s ease" }}>
            <SectionLabel>🤖 AI Health Assistant</SectionLabel>
            <div style={{ ...card({ padding: 0, overflow: "hidden" }) }}>
              <div style={{ background: "linear-gradient(135deg,#EEEDFE,#E6F1FB)", padding: "12px 16px", borderBottom: "1px solid #E8E8E8" }}>
                <div style={{ fontWeight: 700, color: "#26215C" }}>Ask about {PATIENT.name}'s health</div>
                <div style={{ fontSize: 11, color: "#534AB7" }}>Claude AI · Kannada or English</div>
              </div>
              <div style={{ height: 280, overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                {aiChat.length === 0 && (
                  <div style={{ textAlign: "center", color: "#aaa", padding: "2rem 0" }}>
                    <div style={{ fontSize: 32, marginBottom: 8 }}>🤖</div>
                    <div>Ask me anything about the patient's health</div>
                  </div>
                )}
                {aiChat.map((m, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
                    <div style={{ maxWidth: "80%", padding: "9px 14px", borderRadius: 12, fontSize: 13, lineHeight: 1.5, background: m.role === "user" ? "#EEEDFE" : "#F8F9FA", color: m.role === "user" ? "#26215C" : "#1a1a1a", border: m.role === "assistant" ? "1px solid #E8E8E8" : "none" }}>
                      {m.content}
                    </div>
                  </div>
                ))}
                {aiLoading && <div style={{ display: "flex", justifyContent: "flex-start" }}><div style={{ padding: "9px 14px", borderRadius: 12, background: "#F8F9FA", border: "1px solid #E8E8E8", fontSize: 13, color: "#888" }}>🤔 Thinking...</div></div>}
              </div>
              <div style={{ padding: "12px 14px", borderTop: "1px solid #F0F0F0" }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                  {AI_QUICK.map(q => (
                    <button key={q} onClick={() => askAI(q)} style={{ padding: "4px 10px", borderRadius: 14, border: "1px solid #ddd", background: "#F8F9FA", fontSize: 11, cursor: "pointer", fontFamily: "inherit" }}>{q}</button>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input value={aiInput} onChange={e => setAiInput(e.target.value)} onKeyDown={e => e.key === "Enter" && askAI(aiInput)} placeholder="Ask in Kannada or English..."
                    style={{ flex: 1, padding: "9px 12px", borderRadius: 8, border: "1px solid #ddd", fontSize: 13, fontFamily: "inherit" }} />
                  <button style={btn()} onClick={() => askAI(aiInput)} disabled={aiLoading}>Send</button>
                </div>
              </div>
            </div>
          </div>

          {/* SLIDE 6: EMERGENCY */}
          <div style={{ width: `${100 / TABS.length}%`, flexShrink: 0, padding: 16, boxSizing: "border-box", opacity: tab === "emergency" ? 1 : 0, pointerEvents: tab === "emergency" ? "auto" : "none", visibility: tab === "emergency" ? "visible" : "hidden", maxHeight: tab === "emergency" ? "10000px" : "0px", overflow: tab === "emergency" ? "visible" : "hidden", transition: "opacity 0.3s ease" }}>
            <SectionLabel>🚨 Emergency Quick Actions</SectionLabel>
            <button onClick={callAmbulance}
              style={{ width: "100%", padding: "20px", borderRadius: 12, border: "none", background: "#E24B4A", color: "#fff", fontWeight: 800, fontSize: 20, cursor: "pointer", marginBottom: 14, fontFamily: "inherit", boxShadow: "0 4px 20px rgba(226,75,74,0.4)" }}>
              🚑 CALL AMBULANCE — 108
            </button>
            {emergMsg && (
              <div style={{ ...card({ background: "#FCEBEB", border: "1px solid #E24B4A" }), marginBottom: 12 }}>
                <div style={{ fontWeight: 700, color: "#791F1F", marginBottom: 6 }}>🚨 Ambulance Called!</div>
                <div style={{ fontSize: 13, color: "#A32D2D" }}>{emergMsg}</div>
                <button style={{ ...btn("#1A5C2A", "#E8F5E9", { marginTop: 10, fontSize: 12 }), display: "block" }}
                  onClick={() => window.open(waLink(PATIENT.guardianPhone, emergMsg), "_blank")}>
                  📱 Send WhatsApp Alert to Family
                </button>
              </div>
            )}

            <div style={card()}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <div style={{ fontWeight: 700, fontSize: 14, color: "#1E1B4B" }}>👨‍👩‍👧 Family & Emergency Contacts</div>
                <button
                  onClick={() => setShowAddContactForm(prev => !prev)}
                  style={{ padding: "6px 12px", borderRadius: 8, border: "none", background: "linear-gradient(135deg,#6366F1,#8B5CF6)", color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}
                >
                  {showAddContactForm ? "✕ Cancel" : "➕ Add Emergency Number"}
                </button>
              </div>

              {showAddContactForm && (
                <form onSubmit={handleAddEmergencyContact} style={{ background: "#F8FAFC", padding: 12, borderRadius: 10, border: "1px solid #E2E8F0", marginBottom: 14 }}>
                  <div style={{ fontWeight: 700, fontSize: 12, color: "#475569", marginBottom: 8 }}>Add Custom Emergency Number</div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 8 }}>
                    <input
                      type="text"
                      placeholder="Contact Name (e.g. Dr. Ramesh)"
                      value={newContactName}
                      onChange={e => setNewContactName(e.target.value)}
                      style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #CBD5E1", fontSize: 12, fontFamily: "inherit" }}
                    />
                    <input
                      type="tel"
                      placeholder="Phone Number (e.g. 9876543210)"
                      value={newContactPhone}
                      onChange={e => setNewContactPhone(e.target.value)}
                      required
                      style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #CBD5E1", fontSize: 12, fontFamily: "inherit" }}
                    />
                  </div>
                  <button
                    type="submit"
                    style={{ width: "100%", padding: "8px", borderRadius: 6, border: "none", background: "#10B981", color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}
                  >
                    💾 Save Emergency Contact
                  </button>
                </form>
              )}

              {customContacts.map((c, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: i < customContacts.length - 1 ? "1px solid #F1F5F9" : "none" }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#1E293B" }}>{c.name || `Contact ${i + 1}`}</div>
                    <div style={{ fontSize: 12, color: "#64748B" }}>+91 {c.phone}</div>
                  </div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <button onClick={() => window.open(`tel:${c.phone}`)} style={btn("#1E40AF", "#DBEAFE", { fontSize: 11, padding: "4px 10px" })}>
                      📞 Call
                    </button>
                    <button onClick={() => window.open(waLink(`91${c.phone.replace(/\D/g, '')}`, `Emergency alert for ${PATIENT.name} (Bed ${PATIENT.bed}, Ward ${PATIENT.ward}). Time: ${now()}`), "_blank")} style={btn("#1A5C2A", "#E8F5E9", { fontSize: 11, padding: "4px 10px" })}>
                      📱 Alert
                    </button>
                    {customContacts.length > 1 && (
                      <button onClick={() => handleDeleteContact(i)} title="Delete Contact" style={{ background: "none", border: "none", color: "#EF4444", cursor: "pointer", fontSize: 14, padding: "2px 4px" }}>
                        🗑️
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM SLIDING PAGINATION DOTS & NAVIGATION */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, marginTop: 14, padding: "10px", background: dark ? "#1E293B" : "#F8FAFC", borderRadius: 14, border: dark ? "1px solid #334155" : "1px solid #E2E8F0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {TABS.map((t, idx) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              title={`Slide to ${t.label}`}
              style={{
                border: "none",
                padding: 0,
                height: 8,
                width: tabIndex === idx ? 24 : 8,
                borderRadius: 4,
                background: tabIndex === idx ? "linear-gradient(90deg, #6366F1, #8B5CF6)" : dark ? "#475569" : "#CBD5E1",
                cursor: "pointer",
                transition: "all 0.3s cubic-bezier(0.16, 1, 0.3, 1)"
              }}
            />
          ))}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", width: "100%", alignItems: "center", padding: "0 6px" }}>
          <button
            onClick={handlePrevTab}
            disabled={tabIndex === 0}
            style={{ background: "none", border: "none", color: tabIndex === 0 ? dark ? "#475569" : "#CBD5E1" : dark ? "#818CF8" : "#4F46E5", fontSize: 12, fontWeight: 700, cursor: tabIndex === 0 ? "not-allowed" : "pointer" }}
          >
            ❮ Prev Section
          </button>
          <span style={{ fontSize: 11, color: dark ? "#94A3B8" : "#64748B", fontWeight: 600 }}>
            💡 Swipe left / right or tap dots to slide
          </span>
          <button
            onClick={handleNextTab}
            disabled={tabIndex === TABS.length - 1}
            style={{ background: "none", border: "none", color: tabIndex === TABS.length - 1 ? dark ? "#475569" : "#CBD5E1" : dark ? "#818CF8" : "#4F46E5", fontSize: 12, fontWeight: 700, cursor: tabIndex === TABS.length - 1 ? "not-allowed" : "pointer" }}
          >
            Next Section ❯
          </button>
        </div>
      </div>
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MAIN APP — WITH WEB BLUETOOTH
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export default function App() {
  const [role, setRole] = useState(null);
  const [dark, setDark] = useState(false);
  const [alerts, setAlerts] = useState([]);

  // ── Bluetooth State ──
  const [btStatus, setBtStatus] = useState("idle"); // idle|scanning|connected|error
  const [btDevice, setBtDevice] = useState(null);
  const [btLog, setBtLog] = useState([]);
  const [sensorVals, setSensorVals] = useState([320, 310, 295, 305, 315]);
  const [lastBtGesture, setLastBtGesture] = useState(null);
  const btCharRef = useRef(null);
  const btDevRef = useRef(null);
  const alertIdRef = useRef(0);
  const bufferRef = useRef("");

  function addLog(msg, type = "info") {
    const t = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    setBtLog(l => [{ msg, type, time: t }, ...l.slice(0, 19)]);
  }

  // ── CONNECT to HC-05 / HM-10 via Web Bluetooth ──
  async function connectGlove() {
    if (!navigator.bluetooth) {
      addLog("Web Bluetooth not supported. Use Chrome or Android Chrome.", "error");
      setBtStatus("error");
      return;
    }
    setBtStatus("scanning");
    addLog("Scanning for Bluetooth devices...", "info");
    bufferRef.current = "";

    try {
      // Show browser Bluetooth picker — user selects HC-05
      const device = await navigator.bluetooth.requestDevice({
        // Try to find HC-05 or HM-10 by name first
        filters: [
          { name: "HC-05" },
          { name: "HM-10" },
          { name: "SmartGlove" },
        ],
        optionalServices: [BLE_SERVICE],
      }).catch(() =>
        // Fallback: show all BLE devices
        navigator.bluetooth.requestDevice({
          acceptAllDevices: true,
          optionalServices: [BLE_SERVICE],
        })
      );

      addLog(`Found: ${device.name || "Unknown device"}`, "info");
      setBtDevice(device);
      btDevRef.current = device;

      // Listen for unexpected disconnections
      device.addEventListener("gattserverdisconnected", () => {
        addLog("Glove disconnected unexpectedly.", "error");
        setBtStatus("idle");
        setBtDevice(null);
        btCharRef.current = null;
      });

      addLog("Connecting to GATT server...", "info");
      const server = await device.gatt.connect();
      addLog("Connected! Getting service...", "info");
      const service = await server.getPrimaryService(BLE_SERVICE);
      const char = await service.getCharacteristic(BLE_CHAR);

      btCharRef.current = char;

      // Start receiving notifications
      await char.startNotifications();
      char.addEventListener("characteristicvaluechanged", onBluetoothData);

      setBtStatus("connected");
      addLog(`✓ ${device.name} connected! Listening for gestures...`, "success");

    } catch (err) {
      addLog(`Error: ${err.message}`, "error");
      setBtStatus("error");
    }
  }

  // ── DISCONNECT ──
  async function disconnectGlove() {
    try {
      if (btCharRef.current) {
        await btCharRef.current.stopNotifications().catch(() => { });
      }
      if (btDevRef.current?.gatt?.connected) {
        btDevRef.current.gatt.disconnect();
      }
    } catch (e) { }
    setBtStatus("idle");
    setBtDevice(null);
    btCharRef.current = null;
    btDevRef.current = null;
    bufferRef.current = "";
    addLog("Glove disconnected.", "info");
  }

  // ── RECEIVE DATA from Arduino ──
  function onBluetoothData(event) {
    const value = event.target.value;
    const chunk = new TextDecoder().decode(value);
    bufferRef.current += chunk;

    // Process complete lines (Arduino sends "GESTURE_NAME\n" or "RAW:320,810,790,300,310\n")
    let lines = bufferRef.current.split("\n");
    bufferRef.current = lines.pop(); // keep incomplete last line

    for (let raw of lines) {
      const line = raw.trim();
      if (!line) continue;

      // Format 1: Raw sensor values "RAW:320,810,790,300,310"
      if (line.startsWith("RAW:")) {
        const vals = line.replace("RAW:", "").split(",").map(Number);
        if (vals.length === 5) setSensorVals(vals);
        continue;
      }

      // Format 2: Gesture name "WATER" or "PAIN" etc.
      const gesture = GESTURES.find(g => g.id === line.toUpperCase());
      if (gesture) {
        addLog(`Gesture: ${gesture.id}`, "gesture");
        setLastBtGesture(gesture.id);
        fireGesture(gesture);
      } else {
        addLog(`Unknown: ${line}`, "info");
      }
    }
  }

  // ── FIRE GESTURE (routes alerts to dashboards) ──
  function fireGesture(g) {
    const id = ++alertIdRef.current;
    setAlerts(a => [{ id, gesture: g.id, label: g.label, emoji: g.emoji, priority: g.priority, routes: g.routes, bed: PATIENT.bed, patient: PATIENT.name, ts: Date.now() }, ...a]);
    if (g.priority === "urgent") { playBeep(880, 200); setTimeout(() => playBeep(660, 200), 250); }
  }

  function dismissAlert(id) { setAlerts(a => a.filter(x => x.id !== id)); }

  const pendingCount = (r) => alerts.filter(a => a.routes.includes(r)).length;

  const connMode = btStatus === "connected" ? "live" : "demo";
  const connColors = { live: "#10B981", demo: "#378ADD", idle: "#888" };
  const connLabels = { live: "● LIVE — Glove Connected", demo: "● DEMO MODE", idle: "○ Not Connected" };

  const ROLES = [
    { id: "patient", label: "Patient", emoji: "🧤", desc: "Gesture control & sentence builder", color: "#3C3489", bg: "#EEEDFE" },
    { id: "nurse", label: "Nurse", emoji: "👩‍⚕️", desc: "Medical alerts & vitals", color: "#0C447C", bg: "#E6F1FB" },
    { id: "sanitation", label: "Sanitation", emoji: "🧹", desc: "Washroom & cleaning tasks", color: "#085041", bg: "#E1F5EE" },
    { id: "doctor", label: "Doctor", emoji: "👨‍⚕️", desc: "Critical alerts & vitals", color: "#633806", bg: "#FAEEDA" },
    { id: "guardian", label: "Guardian", emoji: "👨‍👩‍👦", desc: "Full patient dashboard", color: "#993C1D", bg: "#FAECE7" },
  ];

  const btProps = { btStatus, btDevice, btLog, sensorVals, lastBtGesture, onConnect: connectGlove, onDisconnect: disconnectGlove };

  // ── ROLE SELECTION ──
  if (!role) {
    return (
      <div style={{ minHeight: "100vh", background: dark ? "#0F0F1A" : "#F4F6FB", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "2rem 1rem", fontFamily: "system-ui,sans-serif" }}>
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ fontSize: 48, marginBottom: 10 }}>🏥</div>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: dark ? "#fff" : "#1a1a1a", margin: 0 }}>AI-Powered Smart Glove for Patient Assistance</h1>
          <p style={{ color: dark ? "#aaa" : "#666", marginTop: 8, fontSize: 14 }}>IoT Glove · Real-Time Alerts · AI Assistant · Hospital Management</p>

          {/* BIG CONNECT BUTTON on role screen */}
          <div style={{ marginTop: 16 }}>
            {btStatus === "idle" || btStatus === "error" ? (
              <button onClick={connectGlove}
                style={{ padding: "12px 28px", borderRadius: 30, border: "none", background: "linear-gradient(135deg,#6366F1,#8B5CF6)", color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit", boxShadow: "0 4px 20px rgba(99,102,241,0.4)" }}>
                🔵 Connect Smart Glove First
              </button>
            ) : btStatus === "scanning" ? (
              <div style={{ padding: "12px 28px", borderRadius: 30, background: "#FAEEDA", color: "#633806", fontWeight: 700, fontSize: 14, display: "inline-block" }}>
                🔄 Scanning for HC-05...
              </div>
            ) : (
              <div style={{ padding: "12px 28px", borderRadius: 30, background: "#ECFDF5", color: "#065F46", fontWeight: 700, fontSize: 14, display: "inline-block" }}>
                ✅ Glove Connected — {btDevice?.name}
              </div>
            )}
          </div>

          <div style={{ display: "inline-block", marginTop: 10, padding: "4px 14px", borderRadius: 20, background: btStatus === "connected" ? "#ECFDF5" : "#E6F1FB", color: btStatus === "connected" ? "#10B981" : "#378ADD", fontWeight: 700, fontSize: 12 }}>
            {connLabels[btStatus === "connected" ? "live" : "demo"]}
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 14, width: "100%", maxWidth: 700 }}>
          {ROLES.map(r => (
            <button key={r.id} onClick={() => setRole(r.id)}
              style={{ padding: "1.5rem 1rem", borderRadius: 16, border: `2px solid ${r.color}33`, background: dark ? "#1a1a2e" : r.bg, cursor: "pointer", fontFamily: "inherit", textAlign: "center", boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }}>
              <div style={{ fontSize: 36, marginBottom: 8 }}>{r.emoji}</div>
              <div style={{ fontWeight: 800, fontSize: 15, color: dark ? "#fff" : r.color }}>{r.label}</div>
              <div style={{ fontSize: 11, color: dark ? "#aaa" : "#888", marginTop: 4 }}>{r.desc}</div>
              {pendingCount(r.id) > 0 && (
                <div style={{ marginTop: 8, display: "inline-block", background: "#E24B4A", color: "#fff", borderRadius: 20, padding: "2px 10px", fontSize: 11, fontWeight: 700 }}>
                  {pendingCount(r.id)} alert{pendingCount(r.id) > 1 ? "s" : ""}
                </div>
              )}
            </button>
          ))}
        </div>
        <p style={{ color: "#aaa", fontSize: 12, marginTop: 24 }}>VTU Final Year Project · Smart Glove for Patient Care</p>
      </div>
    );
  }

  const activeRole = ROLES.find(r => r.id === role);

  return (
    <div style={{ minHeight: "100vh", background: dark ? "#0F0F1A" : "#F4F6FB", fontFamily: "system-ui,sans-serif", color: dark ? "#f0f0f0" : "#1a1a1a" }}>
      {/* Top Bar */}
      <div style={{ background: dark ? "#1a1a2e" : "#fff", borderBottom: "1px solid #E8E8E8", padding: "0 1rem", display: "flex", alignItems: "center", gap: 10, height: 52, position: "sticky", top: 0, zIndex: 100, boxShadow: "0 1px 4px rgba(0,0,0,0.06)" }}>
        <button onClick={() => setRole(null)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 20, padding: "4px 8px" }}>←</button>
        <span style={{ fontSize: 20 }}>{activeRole?.emoji}</span>
        <span style={{ fontWeight: 700, fontSize: 15, flex: 1 }}>{activeRole?.label} Dashboard</span>

        {/* Mini BT Status in topbar */}
        <button onClick={btStatus === "connected" ? disconnectGlove : connectGlove}
          style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 12px", borderRadius: 20, border: `1px solid ${btStatus === "connected" ? "#10B981" : "#6366F1"}`, background: btStatus === "connected" ? "#ECFDF5" : dark ? "#2a2a3e" : "#F0EFFF", cursor: "pointer", fontFamily: "inherit" }}>
          <div style={{ width: 8, height: 8, borderRadius: "50%", background: btStatus === "connected" ? "#10B981" : btStatus === "scanning" ? "#F59E0B" : "#6366F1" }} />
          <span style={{ fontSize: 11, fontWeight: 700, color: btStatus === "connected" ? "#065F46" : "#4F46E5" }}>
            {btStatus === "connected" ? `✓ ${btDevice?.name || "Glove"}` : btStatus === "scanning" ? "Scanning..." : "Connect Glove"}
          </span>
        </button>

        <button onClick={() => setDark(d => !d)} style={{ background: dark ? "#2a2a3e" : "#F4F6FB", border: "1px solid #ddd", borderRadius: 8, padding: "5px 10px", cursor: "pointer", fontSize: 14 }}>
          {dark ? "☀️" : "🌙"}
        </button>
      </div>

      {/* Status Bar */}
      <div style={{ background: connColors[connMode] + "22", borderBottom: `2px solid ${connColors[connMode]}`, padding: "6px 1rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: connColors[connMode] }}>{connLabels[connMode]}</span>
        <span style={{ fontSize: 11, color: "#888" }}>Patient: {PATIENT.name} · Bed {PATIENT.bed}</span>
      </div>

      {/* Main Content */}
      <div style={{ maxWidth: 960, margin: "0 auto", padding: "1rem", transition: "max-width .3s" }}>
        {role === "patient" && <PatientDash alerts={alerts} onGesture={fireGesture} dark={dark} {...btProps} />}
        {role === "nurse" && <NurseDash alerts={alerts} onAttend={dismissAlert} dark={dark} {...btProps} />}
        {role === "sanitation" && <SanitationDash alerts={alerts} onAttend={dismissAlert} {...btProps} />}
        {role === "doctor" && <DoctorDash alerts={alerts} onAttend={dismissAlert} {...btProps} />}
        {role === "guardian" && <GuardianDash alerts={alerts} dark={dark} {...btProps} />}
      </div>

      <div style={{ textAlign: "center", padding: "1.5rem", fontSize: 11, color: "#aaa", borderTop: "1px solid #E8E8E8", marginTop: "2rem" }}>
        AI-Powered Smart Glove for Patient Assistance · VTU Final Year Project · Mysuru · {new Date().getFullYear()}
      </div>
    </div>
  );
}
