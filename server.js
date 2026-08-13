// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SMART GLOVE — Full Production Server
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

try { require('dotenv').config(); } catch (e) {}
const express    = require('express');
const http       = require('http');
const { Server } = require('socket.io');
const cors       = require('cors');
const path       = require('path');
const fs         = require('fs');

const connectDB = require('./config/db');

// ── Routes ──
const authRoutes         = require('./routes/authRoutes');
const userRoutes         = require('./routes/userRoutes');
const alertRoutes        = require('./routes/alertRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const patientRoutes      = require('./routes/patientRoutes');
const prescriptionRoutes = require('./routes/prescriptionRoutes');
const appointmentRoutes  = require('./routes/appointmentRoutes');
const adminRoutes        = require('./routes/adminRoutes');
const aiRoutes           = require('./routes/aiRoutes');
const prescriptionAnalyzerRoutes = require('./routes/prescriptionAnalyzerRoutes');
const medicineRoutes = require('./routes/medicineRoutes');

// ── Services ──
const { processAndBroadcastAlert } = require('./services/notificationService');
const { verifyEmailTransporter } = require('./services/emailService');
const { checkMissedDoses, autoCompleteMedicines } = require('./services/medicineService');

// ── Connect MongoDB ──
connectDB().catch(err => console.error('DB init:', err.message));

const app    = express();
const server = http.createServer(app);

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SOCKET.IO
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
let io = null;
if (!process.env.VERCEL) {
  io = new Server(server, {
    cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'DELETE'] },
    pingTimeout: 60000,
  });
}

// Expose io to routes via app
app.set('io', io);

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MIDDLEWARE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve avatar uploads (skip on Vercel read-only FS)
if (!process.env.VERCEL) {
  const uploadsDir = path.join(__dirname, 'uploads', 'avatars');
  try { if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true }); } catch(e) {}
  app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
}

// Ensure MongoDB connection is ready before handling API requests (critical for Vercel Serverless)
app.use(async (req, res, next) => {
  if (process.env.MONGODB_URI && !process.env.MONGODB_URI.includes('replace_me')) {
    try {
      await connectDB();
    } catch (e) {
      console.error('DB middleware error:', e.message);
    }
  }
  next();
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// API ROUTES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
app.use('/api/auth',          authRoutes);
app.use('/api/users',         userRoutes);
app.use('/api/alerts',        alertRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/patients',      patientRoutes);
app.use('/api/prescriptions', prescriptionRoutes);
app.use('/api/appointments',  appointmentRoutes);
app.use('/api/admin',         adminRoutes);
app.use('/api/ai',            aiRoutes);
app.use('/api/prescription-analyzer', prescriptionAnalyzerRoutes);
app.use('/api/medicines', medicineRoutes);

// ── Legacy /gesture route (backward compat with Android app) ──
app.post('/gesture', async (req, res) => {
  try {
    const Alert = require('./models/Alert');
    const { gesture, label, bed, patient, patientName, timestamp, emoji, priority: reqPriority, routes: reqRoutes } = req.body;

    if (!gesture && !label) return res.status(400).json({ error: 'Gesture or label required' });

    const gestureRouting = {
      "HELLO":["patient","guardian","doctor","nurse","sanitation"], "WATER":["patient","guardian"], "FOOD":["patient","guardian"],
      "MEDICINE":["patient","nurse","doctor"], "I AM FINE":["patient","guardian"],
      "WASHROOM":["patient","sanitation"], "CLEAN BED":["patient","sanitation"],
      "PAIN":["patient","guardian","nurse","doctor"],
      "EMERGENCY":["patient","guardian","nurse","doctor","sanitation"],
    };
    const gesturePriority = {
      "PAIN":"urgent","EMERGENCY":"urgent","HELLO":"info","WATER":"normal","FOOD":"normal",
      "MEDICINE":"medium","I AM FINE":"info","WASHROOM":"normal","CLEAN BED":"normal",
    };
    const gestureEmojis = {
      "HELLO":"👋","WATER":"💧","FOOD":"🍽️","MEDICINE":"💊",
      "I AM FINE":"👍","WASHROOM":"🚽","CLEAN BED":"🧹","PAIN":"🚨","EMERGENCY":"🆘",
    };

    const mongoose = require('mongoose');
    const memoryStore = require('./services/memoryStore');
    const displayLabel = label || gesture;
    const routes   = reqRoutes || gestureRouting[gesture] || ['nurse','doctor','guardian','sanitation'];
    const priority = reqPriority || gesturePriority[gesture] || 'urgent';
    const alertEmoji = emoji || gestureEmojis[gesture] || '📝';

    let alertDoc;
    if (mongoose.connection.readyState === 1) {
      alertDoc = await Alert.create({
        gesture: displayLabel,
        emoji: alertEmoji,
        priority,
        bed: bed || '5',
        patient: null,
        patientName: patientName || patient || 'Ravi Kumar',
        routes,
      });
    } else {
      alertDoc = await memoryStore.createAlert({
        gesture: displayLabel,
        emoji: alertEmoji,
        priority,
        bed: bed || '5',
        patient: null,
        patientName: patientName || patient || 'Ravi Kumar',
        routes,
      });
    }

    const alertData = typeof alertDoc.toObject === 'function' ? alertDoc.toObject() : { ...alertDoc };
    await processAndBroadcastAlert(io, alertData);

    console.log(`[${new Date().toLocaleTimeString()}] Gesture/Command: "${displayLabel}" → Email sent & alert broadcasted to ${routes.join(', ')}`);
    res.json({ success: true, alert: alertDoc, routes });
  } catch (err) {
    console.error('Gesture route error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── Vitals route (nurse app) ──
app.post('/vitals', (req, res) => {
  const { sys, dia, sugar, pulse, temp, bed, patient } = req.body;

  if (io) {
    if (sys > 150 || dia > 90) {
      const alert = { id: Date.now(), gesture: 'BP CRITICAL', emoji: '🚨', priority: 'urgent',
        bed: bed||'5', patientName: patient||'Unknown', routes: ['doctor','nurse'],
        details: `BP ${sys}/${dia} — CRITICAL` };
      io.to('doctor').emit('newAlert', alert);
      io.to('nurse').emit('newAlert', alert);
    }

    if (sugar > 200) {
      const alert = { id: Date.now(), gesture: 'SUGAR HIGH', emoji: '🩸', priority: 'urgent',
        bed: bed||'5', patientName: patient||'Unknown', routes: ['doctor'],
        details: `Sugar ${sugar} mg/dL — ELEVATED` };
      io.to('doctor').emit('newAlert', alert);
    }
  }

  res.json({ success: true, vitals: { sys, dia, sugar, pulse, temp, bed, patient } });
});

// ── Health check ──
app.get('/health', (req, res) => {
  const mongoose = require('mongoose');
  res.json({
    status: 'ok',
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()) + 's',
  });
});

// Serve static frontend assets
app.use(express.static(__dirname));

// Catch-all → serve index.html
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API route not found' });
  }
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SOCKET.IO EVENTS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
if (io) {
  io.on('connection', (socket) => {
    console.log(`[Socket] Connected: ${socket.id}`);

    // Join role room — e.g. socket.emit('join', 'nurse')
    socket.on('join', (role) => {
      if (role) {
        socket.join(role);
        console.log(`[Room] ${socket.id} → room: ${role}`);
        socket.emit('joined', { role, message: `Joined ${role} dashboard` });
      }
    });

    // Join personal user room for targeted notifications
    socket.on('joinUser', (userId) => {
      if (userId) {
        socket.join(`user:${userId}`);
        console.log(`[Room] ${socket.id} → user:${userId}`);
      }
    });

    // Relay gesture from glove/client
    socket.on('gesture', async (data) => {
      try {
        const Alert  = require('./models/Alert');
        const { gesture, bed, patient } = data;
        const gestureRouting = {
          "HELLO":["patient","guardian","doctor","nurse","sanitation"], "WATER":["patient","guardian"], "FOOD":["patient","guardian"],
          "MEDICINE":["patient","nurse"], "I AM FINE":["patient","guardian"],
          "WASHROOM":["patient","sanitation"], "CLEAN BED":["patient","sanitation"],
          "PAIN":["patient","guardian","nurse","doctor"],
          "EMERGENCY":["patient","guardian","nurse","doctor","sanitation"],
        };
        const gestureEmojis = { "HELLO":"👋","WATER":"💧","FOOD":"🍽️","MEDICINE":"💊","I AM FINE":"👍","WASHROOM":"🚽","CLEAN BED":"🧹","PAIN":"🚨","EMERGENCY":"🆘" };
        const routes = gestureRouting[gesture] || ['nurse'];

        const alertDoc = await Alert.create({
          gesture, emoji: gestureEmojis[gesture] || '🖐️',
          priority: gesture === 'PAIN' ? 'urgent' : 'normal',
          bed: bed || '5', patientName: patient || 'Ravi Kumar', routes,
        });
        await processAndBroadcastAlert(io, alertDoc.toObject());
      } catch (e) {
        console.error('Socket gesture error:', e.message);
      }
    });

    socket.on('disconnect', () => {
      console.log(`[Socket] Disconnected: ${socket.id}`);
    });
  });
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MEDICINE — Missed-Dose Checker (every 5 min)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
if (!process.env.VERCEL) {
  setInterval(async () => {
    try {
      await checkMissedDoses(io);
      await autoCompleteMedicines();
    } catch (e) {
      console.error('[MedicineChecker] Error:', e.message);
    }
  }, 5 * 60 * 1000); // Every 5 minutes
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// START
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const PORT = process.env.PORT || 3000;

if (require.main === module) {
  server.listen(PORT, () => {
    console.log('\n🧤 Smart Glove — AI Patient Assistance System');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`🚀 Server    : http://localhost:${PORT}`);
    console.log(`🔌 Socket.IO : ws://localhost:${PORT}`);
    console.log(`🩺 Health    : http://localhost:${PORT}/health`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('API Endpoints:');
    console.log('  POST /api/auth/signup      Register user');
    console.log('  POST /api/auth/login       Login');
    console.log('  POST /api/auth/refresh     Refresh JWT');
    console.log('  GET  /api/auth/me          Current user');
    console.log('  POST /gesture              Gesture from Android/glove');
    console.log('  POST /vitals               Vitals from nurse');
    console.log('  GET  /api/alerts           Fetch alerts by role');
    console.log('  GET  /api/notifications    Notification bell');
    console.log('  GET  /api/prescriptions/my Patient prescriptions');
    console.log('  GET  /api/appointments/my  My appointments');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    verifyEmailTransporter().catch(err => console.error('Transporter check:', err.message));
  });
}

process.on('SIGINT', () => {
  console.log('\n👋 Graceful shutdown...');
  server.close(() => { console.log('Server closed.'); process.exit(0); });
});

module.exports = app;
