# 🧤 Smart Glove System — Development Progress & Memory Log

**Date & Time:** July 24, 2026
**Status:** ✅ Fully functional backend + frontend + MongoDB Atlas integration + Dual-Mode Fallback + One-time OTP Email Verification (Direct Login for Verified Users)

---

## 📌 Project Overview
- **Project Name:** AI-Powered Smart Glove for Patient Assistance
- **Architecture:** Dual-Mode Monolithic Node.js / Express backend (MongoDB Atlas + In-Memory Fallback) + Socket.IO + React frontend.
- **Tech Stack:**
  - **Backend:** Node.js, Express 5, Socket.IO 4, Mongoose 9, JWT, bcryptjs, Nodemailer
  - **Database:** MongoDB Atlas (Cloud Cluster `Cluster0`) with seamless local `memoryStore` fallback when offline or IP unwhitelisted
  - **Frontend:** React 18, Babel standalone, Vanilla CSS, Web Bluetooth API (HC-05 integration)

---

## 🚀 Accomplishments & Current Working State

### 1. Dual-Mode Database Engine
- **Primary:** MongoDB Atlas (`Cluster0` on AWS `ap-south-1`)
- **Fallback:** `memoryStore` in-memory engine.
- **Resilience:** If Atlas is unreachable or IP is not whitelisted, the app seamlessly falls back to `memoryStore` without throwing 503 blocking errors.

### 2. User Authentication & 6-Digit OTP Verification
- **Models / Store:** `User`, `Patient`, `Alert`, `Notification`, `Prescription`, `Appointment`.
- **JWT Auth:** Access Token (1-day) + Refresh Token (7-day).
- **Password Security:** Hashed with `bcryptjs` (salt factor 12).
- **6-Digit OTP Flow:**
  - Generates 6-digit OTP code upon registration.
  - Returns `devOtp` for instant UI testing during demo.
- **Pre-Seeded Demo Accounts (Password: `Password123!`):**
  - Patient: `patient@glove.com`
  - Doctor: `doctor@glove.com`
  - Nurse: `nurse@glove.com`
  - Guardian: `guardian@glove.com`
  - Sanitation: `sanitation@glove.com`

### 3. Recent Fixes & Enhancements
- **OTP Login Security:** Forced OTP verification before JWT issuance to prevent login bypass on failed/expired/delayed OTPs.
- **Email Reliability:** Disabled transporter pooling for Vercel environments to prevent stale sockets and email delays.
- **Admin Authentication:** Updated default admin account password to `577201` across MemoryStore and MongoDB.
- **Doctor Dashboard:** Added manual patient name entry support in the Doctor Medicine Prescribe panel.

### 4. Role-Based Dashboards & Real-time Alerts
- **Roles:** `patient`, `guardian`, `doctor`, `nurse`, `sanitation`, `admin`.
- **Socket.IO:** Real-time gesture routing (`PAIN`, `WATER`, `FOOD`, `MEDICINE`, `WASHROOM`, `CLEAN BED`, `HELLO`, `I AM FINE`).
- **Endpoints Verified:** Signup, Login, OTP Verification, Gesture Trigger, Alert Fetching by Role.

---

## 🛠️ Configuration Details (`.env`)

Located at: [`file:///Users/darshan/Downloads/28/untitled%20folder/glove/.env`](file:///Users/darshan/Downloads/28/untitled%20folder/glove/.env)

```env
MONGODB_URI=mongodb+srv://darshandpunjag_db_user:SmartGlove123@cluster0.hwewcwz.mongodb.net/glove?appName=Cluster0
JWT_SECRET=glove_jwt_secret_key_2026_replace_in_prod
JWT_REFRESH_SECRET=glove_jwt_refresh_secret_2026_replace_in_prod
PORT=3000

# Optional — Gmail credentials for real email delivery:
GMAIL_USER=
GMAIL_APP_PASSWORD=

CLIENT_URL=http://localhost:3000
```

---

## 📋 To-Do / Next Steps

1. **MongoDB Atlas IP Whitelisting (Optional for Cloud DB):**
   - Log into [cloud.mongodb.com](https://cloud.mongodb.com).
   - Go to Security → Network Access → Add IP (`0.0.0.0/0` for access everywhere).

2. **Access Web Interface:**
   - Open [http://localhost:3000](http://localhost:3000) in Chrome/Edge.
   - Login with seed accounts (`doctor@glove.com` / `Password123!`) or sign up with a new user!

