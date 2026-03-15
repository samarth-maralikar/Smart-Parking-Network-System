const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'parking.db');
const db = new sqlite3.Database(dbPath);

const initDb = () => {
    db.serialize(() => {
        // Users Table
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            passwordHash TEXT NOT NULL,
            role TEXT CHECK(role IN ('driver', 'admin')) NOT NULL,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // Vehicles Table
        db.run(`CREATE TABLE IF NOT EXISTS vehicles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            userId INTEGER NOT NULL,
            plateNumber TEXT NOT NULL,
            makeModel TEXT NOT NULL,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(userId) REFERENCES users(id)
        )`);

        // Parking Locations Table
        db.run(`CREATE TABLE IF NOT EXISTS parking_locations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            address TEXT NOT NULL,
            city TEXT NOT NULL,
            totalSlots INTEGER NOT NULL,
            freeSlots INTEGER NOT NULL,
            ratePerHour INTEGER NOT NULL,
            currency TEXT DEFAULT 'INR',
            gateQrCodeString TEXT NOT NULL,
            hardwareWebhookUrl TEXT,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        // Slots Table
        db.run(`CREATE TABLE IF NOT EXISTS slots (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            parkingLocationId INTEGER NOT NULL,
            slotCode TEXT NOT NULL,
            type TEXT CHECK(type IN ('regular', 'ev', 'visitor')) NOT NULL,
            status TEXT CHECK(status IN ('available', 'reserved', 'occupied')) NOT NULL,
            statusSource TEXT CHECK(statusSource IN ('booking', 'hardware', 'admin')) NOT NULL,
            currentBookingId INTEGER,
            lastUpdatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(parkingLocationId) REFERENCES parking_locations(id)
        )`);

        // Bookings Table
        db.run(`CREATE TABLE IF NOT EXISTS bookings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            userId INTEGER NOT NULL,
            vehicleId INTEGER NOT NULL,
            parkingLocationId INTEGER NOT NULL,
            slotId INTEGER NOT NULL,
            startTime DATETIME NOT NULL,
            endTime DATETIME,
            durationMinutes INTEGER,
            ratePerHourSnapshot INTEGER,
            status TEXT CHECK(status IN ('reserved', 'active', 'completed', 'cancelled')) NOT NULL,
            priceInINR INTEGER,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(userId) REFERENCES users(id),
            FOREIGN KEY(vehicleId) REFERENCES vehicles(id),
            FOREIGN KEY(parkingLocationId) REFERENCES parking_locations(id),
            FOREIGN KEY(slotId) REFERENCES slots(id)
        )`);

        // Entry Logs Table
        db.run(`CREATE TABLE IF NOT EXISTS entry_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            bookingId INTEGER NOT NULL,
            vehiclePlate TEXT NOT NULL,
            parkingLocationId INTEGER NOT NULL,
            slotId INTEGER NOT NULL,
            entryTimestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            exitTimestamp DATETIME,
            gateType TEXT CHECK(gateType IN ('entry', 'exit')) NOT NULL,
            entrySource TEXT CHECK(entrySource IN ('qr', 'rfid', 'manual')) NOT NULL,
            hardwareResponse TEXT,
            FOREIGN KEY(bookingId) REFERENCES bookings(id),
            FOREIGN KEY(parkingLocationId) REFERENCES parking_locations(id),
            FOREIGN KEY(slotId) REFERENCES slots(id)
        )`);

        // Commands (Hardware Queue) Table
        db.run(`CREATE TABLE IF NOT EXISTS commands (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            targetParkingId INTEGER NOT NULL,
            cmd TEXT NOT NULL,
            payload TEXT,
            status TEXT CHECK(status IN ('pending', 'sent', 'ack')) NOT NULL,
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(targetParkingId) REFERENCES parking_locations(id)
        )`);

        // Seed Data
        seedData();
    });
};

const seedData = () => {
    db.get("SELECT COUNT(*) as count FROM parking_locations", (err, row) => {
        if (row.count === 0) {
            const locations = [
                ['Central Plaza Parking', '123 Main St', 'Mumbai', 3, 3, 20, 'CENTRAL_PLAZA_PARKING'],
                ['Tech Park Garage', '456 Tech Ave', 'Bangalore', 6, 6, 30, 'TECH_PARK_GARAGE'],
                ['City Mall Parking', '789 Shop Rd', 'Delhi', 6, 6, 25, 'CITY_MALL_PARKING']
            ];

            locations.forEach(loc => {
                db.run(`INSERT INTO parking_locations (name, address, city, totalSlots, freeSlots, ratePerHour, gateQrCodeString) 
                        VALUES (?, ?, ?, ?, ?, ?, ?)`, loc, function(err) {
                    const parkingId = this.lastID;
                    const slotCount = loc[0] === 'Central Plaza Parking' ? 3 : 6;
                    for (let i = 1; i <= slotCount; i++) {
                        db.run(`INSERT INTO slots (parkingLocationId, slotCode, type, status, statusSource) 
                                VALUES (?, ?, 'regular', 'available', 'admin')`, [parkingId, `A${i}`]);
                    }
                });
            });

            // Admin User
            db.run(`INSERT INTO users (name, email, passwordHash, role) VALUES ('Admin', 'admin@park.com', 'admin123', 'admin')`);
            // Demo Driver
            db.run(`INSERT INTO users (name, email, passwordHash, role) VALUES ('John Doe', 'john@gmail.com', 'pass123', 'driver')`, function(err) {
                const userId = this.lastID;
                db.run(`INSERT INTO vehicles (userId, plateNumber, makeModel) VALUES (?, 'MH01AB1234', 'Honda City')`, [userId]);
            });
        }
    });
};

module.exports = { db, initDb };
