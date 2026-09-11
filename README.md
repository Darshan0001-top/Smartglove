# 🧤 SmartGlove – AI-Powered Sign Language Communication System (ESP32 Edition)
An intelligent **SmartGlove** system that converts predefined hand gestures into **text and speech**, enabling seamless communication for individuals with speech and hearing impairments. The project combines wearable IoT hardware built around the **ESP32**, a modern web application, and AI-assisted healthcare features into a unified platform.
---
# 📖 Table of Contents
- Overview
- Features
- Hardware Components
- Software Stack
- System Architecture
- Workflow
- Hardware Pinout & Wiring (ESP32)
- Project Structure
- Installation & Setup
- API Endpoints
- Future Enhancements
- Developer
- License
- Contact
---
# 📌 Overview
SmartGlove is a wearable communication system that detects finger flexing and hand gestures using flex sensors connected directly to an **ESP32 microcontroller**. Leveraging the ESP32's onboard **Bluetooth / BLE**, captured gestures and telemetry are transmitted wirelessly to a web application, where they are converted into readable text and natural spoken audio.
The platform also provides healthcare-oriented features such as patient vitals monitoring, emergency SOS alerts, AI sequence expansion, and caregiver/doctor dashboards.
---
# ✨ Features
## 🤟 Communication
- **Gesture to Text Conversion:** Translates finger positions into predefined messages.
- **Text to Speech Conversion:** Native voice synthesis with multi-lingual support.
- **Wireless BLE / Bluetooth:** Direct browser pairing via Web Bluetooth API (no companion app required).
- **AI Gesture Sequence Builder:** Groups continuous gestures into natural contextual sentences.
## 🏥 Healthcare
- **AI Patient Assistant:** Real-time conversational receptionist and medical assistant.
- **Role Dashboards:** Dedicated views for Patient, Guardian, Doctor, Nurse, Sanitation, and Admin.
- **Emergency SOS Alerts:** Instant audio/visual escalation for pain or critical conditions.
- **Medicine & Adherence Tracking:** Prescription analyzer and schedule reminder system.
## 🔐 Authentication
- User Registration & Secure Login
- JWT Authentication & Refresh Token Rotation
- One-Time Password (OTP) verification
- Role-Based Access Control (RBAC)
---
# 🛠 Hardware Components
| Component | Specification / Description | Quantity |
|-----------|-----------------------------|----------|
| **Microcontroller** | ESP32 DevKit V1 (30-pin or 38-pin) with onboard BLE & Wi-Fi | 1 |
| **Sensors** | 2.2" or 4.5" Flex Sensors | 5 |
| **Resistors** | 10kΩ or 22kΩ Pull-Down Resistors (Voltage Divider) | 5 |
| **Power Supply** | 3.7V Li-ion Battery with TP4056 / 5V Power Bank | 1 |
| **Prototyping** | Breadboard or Custom Perfboard/PCB | 1 |
| **Wiring** | Jumper Wires / Ribbon Cable | Multiple |
| **Glove Base** | Breathable Athletic / Cycling Glove | 1 |
> [!NOTE]
> Unlike Arduino Nano setups, the **ESP32 has native on-chip Bluetooth / BLE**, eliminating the need for an external HC-05/HM-10 module.
---
# 🔌 ESP32 Pinout & Wiring
| Finger | ESP32 ADC Pin | Voltage Divider Connection |
|---|---|---|
| **Thumb** | `GPIO 36` (VP) / `GPIO 32` | Flex Sensor + 10kΩ to GND |
| **Index** | `GPIO 39` (VN) / `GPIO 33` | Flex Sensor + 10kΩ to GND |
| **Middle** | `GPIO 34` | Flex Sensor + 10kΩ to GND |
| **Ring** | `GPIO 35` | Flex Sensor + 10kΩ to GND |
| **Pinky** | `GPIO 32` / `GPIO 25` | Flex Sensor + 10kΩ to GND |
*Power rail: 3.3V and GND connected across each voltage divider circuit.*
---
# 💻 Software Stack
### Hardware & Firmware
- **ESP32 Core:** Arduino IDE / PlatformIO
- **Communication:** ESP32 BLE (Bluetooth Low Energy) / BluetoothSerial
- **Language:** C / C++
### Frontend
- **Framework:** React (in-browser with Babel standalone)
- **APIs:** Web Bluetooth API (`navigator.bluetooth`), Web Speech API (`speechSynthesis`)
- **Styling:** Modern Glassmorphism Vanilla CSS
### Backend & Cloud
- **Runtime:** Node.js & Express.js
- **Real-Time:** Socket.IO
- **Database:** MongoDB Atlas (Mongoose ODM)
- **AI Integration:** Google Gemini API
---
# 🏗 System Architecture
┌─────────────────────────────────────────────────────────────┐ │ SMART GLOVE │ │ [5x Flex Sensors] ──(Analog ADC)──> [ESP32 Microcontroller]│ └──────────────────────────────┬──────────────────────────────┘ │ (Onboard BLE / Bluetooth) ▼ ┌─────────────────────────────────────────────────────────────┐ │ WEB CLIENT (BROWSER) │ │ Web Bluetooth API ──> Gesture Engine ──> Speech Synth │ └──────────────────────────────┬──────────────────────────────┘ │ (Socket.IO & REST APIs) ▼ ┌─────────────────────────────────────────────────────────────┐ │ NODE.JS SERVER │ │ Express API · Gemini AI · Socket.IO · MongoDB Atlas │ └─────────────────────────────────────────────────────────────┘

---
# 🔄 Workflow
Hand Gesture Performed │ ▼ Flex Sensors change resistance │ ▼ ESP32 reads 12-bit ADC values (0–4095) │ ▼ ESP32 transmits raw values & detected gesture via BLE │ ▼ Browser Web Bluetooth API receives payload │ ▼ Text Displayed + Spoken via Web Speech Audio │ ▼ Socket.IO alerts dispatched to Doctor/Nurse/Guardian Dashboards

---
# 🚀 Installation & Setup
### 1. Clone the Repository
```bash
git clone https://github.com/Darshan0001-top/Smartglove.git
cd Smartglove
2. Install Dependencies
bash
npm install
3. Configure Environment Variables
Create a .env file in the root directory:

env
PORT=3000
MONGODB_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_jwt_secret
GEMINI_API_KEY=your_gemini_api_key
4. Flash ESP32 Firmware
Open the .ino firmware file in Arduino IDE.
Select Board: ESP32 Dev Module.
Upload to your ESP32 via USB.
5. Start the Application
bash
npm start
# or for development
npm run dev
Open http://localhost:3000 in Google Chrome or Edge to pair your glove via Web Bluetooth!

👨‍💻 Developer
Darshan DP

🎓 Information Science and Engineering
💻 Full Stack & IoT Developer
🔗 GitHub: @Darshan0001-top
📜 License
This project is licensed under the MIT License.

---
