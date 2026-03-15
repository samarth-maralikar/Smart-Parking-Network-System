# IoT Smart Parking System 🚗🅿️

A comprehensive, IoT-powered Smart Parking Management System that automates parking slot monitoring, gate control via QR codes, and real-time availability tracking.

## 🌟 Features
- **Real-time Monitoring**: Track parking slot availability (Available/Occupied) via IR sensors.
- **Automated Gate Control**: Open gates automatically upon QR code verification for entry and exit.
- **User Dashboard**: Driver interface to book slots, view history, and manage vehicles.
- **Admin Panel**: Manage parking locations, view logs, and track revenue.
- **Hardware Integration**: Seamless communication between Arduino sensors and the web backend via a Python bridge.

---

## 🏗️ Technology Stack
- **Backend**: Node.js, Express.js
- **Database**: SQLite3
- **Communication Bridge**: Python (Serial communication)
- **Hardware**: Arduino Uno/Mega, IR Sensors, Servo Motor
- **Frontend**: HTML5, CSS3, Vanilla JavaScript

---

## 📋 Prerequisites
Before running the project, ensure you have the following installed:
- [Node.js](https://nodejs.org/) (v14 or higher)
- [Python 3.x](https://www.python.org/)
- [Arduino IDE](https://www.arduino.cc/en/software) (for hardware setup)

---

## 🚀 Getting Started

Follow these steps to get the project up and running:

### ⚡ Fast Run (Windows)
If you are on Windows, you can simply double-click the `run_project.bat` file. This will automatically:
1. Start the Node.js backend.
2. Start the Python bridge in a separate window.

---

### 🚀 Manual Setup

#### 1. Backend Setup
1. Open your terminal in the project root directory.
2. Install the required Node.js dependencies:
   ```bash
   npm install
   ```
3. Start the Node.js server:
   ```bash
   node server.js
   ```
   *The server will run at `http://localhost:3000`.*

#### 2. Python Bridge Setup
The Python bridge connects your hardware (Arduino) to the backend server.
1. Install the required Python libraries:
   ```bash
   pip install pyserial requests
   ```
2. Check your Arduino's COM port (e.g., `COM3`, `COM11`).
3. Open `bridge.py` and update the `SERIAL_PORT` variable:
   ```python
   SERIAL_PORT = 'COM11' # Change this to your port
   ```
4. Run the bridge:
   ```bash
   python bridge.py
   ```

#### 3. Hardware Setup (Arduino)
1. Connect your IR sensors and Servo motor to the Arduino.
2. Open `arduino_firmware.ino` in the Arduino IDE and upload it to your board.

---

## 📱 Accessing the Application
- **Common Dashboard**: Visit `http://localhost:3000` in your web browser.
- **Admin Access**: Log in via the main page using the Admin credentials below.
- **Default Credentials**:
  - **Admin**: `admin@park.com` / `admin123`
  - **Driver**: `john@gmail.com` / `pass123`

---

## 🛠️ Troubleshooting

### 1. Serial Port Error
If `bridge.py` fails to connect, ensure:
- The Arduino is plugged in.
- You have the correct `SERIAL_PORT` in `bridge.py`.
- No other program (like Arduino Serial Monitor) is using the port.

### 2. Camera/QR Scanner Issues
If the QR scanner doesn't work on mobile devices due to "Insecure Origin":
- Refer to the [WIFI_HOSTING_GUIDE.md](./WIFI_HOSTING_GUIDE.md) for steps on using `ngrok` or whitelisting your IP in Chrome.

---

## 📂 Project Structure
- `server.js`: Main Express server handling API requests.
- `db.js`: Database schema and initialization logic.
- `bridge.py`: Python script for Serial-to-HTTP bridge.
- `public/`: Frontend static files (HTML, CSS, JS).
- `arduino_firmware.ino`: Code for Arduino hardware control.
- `parking.db`: SQLite database file.
