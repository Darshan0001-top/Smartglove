// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SMART GLOVE — ARDUINO NANO with WEB BLUETOOTH
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 
// UPDATED: Now sends BOTH raw sensor values AND gesture names
// Browser receives and processes in real-time
//
// Hardware:
// - 5x Flex Sensors on pins A0-A4 (Thumb, Index, Middle, Ring, Pinky)
// - HC-05 or HM-10 Bluetooth module on Serial (9600 baud)
// - Power: 5V + GND
//
// Data Format sent to Bluetooth:
// 1. RAW:320,810,790,300,310    (sensor values every 200ms for visualization)
// 2. WATER                        (gesture name when detected)
//
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

// Pin definitions
#define THUMB_PIN A0
#define INDEX_PIN A1
#define MIDDLE_PIN A2
#define RING_PIN A3
#define PINKY_PIN A4

// Threshold for bent detection
#define BEND_THRESHOLD 600

// Timing
#define RAW_SEND_INTERVAL 200      // Send raw values every 200ms
#define GESTURE_CHECK_INTERVAL 500 // Check gesture every 500ms
#define DEBOUNCE_TIME 1000         // Don't repeat same gesture within 1 second

unsigned long lastRawTime = 0;
unsigned long lastGestureCheckTime = 0;
unsigned long lastGestureTime = 0;
String lastGesture = "";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SETUP
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
void setup() {
  Serial.begin(9600);  // HC-05 / HM-10 default baud rate
  delay(500);
  
  Serial.println("INIT:Smart Glove Ready");
  Serial.println("INIT:Waiting for connection...");
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MAIN LOOP
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
void loop() {
  // Send raw sensor values (for live visualization)
  if (millis() - lastRawTime >= RAW_SEND_INTERVAL) {
    lastRawTime = millis();
    
    int thumb = analogRead(THUMB_PIN);
    int index = analogRead(INDEX_PIN);
    int middle = analogRead(MIDDLE_PIN);
    int ring = analogRead(RING_PIN);
    int pinky = analogRead(PINKY_PIN);
    
    // Send in format: RAW:320,810,790,300,310
    Serial.print("RAW:");
    Serial.print(thumb); Serial.print(",");
    Serial.print(index); Serial.print(",");
    Serial.print(middle); Serial.print(",");
    Serial.print(ring); Serial.print(",");
    Serial.println(pinky);
  }

  // Check for gestures (separate timing from raw data)
  if (millis() - lastGestureCheckTime >= GESTURE_CHECK_INTERVAL) {
    lastGestureCheckTime = millis();
    
    // Read sensors
    int thumb = (analogRead(THUMB_PIN) > BEND_THRESHOLD) ? 1 : 0;
    int index = (analogRead(INDEX_PIN) > BEND_THRESHOLD) ? 1 : 0;
    int middle = (analogRead(MIDDLE_PIN) > BEND_THRESHOLD) ? 1 : 0;
    int ring = (analogRead(RING_PIN) > BEND_THRESHOLD) ? 1 : 0;
    int pinky = (analogRead(PINKY_PIN) > BEND_THRESHOLD) ? 1 : 0;
    
    // Detect gesture
    String gesture = detectGesture(thumb, index, middle, ring, pinky);
    
    // Only send if different from last AND debounce time passed
    if (gesture != lastGesture && gesture != "" && (millis() - lastGestureTime >= DEBOUNCE_TIME)) {
      Serial.println(gesture);  // Send gesture name directly
      lastGesture = gesture;
      lastGestureTime = millis();
    }
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GESTURE DETECTION FUNCTION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Pattern: T,I,M,R,P (1=bent, 0=straight)

String detectGesture(int t, int i, int m, int r, int p) {
  
  // HELLO: all fingers straight (0,0,0,0,0)
  if (t==0 && i==0 && m==0 && r==0 && p==0) {
    return "HELLO";
  }
  
  // I AM FINE: index+middle bent, rest straight (0,1,1,0,0)
  if (t==0 && i==1 && m==1 && r==0 && p==0) {
    return "I AM FINE";
  }
  
  // WATER: thumb+ring+pinky bent, index+middle straight (1,0,0,1,1)
  if (t==1 && i==0 && m==0 && r==1 && p==1) {
    return "WATER";
  }
  
  // FOOD: thumb straight, index+middle+ring bent, pinky straight (0,1,1,1,0)
  if (t==0 && i==1 && m==1 && r==1 && p==0) {
    return "FOOD";
  }
  
  // MEDICINE: thumb+index straight, middle+ring+pinky bent (0,0,1,1,1)
  if (t==0 && i==0 && m==1 && r==1 && p==1) {
    return "MEDICINE";
  }
  
  // WASHROOM: thumb+middle+ring+pinky bent, index straight (1,0,1,1,1)
  if (t==1 && i==0 && m==1 && r==1 && p==1) {
    return "WASHROOM";
  }
  
  // CLEAN BED: thumb straight, index+ring+pinky bent, middle straight (0,1,0,1,1)
  if (t==0 && i==1 && m==0 && r==1 && p==1) {
    return "CLEAN BED";
  }
  
  // PAIN / SOS: all fingers bent (1,1,1,1,1)
  if (t==1 && i==1 && m==1 && r==1 && p==1) {
    return "PAIN";
  }
  
  // No valid gesture detected
  return "";
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CALIBRATION HELPER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Uncomment this section to calibrate sensor thresholds
// Upload, then open Serial Monitor (9600 baud)
// Keep glove off → note minimum values
// Fully bend each finger → note maximum values
// Adjust BEND_THRESHOLD if needed
//
// void calibrate() {
//   Serial.print("T:");  Serial.print(analogRead(THUMB_PIN));
//   Serial.print(" I:"); Serial.print(analogRead(INDEX_PIN));
//   Serial.print(" M:"); Serial.print(analogRead(MIDDLE_PIN));
//   Serial.print(" R:"); Serial.print(analogRead(RING_PIN));
//   Serial.print(" P:"); Serial.println(analogRead(PINKY_PIN));
//   delay(500);
// }

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BLUETOOTH MODULE SETUP
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//
// HC-05 (Classic Bluetooth)
// ├─ VCC → 5V
// ├─ GND → GND
// ├─ TX → Arduino RX (pin 0) via voltage divider
// └─ RX → Arduino TX (pin 1)
//
// HM-10 (Bluetooth Low Energy / BLE)
// ├─ VCC → 3.3V (or 5V with onboard regulator)
// ├─ GND → GND
// ├─ TX → Arduino RX (pin 0) via voltage divider
// └─ RX → Arduino TX (pin 1)
//
// ⚠️ VOLTAGE DIVIDER for RX (3.3V device receiving 5V from Arduino TX):
//     Arduino TX (5V) ──[1kΩ]──┬──→ HC-05/HM-10 RX (3.3V)
//                              ├──[2kΩ]──→ GND
//
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BROWSER WEB BLUETOOTH UUIDs
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//
// HC-05 Service UUID:       0000ffe0-0000-1000-8000-00805f9b34fb
// HC-05 Characteristic UUID: 0000ffe1-0000-1000-8000-00805f9b34fb
//
// These are hardcoded in SmartPatientCareSystem.jsx
// BLE_SERVICE = "0000ffe0-0000-1000-8000-00805f9b34fb"
// BLE_CHAR = "0000ffe1-0000-1000-8000-00805f9b34fb"
//
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TESTING
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//
// ✓ Upload this code to Arduino Nano
// ✓ Open Serial Monitor (9600 baud)
// ✓ You should see: "INIT:Smart Glove Ready"
// ✓ Every 200ms: "RAW:320,810,790,300,310" (sensor values)
// ✓ When you bend fingers: "WATER" or "PAIN" etc.
// ✓ On website, tap "Connect Smart Glove"
// ✓ Browser shows Bluetooth picker
// ✓ Select HC-05 or HM-10
// ✓ Website displays gesture instantly
//
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TROUBLESHOOTING
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//
// Problem: Serial Monitor shows nothing
// Solution: Check USB cable, check board selection (Arduino Nano), try different COM port
//
// Problem: Shows "INIT:Smart Glove Ready" but no sensor data
// Solution: Check flex sensor wiring on A0-A4, verify 5V and GND connections
//
// Problem: Gestures not detected
// Solution: Calibrate threshold - run calibration code, note min/max values, adjust BEND_THRESHOLD
//
// Problem: Website doesn't connect
// Solution: Use Chrome or Android Chrome (Firefox/Safari don't support Web Bluetooth)
// Problem: Bluetooth picker doesn't show HC-05
// Solution: Power on glove, make sure HC-05 LED is blinking, check device is in pairing mode
//
// Problem: Website connects but shows "Disconnected" immediately
// Solution: Check voltage divider on HC-05 RX line (must have 1kΩ and 2kΩ resistors)
