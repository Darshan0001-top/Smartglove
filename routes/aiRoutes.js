const express = require('express');
const router = express.Router();
const HOSPITAL_CONTEXT = {
  name: "City Hospital",
  location: "MG Road, Mysuru",
  contact: "+91 98765 00001",
  emergency: "108 Ambulance / Emergency Gate 1",
  opd: "Monday to Saturday, 9:00 AM - 5:00 PM",
  visiting: "4:00 PM - 6:00 PM (General Ward), 10:00 AM - 8:00 PM (Private Rooms)",
  nurses: [
    { name: "Nurse Mary", ward: "ICU-3 & Bed 5", duty: "On Duty (Morning Shift)" },
    { name: "Nurse Sarah", ward: "General Ward A", duty: "On Duty (Day Shift)" },
    { name: "Nurse Priya", ward: "Pediatrics Ward", duty: "On Duty (Evening Shift)" },
  ],
  doctors: [
    { name: "Dr. Suresh M.", dept: "Cardiology", available: "Mon, Wed, Fri — 9:00 AM to 1:00 PM" },
    { name: "Dr. Ananya Sharma", dept: "Neurology", available: "Tue, Thu — 10:00 AM to 2:00 PM" },
    { name: "Dr. Rajesh K.", dept: "Orthopedics", available: "Mon-Sat — 9:00 AM to 4:00 PM" },
    { name: "Dr. Priya Patel", dept: "Pediatrics", available: "Mon-Fri — 10:00 AM to 3:00 PM" },
    { name: "Dr. Deepa Rao", dept: "Gynecology", available: "Tue, Thu, Sat — 9:00 AM to 1:00 PM" },
    { name: "Dr. Vikram Singh", dept: "General Medicine", available: "Mon-Sat — 8:00 AM to 5:00 PM" },
  ]
};
router.post('/chat', async (req, res) => {
  try {
    const { message, patientName, bed } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, error: "Message required" });
    }
    const q = message.trim();
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== 'your_gemini_api_key_here') {
      const models = ['gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-2.0-flash'];
      const systemInstruction = `You are MediAssist AI, a helpful AI receptionist and healthcare assistant for City Hospital, Mysuru. 
Context:
- Hospital: City Hospital, MG Road, Mysuru. Desk: +91 98765 00001, Emergency: 108
- On-duty Nurses: Nurse Mary (ICU-3 & Bed 5), Nurse Sarah (Ward A), Nurse Priya (Pediatrics)
- On-duty Doctors: Dr. Suresh M. (Cardiology), Dr. Ananya Sharma (Neurology), Dr. Rajesh K. (Orthopedics), Dr. Priya Patel (Pediatrics), Dr. Deepa Rao (Gynecology), Dr. Vikram Singh (General Medicine)
- Current Patient: ${patientName || 'Ravi Kumar'}, Bed: ${bed || '5'}, Ward: ICU-3
Respond directly to the user's question with 2-3 natural sentences suitable for text and voice. Support multi-lingual queries in Kannada, Hindi, and English.`;
      for (const model of models) {
        try {
          console.log(`🤖 [Gemini AI API - ${model}] Processing: "${q}"`);
          const geminiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: `${systemInstruction}\n\nUser Question: ${q}` }] }],
              generationConfig: { maxOutputTokens: 350, temperature: 0.7 }
            })
          });
          const data = await geminiRes.json();
          const geminiReply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (geminiReply) {
            console.log(`✨ [Gemini AI Response (${model})] "${geminiReply.trim()}"`);
            return res.json({ success: true, reply: geminiReply.trim(), source: `gemini_api_${model}` });
          } else if (data?.error) {
            console.warn(`⚠️ [Gemini API ${model}] Notice: ${data.error.message}`);
          }
        } catch (err) {
          console.error(`❌ [Gemini API ${model}] Error:`, err.message);
        }
      }
    }
    console.log(`💡 [MediAssist AI Engine] Processing: "${q}"`);
    const lower = q.toLowerCase();
    let reply = "";
    if (/\b(kannada|kannadiga|kannada barutha|kannada gothaa|hindi|language|speak kannada|know kannada)\b/.test(lower)) {
      reply = "Yes, haudu! I am MediAssist AI. I support English, Kannada (ಕನ್ನಡ), and Hindi. (ಹೌದು, ನಾನು ಕನ್ನಡದಲ್ಲಿ ಸಹಾಯ ಮಾಡಬಲ್ಲೆ!) How may I assist you at City Hospital today?";
    }
    else if (/\b(nurse|nurses|nursing|attendant|sister)\b/.test(lower)) {
      reply = `👩‍⚕️ Nurse Mary (Duty Nurse for Ward ICU-3 & Bed ${bed || '5'}) is currently on duty at City Hospital. Nurse Sarah and Nurse Priya are also on duty. Would you like me to dispatch Duty Nurse Mary to Bed ${bed || '5'} right now?`;
    }
    else if (/\b(?:dr\.?|doctor)\s+([a-zA-Z]+)/i.test(q)) {
      const docMatch = q.match(/\b(?:dr\.?|doctor)\s+([a-zA-Z]+)/i);
      const name = docMatch ? docMatch[1].toLowerCase() : "";
      const foundDoctor = HOSPITAL_CONTEXT.doctors.find(d => 
        d.name.toLowerCase().includes(name) || d.dept.toLowerCase().includes(name)
      );
      if (foundDoctor) {
        reply = `Yes! ${foundDoctor.name} (${foundDoctor.dept}) is available at City Hospital. Schedule: ${foundDoctor.available}. Would you like to book an appointment?`;
      } else {
        reply = `No, Dr. ${docMatch[1].charAt(0).toUpperCase() + docMatch[1].slice(1)} is not currently listed on duty at City Hospital today. Today's available doctors are Dr. Suresh M. (Cardiology) and Dr. Vikram Singh (General Medicine). Would you like to book an appointment with one of them?`;
      }
    }
    else if (/\b(chest pain|heart attack|stroke|bleeding|unconscious|emergency|critical|accident|dying)\b/.test(lower)) {
      reply = "🚨 Emergency alert! Emergency Department (Gate 1, Ground Floor) and 108 Ambulance service are on standby. Please proceed to Gate 1 immediately.";
    }
    else if (/\b(doctor|doctors|dr|specialist|physician)\b/.test(lower)) {
      reply = "Today at City Hospital: Dr. Suresh M. (Cardiology) and Dr. Vikram Singh (General Medicine) are on duty until 5 PM. Would you like to book an appointment or inquire about another specialist?";
    }
    else if (/\b(book|appointment|schedule|consult|opd)\b/.test(lower)) {
      reply = `✅ I can schedule an appointment for ${patientName || 'Ravi Kumar'}. Available specialists today: Dr. Suresh M. (Cardiology) and Dr. Vikram Singh (Gen Medicine). Which one would you prefer?`;
    }
    else if (/\b(vital|vitals|bp|blood pressure|sugar|pulse|temp|temperature|health status)\b/.test(lower)) {
      reply = `Patient ${patientName || 'Ravi Kumar'} (Bed ${bed || '5'}): Blood Pressure is 148/92, Blood Sugar is 210 mg/dL, Pulse is 78 bpm, and Temp is 98.6°F. Overall status is stable.`;
    }
    else if (/\b(address|location|where|timing|timings|time|visiting|phone|contact|parking)\b/.test(lower)) {
      reply = "City Hospital is located on MG Road, Mysuru. Contact Desk: +91 98765 00001. OPD: Mon-Sat 9 AM to 5 PM. Visiting hours: 4 PM - 6 PM.";
    }
    else if (/\b(who are you|what is your name|hello|hi|hey|namaste|namaskara)\b/.test(lower)) {
      reply = "Namaskara! I am MediAssist AI, your intelligent AI receptionist for City Hospital. I can assist you with doctor schedules, booking appointments, nurse requests, and patient updates. How may I help you?";
    }
    else {
      reply = `I am MediAssist AI receptionist for City Hospital. Regarding your query about "${q}": I can help you book appointments, check doctor availability, contact duty nurses, or guide you around City Hospital. How can I best assist you?`;
    }
    res.json({ success: true, reply, source: 'ai_engine' });
  } catch (error) {
    console.error('AI Chat Error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});
// ── Smart NLP Rules Engine (Offline Fallback) ──
const GESTURE_EXPANSION_MAP = {
  // Single gestures
  "HELLO": "Hello, good to see you.",
  "WATER": "I would like some water, please.",
  "FOOD": "I am hungry. Could I please have something to eat?",
  "MEDICINE": "It is time for my medicine. Could you bring it, please?",
  "I AM FINE": "I am feeling fine, thank you for checking on me.",
  "WASHROOM": "I need to use the washroom. Could someone assist me, please?",
  "CLEAN BED": "My bed needs to be cleaned. Could housekeeping help, please?",
  "PAIN": "I am experiencing pain. Please send help.",
  "EMERGENCY": "This is an emergency. Please send help immediately!",
};

const COMBO_EXPANSION_MAP = {
  "HELLO,WATER": "Hello! Could I please have a glass of water?",
  "HELLO,FOOD": "Hello! I am hungry. Could I please have something to eat?",
  "HELLO,MEDICINE": "Hello! It is time for my medicine. Could you bring it, please?",
  "HELLO,I AM FINE": "Hello! I am doing fine, thank you.",
  "WATER,FOOD": "I would like some water and something to eat, please.",
  "WATER,MEDICINE": "Could I have some water to take my medicine, please?",
  "FOOD,MEDICINE": "I need to eat something before taking my medicine.",
  "FOOD,WATER": "I am hungry and thirsty. Could I have food and water, please?",
  "PAIN,MEDICINE": "I am in pain. I need my medicine urgently, please.",
  "PAIN,WATER": "I am in pain and need water, please help.",
  "PAIN,EMERGENCY": "I am in severe pain! This is an emergency, please help immediately!",
  "PAIN,FOOD": "I am in pain but I also need something to eat.",
  "WASHROOM,WATER": "I need to use the washroom. Could I also have some water afterward?",
  "CLEAN BED,WASHROOM": "My bed needs cleaning and I need to use the washroom too, please.",
  "HELLO,PAIN": "Hello… I am experiencing pain. Please check on me.",
  "MEDICINE,WATER,FOOD": "I need my medicine, some water, and something to eat, please.",
  "HELLO,WATER,FOOD": "Good day! Could I please have some water and something to eat?",
  "PAIN,MEDICINE,WATER": "I am in pain. I need my medicine and some water urgently.",
};

const TRANSLATION_MAP = {
  en: null, // English is the source
  kn: {
    "Hello": "ನಮಸ್ಕಾರ",
    "water": "ನೀರು ಬೇಕು",
    "food": "ಊಟ ಬೇಕು",
    "medicine": "ಔಷಧಿ ಬೇಕು",
    "pain": "ನೋವು ಆಗ್ತಿದೆ",
    "emergency": "ತುರ್ತು ಸಹಾಯ ಬೇಕು!",
    "washroom": "ಶೌಚಾಲಯಕ್ಕೆ ಹೋಗಬೇಕು",
    "fine": "ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ",
    "clean bed": "ಹಾಸಿಗೆ ಸ್ವಚ್ಛ ಮಾಡಿ",
    "hungry": "ಹಸಿವಾಗಿದೆ",
    "thirsty": "ಬಾಯಾರಿಕೆ ಆಗ್ತಿದೆ",
    "help": "ಸಹಾಯ ಮಾಡಿ",
    "please": "ದಯವಿಟ್ಟು",
  },
};

function localNlpExpand(gestures, timeOfDay, patientName) {
  const key = gestures.join(',');
  // Try combo match first
  if (COMBO_EXPANSION_MAP[key]) return COMBO_EXPANSION_MAP[key];
  // Try reversed combo
  const reversedKey = [...gestures].reverse().join(',');
  if (COMBO_EXPANSION_MAP[reversedKey]) return COMBO_EXPANSION_MAP[reversedKey];
  // Try longest sub-combo
  for (let len = gestures.length; len >= 2; len--) {
    for (let i = 0; i <= gestures.length - len; i++) {
      const subKey = gestures.slice(i, i + len).join(',');
      if (COMBO_EXPANSION_MAP[subKey]) return COMBO_EXPANSION_MAP[subKey];
    }
  }
  // Fall back to joining individual expansions
  const parts = gestures.map(g => GESTURE_EXPANSION_MAP[g] || g);
  let sentence = parts.join(' ');
  // Add time-of-day greeting
  if (timeOfDay) {
    const greet = timeOfDay === 'morning' ? 'Good morning' : timeOfDay === 'afternoon' ? 'Good afternoon' : timeOfDay === 'evening' ? 'Good evening' : '';
    if (greet && !sentence.toLowerCase().includes('hello')) {
      sentence = greet + '. ' + sentence;
    } else if (greet) {
      sentence = sentence.replace(/Hello[,.]?\s*/i, greet + '! ');
    }
  }
  return sentence;
}

function localTranslate(sentence, targetLang) {
  if (!targetLang || targetLang === 'en') return null;
  const map = TRANSLATION_MAP[targetLang];
  if (!map) return null;
  let translated = sentence;
  for (const [eng, local] of Object.entries(map)) {
    translated = translated.replace(new RegExp(eng, 'gi'), local);
  }
  return translated !== sentence ? translated : `[${targetLang.toUpperCase()}] ${sentence}`;
}

function detectUrgency(gestures, cadence) {
  const urgentGestures = ['PAIN', 'EMERGENCY', 'HELP'];
  const hasUrgent = gestures.some(g => urgentGestures.includes(g));
  const urgentCount = gestures.filter(g => urgentGestures.includes(g)).length;
  // Check for rapid repetition (panic detection)
  if (cadence && cadence.avgIntervalMs !== undefined && cadence.avgIntervalMs < 800 && urgentCount >= 2) {
    return { level: 'critical', reason: `Rapid panic detected: ${urgentCount}× urgent gestures in ${cadence.avgIntervalMs}ms avg interval`, escalate: true };
  }
  if (cadence && cadence.avgIntervalMs !== undefined && cadence.avgIntervalMs < 1200 && urgentCount >= 2) {
    return { level: 'urgent', reason: `Repeated urgent gestures with high cadence`, escalate: true };
  }
  if (hasUrgent) {
    return { level: 'urgent', reason: `Urgent gesture detected: ${gestures.filter(g => urgentGestures.includes(g)).join(', ')}`, escalate: false };
  }
  if (cadence && cadence.avgIntervalMs !== undefined && cadence.avgIntervalMs < 1000) {
    return { level: 'medium', reason: 'Rapid gesture cadence detected — possible agitation', escalate: false };
  }
  return { level: 'normal', reason: 'Standard request', escalate: false };
}

// ── POST /api/ai/expand-gestures — AI Gesture Sequence Sentence Builder ──
router.post('/expand-gestures', async (req, res) => {
  try {
    const { gestures, cadence, patientName, bed, ward, timeOfDay, targetLang } = req.body;
    if (!gestures || !Array.isArray(gestures) || gestures.length === 0) {
      return res.status(400).json({ success: false, error: 'gestures array required' });
    }

    // 1. Detect urgency from cadence
    const urgency = detectUrgency(gestures, cadence);

    // 2. Try Gemini AI first
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== 'your_gemini_api_key_here') {
      const models = ['gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-2.0-flash'];
      const systemPrompt = `You are a communication synthesizer for a non-verbal patient using a Smart Glove in a hospital.

RULES:
- You receive an array of gesture keywords that the patient performed in sequence.
- Expand them into ONE natural, polite, concise first-person sentence (max 2 sentences).
- Use the context provided (time of day, patient name, urgency level).
- If urgency is "critical" or "urgent", make the sentence sound urgent and distressed.
- Keep it under 30 words. Be empathetic and human-sounding.
- IMPORTANT: Output ONLY the plain sentence. No markdown, no bold, no headers, no prefixes like "Synthesized Message" or "Output". Just the raw sentence.
${targetLang && targetLang !== 'en' ? `- Also provide a translation in ${targetLang === 'kn' ? 'Kannada' : targetLang === 'hi' ? 'Hindi' : targetLang === 'es' ? 'Spanish' : targetLang}.` : ''}

EXAMPLES:
Gestures: ["WATER"] → Could I please have a glass of water?
Gestures: ["HELLO", "FOOD"] → Hello! I am hungry. Could I please have something to eat?
Gestures: ["PAIN", "MEDICINE"] → I am in pain. I need my medicine urgently, please.
Gestures: ["HELLO", "I AM FINE"] → Hello! I am doing well, thank you for checking on me.
Gestures: ["FOOD", "WATER", "MEDICINE"] → I need my medicine, some water, and something to eat, please.`;

      const userPrompt = `Context:
- Patient: ${patientName || 'Ravi Kumar'}, Bed: ${bed || '5'}, Ward: ${ward || 'ICU-3'}
- Time: ${timeOfDay || 'day'}
- Urgency: ${urgency.level} (${urgency.reason})

Gestures (in sequence): ${JSON.stringify(gestures)}

Respond with ONLY the expanded first-person sentence, nothing else:`;

      for (const model of models) {
        try {
          console.log(`🧠 [Gesture AI - ${model}] Expanding: ${gestures.join(' → ')}`);
          const geminiRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
              generationConfig: { maxOutputTokens: 150, temperature: 0.7 }
            })
          });
          const data = await geminiRes.json();
          const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (reply) {
            let sentence = reply.trim()
              .replace(/^["']|["']$/g, '')           // strip wrapping quotes
              .replace(/\*\*/g, '')                   // strip bold markdown
              .replace(/\*/g, '')                     // strip italic markdown
              .replace(/^(Synthesized Message|Output|Response|Sentence|Result)\s*:\s*/i, '') // strip prefixes
              .replace(/^\s*[-–—]\s*/, '')            // strip leading dashes
              .trim();
            if (!sentence || sentence.length < 3) sentence = localNlpExpand(gestures, timeOfDay, patientName);
            console.log(`✨ [Gesture AI] "${sentence}"`);
            const translation = (targetLang && targetLang !== 'en') ? localTranslate(sentence, targetLang) : null;
            return res.json({
              success: true,
              sentence,
              translation,
              urgency: urgency.level,
              urgencyReason: urgency.reason,
              escalate: urgency.escalate,
              suggestedActions: urgency.escalate ? ['Dispatch duty nurse', 'Alert guardian via SMS', 'Sound emergency buzzer'] : [],
              source: `gemini_${model}`,
            });
          }
        } catch (err) {
          console.error(`❌ [Gesture AI ${model}]`, err.message);
        }
      }
    }

    // 3. Fallback: Local Smart NLP Rules Engine
    console.log(`💡 [Local NLP] Expanding: ${gestures.join(' → ')}`);
    const sentence = localNlpExpand(gestures, timeOfDay, patientName);
    const translation = (targetLang && targetLang !== 'en') ? localTranslate(sentence, targetLang) : null;

    res.json({
      success: true,
      sentence,
      translation,
      urgency: urgency.level,
      urgencyReason: urgency.reason,
      escalate: urgency.escalate,
      suggestedActions: urgency.escalate ? ['Dispatch duty nurse', 'Alert guardian via SMS', 'Sound emergency buzzer'] : [],
      source: 'local_nlp',
    });
  } catch (error) {
    console.error('Gesture Expand Error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
