# 🧤 SmartGlove – AI-Powered Sign Language Communication System

An intelligent **SmartGlove** system that converts predefined hand gestures into **text and speech**, enabling seamless communication for individuals with speech and hearing impairments. The project combines wearable IoT hardware, a modern web application, and AI-assisted healthcare features into a single platform.

---

# 📖 Table of Contents

- Overview
- Features
- Hardware Components
- Software Stack
- System Architecture
- Workflow
- Project Structure
- Installation
- API Endpoints
- Future Enhancements
- Developer
- License
- Contact

---

# 📌 Overview

SmartGlove is a wearable communication system that detects hand gestures using flex sensors connected to an Arduino Nano. The captured gestures are transmitted through Bluetooth to a web application, where they are converted into readable text and spoken audio.

The platform also provides healthcare-oriented features such as patient monitoring, emergency alerts, AI assistance, and caregiver dashboards.

---

# ✨ Features

## 🤟 Communication

- Gesture to Text Conversion
- Text to Speech Conversion
- Bluetooth Communication
- Real-Time Gesture Recognition

## 🏥 Healthcare

- AI Patient Assistant
- Guardian Dashboard
- Nurse Dashboard
- Emergency SOS Alerts
- Patient Monitoring
- Medicine Reminder

## 🔐 Authentication

- User Registration
- Secure Login
- JWT Authentication
- Role-Based Access Control

## 📢 Notifications

- Email Notifications
- Emergency Alerts
- Real-Time Updates

---

# 🛠 Hardware Components

| Component | Quantity |
|-----------|----------|
| Arduino Nano | 1 |
| Flex Sensors | 5 |
| HC-05 Bluetooth Module | 1 |
| 10kΩ Resistors | 5 |
| Breadboard | 1 |
| Jumper Wires | Multiple |
| 5V Power Supply | 1 |

---

# 💻 Software Stack

### Frontend

- React
- HTML5
- CSS3
- JavaScript

### Backend

- Node.js
- Express.js

### Database

- MongoDB

### Hardware Programming

- Arduino IDE
- Embedded C

### Additional Technologies

- Socket.IO
- JWT Authentication
- Nodemailer
- Bluetooth Serial Communication

---

# 🏗 System Architecture

```
                Flex Sensors
                     │
                     ▼
              Arduino Nano
                     │
                     ▼
              HC-05 Bluetooth
                     │
                     ▼
             Node.js Backend
                     │
     ┌───────────────┼───────────────┐
     ▼               ▼               ▼
 MongoDB        React Dashboard   Socket.IO
     │               │               │
     └───────────────┼───────────────┘
                     ▼
        Text + Speech + Notifications
```

---

# 🔄 Workflow

```
User Gesture
      │
      ▼
Flex Sensors Detect Movement
      │
      ▼
Arduino Processes Sensor Data
      │
      ▼
HC-05 Bluetooth Module
      │
      ▼
Backend Receives Data
      │
      ▼
Gesture Recognition
      │
      ▼
Convert Gesture to Text
      │
      ▼
Generate Speech Output
      │
      ▼
Display on Dashboard
      │
      ▼
Notify Guardian / Nurse
```

---

# 📁 Project Structure

```
Smartglove/
│
├── api/
├── config/
├── middleware/
├── models/
├── routes/
├── services/
├── uploads/
├── photos/
├── public/
├── package.json
├── server.js
├── backend_server.js
├── vercel.json
└── README.md
```

---

# 🚀 Installation

Clone the repository

```bash
git clone https://github.com/Darshan0001-top/Smartglove.git
```

Move into the project folder

```bash
cd Smartglove
```

Install dependencies

```bash
npm install
```

Start the application

```bash
npm start
```

or

```bash
npm run dev
```

---

# 🔗 API Endpoints

### Authentication

```
POST /api/auth/signup
POST /api/auth/login
POST /api/auth/refresh
```

### Patient

```
GET /api/patient
POST /api/patient
```

### Guardian

```
GET /api/guardian
```

### Alerts

```
POST /api/alerts
```

---

# 📷 Screenshots



```
docs/
├── dashboard.png<img width="1470" height="807" alt="Screenshot 2026-08-06 at 10 38 06 PM" src="https://github.com/user-attachments/assets/358fd125-c5e8-4076-b95a-7c3de76eec39" />

├── glove.<img width="1454" height="2239" alt="image" src="https://github.com/user-attachments/assets/fb01a390-6577-4bc3-ac49-6da757cafb7b" />
jpg
├── mobile_app.png<img width="1470" height="808" alt="Screenshot 2026-08-06 at 10 42 55 PM" src="https://github.com/user-attachments/assets/8a12e7ec-c9a7-4401-b037-b35b862dd2ea" />

└── architecture.png
```

---

# 🚀 Future Enhancements

- AI-Based Gesture Recognition
- Prescription OCR & Analysis
- Medicine Identification
- Voice Command Support
- Android & iOS Mobile App
- Cloud Data Synchronization
- Health Analytics Dashboard
- Battery Monitoring
- Wearable Health Sensors

---

# 👨‍💻 Developer

## Darshan DP

**B.E. Information Science and Engineering**

### Responsibilities

- Designed and developed the SmartGlove system
- Developed the frontend and backend application
- Built REST APIs using Node.js and Express.js
- Integrated MongoDB database
- Programmed Arduino Nano
- Integrated Flex Sensors and HC-05 Bluetooth Module
- Implemented Gesture-to-Text and Text-to-Speech features
- Developed AI-assisted healthcare modules
- Built Guardian and Nurse dashboards
- Implemented authentication and authorization
- Tested, deployed, and maintained the complete project

---

# 📜 License

This project is licensed under the **MIT License**.

---

# ⭐ Support

If you found this project useful, consider giving it a ⭐ on GitHub.

---

# 📬 Contact

**Darshan DP**

🎓 Information Science Engineering Student

💻 Full Stack  Developer

🔗 GitHub: https://github.com/Darshan0001-top
