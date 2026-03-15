import serial
import requests
import time
import json

# --- CONFIGURATION ---
BAUD_RATE = 9600
# Update this to your Arduino's COM port (e.g., 'COM3' or '/dev/ttyUSB0')
SERIAL_PORT = 'COM6' 
# The URL of your running Smart Parking backend
SERVER_URL = "http://localhost:3000" 
# ID of the parking location (Central Plaza Parking is id 1 by default in seed)
PARKING_ID = 1 
# POLLING INTERVAL for commands (seconds)
POLLING_INTERVAL = 3 

def ack_command(cmd_id, result):
    try:
        requests.post(f"{SERVER_URL}/api/ack_command", json={
            "commandId": cmd_id,
            "result": result
        })
        print(f"Server Acknowledged: {cmd_id}")
    except Exception as e:
        print(f"Error ACKing command: {e}")

def update_sensors(sensor_data_str):
    """
    Parses string like: SLOTS:IR0:1,IR1:1,IR2:1,IR3:1,
    Sends to: POST /api/update_slots
    """
    try:
        # Strip 'SLOTS:' prefix if present
        data = sensor_data_str.replace("SLOTS:", "").strip()
        parts = data.split(',')
        sensor_list = []
        for p in parts:
            # Handle potential double colons or empty parts
            if ':' in p:
                # Use rsplit to handle the case where key might have colons (though prefix strip fixes it)
                key, val = p.rsplit(':', 1)
                if key.startswith('IR'):
                    # Map IR sensors to Slot Codes (A1, A2, etc.)
                    slot_num = int(key.replace('IR', '')) + 1
                    status = 'available' if int(val) == 1 else 'occupied'
                    sensor_list.append({"slotCode": f"A{slot_num}", "status": status})
        
        if sensor_list:
            requests.post(f"{SERVER_URL}/api/update_slots", json={
                "parkingLocationId": PARKING_ID,
                "sensorData": sensor_list
            })
            print(f"Sensors Updated: {sensor_data_str}")
    except Exception as e:
        print(f"Error updating sensors: {e}")

def main():
    print(f"Starting Serial Bridge on {SERIAL_PORT}...")
    try:
        ser = serial.Serial(SERIAL_PORT, BAUD_RATE, timeout=1)
        time.sleep(2) # Wait for Arduino reset
    except Exception as e:
        print(f"failed to connect to {SERIAL_PORT}: {e}")
        return

    last_poll = 0.0

    while True:
        # 1. READ FROM ARDUINO (Get all waiting lines)
        if ser.in_waiting > 0:
            lines = ser.readlines() # Read all currently buffered lines
            latest_slots = None
            
            for raw_line in reversed(lines):
                try:
                    line = raw_line.decode('utf-8', errors='ignore').strip()
                    if not line: continue
                    
                    if line.startswith("SLOTS:"):
                        if not latest_slots: # Only pick the first one we find (the newest)
                            latest_slots = line
                    elif "RFID" in line or "CONNECTED" in line or "GATE" in line:
                        print(f"Arduino Event: {line}")
                except Exception as e:
                    print(f"Serial Parse Error: {e}")

            if latest_slots:
                update_sensors(latest_slots)

        # 2. POLL COMMANDS FROM SERVER
        now = time.time()
        if now - last_poll > POLLING_INTERVAL:
            try:
                resp = requests.get(f"{SERVER_URL}/api/poll_commands?parkingId={PARKING_ID}", timeout=2)
                cmds = resp.json()
                for cmd in cmds:
                    print(f"New Command: {cmd['cmd']}")
                    if cmd['cmd'] == 'OPEN_GATE':
                        ser.write(b"OPEN_GATE\n")
                        ack_command(cmd['id'], "SUCCESS")
                last_poll = now
            except Exception as e:
                print(f"Polling Error: {e}")

        time.sleep(0.1)

if __name__ == "__main__":
    main()
