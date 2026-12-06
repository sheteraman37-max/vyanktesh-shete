# 👑 Q Nova — Smart College Queue Management System

A sleek, **Black & Gold** digital queue management web application built with HTML, CSS, and vanilla JavaScript. Designed for college offices to eliminate physical waiting lines with digital tokens, QR codes, voice announcements, and multi-language support.

## ✨ Key Features
- **Multi-Language Support (5 Languages):** Instant switching between **English**, **हिन्दी (Hindi)**, **मराठी (Marathi)**, **தமிழ் (Tamil)**, and **Español (Spanish)** with saved preference.
- **Digital Token & QR Code:** Generates department-wise tokens (`A` College Office, `B` Accounts, `C` Admission, `D` Examination) with scannable QR codes and a **Regular / ⭐ Priority** option.
- **Downloadable Digital Pass:** Exports a Black & Gold `.png` token pass with QR code.
- **Smart Voice & Chime Alerts:** Announces called tokens using the Web Audio API + Web Speech API in the active language.
- **Full-Screen Lobby Display (Kiosk Mode):** Real-time board displaying `Now Serving` and `Next Up` for all 4 departments simultaneously.
- **Admin Dashboard (PIN: `1234`):** Live daily stats (*Served Today*, *Waiting Now*, *Est. Wait*), department status toggle (*Open / On Break / Closed*), and *Call Next*, *Recall*, *Skip*, and *Reset* controls.
- **Theme Switcher:** Toggle between **Gold Dark** and **Ivory Light** modes.

## 🚀 Live Demo & Deployment
Because **Q Nova** is a 100% static web app (HTML/CSS/JS), you can host it for free on:
- **GitHub Pages:** Upload these files to a GitHub repository → `Settings` → `Pages` → Deploy from `main` branch (`/(root)`).
- **Netlify Drop:** Drag and drop this folder onto [app.netlify.com/drop](https://app.netlify.com/drop) for an instant public URL.
