const app = {
    user: null,
    locations: [],
    vehicles: [],
    currentLocation: null,
    selectedSlot: null,
    html5QrCode: null,
    qrcode: null,

    init() {
        const savedUser = localStorage.getItem('park_user');
        if (savedUser) {
            this.user = JSON.parse(savedUser);
            this.showMain();
        }
    },

    async login() {
        const email = document.getElementById('login-email').value;
        const pass = document.getElementById('login-pass').value;
        const resp = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: pass })
        });
        const data = await resp.json();
        if (data.id) {
            this.user = data;
            localStorage.setItem('park_user', JSON.stringify(data));
            this.showMain();
        } else {
            alert('Login failed');
        }
    },

    async register() {
        const name = document.getElementById('reg-name').value;
        const email = document.getElementById('reg-email').value;
        const pass = document.getElementById('reg-pass').value;
        const role = document.getElementById('reg-role').value;
        const resp = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password: pass, role })
        });
        const data = await resp.json();
        if (data.id) {
            alert('Registration successful');
            this.showLogin();
        }
    },

    showMain() {
        document.getElementById('auth-page').classList.add('hidden');
        if (this.user.role === 'admin') {
            this.showAdmin();
        } else {
            document.getElementById('bottom-nav').classList.remove('hidden');
            this.showDashboard();
            this.loadVehicles();
        }
    },

    async loadVehicles() {
        const resp = await fetch(`/api/vehicles/${this.user.id}`);
        this.vehicles = await resp.json();
        if (this.vehicles.length === 0) {
            // Auto-create a demo vehicle if none
            await fetch('/api/vehicles', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: this.user.id, plateNumber: 'MH01AB1234', makeModel: 'Demo Car' })
            });
            this.loadVehicles();
        }
    },

    async showDashboard() {
        this.hideAll();
        document.getElementById('driver-dashboard').classList.remove('hidden');
        this.setActiveNav('nav-home');
        const resp = await fetch('/api/parking');
        this.locations = await resp.json();
        this.renderParking(this.locations);
    },

    renderParking(data) {
        const list = document.getElementById('parking-list');
        list.innerHTML = data.map(loc => `
            <div class="card" onclick="app.showParkingDetail(${loc.id})">
                <div style="display: flex; justify-content: space-between; align-items: start;">
                    <div>
                        <h3 style="margin-bottom: 0.2rem;">${loc.name}</h3>
                        <p style="font-size: 0.85rem; color: var(--text-muted);">${loc.address}</p>
                    </div>
                    <div style="text-align: right;">
                        <span class="badge badge-success">${loc.freeSlots} Slots</span>
                        <div style="font-weight: 700; color: var(--primary); margin-top: 0.5rem;">₹${loc.ratePerHour}/hr</div>
                    </div>
                </div>
            </div>
        `).join('');
    },

    filterParking() {
        const q = document.getElementById('search-parking').value.toLowerCase();
        const filtered = this.locations.filter(l => l.name.toLowerCase().includes(q));
        this.renderParking(filtered);
    },

    async showParkingDetail(id) {
        this.hideAll();
        document.getElementById('parking-detail').classList.remove('hidden');
        const resp = await fetch(`/api/parking/${id}`);
        const data = await resp.json();
        this.currentLocation = data;

        const detailSect = document.getElementById('detail-content');
        detailSect.innerHTML = `
            <div class="card">
                <h2>${data.name}</h2>
                <p>${data.address}, ${data.city}</p>
                <div style="margin-top: 1rem; display: flex; gap: 1rem; font-size: 0.9rem;">
                    <span><b>Rate:</b> ₹${data.ratePerHour}/hr</span>
                    <span><b>Available:</b> ${data.freeSlots}</span>
                </div>
            </div>
            <div class="card">
                <h3 style="margin-bottom: 1rem;">Select a Slot</h3>
                <div class="grid">
                    ${data.slots.map(s => `
                        <div class="slot ${s.status} ${s.type === 'ev' ? 'ev' : ''}" 
                             onclick="app.openBooking('${s.id}', '${s.slotCode}', '${s.status}')">
                            ${s.slotCode}
                        </div>
                    `).join('')}
                </div>
                <div style="font-size: 0.75rem; display: flex; gap: 0.8rem; flex-wrap: wrap; margin-top: 1rem;">
                    <span style="display:flex;align-items:center;"><span style="width:10px;height:10px;background:var(--success);display:inline-block;margin-right:4px;"></span> Available</span>
                    <span style="display:flex;align-items:center;"><span style="width:10px;height:10px;background:var(--warning);display:inline-block;margin-right:4px;"></span> Reserved</span>
                    <span style="display:flex;align-items:center;"><span style="width:10px;height:10px;background:var(--danger);display:inline-block;margin-right:4px;"></span> Occupied</span>
                </div>
            </div>
        `;
    },

    openBooking(slotId, slotCode, status) {
        if (status !== 'available') return;
        this.selectedSlot = { id: slotId, code: slotCode };
        document.getElementById('modal-slot-code').innerText = slotCode;
        document.getElementById('booking-modal').classList.remove('hidden');

        const vehSelect = document.getElementById('modal-vehicle');
        vehSelect.innerHTML = this.vehicles.map(v => `<option value="${v.id}">${v.plateNumber} (${v.makeModel})</option>`).join('');
        this.updatePrice();
    },

    updatePrice() {
        const hrs = document.getElementById('modal-duration').value;
        const total = hrs * this.currentLocation.ratePerHour;
        document.getElementById('modal-price').innerText = total;
    },

    async confirmBooking() {
        const duration = document.getElementById('modal-duration').value;
        const vehicleId = document.getElementById('modal-vehicle').value;

        const resp = await fetch('/api/book', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                userId: this.user.id,
                vehicleId,
                parkingLocationId: this.currentLocation.id,
                slotId: this.selectedSlot.id,
                durationHours: duration
            })
        });
        const data = await resp.json();
        if (data.id) {
            alert('Booking Successful!');
            this.closeModal();
            this.showHistory();
        }
    },

    closeModal() {
        document.getElementById('booking-modal').classList.add('hidden');
    },

    async showHistory() {
        this.hideAll();
        document.getElementById('history-page').classList.remove('hidden');
        this.setActiveNav('nav-history');
        const resp = await fetch(`/api/bookings/${this.user.id}`);
        const data = await resp.json();
        this.user_bookings = data;

        document.getElementById('history-list').innerHTML = data.map(b => `
            <div class="card">
                <div style="display: flex; justify-content: space-between;">
                    <b>${b.parkingName}</b>
                    <span class="badge ${b.status === 'active' ? 'badge-success' : 'badge-warning'}">${b.status.toUpperCase()}</span>
                </div>
                <div style="font-size: 0.85rem; margin-top: 0.5rem; color: var(--text-muted);">
                    Slot: ${b.slotCode} | Time: ${new Date(b.startTime).toLocaleString()}
                </div>
                <div style="margin-top: 0.5rem; font-weight: 600; display: flex; justify-content: space-between; align-items: center;">
                    <span>Price: ₹${b.priceInINR}</span>
                    <button class="btn btn-secondary" onclick="app.downloadReceipt(${b.id})" style="width: auto; margin-top: 0; padding: 0.3rem 0.8rem; font-size: 0.75rem;">Receipt</button>
                </div>
            </div>
        `).join('');
    },

    downloadReceipt(id) {
        // Find booking in recent list or fetch if needed
        // For simplicity, we use window.print simulation for receipt
        const b = this.user_bookings.find(x => x.id == id);
        if (!b) return;

        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <html>
                <head>
                    <title>Parking Receipt - ${b.id}</title>
                    <style>
                        body { font-family: monospace; padding: 20px; max-width: 300px; margin: 0 auto; border: 1px dashed #ccc; }
                        h2 { text-align: center; border-bottom: 1px solid #000; padding-bottom: 10px; }
                        .row { display: flex; justify-content: space-between; margin: 5px 0; }
                        .total { border-top: 2px solid #000; margin-top: 10px; padding-top: 10px; font-weight: bold; font-size: 1.2rem; }
                        .footer { margin-top: 20px; text-align: center; font-size: 0.8rem; }
                    </style>
                </head>
                <body>
                    <h2>SmartPark RECEIPT</h2>
                    <div class="row"><span>Booking ID:</span> <span>#${b.id}</span></div>
                    <div class="row"><span>Date:</span> <span>${new Date(b.createdAt).toLocaleDateString()}</span></div>
                    <div class="row"><span>Location:</span> <span>${b.parkingName}</span></div>
                    <div class="row"><span>Slot:</span> <span>${b.slotCode}</span></div>
                    <div class="row"><span>Vehicle:</span> <span>${b.plateNumber || 'N/A'}</span></div>
                    <div class="row"><span>Status:</span> <span>${b.status.toUpperCase()}</span></div>
                    <div class="total"><span>TOTAL:</span> <span>₹${b.priceInINR}</span></div>
                    <div class="footer">Thank you for parking with us!<br>Visit again.</div>
                    <script>setTimeout(() => { window.print(); window.close(); }, 500);</script>
                </body>
            </html>
        `);
        printWindow.document.close();
    },

    showScan() {
        this.hideAll();
        document.getElementById('qr-scan-page').classList.remove('hidden');
        this.setActiveNav('nav-scan');

        const msgEl = document.getElementById('qr-msg');

        if (!window.isSecureContext) {
            msgEl.innerHTML = `
                <div style="color: var(--danger); background: rgba(220,53,69,0.1); padding: 1rem; border-radius: 8px; font-size: 0.9rem;">
                    <b>Camera Access Denied</b><br>
                    Browsers require HTTPS to access the camera. <br><br>
                    <small>Please use <b>localhost</b> or <b>HTTPS</b> (via ngrok/tunnel).</small>
                </div>`;
            return;
        }

        this.html5QrCode = new Html5Qrcode("reader");
        const config = { fps: 10, qrbox: { width: 250, height: 250 } };

        this.html5QrCode.start({ facingMode: "environment" }, config, async (decodedText) => {
            this.html5QrCode.stop();
            msgEl.innerText = "Verifying...";

            try {
                const resp = await fetch('/api/verify_qr', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ parkingCode: decodedText, userId: this.user.id })
                });
                const data = await resp.json();
                if (data.ok) {
                    msgEl.innerHTML = `<div style="color: var(--success); font-size: 1.2rem;">${data.message}</div>`;
                    setTimeout(() => this.showHistory(), 3000);
                } else {
                    msgEl.innerText = "❌ " + (data.error || "No valid booking found");
                }
            } catch (err) {
                msgEl.innerText = "❌ Server error. Try again.";
            }
        }).catch(err => {
            msgEl.innerHTML = `<div style="color: var(--danger);">Camera Error: ${err}</div>`;
        });
    },

    async showAdmin() {
        this.hideAll();
        document.getElementById('admin-dashboard').classList.remove('hidden');
        const resp = await fetch('/api/parking');
        const locales = await resp.json();
        const sel = document.getElementById('admin-parking-selector');
        sel.innerHTML = locales.map(l => `<option value="${l.id}">${l.name}</option>`).join('');
        this.loadAdminMonitor();
        // Polling for admin
        setInterval(() => this.loadAdminMonitor(), 10000);
    },

    async loadAdminMonitor() {
        const pId = document.getElementById('admin-parking-selector').value;
        if (!pId) return;

        const [pResp, revResp, logResp, bookResp] = await Promise.all([
            fetch(`/api/parking/${pId}`),
            fetch('/api/admin/revenue'),
            fetch('/api/admin/logs'),
            fetch('/api/admin/bookings')
        ]);

        const park = await pResp.json();
        const rev = await revResp.json();
        const logs = await logResp.json();
        const books = await bookResp.json();

        document.getElementById('admin-slot-grid').innerHTML = park.slots.map(s => `
            <div class="slot ${s.status}">${s.slotCode}</div>
        `).join('');

        // Generate Gate QR
        const qrContainer = document.getElementById('gate-qr-container');
        qrContainer.innerHTML = '';
        this.qrcode = new QRCode(qrContainer, {
            text: park.gateQrCodeString,
            width: 200,
            height: 200,
            colorDark: "#000000",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.H
        });
        document.getElementById('gate-qr-text').innerText = park.gateQrCodeString;

        document.getElementById('rev-daily').innerText = `₹${rev.daily}`;
        document.getElementById('rev-monthly').innerText = `₹${rev.monthly}`;

        document.getElementById('admin-bookings').innerHTML = `
            <table style="width: 100%; border-collapse: collapse;">
                ${books.map(b => `<tr><td style="padding:4px">${b.userName}</td><td>${b.plateNumber}</td><td>${b.status}</td></tr>`).join('')}
            </table>
        `;

        document.getElementById('admin-logs').innerHTML = logs.map(l => `
            <div style="border-bottom:1px solid #333; padding: 4px; font-size: 0.75rem;">
                ${l.vehiclePlate} entered ${l.entrySource} at ${new Date(l.entryTimestamp).toLocaleTimeString()}
            </div>
        `).join('');
    },

    async manualGate() {
        const pId = document.getElementById('admin-parking-selector').value;
        await fetch('/api/admin/open_gate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ parkingId: pId })
        });
        alert('Gate Command Sent');
    },

    printQr() {
        const pId = document.getElementById('admin-parking-selector').value;
        const parking = this.locations.find(l => l.id == pId);
        const qrDataUrl = document.querySelector('#gate-qr-container img').src;

        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <html>
                <head>
                    <title>Gate Sign - ${parking.name}</title>
                    <style>
                        body { font-family: sans-serif; text-align: center; padding: 50px; }
                        .sign { border: 10px solid #000; padding: 40px; display: inline-block; border-radius: 20px; }
                        h1 { font-size: 3rem; margin-bottom: 0; }
                        p { font-size: 1.5rem; color: #555; }
                        img { width: 400px; height: 400px; margin: 30px 0; }
                        .footer { margin-top: 40px; font-weight: bold; font-size: 1.2rem; }
                    </style>
                </head>
                <body>
                    <div class="sign">
                        <h1>${parking.name}</h1>
                        <p>Scan to Open Gate</p>
                        <img src="${qrDataUrl}">
                        <div class="footer">SmartPark Management System</div>
                    </div>
                    <script>setTimeout(() => { window.print(); window.close(); }, 500);</script>
                </body>
            </html>
        `);
        printWindow.document.close();
    },

    hideAll() {
        ['auth-page', 'driver-dashboard', 'parking-detail', 'history-page', 'qr-scan-page', 'admin-dashboard'].forEach(id => {
            document.getElementById(id).classList.add('hidden');
        });
        if (this.html5QrCode && this.html5QrCode.isScanning) {
            this.html5QrCode.stop();
        }
    },

    setActiveNav(id) {
        document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
        document.getElementById(id).classList.add('active');
    },

    showRegister() {
        document.getElementById('login-form').classList.add('hidden');
        document.getElementById('register-form').classList.remove('hidden');
    },

    showLogin() {
        document.getElementById('register-form').classList.add('hidden');
        document.getElementById('login-form').classList.remove('hidden');
    },

    logout() {
        localStorage.removeItem('park_user');
        window.location.reload();
    }
};

app.init();
window.app = app;
