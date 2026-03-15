const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { db, initDb } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

// Initialize Database
initDb();

// --- Authentication API ---
app.post('/api/auth/register', (req, res) => {
    const { name, email, password, role } = req.body;
    db.run("INSERT INTO users (name, email, passwordHash, role) VALUES (?, ?, ?, ?)", [name, email, password, role || 'driver'], function (err) {
        if (err) return res.status(400).json({ error: err.message });
        res.json({ id: this.lastID, name, email, role: role || 'driver' });
    });
});

app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    db.get("SELECT * FROM users WHERE email = ? AND passwordHash = ?", [email, password], (err, user) => {
        if (err || !user) return res.status(401).json({ error: "Invalid credentials" });
        res.json(user);
    });
});

// --- Driver API ---
app.get('/api/parking', (req, res) => {
    db.all("SELECT * FROM parking_locations", [], (err, rows) => {
        res.json(rows);
    });
});

app.get('/api/parking/:id', (req, res) => {
    db.get("SELECT * FROM parking_locations WHERE id = ?", [req.params.id], (err, location) => {
        db.all("SELECT * FROM slots WHERE parkingLocationId = ?", [req.params.id], (err, slots) => {
            res.json({ ...location, slots });
        });
    });
});

app.post('/api/vehicles', (req, res) => {
    const { userId, plateNumber, makeModel } = req.body;
    db.run("INSERT INTO vehicles (userId, plateNumber, makeModel) VALUES (?, ?, ?)", [userId, plateNumber, makeModel], function (err) {
        res.json({ id: this.lastID });
    });
});

app.get('/api/vehicles/:userId', (req, res) => {
    db.all("SELECT * FROM vehicles WHERE userId = ?", [req.params.userId], (err, rows) => {
        res.json(rows);
    });
});

app.post('/api/book', (req, res) => {
    const { userId, vehicleId, parkingLocationId, slotId, durationHours } = req.body;
    db.get("SELECT ratePerHour FROM parking_locations WHERE id = ?", [parkingLocationId], (err, loc) => {
        const price = durationHours * loc.ratePerHour;
        db.run(`INSERT INTO bookings (userId, vehicleId, parkingLocationId, slotId, startTime, durationMinutes, ratePerHourSnapshot, status, priceInINR) 
                VALUES (?, ?, ?, ?, datetime('now', 'localtime'), ?, ?, 'reserved', ?)`,
            [userId, vehicleId, parkingLocationId, slotId, durationHours * 60, loc.ratePerHour, price], function (err) {
                const bookingId = this.lastID;
                db.run("UPDATE slots SET status = 'reserved', currentBookingId = ? WHERE id = ?", [bookingId, slotId]);
                db.run("UPDATE parking_locations SET freeSlots = freeSlots - 1 WHERE id = ?", [parkingLocationId]);
                res.json({ id: bookingId, price });
            });
    });
});

app.get('/api/bookings/:userId', (req, res) => {
    db.all(`SELECT b.*, p.name as parkingName, s.slotCode 
            FROM bookings b 
            JOIN parking_locations p ON b.parkingLocationId = p.id 
            JOIN slots s ON b.slotId = s.id 
            WHERE b.userId = ? ORDER BY b.createdAt DESC`, [req.params.userId], (err, rows) => {
        res.json(rows);
    });
});

// --- QR & Hardware Verification ---
app.post('/api/verify_qr', (req, res) => {
    const { parkingCode, userId } = req.body;
    db.get("SELECT * FROM parking_locations WHERE gateQrCodeString = ?", [parkingCode], (err, loc) => {
        if (!loc) return res.status(404).json({ error: "Invalid QR Code" });

        // Find if user has a reserved OR active booking
        db.get("SELECT * FROM bookings WHERE userId = ? AND parkingLocationId = ? AND status IN ('reserved', 'active') LIMIT 1", [userId, loc.id], (err, booking) => {
            if (!booking) return res.status(404).json({ error: "No active or reserved booking found" });

            if (booking.status === 'reserved') {
                // --- ENTRY LOGIC ---
                db.run("UPDATE bookings SET status = 'active' WHERE id = ?", [booking.id]);
                db.run("UPDATE slots SET status = 'occupied' WHERE id = ?", [booking.slotId]);
                db.run("INSERT INTO entry_logs (bookingId, vehiclePlate, parkingLocationId, slotId, gateType, entrySource) VALUES (?, (SELECT plateNumber FROM vehicles WHERE id = ?), ?, ?, 'entry', 'qr')", [booking.id, booking.vehicleId, loc.id, booking.slotId]);
                db.run("INSERT INTO commands (targetParkingId, cmd, status) VALUES (?, 'OPEN_GATE', 'pending')", [loc.id]);
                res.json({ ok: true, message: "🎉 Welcome! Gate Opening (Entry)..." });
            } else {
                // --- EXIT LOGIC ---
                db.run("UPDATE bookings SET status = 'completed', endTime = datetime('now', 'localtime') WHERE id = ?", [booking.id]);
                db.run("UPDATE slots SET status = 'available', currentBookingId = NULL WHERE id = ?", [booking.slotId]);
                db.run("UPDATE parking_locations SET freeSlots = freeSlots + 1 WHERE id = ?", [loc.id]);
                db.run("INSERT INTO entry_logs (bookingId, vehiclePlate, parkingLocationId, slotId, gateType, entrySource, exitTimestamp) VALUES (?, (SELECT plateNumber FROM vehicles WHERE id = ?), ?, ?, 'exit', 'qr', datetime('now', 'localtime'))", [booking.id, booking.vehicleId, loc.id, booking.slotId]);
                db.run("INSERT INTO commands (targetParkingId, cmd, status) VALUES (?, 'OPEN_GATE', 'pending')", [loc.id]);
                res.json({ ok: true, message: "👋 Goodbye! Gate Opening (Exit)..." });
            }
        });
    });
});

// --- Hardware API ---
app.get('/api/poll_commands', (req, res) => {
    const { parkingId } = req.query;
    db.all("SELECT * FROM commands WHERE targetParkingId = ? AND status = 'pending'", [parkingId], (err, rows) => {
        res.json(rows);
    });
});

app.post('/api/ack_command', (req, res) => {
    const { commandId, result } = req.body;
    db.run("UPDATE commands SET status = 'ack' WHERE id = ?", [commandId]);
    res.json({ ok: true });
});

// --- Admin API ---
app.get('/api/admin/bookings', (req, res) => {
    db.all(`SELECT b.*, u.name as userName, v.plateNumber 
            FROM bookings b 
            JOIN users u ON b.userId = u.id 
            JOIN vehicles v ON b.vehicleId = v.id 
            ORDER BY b.createdAt DESC`, [], (err, rows) => {
        res.json(rows);
    });
});

app.get('/api/admin/logs', (req, res) => {
    db.all("SELECT * FROM entry_logs ORDER BY entryTimestamp DESC", [], (err, rows) => {
        res.json(rows);
    });
});

app.post('/api/admin/open_gate', (req, res) => {
    const { parkingId } = req.body;
    db.run("INSERT INTO commands (targetParkingId, cmd, status) VALUES (?, 'OPEN_GATE', 'pending')", [parkingId]);
    res.json({ ok: true });
});

app.get('/api/admin/revenue', (req, res) => {
    db.get("SELECT SUM(priceInINR) as daily FROM bookings WHERE date(createdAt) = date('now', 'localtime')", (err, daily) => {
        db.get("SELECT SUM(priceInINR) as monthly FROM bookings WHERE strftime('%m', createdAt) = strftime('%m', 'now')", (err, monthly) => {
            res.json({ daily: daily.daily || 0, monthly: monthly.monthly || 0 });
        });
    });
});

app.post('/api/update_slots', (req, res) => {
    const { parkingLocationId, sensorData } = req.body;
    // sensorData format: [{slotCode: 'A1', status: 'occupied'}, ...]
    sensorData.forEach(sensor => {
        // Logic: 
        // 1. If physical sensor says 'occupied', always set to 'occupied'.
        // 2. If physical sensor says 'available', only set to 'available' if it's NOT currently 'reserved'.
        if (sensor.status === 'occupied') {
            db.run("UPDATE slots SET status = 'occupied', statusSource = 'hardware' WHERE parkingLocationId = ? AND slotCode = ?",
                [parkingLocationId, sensor.slotCode]);
        } else {
            db.run("UPDATE slots SET status = 'available', statusSource = 'hardware' WHERE parkingLocationId = ? AND slotCode = ? AND status != 'reserved'",
                [parkingLocationId, sensor.slotCode]);
        }
    });
    // Update freeSlots count for the location
    db.run(`UPDATE parking_locations 
            SET freeSlots = (SELECT COUNT(*) FROM slots WHERE parkingLocationId = ? AND status = 'available') 
            WHERE id = ?`, [parkingLocationId, parkingLocationId]);

    res.json({ ok: true });
});

const os = require('os');
const networkInterfaces = os.networkInterfaces();
const ips = [];

Object.keys(networkInterfaces).forEach((ifname) => {
    networkInterfaces[ifname].forEach((iface) => {
        if ('IPv4' !== iface.family || iface.internal !== false) return;
        ips.push(iface.address);
    });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🚀 Smart Parking Server is LIVE!`);
    console.log(`-----------------------------------`);
    console.log(`🏠 Local Access: http://localhost:${PORT}`);
    ips.forEach(ip => {
        console.log(`📶 WiFi Access:  http://${ip}:${PORT}`);
    });
    console.log(`-----------------------------------\n`);
});
