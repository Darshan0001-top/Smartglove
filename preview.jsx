import { useState, useEffect, useRef, useCallback } from "react";

// ── DATA ──
const PATIENT = { name:"Ravi Kumar", age:46, bed:"5", ward:"3", doctor:"Dr. Suresh M.", specialty:"Cardiology", guardianPhone:"9876543210", vitals:{ bp:"148/92", sugar:210, pulse:78, temp:98.6 } };
// BLE UUIDs
const BLE_SERVICE = "0000ffe0-0000-1000-8000-00805f9b34fb";
const BLE_CHAR    = "0000ffe1-0000-1000-8000-00805f9b34fb";

const GESTURES = [
  { id:"HELLO",     label:"Hello",      emoji:"👋", priority:"info",   routes:["guardian"] },
  { id:"WATER",     label:"Water",      emoji:"💧", priority:"normal", routes:["nurse","guardian"] },
  { id:"FOOD",      label:"Food",       emoji:"🍽️", priority:"normal", routes:["nurse","guardian"] },
  { id:"MEDICINE",  label:"Medicine",   emoji:"💊", priority:"medium", routes:["nurse","guardian"] },
  { id:"I AM FINE", label:"I Am Fine",  emoji:"👍", priority:"info",   routes:["guardian"] },
  { id:"WASHROOM",  label:"Washroom",   emoji:"🚽", priority:"normal", routes:["sanitation","guardian"] },
  { id:"CLEAN BED", label:"Clean Bed",  emoji:"🧹", priority:"normal", routes:["sanitation","guardian"] },
  { id:"PAIN",      label:"Pain / SOS", emoji:"🚨", priority:"urgent", routes:["nurse","doctor","guardian"] },
];
const HOSPITALS = [
  { name:"Columbia Asia Hospital", dist:"0.8 km", spec:"Multi-specialty" },
  { name:"JSS Hospital Mysuru",    dist:"1.2 km", spec:"Cardiology" },
  { name:"Narayana Multispecialty",dist:"2.1 km", spec:"Private · 24hr" },
  { name:"KR Hospital Mysuru",     dist:"3.5 km", spec:"Govt · General" },
];
const PLATFORMS = [
  { id:"blinkit", name:"Blinkit",emoji:"⚡",color:"#E8A800",bg:"#FFF8E1",time:"10 min",discount:"18%",price:0.82 },
  { id:"zepto",   name:"Zepto",  emoji:"🟣",color:"#8B2FC9",bg:"#F3E8FF",time:"10 min",discount:"27%",price:0.73 },
  { id:"1mg",     name:"1mg",    emoji:"🔴",color:"#E74040",bg:"#FFEBEB",time:"2 hrs", discount:"32%",price:0.68 },
  { id:"netmeds", name:"Netmeds",emoji:"🟢",color:"#1B8A5A",bg:"#E6F5EE",time:"Next day",discount:"36%",price:0.64 },
];
const PC = {
  urgent:{ bg:"#FCEBEB",border:"#E24B4A",text:"#791F1F" },
  medium:{ bg:"#FAEEDA",border:"#EF9F27",text:"#633806" },
  normal:{ bg:"#E6F1FB",border:"#378ADD",text:"#0C447C" },
  info:  { bg:"#EAF3DE",border:"#639922",text:"#27500A" },
};
const gpc = p => PC[p]||PC.normal;
const now = () => new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
const speak = t => { try{ window.speechSynthesis.cancel(); window.speechSynthesis.speak(new SpeechSynthesisUtterance(t)); }catch(e){} };
const playBeep = () => { try{ const c=new AudioContext(); const o=c.createOscillator(); const g=c.createGain(); o.connect(g);g.connect(c.destination);o.frequency.value=880;g.gain.value=.3;o.start();o.stop(c.currentTime+.4); }catch(e){} };

// ── STYLES ──
const S = {
  card:(x={})=>({ background:"#fff", borderRadius:16, border:"1px solid #E8E8E8", padding:"1.25rem", marginBottom:12, boxShadow:"0 2px 12px rgba(0,0,0,.06)", ...x }),
  btn:(c="#3C3489",bg="#EEEDFE",x={})=>({ padding:"8px 16px", borderRadius:10, border:`1.5px solid ${c}33`, background:bg, color:c, fontWeight:700, fontSize:13, cursor:"pointer", fontFamily:"inherit", transition:"all .15s", ...x }),
};
const SL = ({children,mt="1rem"})=><div style={{fontSize:11,fontWeight:700,color:"#94A3B8",textTransform:"uppercase",letterSpacing:".08em",margin:`${mt} 0 .6rem`}}>{children}</div>;
const Badge=({label,color="#3C3489",bg="#EEEDFE"})=><span style={{display:"inline-block",padding:"2px 9px",borderRadius:20,background:bg,color,fontWeight:700,fontSize:10}}>{label}</span>;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BLUETOOTH CONNECT PANEL
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function BluetoothPanel({ btStatus, btDevice, btLog, sensorVals, lastBtGesture, onConnect, onDisconnect, dark }) {
  const statusColors = { idle:"#64748B", scanning:"#F59E0B", connected:"#10B981", error:"#EF4444" };
  const statusBg     = { idle:"#F8F9FA", scanning:"#FFFBEB", connected:"#ECFDF5", error:"#FEF2F2" };
  const statusLabels = { idle:"Not Connected", scanning:"Scanning for glove...", connected:"Glove Connected ✓", error:"Connection Failed" };
  const sc = statusColors[btStatus];

  return (
    <div style={{ background: dark?"#1E1B4B":"linear-gradient(135deg,#0F172A,#1E1B4B)", borderRadius:16, padding:"1.25rem", marginBottom:14 }}>
      {/* Header */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <div>
          <div style={{ fontSize:14, fontWeight:700, color:"#E2E8F0" }}>🧤 Smart Glove Connection</div>
          <div style={{ fontSize:11, color:"#94A3B8", marginTop:2 }}>Web Bluetooth — no app needed</div>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:6, background:"rgba(255,255,255,0.1)", borderRadius:20, padding:"4px 12px" }}>
          <div style={{ width:8, height:8, borderRadius:"50%", background:sc, boxShadow:btStatus==="connected"?`0 0 8px ${sc}`:undefined }} />
          <span style={{ fontSize:11, color:"#E2E8F0", fontWeight:600 }}>{statusLabels[btStatus]}</span>
        </div>
      </div>

      {/* Connect Button */}
      {btStatus === "idle" || btStatus === "error" ? (
        <div>
          <button onClick={onConnect} style={{ width:"100%", padding:"14px", borderRadius:12, border:"none", background:"linear-gradient(135deg,#6366F1,#8B5CF6)", color:"#fff", fontWeight:700, fontSize:15, cursor:"pointer", fontFamily:"inherit", boxShadow:"0 4px 20px rgba(99,102,241,0.4)", marginBottom:10 }}>
            🔵 Connect Smart Glove
          </button>
          {btStatus === "error" && (
            <div style={{ background:"rgba(239,68,68,.15)", borderRadius:10, padding:"10px 14px", marginBottom:10, border:"1px solid rgba(239,68,68,.3)" }}>
              <div style={{ fontSize:12, color:"#FCA5A5", fontWeight:600, marginBottom:3 }}>⚠️ Blocked in preview mode</div>
              <div style={{ fontSize:11, color:"#94A3B8", lineHeight:1.6 }}>
                Web Bluetooth is blocked inside Claude's preview.<br/>
                <b style={{color:"#E2E8F0"}}>✅ Works on your Vercel site:</b><br/>
                <span style={{color:"#A5B4FC"}}>glove-indol.vercel.app → Patient tab → Connect Glove</span>
              </div>
            </div>
          )}
        </div>
      ) : btStatus === "scanning" ? (
        <button disabled style={{ width:"100%", padding:"14px", borderRadius:12, border:"none", background:"linear-gradient(135deg,#F59E0B,#EF4444)", color:"#fff", fontWeight:700, fontSize:15, fontFamily:"inherit", marginBottom:10, opacity:0.9 }}>
          🔄 Scanning for HC-05... Please wait
        </button>
      ) : (
        <button onClick={onDisconnect} style={{ width:"100%", padding:"14px", borderRadius:12, border:"none", background:"linear-gradient(135deg,#10B981,#059669)", color:"#fff", fontWeight:700, fontSize:15, cursor:"pointer", fontFamily:"inherit", boxShadow:"0 4px 20px rgba(16,185,129,0.4)", marginBottom:10 }}>
          ✅ {btDevice?.name || "HC-05"} Connected — Tap to Disconnect
        </button>
      )}

      {/* Sensor Bars */}
      {btStatus === "connected" && (
        <div style={{ marginBottom:10 }}>
          <div style={{ fontSize:11, color:"#94A3B8", fontWeight:600, textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:8 }}>Live Flex Sensor Values</div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(5,1fr)", gap:8 }}>
            {["Thumb","Index","Middle","Ring","Pinky"].map((label,i) => {
              const colors = ["#6366F1","#8B5CF6","#EC4899","#F59E0B","#10B981"];
              const pct = Math.min(100, Math.round((sensorVals[i]/1023)*100));
              return (
                <div key={i} style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:4 }}>
                  <div style={{ width:"100%", height:56, background:"rgba(255,255,255,0.1)", borderRadius:6, display:"flex", alignItems:"flex-end", overflow:"hidden" }}>
                    <div style={{ width:"100%", height:`${pct}%`, background:colors[i], borderRadius:6, transition:"height 0.4s" }} />
                  </div>
                  <div style={{ fontSize:11, fontWeight:700, color:colors[i] }}>{sensorVals[i]}</div>
                  <div style={{ fontSize:9, color:"#94A3B8" }}>{label}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Last Gesture Received */}
      {lastBtGesture && (
        <div style={{ background:"rgba(255,255,255,0.08)", borderRadius:10, padding:"10px 14px", marginBottom:10, display:"flex", alignItems:"center", gap:10 }}>
          <span style={{ fontSize:24 }}>{GESTURES.find(g=>g.id===lastBtGesture)?.emoji || "🤚"}</span>
          <div>
            <div style={{ fontSize:13, fontWeight:700, color:"#E2E8F0" }}>Last: {lastBtGesture}</div>
            <div style={{ fontSize:11, color:"#94A3B8" }}>Received via Bluetooth · {now()}</div>
          </div>
        </div>
      )}

      {/* Connection Log */}
      <div>
        <div style={{ fontSize:11, color:"#64748B", fontWeight:600, textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:6 }}>Connection Log</div>
        <div style={{ background:"rgba(0,0,0,0.4)", borderRadius:8, padding:"8px 12px", maxHeight:100, overflowY:"auto" }}>
          {btLog.length === 0
            ? <div style={{ fontSize:11, color:"#475569" }}>No activity yet...</div>
            : btLog.map((l,i) => (
              <div key={i} style={{ fontSize:11, color: l.type==="success"?"#34D399":l.type==="error"?"#F87171":l.type==="gesture"?"#818CF8":"#94A3B8", padding:"2px 0", borderBottom:"1px solid rgba(255,255,255,0.05)" }}>
                [{l.time}] {l.msg}
              </div>
            ))
          }
        </div>
      </div>

      {/* Help text */}
      <div style={{ marginTop:10, fontSize:11, color:"#475569", textAlign:"center" }}>
        ⚠️ Use <b style={{color:"#94A3B8"}}>Chrome</b> or <b style={{color:"#94A3B8"}}>Android Chrome</b> for Web Bluetooth support
      </div>
    </div>
  );
}

// ── ABOUT MODAL ──
function AboutModal({ onClose }) {
  const [vis,setVis]=useState(false);
  useEffect(()=>{ setTimeout(()=>setVis(true),10); },[]);
  function close(){ setVis(false); setTimeout(onClose,250); }
  return (
    <div onClick={e=>e.target===e.currentTarget&&close()} style={{position:"fixed",inset:0,background:`rgba(0,0,0,${vis?.4:0})`,zIndex:999,display:"flex",justifyContent:"flex-end",alignItems:"flex-start",transition:"background .25s"}}>
      <div style={{background:"#fff",width:360,maxHeight:"100vh",overflowY:"auto",boxShadow:"-8px 0 40px rgba(0,0,0,.15)",transform:vis?"translateX(0)":"translateX(100%)",transition:"transform .3s cubic-bezier(.4,0,.2,1)",paddingBottom:24}}>
        {/* Header */}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"18px 20px",borderBottom:"1px solid #F0F0F0",position:"sticky",top:0,background:"#fff",zIndex:1}}>
          <div style={{display:"flex",alignItems:"center",gap:8}}><span style={{fontSize:18}}>ℹ️</span><span style={{fontWeight:700,fontSize:17,color:"#1a1a1a"}}>About</span></div>
          <button onClick={close} style={{background:"#F4F4F4",border:"none",borderRadius:8,padding:"5px 14px",cursor:"pointer",fontSize:12,fontWeight:600,color:"#555",fontFamily:"inherit"}}>✕ Close</button>
        </div>
        <div style={{padding:"20px"}}>
          {/* About card */}
          <div style={{background:"#F8FAFC",borderRadius:14,padding:"18px",marginBottom:20,border:"1px solid #E8E8E8"}}>
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
              <span style={{fontSize:26}}>🧤</span>
              <div><div style={{fontWeight:700,fontSize:15,color:"#1a1a1a"}}>About the Smart Glove</div><div style={{fontSize:11,color:"#94A3B8",marginTop:1}}>How it works</div></div>
            </div>
            <p style={{fontSize:13,color:"#475569",lineHeight:1.75,margin:0}}>
              The <b style={{color:"#3C3489"}}>AI-Powered Smart Glove</b> is a wearable IoT device designed to help patients who have difficulty speaking or moving communicate their needs effortlessly. Flex sensors detect hand gestures, processed by Arduino/ESP32 and sent wirelessly via Bluetooth (HC-05).
            </p>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginTop:16}}>
              {[
                {icon:"👋",text:"8 gesture commands (Water, Food, Pain, SOS...)"},
                {icon:"📡",text:"Bluetooth real-time alerts to nurses & doctors"},
                {icon:"🔊",text:"Text-to-speech for non-verbal communication"},
                {icon:"🤖",text:"Health assistant for guardians"},
              ].map((f,i)=>(
                <div key={i} style={{background:"#fff",borderRadius:10,padding:"11px 10px",border:"1px solid #E8E8E8",display:"flex",alignItems:"flex-start",gap:8}}>
                  <span style={{fontSize:18,flexShrink:0}}>{f.icon}</span>
                  <span style={{fontSize:11,color:"#475569",lineHeight:1.5}}>{f.text}</span>
                </div>
              ))}
            </div>
          </div>
          {/* Team */}
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:16}}>
            <span style={{fontSize:20}}>👥</span>
            <div><div style={{fontWeight:700,fontSize:15,color:"#1a1a1a"}}>Team Members</div><div style={{fontSize:11,color:"#94A3B8"}}>VTU Final Year Project · 2026</div></div>
          </div>
          {[
            {name:"Malavika",    role:"UI/UX Design, Hardware Integration",       bg:"#F0FDF4",border:"#BBF7D0",nameCol:"#166534",roleCol:"#4B5563",av:"🎨",avBg:"#16A34A"},
            {name:"Bharath M K", role:"Frontend Development, Arduino Programming", bg:"#1E3A5F",border:"#1E3A5F",nameCol:"#F1F5F9",roleCol:"#94A3B8",av:"💻",avBg:"#2563EB"},
            {name:"Darshan D P", role:"Backend Development",                       bg:"#1E3A5F",border:"#1E3A5F",nameCol:"#F1F5F9",roleCol:"#94A3B8",av:"⚙️",avBg:"#7C3AED"},
          ].map((m,i)=>(
            <div key={i} style={{display:"flex",alignItems:"center",gap:14,padding:"14px 16px",borderRadius:14,background:m.bg,border:`1px solid ${m.border}`,marginBottom:10,transition:"transform .15s"}}>
              <div style={{width:46,height:46,borderRadius:"50%",background:m.avBg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,flexShrink:0}}>{m.av}</div>
              <div><div style={{fontWeight:700,fontSize:15,color:m.nameCol}}>{m.name}</div><div style={{fontSize:12,color:m.roleCol,marginTop:2}}>{m.role}</div></div>
            </div>
          ))}
          <div style={{marginTop:16,textAlign:"center",fontSize:11,color:"#94A3B8"}}>VTU Final Year Project · Smart Glove for Patient Care</div>
        </div>
      </div>
    </div>
  );
}

// ── ALERT CARD ──
function AlertCard({alert,onAttend,btnLabel="Attend →"}){
  const pc=gpc(alert.priority);
  return (
    <div style={{...S.card({background:pc.bg}),borderLeft:"4px solid "+pc.border,display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,animation:"slideIn .3s ease"}}>
      <div>
        <Badge label={alert.priority==="urgent"?"🚨 URGENT":alert.priority.toUpperCase()} color={pc.text} bg={`${pc.border}22`}/>
        <div style={{fontWeight:700,fontSize:15,color:"#1a1a1a",margin:"4px 0 2px"}}>{alert.emoji} {alert.gesture} — Bed {alert.bed}</div>
        <div style={{fontSize:12,color:"#666"}}>{alert.patient}</div>
      </div>
      {onAttend&&<button style={S.btn("#3C3489","#fff",{flexShrink:0})} onClick={()=>onAttend(alert.id)}>{btnLabel}</button>}
    </div>
  );
}

// ── VITAL CARD ──
function VitalCard({icon,label,value,unit,status}){
  const sc=status==="warning"?PC.medium:status==="critical"?PC.urgent:PC.info;
  return (
    <div style={{...S.card({marginBottom:0,background:sc.bg,border:"1.5px solid "+sc.border})}}>
      <div style={{fontSize:22,marginBottom:4}}>{icon}</div>
      <div style={{fontSize:11,fontWeight:700,color:sc.text,marginBottom:2}}>{label}</div>
      <div style={{fontSize:22,fontWeight:800,color:sc.text,lineHeight:1}}>{value}</div>
      <div style={{fontSize:11,color:sc.text,marginTop:2}}>{unit}</div>
      <div style={{height:4,background:"rgba(255,255,255,.4)",borderRadius:2,margin:"8px 0 6px"}}><div style={{height:"100%",borderRadius:2,background:sc.border,width:status==="critical"?"85%":status==="warning"?"60%":"35%",transition:"width .6s"}}/></div>
      <Badge label={status==="critical"?"🚨 High":status==="warning"?"⚠️ Elevated":"✓ Normal"} color={sc.text} bg={`${sc.border}22`}/>
    </div>
  );
}

// ── PATIENT DASHBOARD ──
function PatientDash({onGesture,alerts}){
  const [history,setHistory]=useState([
    {gesture:"HELLO",emoji:"👋",time:"9:00 AM",priority:"info"},
    {gesture:"WATER",emoji:"💧",time:"9:45 AM",priority:"normal"},
    {gesture:"I AM FINE",emoji:"👍",time:"11:00 AM",priority:"info"},
  ]);
  const [sentence,setSentence]=useState([]);
  const [auto,setAuto]=useState(false);
  const autoRef=useRef(null);
  const lg=history[0];

  const fire=useCallback(g=>{
    onGesture(g);
    setSentence(s=>[...s,{word:g.label,source:"glove"}]);
    setHistory(h=>[{gesture:g.id,emoji:g.emoji,time:now(),priority:g.priority},...h.slice(0,9)]);
    speak(g.label);
    if(g.priority==="urgent"){playBeep();}
  },[onGesture]);

  useEffect(()=>{
    if(auto){ autoRef.current=setInterval(()=>fire(GESTURES[Math.floor(Math.random()*GESTURES.length)]),6000); }
    return()=>clearInterval(autoRef.current);
  },[auto,fire]);

  const lc=gpc(lg?.priority||"info");
  return (
    <div>
      {/* Gesture Display */}
      <div style={{...S.card({background:lc.bg,border:"2px solid "+lc.border,textAlign:"center",padding:"2rem"})}}>
        <div style={{fontSize:52,animation:"bounce .5s",marginBottom:8}}>{lg?.emoji||"🖐️"}</div>
        <div style={{fontSize:28,fontWeight:800,color:"#1a1a1a",marginBottom:4}}>{lg?.gesture||"Waiting for gesture..."}</div>
        <div style={{fontSize:13,color:"#888",marginBottom:10}}>{lg?.time||"No gesture yet"}</div>
        <Badge label="● Demo Mode" color="#378ADD" bg="#DBEAFE"/>
      </div>
      {/* Sentence Builder */}
      <div style={S.card()}>
        <SL mt="0">📝 Sentence Builder</SL>
        <div style={{minHeight:48,background:"#F8FAFC",borderRadius:10,border:"1px solid #E2E8F0",padding:"10px 12px",display:"flex",flexWrap:"wrap",gap:6,alignItems:"center",marginBottom:10}}>
          {sentence.length===0?<span style={{color:"#CBD5E1",fontSize:13}}>Your sentence appears here...</span>
            :sentence.map((w,i)=>(
              <button key={i} onClick={()=>setSentence(s=>s.filter((_,j)=>j!==i))}
                style={{display:"inline-flex",alignItems:"center",gap:5,background:"#E0F2FE",color:"#0369A1",border:"none",borderRadius:8,padding:"4px 10px",fontWeight:600,fontSize:13,cursor:"pointer"}}>
                {w.word} <span style={{fontSize:9}}>🧤</span> <span style={{opacity:.6,fontSize:11}}>✕</span>
              </button>
            ))}
        </div>
        <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
          <button style={S.btn("#166534","#DCFCE7")} onClick={()=>speak(sentence.map(w=>w.word).join(" "))}>🔊 Speak</button>
          <button style={S.btn()} onClick={()=>setSentence(s=>s.slice(0,-1))}>↩ Undo</button>
          <button style={S.btn("#991B1B","#FEE2E2")} onClick={()=>setSentence([])}>✕ Clear</button>
        </div>
      </div>
      {/* Demo Buttons */}
      <div style={S.card()}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
          <SL mt="0">🎮 Simulate Gesture</SL>
          <label style={{display:"flex",alignItems:"center",gap:6,fontSize:12,cursor:"pointer",color:"#64748B"}}>
            <input type="checkbox" checked={auto} onChange={e=>setAuto(e.target.checked)}/> Auto Demo
          </label>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8}}>
          {GESTURES.map(g=>{ const pc=gpc(g.priority); return (
            <button key={g.id} onClick={()=>fire(g)}
              style={{padding:"10px 4px",borderRadius:10,border:"1.5px solid "+pc.border,background:pc.bg,color:pc.text,fontWeight:600,fontSize:11,cursor:"pointer",fontFamily:"inherit",textAlign:"center",transition:"transform .1s",display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
              <span style={{fontSize:20}}>{g.emoji}</span>
              <span style={{fontSize:10,fontWeight:700}}>{g.label}</span>
            </button>
          );})}
        </div>
      </div>
      {/* History */}
      <div style={S.card()}>
        <SL mt="0">📋 Gesture History</SL>
        {history.map((h,i)=>{ const pc=gpc(h.priority); return (
          <div key={i} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 0",borderBottom:i<history.length-1?"1px solid #F1F5F9":"none"}}>
            <span style={{fontSize:18}}>{h.emoji}</span>
            <span style={{flex:1,fontWeight:600,fontSize:13}}>{h.gesture}</span>
            <Badge label={h.priority} color={pc.text} bg={pc.bg}/>
            <span style={{fontSize:11,color:"#94A3B8"}}>{h.time}</span>
          </div>
        );})}
      </div>
    </div>
  );
}

// ── NURSE DASHBOARD ──
function NurseDash({alerts,onAttend}){
  const myAlerts=alerts.filter(a=>a.routes.includes("nurse"));
  const [attended,setAttended]=useState([]);
  const [vitals,setVitals]=useState({sys:"",dia:"",sugar:"",pulse:"",temp:""});
  const [log,setLog]=useState([
    {time:"8:00 AM",bp:"148/92",sugar:126,pulse:80,temp:98.4},
    {time:"11:00 AM",bp:"145/90",sugar:180,pulse:78,temp:98.5},
  ]);
  function attend(id){ const a=myAlerts.find(x=>x.id===id); if(a)setAttended(p=>[{...a,at:now()},...p]); onAttend(id); }
  function save(){ if(!vitals.sys)return; setLog(l=>[{time:now(),bp:`${vitals.sys}/${vitals.dia}`,sugar:+vitals.sugar,pulse:+vitals.pulse,temp:+vitals.temp},...l]); setVitals({sys:"",dia:"",sugar:"",pulse:"",temp:""}); }
  return (
    <div>
      <div style={{fontWeight:800,fontSize:18,marginBottom:14,color:"#1E293B"}}>👩‍⚕️ Nurse Dashboard</div>
      <SL mt="0">🔔 Active Alerts ({myAlerts.length})</SL>
      {myAlerts.length===0?<div style={{...S.card({background:"#F8FAFC"}),textAlign:"center",color:"#94A3B8",padding:"2rem"}}>✓ No pending alerts</div>
        :myAlerts.map(a=><AlertCard key={a.id} alert={a} onAttend={attend}/>)}
      <SL>🩺 Log Vitals</SL>
      <div style={S.card()}>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:12}}>
          {[["Systolic BP","sys","120"],["Diastolic BP","dia","80"],["Blood Sugar","sugar","140"],["Pulse (bpm)","pulse","75"],["Temp °F","temp","98.6"]].map(([l,k,ph])=>(
            <div key={k}><div style={{fontSize:11,color:"#64748B",marginBottom:4,fontWeight:600}}>{l}</div>
            <input type="number" placeholder={ph} value={vitals[k]} onChange={e=>setVitals(v=>({...v,[k]:e.target.value}))} style={{width:"100%",padding:"9px 10px",borderRadius:10,border:"1.5px solid #E2E8F0",fontSize:14,fontFamily:"inherit",boxSizing:"border-box",outline:"none"}}/></div>
          ))}
        </div>
        <button style={S.btn()} onClick={save}>+ Save Reading</button>
      </div>
      <SL>📊 Vitals Log</SL>
      <div style={S.card({padding:0,overflow:"hidden"})}>
        <table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}>
          <thead><tr style={{background:"#F8FAFC"}}>{["Time","BP","Sugar","Pulse","Temp"].map(h=><th key={h} style={{padding:"10px 14px",textAlign:"left",fontSize:11,color:"#94A3B8",fontWeight:700,borderBottom:"1px solid #E2E8F0"}}>{h}</th>)}</tr></thead>
          <tbody>{log.map((v,i)=><tr key={i} style={{borderBottom:"1px solid #F8FAFC",transition:"background .15s"}}><td style={{padding:"9px 14px",color:"#94A3B8"}}>{v.time}</td><td style={{padding:"9px 14px",fontWeight:700,color:parseInt(v.bp)>130?"#DC2626":"#16A34A"}}>{v.bp}</td><td style={{padding:"9px 14px",fontWeight:700,color:v.sugar>200?"#DC2626":v.sugar>126?"#D97706":"#16A34A"}}>{v.sugar}</td><td style={{padding:"9px 14px"}}>{v.pulse}</td><td style={{padding:"9px 14px"}}>{v.temp}</td></tr>)}</tbody>
        </table>
      </div>
      {attended.length>0&&<>{<SL>✅ Attended Today</SL>}{attended.map((a,i)=><div key={i} style={{...S.card({background:"#F0FDF4",border:"1px solid #86EFAC"}),display:"flex",justifyContent:"space-between",alignItems:"center"}}><span style={{fontWeight:600,fontSize:13}}>{a.emoji} {a.gesture} — Bed {a.bed}</span><span style={{fontSize:12,color:"#166534"}}>Attended {a.at}</span></div>)}</>}
    </div>
  );
}

// ── DOCTOR DASHBOARD ──
function DoctorDash({alerts,onAttend}){
  const myAlerts=alerts.filter(a=>a.routes.includes("doctor"));
  const v=PATIENT.vitals;
  return (
    <div>
      <div style={{fontWeight:800,fontSize:18,marginBottom:14,color:"#1E293B"}}>👨‍⚕️ Doctor Dashboard</div>
      <SL mt="0">🚨 Critical Alerts ({myAlerts.length})</SL>
      {myAlerts.length===0?<div style={{...S.card({background:"#F8FAFC"}),textAlign:"center",color:"#94A3B8",padding:"2rem"}}>No critical alerts</div>
        :myAlerts.map(a=><AlertCard key={a.id} alert={a} onAttend={onAttend} btnLabel="Acknowledge"/>)}
      <SL>🩺 Patient Vitals — {PATIENT.name}</SL>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:14}}>
        <VitalCard icon="❤️" label="Blood Pressure" value={v.bp}    unit="mmHg"  status="warning"/>
        <VitalCard icon="🩸" label="Blood Sugar"    value={v.sugar} unit="mg/dL" status="warning"/>
        <VitalCard icon="💓" label="Pulse"          value={v.pulse} unit="bpm"   status="normal"/>
        <VitalCard icon="🌡️" label="Temperature"    value={v.temp}  unit="°F"    status="normal"/>
      </div>
      <SL>📈 BP Trend</SL>
      <div style={S.card()}>
        {[{t:"8:00 AM",bp:"148/92"},{t:"11:00 AM",bp:"145/90"},{t:"2:00 PM",bp:"142/88"}].map((v,i)=>(
          <div key={i} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 0",borderBottom:i<2?"1px solid #F1F5F9":"none"}}>
            <span style={{fontSize:12,color:"#94A3B8",minWidth:60}}>{v.t}</span>
            <div style={{flex:1,height:8,borderRadius:4,background:"#F1F5F9",overflow:"hidden"}}><div style={{height:"100%",borderRadius:4,background:"#EF4444",width:`${(parseInt(v.bp)/180)*100}%`,transition:"width .6s"}}/></div>
            <span style={{fontSize:13,fontWeight:700,color:"#DC2626",minWidth:58}}>{v.bp}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── SANITATION DASHBOARD ──
function SanitationDash({alerts,onAttend}){
  const myAlerts=alerts.filter(a=>a.routes.includes("sanitation"));
  const [done,setDone]=useState([]);
  function markDone(id){ const a=myAlerts.find(x=>x.id===id); if(a)setDone(d=>[{...a,at:now()},...d]); onAttend(id); }
  return (
    <div>
      <div style={{fontWeight:800,fontSize:18,marginBottom:14,color:"#1E293B"}}>🧹 Sanitation Dashboard</div>
      <SL mt="0">🔔 Tasks Pending ({myAlerts.length})</SL>
      {myAlerts.length===0
        ?<div style={{...S.card({background:"#F0FDF4",border:"1.5px solid #86EFAC"}),textAlign:"center",padding:"2.5rem"}}><div style={{fontSize:36,marginBottom:8}}>✅</div><div style={{fontWeight:700,color:"#166534"}}>All tasks done!</div></div>
        :myAlerts.map(a=><AlertCard key={a.id} alert={a} onAttend={markDone} btnLabel="Mark Done ✓"/>)}
      {done.length>0&&<>{<SL>✅ Done Today</SL>}{done.map((d,i)=><div key={i} style={{...S.card({background:"#F0FDF4",border:"1px solid #86EFAC"}),display:"flex",justifyContent:"space-between"}}><span style={{fontWeight:600}}>{d.emoji} {d.gesture}</span><span style={{fontSize:12,color:"#166534"}}>Done {d.at}</span></div>)}</>}
    </div>
  );
}

// ── GUARDIAN DASHBOARD ──
function GuardianDash({alerts}){
  const [tab,setTab]=useState("overview");
  // ── Hospital Search State ──
  const [hospSearch, setHospSearch]     = useState("");
  const [hospResults, setHospResults]   = useState([]);
  const [hospLoading, setHospLoading]   = useState(false);
  const [hospError, setHospError]       = useState("");
  const [hospSearched, setHospSearched] = useState("");
  const [hospFilter, setHospFilter]     = useState("all");
  const [savedHospitals, setSavedHospitals] = useState([]);
  const [saveForm, setSaveForm]         = useState({name:"",phone:"",area:""});
  const [showSaveForm, setShowSaveForm] = useState(false);

  async function searchHospitals(cityOverride) {
    const city = (cityOverride || hospSearch).trim();
    if (!city) return;
    setHospLoading(true); setHospError(""); setHospResults([]); setHospSearched(city); setHospFilter("all");
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({
          model:"claude-sonnet-4-6", max_tokens:1500,
          system:`You are a hospital directory for India. Return a JSON array of 6 real hospitals for the given city. Each object must have: name (string), area (string), phone (string - real Indian phone number if confident, else ""), spec (string), type ("Govt" or "Private"), emergency (boolean). Return ONLY the raw JSON array, no markdown.`,
          messages:[{ role:"user", content:`Hospitals in ${city}, India. JSON only.` }]
        })
      });
      const data = await res.json();
      const text = data.content?.[0]?.text || "[]";
      const match = text.match(/\[[\s\S]*\]/);
      if (!match) throw new Error("No JSON");
      const hospitals = JSON.parse(match[0]);
      if (!Array.isArray(hospitals) || hospitals.length===0) { setHospError("No hospitals found. Try a different city."); }
      else { setHospResults(hospitals.map(h=>({...h, phone:(h.phone||"").replace(/[\s\-()]/g,"").replace(/^\+91/,"0")||""}))); }
    } catch(e) { setHospError("Could not load hospitals. Please try again."); }
    setHospLoading(false);
  }
  function addSavedHospital(){ if(!saveForm.name.trim())return; setSavedHospitals(s=>[...s,{...saveForm}]); setSaveForm({name:"",phone:"",area:""}); setShowSaveForm(false); }
  function removeSavedHospital(idx){ setSavedHospitals(s=>s.filter((_,i)=>i!==idx)); }


  const [pharmSearch,setPharmSearch]=useState("Paracetamol 500mg");
  const [aiChat,setAiChat]=useState([]);
  const [aiInput,setAiInput]=useState("");
  const [aiLoading,setAiLoading]=useState(false);
  const [emergMsg,setEmergMsg]=useState("");
  const [medicines,setMedicines]=useState([
    {name:"Paracetamol 500mg",times:["8:00 AM","2:00 PM","9:00 PM"],taken:[true,false,false]},
    {name:"Amoxicillin 250mg", times:["8:30 AM","2:30 PM","9:30 PM"],taken:[true,false,false]},
  ]);
  const myAlerts=alerts.filter(a=>a.routes.includes("guardian"));
  const v=PATIENT.vitals;

  async function askAI(q){
    if(!q.trim())return;
    setAiChat(c=>[...c,{role:"user",content:q}]); setAiInput(""); setAiLoading(true);
    try{
      const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:"claude-sonnet-4-6",max_tokens:600,system:`Medical assistant for ${PATIENT.name}, ${PATIENT.age}yrs, BP:${v.bp}(HIGH), Sugar:${v.sugar}mg/dL(ELEVATED). Answer simply in 2 sentences. Respond in same language as user.`,messages:[{role:"user",content:q}]})});
      const d=await r.json();
      setAiChat(c=>[...c,{role:"assistant",content:d.content?.[0]?.text||"No response."}]);
    }catch(e){setAiChat(c=>[...c,{role:"assistant",content:"Unable to connect to AI."}]);}
    setAiLoading(false);
  }

  const TABS=[
    {id:"overview", emoji:"🏠",label:"Overview"},
    {id:"medicines",emoji:"💊",label:"Medicines"},
    {id:"pharmacy", emoji:"🛒",label:"Pharmacy"},
    {id:"hospitals",emoji:"🏥",label:"Hospitals"},
    {id:"ai",       emoji:"🤖",label:"AI Chat"},
    {id:"emergency",emoji:"🚨",label:"Emergency"},
  ];

  return (
    <div>
      {/* Patient header */}
      <div style={{...S.card({background:"linear-gradient(135deg,#EEF2FF,#DBEAFE)",border:"1.5px solid #C7D2FE"}),display:"flex",alignItems:"center",gap:14}}>
        <div style={{width:52,height:52,borderRadius:"50%",background:"#818CF8",display:"flex",alignItems:"center",justifyContent:"center",fontSize:24,flexShrink:0}}>👨</div>
        <div>
          <div style={{fontWeight:800,fontSize:17,color:"#1E1B4B"}}>{PATIENT.name}</div>
          <div style={{fontSize:12,color:"#4338CA",marginTop:2}}>Bed {PATIENT.bed} · Ward {PATIENT.ward} · {PATIENT.doctor}</div>
          {myAlerts.length>0&&<Badge label={`${myAlerts.length} new alerts`} color="#DC2626" bg="#FEE2E2"/>}
        </div>
      </div>
      {/* Tabs */}
      <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:14}}>
        {TABS.map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)}
            style={{padding:"7px 14px",borderRadius:20,border:"1.5px solid "+(tab===t.id?"#4F46E5":"#E2E8F0"),background:tab===t.id?"#EEF2FF":"#fff",color:tab===t.id?"#4F46E5":"#64748B",fontWeight:700,fontSize:12,cursor:"pointer",fontFamily:"inherit",transition:"all .15s"}}>
            {t.emoji} {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab==="overview"&&<>
        {myAlerts.length>0&&<>{<SL mt="0">🔔 Alerts</SL>}{myAlerts.map(a=><AlertCard key={a.id} alert={a}/>)}</>}
        <SL mt="0">🩺 Live Vitals</SL>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:14}}>
          <VitalCard icon="❤️" label="Blood Pressure" value={v.bp}    unit="mmHg"  status="warning"/>
          <VitalCard icon="🩸" label="Blood Sugar"    value={v.sugar} unit="mg/dL" status="warning"/>
          <VitalCard icon="💓" label="Pulse"          value={v.pulse} unit="bpm"   status="normal"/>
          <VitalCard icon="🌡️" label="Temperature"    value={v.temp}  unit="°F"    status="normal"/>
        </div>
        <SL>📅 Next Appointment</SL>
        <div style={{...S.card({background:"#EFF6FF",border:"1.5px solid #BFDBFE",borderLeft:"4px solid #3B82F6"}),display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:10}}>
          <div><div style={{fontWeight:700,color:"#1D4ED8"}}>{PATIENT.doctor} — City Hospital OPD</div><div style={{fontSize:12,color:"#2563EB",marginTop:3}}>28 June 2026 · 10:30 AM</div></div>
          <Badge label="4 days away" color="#1D4ED8" bg="#DBEAFE"/>
        </div>
      </>}

      {/* MEDICINES */}
      {tab==="medicines"&&<>
        <SL mt="0">💊 Medicine Schedule</SL>
        {medicines.map((med,mi)=>(
          <div key={mi} style={S.card()}>
            <div style={{fontWeight:700,fontSize:14,color:"#1E293B",marginBottom:10}}>💊 {med.name}</div>
            {med.times.map((t,ti)=>(
              <div key={ti} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"8px 0",borderBottom:ti<med.times.length-1?"1px solid #F1F5F9":"none"}}>
                <div style={{display:"flex",alignItems:"center",gap:10}}>
                  <div style={{width:8,height:8,borderRadius:"50%",background:med.taken[ti]?"#16A34A":"#CBD5E1"}}/>
                  <span style={{fontSize:13,color:"#374151"}}>{t}</span>
                </div>
                {med.taken[ti]
                  ?<Badge label="✓ Taken" color="#166534" bg="#DCFCE7"/>
                  :<button style={S.btn("#1D4ED8","#DBEAFE",{fontSize:11,padding:"4px 10px"})} onClick={()=>setMedicines(ms=>ms.map((m,i)=>i===mi?{...m,taken:m.taken.map((t2,j)=>j===ti?true:t2)}:m))}>Mark Taken</button>}
              </div>
            ))}
          </div>
        ))}
      </>}

      {/* PHARMACY */}
      {tab==="pharmacy"&&<>
        <SL mt="0">🛒 10-Min Medicine Delivery</SL>
        <div style={{display:"flex",gap:8,marginBottom:12}}>
          <input value={pharmSearch} onChange={e=>setPharmSearch(e.target.value)} style={{flex:1,padding:"10px 14px",borderRadius:10,border:"1.5px solid #E2E8F0",fontSize:13,fontFamily:"inherit",outline:"none"}}/>
          <button style={S.btn()}>🔍</button>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          {PLATFORMS.map(p=>{ const base=22; const price=Math.round(base*p.price); return (
            <div key={p.id} style={{borderRadius:14,padding:"14px",border:"1.5px solid "+p.color+"44",background:p.bg}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
                <span style={{fontSize:20}}>{p.emoji}</span>
                <span style={{fontSize:10,fontWeight:700,background:"rgba(255,255,255,.8)",borderRadius:8,padding:"2px 7px",color:"#166534"}}>🕐 {p.time}</span>
              </div>
              <div style={{fontWeight:700,fontSize:14,marginBottom:6,color:"#1E293B"}}>{p.name}</div>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-end",marginBottom:10}}>
                <div><div style={{fontWeight:800,fontSize:20,color:"#1E293B"}}>₹{price}</div><div style={{fontSize:11,color:"#94A3B8",textDecoration:"line-through"}}>₹{base}</div></div>
                <span style={{fontSize:11,fontWeight:700,background:p.color,color:"#fff",borderRadius:6,padding:"2px 8px"}}>{p.discount} off</span>
              </div>
              <button onClick={()=>window.open((p.id==="blinkit"?"https://blinkit.com/s/?q=":p.id==="zepto"?"https://www.zeptonow.com/search?query=":p.id==="1mg"?"https://www.1mg.com/search/all?name=":"https://www.netmeds.com/catalogsearch/result?q=")+encodeURIComponent(pharmSearch),"_blank")}
                style={{width:"100%",padding:"8px",borderRadius:10,border:"none",background:p.color,color:"#fff",fontWeight:700,fontSize:13,cursor:"pointer",fontFamily:"inherit"}}>Buy →</button>
            </div>
          );})}
        </div>
      </>}

      {/* HOSPITALS */}
      {tab==="hospitals"&&<>
        <div style={{background:"#fff",borderRadius:16,border:"1px solid #E8E8E8",padding:"1.25rem",marginBottom:10,boxShadow:"0 2px 12px rgba(0,0,0,.06)"}}>
          <div style={{fontWeight:700,fontSize:15,color:"#1E293B",marginBottom:4}}>🏥 Find Hospitals</div>
          <div style={{fontSize:12,color:"#94A3B8",marginBottom:12}}>Search any city in India — AI fetches real hospitals instantly</div>
          <div style={{display:"flex",gap:8,marginBottom:10}}>
            <input value={hospSearch} onChange={e=>setHospSearch(e.target.value)} onKeyDown={e=>e.key==="Enter"&&searchHospitals()}
              placeholder="Enter any city: Mysuru, Shivamogga, Bangalore..."
              style={{flex:1,padding:"11px 14px",borderRadius:10,border:"1.5px solid #E2E8F0",fontSize:13,fontFamily:"inherit",outline:"none"}}/>
            <button onClick={()=>searchHospitals()} disabled={hospLoading||!hospSearch.trim()}
              style={{padding:"11px 18px",borderRadius:10,border:"none",background:hospSearch.trim()?"#4F46E5":"#E2E8F0",color:hospSearch.trim()?"#fff":"#94A3B8",fontWeight:700,fontSize:13,cursor:hospSearch.trim()?"pointer":"default",fontFamily:"inherit"}}>
              {hospLoading?"🔄":"🔍 Search"}
            </button>
          </div>
          <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
            {["Mysuru","Shivamogga","Bangalore","Hassan","Mandya","Mangalore","Hubli","Haveri"].map(city=>(
              <button key={city} onClick={()=>{setHospSearch(city);searchHospitals(city);}}
                style={{padding:"4px 10px",borderRadius:16,border:"1.5px solid "+(hospSearched===city?"#4F46E5":"#E2E8F0"),background:hospSearched===city?"#EEF2FF":"#F8FAFC",fontSize:11,cursor:"pointer",fontFamily:"inherit",color:hospSearched===city?"#4F46E5":"#64748B",fontWeight:hospSearched===city?700:400}}>
                📍 {city}
              </button>
            ))}
          </div>
        </div>

        {hospLoading&&(
          <div style={{background:"#EEF2FF",borderRadius:16,border:"1.5px solid #C7D2FE",padding:"1.25rem",marginBottom:10,textAlign:"center"}}>
            <div style={{fontSize:32,marginBottom:8}}>🔍</div>
            <div style={{fontWeight:700,color:"#4F46E5",fontSize:15}}>Finding hospitals in {hospSearched}...</div>
            <div style={{fontSize:12,color:"#94A3B8",marginTop:4}}>Usually 3–5 seconds</div>
          </div>
        )}

        {!hospLoading&&hospError&&(
          <div style={{background:"#FEF3C7",borderRadius:16,border:"1.5px solid #FCD34D",padding:"1.25rem",marginBottom:10,textAlign:"center"}}>
            <div style={{fontSize:24,marginBottom:6}}>⚠️</div>
            <div style={{fontWeight:700,color:"#92400E",marginBottom:8}}>{hospError}</div>
            <button onClick={()=>searchHospitals(hospSearched)} style={{padding:"8px 16px",borderRadius:10,border:"1.5px solid #92400E33",background:"#FEF3C7",color:"#92400E",fontWeight:700,fontSize:13,cursor:"pointer",fontFamily:"inherit"}}>🔄 Try Again</button>
          </div>
        )}

        {!hospLoading&&hospResults.length>0&&(()=>{
          const filtered=hospFilter==="all"?hospResults:hospFilter==="govt"?hospResults.filter(h=>h.type==="Govt"):hospFilter==="private"?hospResults.filter(h=>h.type==="Private"):hospResults.filter(h=>h.emergency);
          return (
            <div>
              <div style={{background:"linear-gradient(135deg,#EEF2FF,#DBEAFE)",borderRadius:16,border:"1.5px solid #C7D2FE",padding:"1.25rem",marginBottom:10,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <div>
                  <div style={{fontWeight:700,fontSize:15,color:"#1E1B4B"}}>🏥 {hospResults.length} Hospitals in {hospSearched}</div>
                  <div style={{fontSize:12,color:"#4338CA",marginTop:2}}>Tap to call, book, or get directions</div>
                </div>
                <button onClick={()=>{setHospResults([]);setHospSearched("");setHospSearch("");}} style={{background:"rgba(79,70,229,.1)",border:"none",borderRadius:8,padding:"5px 12px",cursor:"pointer",fontSize:12,color:"#4F46E5",fontWeight:600,fontFamily:"inherit"}}>✕ Clear</button>
              </div>
              <div style={{display:"flex",gap:5,marginBottom:10,flexWrap:"wrap"}}>
                {[["all","All","#4F46E5","#EEF2FF"],["govt","Govt","#166534","#DCFCE7"],["private","Private","#92400E","#FEF3C7"],["emergency","🚨 Emergency","#991B1B","#FEE2E2"]].map(([f,label,c,bg])=>(
                  <button key={f} onClick={()=>setHospFilter(f)} style={{padding:"4px 12px",borderRadius:16,border:"1.5px solid "+(hospFilter===f?c:"#E2E8F0"),background:hospFilter===f?bg:"#fff",fontSize:11,fontWeight:600,cursor:"pointer",fontFamily:"inherit",color:hospFilter===f?c:"#94A3B8"}}>{label}</button>
                ))}
              </div>
              {filtered.map((h,i)=>{
                const isSaved=savedHospitals.some(x=>x.name===h.name);
                const bc=h.emergency?"#EF4444":h.type==="Govt"?"#16A34A":"#4F46E5";
                const waMsg="Hello "+h.name+", booking for "+PATIENT.name+". BP:"+v.bp+", Sugar:"+v.sugar+"mg/dL. Contact:+91"+PATIENT.guardianPhone+".";
                const ph=h.phone?(h.phone.startsWith("0")?h.phone.slice(1):h.phone):"";
                return (
                  <div key={i} style={{background:"#fff",borderRadius:16,border:"1px solid #E8E8E8",padding:"1.25rem",marginBottom:8,boxShadow:"0 2px 8px rgba(0,0,0,.05)",borderLeft:"4px solid "+bc}}>
                    <div style={{fontWeight:700,fontSize:14,color:"#0F172A",marginBottom:2}}>🏥 {h.name}</div>
                    {h.area&&<div style={{fontSize:12,color:"#64748B",marginBottom:6}}>📍 {h.area}, {hospSearched}</div>}
                    <div style={{display:"flex",flexWrap:"wrap",gap:5,marginBottom:8}}>
                      {h.spec&&<span style={{display:"inline-block",padding:"2px 9px",borderRadius:20,background:"#DBEAFE",color:"#1D4ED8",fontWeight:700,fontSize:10}}>{h.spec}</span>}
                      <span style={{display:"inline-block",padding:"2px 9px",borderRadius:20,background:h.type==="Govt"?"#DCFCE7":"#FEF3C7",color:h.type==="Govt"?"#166534":"#92400E",fontWeight:700,fontSize:10}}>{h.type==="Govt"?"🏛 Govt":"🏥 Private"}</span>
                      {h.emergency&&<span style={{display:"inline-block",padding:"2px 9px",borderRadius:20,background:"#FEE2E2",color:"#991B1B",fontWeight:700,fontSize:10}}>🚨 24hr Emergency</span>}
                    </div>
                    {h.phone?<div style={{fontSize:13,color:"#2563EB",fontWeight:600,marginBottom:8}}>📞 <a href={"tel:"+h.phone} style={{color:"#2563EB",textDecoration:"none"}}>{h.phone}</a></div>:<div style={{fontSize:12,color:"#CBD5E1",marginBottom:8}}>📞 Phone not available</div>}
                    <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                      {ph&&<button onClick={()=>window.open("https://wa.me/91"+ph+"?text="+encodeURIComponent(waMsg),"_blank")} style={{padding:"6px 12px",borderRadius:10,border:"1.5px solid #16603433",background:"#DCFCE7",color:"#166534",fontWeight:700,fontSize:11,cursor:"pointer",fontFamily:"inherit"}}>📱 WhatsApp</button>}
                      {h.phone&&<button onClick={()=>window.open("tel:"+h.phone)} style={{padding:"6px 12px",borderRadius:10,border:"1.5px solid #1D4ED833",background:"#DBEAFE",color:"#1D4ED8",fontWeight:700,fontSize:11,cursor:"pointer",fontFamily:"inherit"}}>📞 Call</button>}
                      <button onClick={()=>window.open("https://www.google.com/maps/search/"+encodeURIComponent(h.name+" "+hospSearched),"_blank")} style={{padding:"6px 12px",borderRadius:10,border:"1.5px solid #47556933",background:"#F1F5F9",color:"#475569",fontWeight:700,fontSize:11,cursor:"pointer",fontFamily:"inherit"}}>🗺 Maps</button>
                      {!isSaved?<button onClick={()=>setSavedHospitals(s=>[...s,{name:h.name,phone:h.phone||"",area:h.area||""}])} style={{padding:"6px 12px",borderRadius:10,border:"1.5px solid #4F46E533",background:"#EEF2FF",color:"#4F46E5",fontWeight:700,fontSize:11,cursor:"pointer",fontFamily:"inherit"}}>⭐ Save</button>:<button onClick={()=>setSavedHospitals(s=>s.filter(x=>x.name!==h.name))} style={{padding:"6px 12px",borderRadius:10,border:"1.5px solid #64748B33",background:"#F1F5F9",color:"#64748B",fontWeight:700,fontSize:11,cursor:"pointer",fontFamily:"inherit"}}>✕ Unsave</button>}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}

        {savedHospitals.length>0&&<>
          <div style={{fontSize:11,fontWeight:700,color:"#94A3B8",textTransform:"uppercase",letterSpacing:".08em",margin:"1rem 0 .5rem"}}>⭐ Saved ({savedHospitals.length})</div>
          {savedHospitals.map((h,i)=>(
            <div key={i} style={{background:"#fff",borderRadius:16,border:"1px solid #E8E8E8",padding:"1rem 1.25rem",marginBottom:8,display:"flex",alignItems:"center",gap:10}}>
              <div style={{width:36,height:36,borderRadius:"50%",background:"#EEF2FF",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0}}>🏥</div>
              <div style={{flex:1}}><div style={{fontWeight:600,fontSize:13}}>{h.name}</div>{h.area&&<div style={{fontSize:11,color:"#94A3B8"}}>{h.area}</div>}</div>
              <button onClick={()=>removeSavedHospital(i)} style={{padding:"5px 9px",borderRadius:8,border:"1.5px solid #99121233",background:"#FEE2E2",color:"#991B1B",fontWeight:700,fontSize:11,cursor:"pointer",fontFamily:"inherit"}}>🗑</button>
            </div>
          ))}
        </>}
      </>}

      {tab==="ai"&&<>
        <SL mt="0">🤖 AI Health Assistant</SL>
        <div style={{...S.card({padding:0,overflow:"hidden"})}}>
          <div style={{background:"linear-gradient(135deg,#EEF2FF,#DBEAFE)",padding:"14px 16px",borderBottom:"1px solid #E2E8F0"}}><div style={{fontWeight:700,color:"#1E1B4B",fontSize:14}}>Ask about {PATIENT.name}</div><div style={{fontSize:11,color:"#4338CA"}}>Claude AI · Kannada or English</div></div>
          <div style={{height:240,overflowY:"auto",padding:14,display:"flex",flexDirection:"column",gap:10}}>
            {aiChat.length===0&&<div style={{textAlign:"center",color:"#94A3B8",padding:"2rem 0"}}><div style={{fontSize:32,marginBottom:8}}>🤖</div><div style={{fontSize:13}}>Ask me anything about the patient's health</div></div>}
            {aiChat.map((m,i)=>(
              <div key={i} style={{display:"flex",justifyContent:m.role==="user"?"flex-end":"flex-start"}}>
                <div style={{maxWidth:"80%",padding:"10px 14px",borderRadius:12,fontSize:13,lineHeight:1.5,background:m.role==="user"?"#EEF2FF":"#F8FAFC",color:m.role==="user"?"#1E1B4B":"#1E293B",border:m.role==="assistant"?"1px solid #E2E8F0":"none"}}>{m.content}</div>
              </div>
            ))}
            {aiLoading&&<div style={{display:"flex",justifyContent:"flex-start"}}><div style={{padding:"10px 14px",borderRadius:12,background:"#F8FAFC",border:"1px solid #E2E8F0",fontSize:13,color:"#94A3B8"}}>🤔 Thinking...</div></div>}
          </div>
          <div style={{padding:"12px 14px",borderTop:"1px solid #F1F5F9"}}>
            <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:8}}>
              {["Is BP improving?","Is sugar ok?","What to eat?","Should I worry?"].map(q=>(
                <button key={q} onClick={()=>askAI(q)} style={{padding:"4px 10px",borderRadius:14,border:"1px solid #E2E8F0",background:"#F8FAFC",fontSize:11,cursor:"pointer",fontFamily:"inherit",color:"#475569"}}>{q}</button>
              ))}
            </div>
            <div style={{display:"flex",gap:8}}>
              <input value={aiInput} onChange={e=>setAiInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&askAI(aiInput)} placeholder="Ask in Kannada or English..." style={{flex:1,padding:"9px 12px",borderRadius:10,border:"1.5px solid #E2E8F0",fontSize:13,fontFamily:"inherit",outline:"none"}}/>
              <button style={S.btn()} onClick={()=>askAI(aiInput)} disabled={aiLoading}>Send</button>
            </div>
          </div>
        </div>
      </>}

      {/* EMERGENCY */}
      {tab==="emergency"&&<>
        <SL mt="0">🚨 Emergency</SL>
        <button onClick={()=>{setEmergMsg(`🚨 EMERGENCY: ${PATIENT.name}, Bed ${PATIENT.bed} needs ambulance. Time: ${now()}.`);window.open("tel:108");}}
          style={{width:"100%",padding:"18px",borderRadius:14,border:"none",background:"linear-gradient(135deg,#DC2626,#B91C1C)",color:"#fff",fontWeight:800,fontSize:20,cursor:"pointer",marginBottom:12,fontFamily:"inherit",boxShadow:"0 8px 24px rgba(220,38,38,.4)"}}>
          🚑 CALL AMBULANCE — 108
        </button>
        {emergMsg&&(
          <div style={{...S.card({background:"#FEF2F2",border:"1.5px solid #FCA5A5"}),marginBottom:12}}>
            <div style={{fontWeight:700,color:"#991B1B",marginBottom:6}}>🚨 Ambulance Called!</div>
            <div style={{fontSize:13,color:"#DC2626",marginBottom:10}}>{emergMsg}</div>
            <button style={S.btn("#166534","#DCFCE7",{fontSize:12})} onClick={()=>window.open(`https://wa.me/91${PATIENT.guardianPhone}?text=${encodeURIComponent(emergMsg)}`,"_blank")}>📱 Alert Family via WhatsApp</button>
          </div>
        )}
        <div style={S.card()}>
          <div style={{fontWeight:700,fontSize:14,color:"#1E293B",marginBottom:10}}>👨‍👩‍👧 Family Contacts</div>
          {[{name:"Guardian",phone:PATIENT.guardianPhone},{name:"Family Member",phone:"9876500002"}].map((f,i)=>(
            <div key={i} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"9px 0",borderBottom:i===0?"1px solid #F1F5F9":"none"}}>
              <div><div style={{fontWeight:600,fontSize:13,color:"#1E293B"}}>{f.name}</div><div style={{fontSize:11,color:"#94A3B8"}}>+91 {f.phone}</div></div>
              <div style={{display:"flex",gap:6}}>
                <button onClick={()=>window.open(`https://wa.me/91${f.phone}?text=${encodeURIComponent(`Health update: ${PATIENT.name} — BP:${v.bp}, Sugar:${v.sugar}mg/dL`)}`,"_blank")} style={S.btn("#166534","#DCFCE7",{fontSize:11,padding:"5px 9px"})}>📱</button>
                <button onClick={()=>window.open(`tel:${f.phone}`)} style={S.btn("#1D4ED8","#DBEAFE",{fontSize:11,padding:"5px 9px"})}>📞</button>
              </div>
            </div>
          ))}
        </div>
      </>}
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MAIN APP — WITH WEB BLUETOOTH
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export default function App() {
  const [role, setRole]           = useState(null);
  const [dark, setDark]           = useState(false);
  const [alerts, setAlerts]       = useState([]);
  const [showAbout, setShowAbout] = useState(false);

  // ── Bluetooth State ──
  const [btStatus, setBtStatus]       = useState("idle"); // idle|scanning|connected|error
  const [btDevice, setBtDevice]       = useState(null);
  const [btLog, setBtLog]             = useState([]);
  const [sensorVals, setSensorVals]   = useState([320,310,295,305,315]);
  const [lastBtGesture, setLastBtGesture] = useState(null);
  const btCharRef   = useRef(null);
  const btDevRef    = useRef(null);
  const alertIdRef  = useRef(0);
  const bufferRef   = useRef("");

  function addLog(msg, type="info") {
    const t = new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit",second:"2-digit"});
    setBtLog(l => [{ msg, type, time:t }, ...l.slice(0,19)]);
  }

  // ── CONNECT to HC-05 / HM-10 via Web Bluetooth ──
  async function connectGlove() {
    // Check if running in sandboxed iframe (Claude artifact preview)
    const inIframe = window.self !== window.top;
    if (inIframe) {
      addLog("Web Bluetooth blocked in preview. Works on your real Vercel site!", "error");
      setBtStatus("error");
      return;
    }
    if (!navigator.bluetooth) {
      addLog("Web Bluetooth not supported. Use Chrome or Android Chrome.", "error");
      setBtStatus("error");
      return;
    }
    setBtStatus("scanning");
    addLog("Scanning for Bluetooth devices...", "info");
    bufferRef.current = "";

    try {
      const device = await navigator.bluetooth.requestDevice({
        filters: [
          { name: "HC-05" },
          { name: "HM-10" },
          { name: "SmartGlove" },
        ],
        optionalServices: [BLE_SERVICE],
      }).catch(() =>
        navigator.bluetooth.requestDevice({
          acceptAllDevices: true,
          optionalServices: [BLE_SERVICE],
        })
      );

      addLog("Found: "+(device.name||"Unknown device"), "info");
      setBtDevice(device);
      btDevRef.current = device;

      device.addEventListener("gattserverdisconnected", () => {
        addLog("Glove disconnected unexpectedly.", "error");
        setBtStatus("idle");
        setBtDevice(null);
        btCharRef.current = null;
      });

      addLog("Connecting to GATT server...", "info");
      const server  = await device.gatt.connect();
      addLog("Connected! Getting service...", "info");
      const service = await server.getPrimaryService(BLE_SERVICE);
      const char    = await service.getCharacteristic(BLE_CHAR);

      btCharRef.current = char;
      await char.startNotifications();
      char.addEventListener("characteristicvaluechanged", onBluetoothData);

      setBtStatus("connected");
      addLog("✓ "+device.name+" connected! Listening for gestures...", "success");

    } catch (err) {
      addLog("Error: "+err.message, "error");
      setBtStatus("error");
    }
  }

  // ── DISCONNECT ──
  async function disconnectGlove() {
    try {
      if (btCharRef.current) {
        await btCharRef.current.stopNotifications().catch(()=>{});
      }
      if (btDevRef.current?.gatt?.connected) {
        btDevRef.current.gatt.disconnect();
      }
    } catch(e){}
    setBtStatus("idle");
    setBtDevice(null);
    btCharRef.current = null;
    btDevRef.current  = null;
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
        const vals = line.replace("RAW:","").split(",").map(Number);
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
    setAlerts(a => [{ id, gesture:g.id, label:g.label, emoji:g.emoji, priority:g.priority, routes:g.routes, bed:PATIENT.bed, patient:PATIENT.name, ts:Date.now() }, ...a]);
    if (g.priority==="urgent") { playBeep(880,200); setTimeout(()=>playBeep(660,200),250); }
  }

  function dismissAlert(id) { setAlerts(a=>a.filter(x=>x.id!==id)); }

  const pendingCount = (r) => alerts.filter(a=>a.routes.includes(r)).length;

  const connMode = btStatus==="connected"?"live":"demo";
  const connColors = { live:"#10B981", demo:"#378ADD", idle:"#888" };
  const connLabels = { live:"● LIVE — Glove Connected", demo:"● DEMO MODE", idle:"○ Not Connected" };

  const ROLES = [
    { id:"patient",    label:"Patient",    emoji:"🧤", desc:"Gesture control & sentence builder", color:"#3C3489", bg:"#EEEDFE" },
    { id:"nurse",      label:"Nurse",      emoji:"👩‍⚕️", desc:"Medical alerts & vitals",           color:"#0C447C", bg:"#E6F1FB" },
    { id:"sanitation", label:"Sanitation", emoji:"🧹", desc:"Washroom & cleaning tasks",           color:"#085041", bg:"#E1F5EE" },
    { id:"doctor",     label:"Doctor",     emoji:"👨‍⚕️", desc:"Critical alerts & vitals",           color:"#633806", bg:"#FAEEDA" },
    { id:"guardian",   label:"Guardian",   emoji:"👨‍👩‍👦", desc:"Full patient dashboard",             color:"#993C1D", bg:"#FAECE7" },
  ];

  const btProps = { btStatus, btDevice, btLog, sensorVals, lastBtGesture, onConnect:connectGlove, onDisconnect:disconnectGlove };

  // ── ROLE SELECTION ──
  if (!role) {
    return (
      <div style={{ minHeight:"100vh", background:"#F8FAFC", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:"2rem 1rem", fontFamily:"system-ui,-apple-system,sans-serif", position:"relative" }}>
      <style>{`
        @keyframes fadeUp { from{opacity:0;transform:translateY(30px)} to{opacity:1;transform:translateY(0)} }
        @keyframes float  { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px)} }
        @keyframes pulse  { 0%,100%{opacity:1} 50%{opacity:.5} }
        @keyframes bounce { 0%,100%{transform:scale(1)} 50%{transform:scale(1.06)} }
        @keyframes slideIn{ from{opacity:0;transform:translateX(-16px)} to{opacity:1;transform:translateX(0)} }
        .role-card:hover  { transform:translateY(-4px) scale(1.02) !important; box-shadow:0 12px 40px rgba(0,0,0,.12) !important; }
        .role-card        { transition:transform .2s ease,box-shadow .2s ease !important; }
      `}</style>
      {/* Decorative blobs */}
      <div style={{position:"absolute",top:-80,right:-80,width:280,height:280,borderRadius:"50%",background:"linear-gradient(135deg,#EEF2FF,#DBEAFE)",opacity:.6,pointerEvents:"none"}}/>
      <div style={{position:"absolute",bottom:-60,left:-60,width:220,height:220,borderRadius:"50%",background:"linear-gradient(135deg,#DCFCE7,#E0F2FE)",opacity:.5,pointerEvents:"none"}}/>

        {/* TOP RIGHT CONTROLS */}
        <div style={{ position:"absolute", top:16, right:16, display:"flex", gap:8 }}>
          <button onClick={()=>setShowAbout(true)}
            style={{ padding:"7px 16px", borderRadius:20, border:"1px solid #ddd", background:dark?"#1a1a2e":"#fff", color:dark?"#E2E8F0":"#3C3489", fontWeight:600, fontSize:13, cursor:"pointer", fontFamily:"inherit", display:"flex", alignItems:"center", gap:6, boxShadow:"0 1px 4px rgba(0,0,0,0.08)" }}>
            ℹ️ About
          </button>
          <button onClick={()=>setDark(d=>!d)}
            style={{ padding:"7px 12px", borderRadius:20, border:"1px solid #ddd", background:dark?"#1a1a2e":"#fff", cursor:"pointer", fontSize:16 }}>
            {dark?"☀️":"🌙"}
          </button>
        </div>

        {/* ABOUT MODAL */}
        {showAbout && (
          <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.5)", zIndex:999, display:"flex", alignItems:"center", justifyContent:"center", padding:"1rem" }}
            onClick={e=>{ if(e.target===e.currentTarget) setShowAbout(false); }}>
            <div style={{ background:dark?"#1E1B4B":"#fff", borderRadius:20, padding:"2rem", maxWidth:480, width:"100%", boxShadow:"0 20px 60px rgba(0,0,0,0.3)", position:"relative" }}>
              {/* Close */}
              <button onClick={()=>setShowAbout(false)}
                style={{ position:"absolute", top:14, right:14, background:"#F0F0F0", border:"none", borderRadius:"50%", width:30, height:30, cursor:"pointer", fontSize:16, display:"flex", alignItems:"center", justifyContent:"center" }}>✕</button>

              {/* Header */}
              <div style={{ textAlign:"center", marginBottom:20 }}>
                <div style={{ fontSize:42, marginBottom:8 }}>🏥</div>
                <h2 style={{ fontSize:20, fontWeight:800, color:dark?"#E2E8F0":"#1a1a1a", margin:0 }}>Smart Patient Care System</h2>
                <p style={{ fontSize:12, color:"#888", marginTop:4 }}>VTU Final Year Project · 2025–26</p>
              </div>

              {/* Description */}
              <div style={{ background:dark?"rgba(99,102,241,0.1)":"#EEEDFE", borderRadius:12, padding:"12px 16px", marginBottom:20, border:`1px solid ${dark?"#4F46E5":"#AFA9EC"}` }}>
                <p style={{ fontSize:13, color:dark?"#C7D2FE":"#3C3489", lineHeight:1.7, margin:0 }}>
                  An IoT-based Smart Patient Care System using a <b>flex sensor glove</b> for gesture recognition. 
                  Patients communicate needs by bending fingers — gestures are detected by Arduino Nano, 
                  transmitted via HC-05 Bluetooth, and routed in real-time to the correct hospital staff 
                  (Nurse, Doctor, Sanitation) through a React web dashboard. Features include 
                  <b> AI health assistant</b>, prescription scanning, pharmacy delivery, hospital search, 
                  ambulance alerts, and family WhatsApp notifications.
                </p>
              </div>

              {/* Tech Stack */}
              <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:20, justifyContent:"center" }}>
                {["Arduino Nano","HC-05 Bluetooth","React.js","Node.js","Socket.IO","Claude AI","Twilio WhatsApp","Web Bluetooth"].map(t=>(
                  <span key={t} style={{ padding:"3px 10px", borderRadius:20, background:dark?"rgba(255,255,255,0.1)":"#F0F0F0", color:dark?"#C7D2FE":"#555", fontSize:11, fontWeight:500 }}>{t}</span>
                ))}
              </div>

              {/* Team */}
              <div>
                <div style={{ fontSize:12, fontWeight:700, color:"#888", textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:12 }}>👥 Team Members</div>
                {[
                  { name:"Malavika", role:"UI/UX & Hardware Integration", emoji:"🎨", color:"#8B2FC9", bg:dark?"rgba(139,47,201,0.15)":"#F3E8FF", border:"#CE93D8" },
                  { name:"Bharath M K", role:"Frontend & Arduino Programming", emoji:"💻", color:"#0C447C", bg:dark?"rgba(12,68,124,0.15)":"#E6F1FB", border:"#85B7EB" },
                ].map((m,i)=>(
                  <div key={i} style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 14px", borderRadius:12, background:m.bg, border:`1px solid ${m.border}`, marginBottom:8 }}>
                    <div style={{ width:40, height:40, borderRadius:"50%", background:m.color, display:"flex", alignItems:"center", justifyContent:"center", fontSize:18, flexShrink:0 }}>{m.emoji}</div>
                    <div>
                      <div style={{ fontWeight:700, fontSize:14, color:dark?"#E2E8F0":m.color }}>{m.name}</div>
                      <div style={{ fontSize:12, color:dark?"#94A3B8":"#666", marginTop:1 }}>{m.role}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Footer */}
              <div style={{ textAlign:"center", marginTop:16, paddingTop:14, borderTop:`1px solid ${dark?"rgba(255,255,255,0.1)":"#F0F0F0"}` }}>
                <div style={{ fontSize:11, color:"#888" }}>JNNCE · Shivamogga · VTU Affiliated · 2025–26</div>
              </div>
            </div>
          </div>
        )}

        <div style={{ textAlign:"center", marginBottom:32, animation:"fadeUp .7s ease" }}>
          <div style={{ fontSize:52, marginBottom:10, display:"inline-block", animation:"float 3s ease-in-out infinite" }}>🏥</div>
          <h1 style={{ fontSize:30, fontWeight:800, color:"#0F172A", margin:0, lineHeight:1.2 }}>AI-Powered Smart Glove<br/>for Patient Assistance</h1>
          <p style={{ color:"#64748B", marginTop:8, fontSize:15 }}>IoT Glove · Real-Time Alerts · AI Assistant</p>

          {/* BIG CONNECT BUTTON on role screen */}
          <div style={{ marginTop:16 }}>
            {btStatus==="idle"||btStatus==="error" ? (
              <button onClick={connectGlove}
                style={{ padding:"14px 32px", borderRadius:100, border:"none", background:"linear-gradient(135deg,#4F46E5,#7C3AED)", color:"#fff", fontWeight:700, fontSize:15, cursor:"pointer", fontFamily:"inherit", boxShadow:"0 8px 24px rgba(79,70,229,.4)", display:"inline-flex", alignItems:"center", gap:10, animation:"bounce 2s ease-in-out infinite" }}>
                <span style={{width:10,height:10,borderRadius:"50%",background:"#A5F3FC",display:"inline-block",animation:"pulse 1.5s infinite"}}/>
                Connect Smart Glove
              </button>
            ) : btStatus==="scanning" ? (
              <div style={{ padding:"12px 28px", borderRadius:30, background:"#FAEEDA", color:"#633806", fontWeight:700, fontSize:14, display:"inline-flex", alignItems:"center", gap:8 }}><span style={{animation:"pulse 0.8s infinite"}}>🔄</span> Scanning for HC-05...</div>
            ) : (
              <div style={{ padding:"12px 28px", borderRadius:30, background:"#ECFDF5", color:"#065F46", fontWeight:700, fontSize:14, display:"inline-block" }}>
                ✅ Glove Connected — {btDevice?.name}
              </div>
            )}
          </div>

          <div style={{ display:"inline-block", marginTop:10, padding:"4px 14px", borderRadius:20, background:btStatus==="connected"?"#ECFDF5":"#E6F1FB", color:btStatus==="connected"?"#10B981":"#378ADD", fontWeight:700, fontSize:12 }}>
            {connLabels[btStatus==="connected"?"live":"demo"]}
          </div>
        </div>

        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))", gap:14, width:"100%", maxWidth:700 }}>
          {ROLES.map(r=>(
            <button key={r.id} onClick={()=>setRole(r.id)}
              style={{ padding:"1.5rem 1rem", borderRadius:16, border:"2px solid "+r.color+"33", background:dark?"#1a1a2e":r.bg, cursor:"pointer", fontFamily:"inherit", textAlign:"center", boxShadow:"0 2px 8px rgba(0,0,0,0.08)" }}>
              <div style={{ fontSize:36, marginBottom:8 }}>{r.emoji}</div>
              <div style={{ fontWeight:800, fontSize:15, color:dark?"#fff":r.color }}>{r.label}</div>
              <div style={{ fontSize:11, color:dark?"#aaa":"#888", marginTop:4 }}>{r.desc}</div>
              {pendingCount(r.id)>0 && (
                <div style={{ marginTop:8, display:"inline-block", background:"#E24B4A", color:"#fff", borderRadius:20, padding:"2px 10px", fontSize:11, fontWeight:700 }}>
                  {pendingCount(r.id)} alert{pendingCount(r.id)>1?"s":""}
                </div>
              )}
            </button>
          ))}
        </div>
        <p style={{ color:"#aaa", fontSize:12, marginTop:24 }}>VTU Final Year Project · Smart Glove for Patient Care · 2025–26</p>
      </div>
    );
  }

  const activeRole = ROLES.find(r=>r.id===role);

  return (
    <div style={{ minHeight:"100vh", background:dark?"#0F0F1A":"#F4F6FB", fontFamily:"system-ui,sans-serif", color:dark?"#f0f0f0":"#1a1a1a" }}>
      {/* Top Bar */}
      <div style={{ background:"rgba(255,255,255,.95)", backdropFilter:"blur(12px)", borderBottom:"1px solid #F1F5F9", padding:"0 1.25rem", display:"flex", alignItems:"center", gap:10, height:56, position:"sticky", top:0, zIndex:100, boxShadow:"0 1px 12px rgba(0,0,0,.06)" }}>
        <button onClick={()=>setRole(null)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:20, padding:"4px 8px" }}>←</button>
        <span style={{ fontSize:20 }}>{activeRole?.emoji}</span>
        <span style={{ fontWeight:700, fontSize:15, flex:1 }}>{activeRole?.label} Dashboard</span>

        {/* Mini BT Status in topbar */}
        <button onClick={btStatus==="connected"?disconnectGlove:connectGlove}
          style={{ display:"flex", alignItems:"center", gap:6, padding:"5px 12px", borderRadius:20, border:"1px solid "+(btStatus==="connected"?"#10B981":"#6366F1"), background:btStatus==="connected"?"#ECFDF5":dark?"#2a2a3e":"#F0EFFF", cursor:"pointer", fontFamily:"inherit" }}>
          <div style={{ width:8, height:8, borderRadius:"50%", background:btStatus==="connected"?"#10B981":btStatus==="scanning"?"#F59E0B":"#6366F1" }} />
          <span style={{ fontSize:11, fontWeight:700, color:btStatus==="connected"?"#065F46":"#4F46E5" }}>
            {btStatus==="connected"?("✓ "+(btDevice?.name||"Glove")):btStatus==="scanning"?"Scanning...":"Connect Glove"}
          </span>
        </button>

        <button onClick={()=>setShowAbout(true)}
          style={{ display:"flex", alignItems:"center", gap:5, padding:"5px 12px", borderRadius:20, border:"1px solid #ddd", background:dark?"#2a2a3e":"#F4F6FB", cursor:"pointer", fontFamily:"inherit", fontSize:12, color:dark?"#E2E8F0":"#555" }}>
          ℹ️ About
        </button>
        <button onClick={()=>setDark(d=>!d)} style={{ background:dark?"#2a2a3e":"#F4F6FB", border:"1px solid #ddd", borderRadius:8, padding:"5px 10px", cursor:"pointer", fontSize:14 }}>
          {dark?"☀️":"🌙"}
        </button>

        {/* ABOUT MODAL inside dashboard */}
        {showAbout && (
          <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.5)", zIndex:999, display:"flex", alignItems:"center", justifyContent:"center", padding:"1rem" }}
            onClick={e=>{ if(e.target===e.currentTarget) setShowAbout(false); }}>
            <div style={{ background:dark?"#1E1B4B":"#fff", borderRadius:20, padding:"2rem", maxWidth:480, width:"100%", boxShadow:"0 20px 60px rgba(0,0,0,0.3)", position:"relative", maxHeight:"90vh", overflowY:"auto" }}>
              <button onClick={()=>setShowAbout(false)}
                style={{ position:"absolute", top:14, right:14, background:"#F0F0F0", border:"none", borderRadius:"50%", width:30, height:30, cursor:"pointer", fontSize:16, display:"flex", alignItems:"center", justifyContent:"center" }}>✕</button>
              <div style={{ textAlign:"center", marginBottom:20 }}>
                <div style={{ fontSize:42, marginBottom:8 }}>🏥</div>
                <h2 style={{ fontSize:20, fontWeight:800, color:dark?"#E2E8F0":"#1a1a1a", margin:0 }}>Smart Patient Care System</h2>
                <p style={{ fontSize:12, color:"#888", marginTop:4 }}>VTU Final Year Project · 2025–26</p>
              </div>
              <div style={{ background:dark?"rgba(99,102,241,0.1)":"#EEEDFE", borderRadius:12, padding:"12px 16px", marginBottom:20, border:`1px solid ${dark?"#4F46E5":"#AFA9EC"}` }}>
                <p style={{ fontSize:13, color:dark?"#C7D2FE":"#3C3489", lineHeight:1.7, margin:0 }}>
                  An IoT-based Smart Patient Care System using a <b>flex sensor glove</b> for gesture recognition.
                  Patients communicate needs by bending fingers — gestures detected by Arduino Nano,
                  transmitted via HC-05 Bluetooth, and routed in real-time to hospital staff
                  through a React dashboard. Features include <b>AI health assistant</b>, prescription scanning,
                  pharmacy delivery, hospital search, ambulance alerts, and family WhatsApp notifications.
                </p>
              </div>
              <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:20, justifyContent:"center" }}>
                {["Arduino Nano","HC-05 Bluetooth","React.js","Node.js","Socket.IO","Claude AI","Twilio WhatsApp","Web Bluetooth"].map(t=>(
                  <span key={t} style={{ padding:"3px 10px", borderRadius:20, background:dark?"rgba(255,255,255,0.1)":"#F0F0F0", color:dark?"#C7D2FE":"#555", fontSize:11, fontWeight:500 }}>{t}</span>
                ))}
              </div>
              <div style={{ fontSize:12, fontWeight:700, color:"#888", textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:12 }}>👥 Team Members</div>
              {[
                { name:"Malavika",    role:"UI/UX & Hardware Integration",  emoji:"🎨", color:"#8B2FC9", bg:dark?"rgba(139,47,201,0.15)":"#F3E8FF", border:"#CE93D8" },
                { name:"Bharath M K", role:"Frontend & Arduino Programming", emoji:"💻", color:"#0C447C", bg:dark?"rgba(12,68,124,0.15)":"#E6F1FB",  border:"#85B7EB" },
              ].map((m,i)=>(
                <div key={i} style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 14px", borderRadius:12, background:m.bg, border:`1px solid ${m.border}`, marginBottom:8 }}>
                  <div style={{ width:40, height:40, borderRadius:"50%", background:m.color, display:"flex", alignItems:"center", justifyContent:"center", fontSize:18, flexShrink:0 }}>{m.emoji}</div>
                  <div>
                    <div style={{ fontWeight:700, fontSize:14, color:dark?"#E2E8F0":m.color }}>{m.name}</div>
                    <div style={{ fontSize:12, color:dark?"#94A3B8":"#666", marginTop:1 }}>{m.role}</div>
                  </div>
                </div>
              ))}
              <div style={{ textAlign:"center", marginTop:16, paddingTop:14, borderTop:`1px solid ${dark?"rgba(255,255,255,0.1)":"#F0F0F0"}` }}>
                <div style={{ fontSize:11, color:"#888" }}>JNNCE · Shivamogga · VTU Affiliated · 2025–26</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Status Bar */}
      <div style={{ background:connColors[connMode]+"22", borderBottom:"2px solid "+connColors[connMode], padding:"6px 1rem", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <span style={{ fontSize:12, fontWeight:700, color:connColors[connMode] }}>{connLabels[connMode]}</span>
        <span style={{ fontSize:11, color:"#888" }}>Patient: {PATIENT.name} · Bed {PATIENT.bed}</span>
      </div>

      {/* Main Content */}
      <style>{`@keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}} @keyframes pulse{0%,100%{opacity:1}50%{opacity:.5}} @keyframes bounce{0%,100%{transform:scale(1)}50%{transform:scale(1.05)}}`}</style>
      <div style={{ maxWidth:700, margin:"0 auto", padding:"1rem", animation:"fadeUp .4s ease" }}>
        {role==="patient"    && <PatientDash    alerts={alerts} onGesture={fireGesture} dark={dark} {...btProps} />}
        {role==="nurse"      && <NurseDash      alerts={alerts} onAttend={dismissAlert} dark={dark} {...btProps} />}
        {role==="sanitation" && <SanitationDash alerts={alerts} onAttend={dismissAlert} {...btProps} />}
        {role==="doctor"     && <DoctorDash     alerts={alerts} onAttend={dismissAlert} {...btProps} />}
        {role==="guardian"   && <GuardianDash   alerts={alerts} dark={dark} {...btProps} />}
      </div>

      <div style={{ textAlign:"center", padding:"1.5rem", fontSize:11, color:"#aaa", borderTop:"1px solid #E8E8E8", marginTop:"2rem" }}>
        Smart Patient Care System · VTU Final Year Project · Mysuru · {new Date().getFullYear()}
      </div>
    </div>
  );
}