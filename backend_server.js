// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SMART GLOVE — AI-Powered Smart Glove for Patient Assistance — NODE.JS BACKEND
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MIDDLEWARE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GESTURE ROUTING TABLE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const gestureRouting = {
  "HELLO": ["guardian"],
  "WATER": ["nurse", "guardian"],
  "FOOD": ["nurse", "guardian"],
  "MEDICINE": ["nurse", "guardian"],
  "I AM FINE": ["guardian"],
  "WASHROOM": ["sanitation", "guardian"],
  "CLEAN BED": ["sanitation", "guardian"],
  "PAIN": ["nurse", "doctor", "guardian"],
};

const gesturePriority = {
  "PAIN": "urgent",
  "HELP": "urgent",
  "HELLO": "info",
  "WATER": "normal",
  "FOOD": "normal",
  "MEDICINE": "medium",
  "I AM FINE": "info",
  "WASHROOM": "normal",
  "CLEAN BED": "normal",
};

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ROUTES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Receive gesture from Android app
app.post('/gesture', (req, res) => {
  const { gesture, bed, patient, timestamp } = req.body;

  if (!gesture) {
    return res.status(400).json({ error: "Gesture required" });
  }

  const routes = gestureRouting[gesture] || ["nurse"];
  const priority = gesturePriority[gesture] || "normal";

  const alert = {
    id: Date.now(),
    gesture,
    priority,
    bed: bed || "5",
    patient: patient || "Unknown",
    timestamp: timestamp || new Date().toLocaleTimeString(),
  };

  // Route to correct staff dashboards
  routes.forEach(room => {
    io.to(room).emit('newAlert', alert);
  });

  console.log(`[${new Date().toLocaleTimeString()}] Gesture: ${gesture} → Routing to: ${routes.join(", ")}`);

  res.json({ success: true, alert, routes });
});

// Receive vitals from nurse dashboard
app.post('/vitals', (req, res) => {
  const { sys, dia, sugar, pulse, temp, bed, patient } = req.body;

  const vitals = { sys, dia, sugar, pulse, temp, bed, patient, time: new Date().toLocaleTimeString() };

  // Check for critical values and alert doctor if needed
  if (sys > 150 || dia > 90) {
    const alert = {
      id: Date.now(),
      gesture: "BP CRITICAL",
      priority: "urgent",
      bed: bed || "5",
      patient: patient || "Unknown",
      details: `BP ${sys}/${dia} — CRITICAL`,
    };
    io.to("doctor").emit('newAlert', alert);
    console.log(`[URGENT] Critical BP detected: ${sys}/${dia}`);
  }

  if (sugar > 200) {
    const alert = {
      id: Date.now(),
      gesture: "SUGAR HIGH",
      priority: "urgent",
      bed: bed || "5",
      patient: patient || "Unknown",
      details: `Sugar ${sugar} mg/dL — ELEVATED`,
    };
    io.to("doctor").emit('newAlert', alert);
    console.log(`[WARNING] High sugar: ${sugar} mg/dL`);
  }

  res.json({ success: true, vitals });
});

// Acknowledge/attend alert
app.post('/alert/attend', (req, res) => {
  const { alertId, role, attendedAt } = req.body;

  io.emit('alertAttended', { alertId, role, attendedAt });
  console.log(`Alert ${alertId} attended by ${role}`);

  res.json({ success: true });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: "Server running", timestamp: new Date().toLocaleTimeString() });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SOCKET.IO EVENTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
io.on('connection', (socket) => {
  console.log(`[Connected] ${socket.id}`);

  // User joins their role room
  socket.on('join', (role) => {
    socket.join(role);
    console.log(`[Room] ${socket.id} joined: ${role}`);
    socket.emit('joined', { role, message: `Joined ${role} dashboard` });
  });

  // Relay gesture
  socket.on('gesture', (data) => {
    const { gesture, bed, patient } = data;
    const routes = gestureRouting[gesture] || ["nurse"];
    routes.forEach(room => {
      io.to(room).emit('newGesture', { gesture, bed, patient, time: new Date().toLocaleTimeString() });
    });
  });

  // Disconnect
  socket.on('disconnect', () => {
    console.log(`[Disconnected] ${socket.id}`);
  });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// START SERVER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`\n🚀 Smart Patient Care Backend Running`);
  console.log(`📍 Server: http://localhost:${PORT}`);
  console.log(`🔌 Socket.IO: ws://localhost:${PORT}`);
  console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`POST /gesture — receive gesture from Android`);
  console.log(`POST /vitals — receive vitals from nurse`);
  console.log(`GET /health — server status`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down server...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
