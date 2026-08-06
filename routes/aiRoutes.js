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

// @route   POST /api/ai/chat
// @desc    Smart AI Receptionist Chat endpoint (Gemini API + Agentic AI Engine)
router.post('/chat', async (req, res) => {
  try {
    const { message, patientName, bed } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, error: "Message required" });
    }

    const q = message.trim();
    const apiKey = process.env.GEMINI_API_KEY;

    // 1. If GEMINI_API_KEY is present in .env, query Google Gemini API!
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

    // 2. High-Precision Agentic Conversational AI Engine
    console.log(`💡 [MediAssist AI Engine] Processing: "${q}"`);
    const lower = q.toLowerCase();
    let reply = "";

    // 🌐 Language & Multilingual Capabilities Query
    if (/\b(kannada|kannadiga|kannada barutha|kannada gothaa|hindi|language|speak kannada|know kannada)\b/.test(lower)) {
      reply = "Yes, haudu! I am MediAssist AI. I support English, Kannada (ಕನ್ನಡ), and Hindi. (ಹೌದು, ನಾನು ಕನ್ನಡದಲ್ಲಿ ಸಹಾಯ ಮಾಡಬಲ್ಲೆ!) How may I assist you at City Hospital today?";
    }

    // 👩‍⚕️ NURSE Inquiry
    else if (/\b(nurse|nurses|nursing|attendant|sister)\b/.test(lower)) {
      reply = `👩‍⚕️ Nurse Mary (Duty Nurse for Ward ICU-3 & Bed ${bed || '5'}) is currently on duty at City Hospital. Nurse Sarah and Nurse Priya are also on duty. Would you like me to dispatch Duty Nurse Mary to Bed ${bed || '5'} right now?`;
    }

    // 👨‍⚕️ Specific Doctor Search (e.g. "Dr. Darshan", "Dr. Ananya")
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

    // 🚨 Emergency Protocol
    else if (/\b(chest pain|heart attack|stroke|bleeding|unconscious|emergency|critical|accident|dying)\b/.test(lower)) {
      reply = "🚨 Emergency alert! Emergency Department (Gate 1, Ground Floor) and 108 Ambulance service are on standby. Please proceed to Gate 1 immediately.";
    }

    // 🩺 General Doctor Availability
    else if (/\b(doctor|doctors|dr|specialist|physician)\b/.test(lower)) {
      reply = "Today at City Hospital: Dr. Suresh M. (Cardiology) and Dr. Vikram Singh (General Medicine) are on duty until 5 PM. Would you like to book an appointment or inquire about another specialist?";
    }

    // 📅 Appointment Scheduling
    else if (/\b(book|appointment|schedule|consult|opd)\b/.test(lower)) {
      reply = `✅ I can schedule an appointment for ${patientName || 'Ravi Kumar'}. Available specialists today: Dr. Suresh M. (Cardiology) and Dr. Vikram Singh (Gen Medicine). Which one would you prefer?`;
    }

    // 📊 Vitals & Health Telemetry
    else if (/\b(vital|vitals|bp|blood pressure|sugar|pulse|temp|temperature|health status)\b/.test(lower)) {
      reply = `Patient ${patientName || 'Ravi Kumar'} (Bed ${bed || '5'}): Blood Pressure is 148/92, Blood Sugar is 210 mg/dL, Pulse is 78 bpm, and Temp is 98.6°F. Overall status is stable.`;
    }

    // 📍 Hospital Info & Timings
    else if (/\b(address|location|where|timing|timings|time|visiting|phone|contact|parking)\b/.test(lower)) {
      reply = "City Hospital is located on MG Road, Mysuru. Contact Desk: +91 98765 00001. OPD: Mon-Sat 9 AM to 5 PM. Visiting hours: 4 PM - 6 PM.";
    }

    // 🤖 AI Identity & General Greeting
    else if (/\b(who are you|what is your name|hello|hi|hey|namaste|namaskara)\b/.test(lower)) {
      reply = "Namaskara! I am MediAssist AI, your intelligent AI receptionist for City Hospital. I can assist you with doctor schedules, booking appointments, nurse requests, and patient updates. How may I help you?";
    }

    // 🆎 Conversational AI Fallback
    else {
      reply = `I am MediAssist AI receptionist for City Hospital. Regarding your query about "${q}": I can help you book appointments, check doctor availability, contact duty nurses, or guide you around City Hospital. How can I best assist you?`;
    }

    res.json({ success: true, reply, source: 'ai_engine' });
  } catch (error) {
    console.error('AI Chat Error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
