/*
  Smart Parking Management System - Hardware Controller
  Components:
  - MFRC522 RFID Reader (Entry)
  - 16x2 I2C LCD
  - Servo Motor (Gate)
  - 4x IR Sensors (Parking Slots)
*/

#include <SPI.h>
#include <MFRC522.h>
#include <Servo.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

// --- PIN DEFINITIONS ---
#define RST_PIN 9
#define SS_PIN 10
#define SERVO_PIN 6
int ir_sensors[] = {2, 3, 4, 5}; // Connected to slots A1, A2, A3, A4
int total_slots = 4;

MFRC522 mfrc522(SS_PIN, RST_PIN);
Servo gateServo;
LiquidCrystal_I2C lcd(0x27, 16, 2);

void openGate() {
  lcd.setCursor(0, 1);
  lcd.print("> GATE OPENING  ");
  for (int pos = 0; pos <= 90; pos++) {
    gateServo.write(pos);
    delay(15);
  }
}

void closeGate() {
  for (int pos = 90; pos >= 0; pos--) {
    gateServo.write(pos);
    delay(15);
  }
  lcd.setCursor(0, 1);
  lcd.print("                ");
}

void setup() {
  Serial.begin(9600);
  SPI.begin();
  mfrc522.PCD_Init();

  gateServo.attach(SERVO_PIN);
  gateServo.write(0);

  lcd.init();
  lcd.backlight();

  for (int i = 0; i < total_slots; i++) {
    pinMode(ir_sensors[i], INPUT);
  }

  lcd.setCursor(0, 0);
  lcd.print(" SMART PARKING ");
  lcd.setCursor(0, 1);
  lcd.print("    SYSTEM     ");
  delay(2000);
  lcd.clear();
  
  Serial.println("CONNECTED");
}

void loop() {
  int available = 0;

  // 1. READ SLOTS & SEND TO SERIAL (Bridge will pick this up)
  Serial.print("SLOTS:");
  for (int i = 0; i < total_slots; i++) {
    int state = digitalRead(ir_sensors[i]);
    // High = Space Available (IR not blocked)
    // Low = Car Present (IR blocked)
    if (state == HIGH) available++;
    
    Serial.print("IR");
    Serial.print(i);
    Serial.print(":");
    Serial.print(state);
    Serial.print(",");
  }
  Serial.println();

  // 2. UPDATE LCD
  lcd.setCursor(0, 0);
  lcd.print("Free Slots: ");
  lcd.print(available);
  lcd.print("   ");

  // 3. LISTEN FOR SERIAL COMMANDS (From Bridge)
  if (Serial.available() > 0) {
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();

    if (cmd == "OPEN_GATE") {
      openGate();
      Serial.println("GATE_OPENED");
      delay(4000); // Keep open for 4 seconds
      closeGate();
    }
  }

  // 4. RFID LOCAL OVERRIDE (Optional)
  if (mfrc522.PICC_IsNewCardPresent() && mfrc522.PICC_ReadCardSerial()) {
    String uid = "";
    for (byte i = 0; i < mfrc522.uid.size; i++) {
      uid.concat(String(mfrc522.uid.uidByte[i], HEX));
    }
    uid.toUpperCase();
    
    Serial.print("RFID_UID:");
    Serial.println(uid);

    if (available > 0) {
      openGate();
      delay(4000);
      closeGate();
    }
    mfrc522.PICC_HaltA();
    mfrc522.PCD_StopCrypto1();
  }

  delay(1000); // Send status every second
}
