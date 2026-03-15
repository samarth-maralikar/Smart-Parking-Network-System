# WiFi Hosting & QR Scanner Guide

If you are hosting this application on your local network and the QR scanner is not working (or not asking for camera permission), it is likely because **browsers block camera access on insecure connections (http://)**.

Here are three ways to fix this:

---

### Option 1: Use localhost.run (Recommended, No install/signup needed)
The easiest way to get a secure `https://` URL is using a built-in tool called SSH with `localhost.run`.

1. Open your terminal/command prompt.
2. Run the following command (assuming your server is on port 3000):
   ```bash
   ssh -R 80:localhost:3000 nokey@localhost.run
   ```
3. Type `yes` if it asks about the authenticity of the host.
4. Copy the URL it gives you (it ends with `.lhr.life`).
5. Open that URL on your mobile phone's browser.

---

### Option 2: Use ngrok (Requires account setup)
Ngrok also creates a secure tunnel to your local server.

1.  **Sign up & Download** from [ngrok.com](https://ngrok.com/).
2.  Install your authtoken by following their dashboard instructions.
3.  Open your terminal/command prompt.
4.  Run the following command:
    ```bash
    ngrok http 3000
    ```
5.  Copy the **Forwarding** URL (it starts with `https://`).
6.  Open that URL on your mobile phone's browser.

---

### Option 3: Chrome "Unsafe Origins" (No Internet Needed)
If you are using Chrome on your phone, you can manually whitelist your local IP.

1.  **Find your IP**: Look at the terminal where `node server.js` is running. It will list your **WiFi Access** link (e.g., `http://192.168.1.5:3000`).
2.  On your phone's Chrome address bar, type: `chrome://flags`
3.  Search for: **"Insecure origins treated as secure"**
4.  Enter the URL from the terminal (e.g., `http://192.168.1.5:3000`)
5.  Set the dropdown to **Enabled**.
6.  Relaunch Chrome.

---

### 🛠️ Troubleshooting: Link not opening?

If the link from the terminal works on your PC but **doesn't load on your phone**, follow these steps:

1.  **Check the WiFi**: Ensure both your PC and Phone are connected to the **same WiFi network**.
2.  **Windows Firewall**: Windows often blocks incoming connections to port 3000.
    *   Open **Windows Defender Firewall** on your PC.
    *   Click **"Allow an app or feature through Windows Defender Firewall"**.
    *   Find **Node.js JavaScript Runtime** and ensure both **Private** and **Public** boxes are checked.
    *   *Alternative*: Temporarily turn off Windows Firewall to test if it's the cause.
3.  **Network Type**: Ensure your WiFi connection on Windows is set to **"Private"** not "Public".

---

### Option 4: Access via localhost (PC Only)
Browsers treat `http://localhost:3000` as a secure context even without HTTPS. If you have a webcam on your PC, you can test it there.

---

### Why does this happen?
Modern web browsers (Chrome, Safari, etc.) have strict security policies. They only allow powerful features like the Camera, Microphone, and Location to be used if the website is served over a secure connection (**HTTPS**) or from **localhost**.
