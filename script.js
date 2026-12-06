const ADMIN_PIN = "1234";
const AVG_MINUTES_PER_PERSON = 5;
const QUEUE_STORAGE_KEY = "qnova_state_v1";
const THEME_STORAGE_KEY = "qnova_theme";
const VOICE_STORAGE_KEY = "qnova_voice";
const DEPT_CODES = ["A", "B", "C", "D"];

function createEmptyQueue() {
    return { nextNumber: 1, serving: null, list: [], status: "open", servedCount: 0 };
}

function createDefaultState() {
    return {
        queues: {
            A: createEmptyQueue(),
            B: createEmptyQueue(),
            C: createEmptyQueue(),
            D: createEmptyQueue()
        },
        myToken: null,
        isAdmin: false
    };
}

let state = loadState();
let voiceEnabled = loadBoolSetting(VOICE_STORAGE_KEY, true);
let darkTheme = loadBoolSetting(THEME_STORAGE_KEY, true);

function loadBoolSetting(key, fallback) {
    try {
        const val = localStorage.getItem(key);
        if (val === "true") return true;
        if (val === "false") return false;
    } catch (err) {
        // Ignore storage errors
    }
    return fallback;
}

function saveBoolSetting(key, value) {
    try {
        localStorage.setItem(key, String(value));
    } catch (err) {
        // Ignore storage errors
    }
}

function tr(key, vars) {
    if (typeof window.t === "function") {
        return window.t(key, vars);
    }
    return key;
}

function getDepartmentName(deptCode) {
    return tr("dept" + deptCode);
}

function getStatusLabel(status) {
    if (status === "break") return tr("deptStatusBreak");
    if (status === "closed") return tr("deptStatusClosed");
    return tr("deptStatusOpen");
}

function loadState() {
    const fresh = createDefaultState();
    try {
        const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.queues) {
                DEPT_CODES.forEach(function (code) {
                    const q = parsed.queues[code] || {};
                    fresh.queues[code] = {
                        nextNumber: typeof q.nextNumber === "number" ? q.nextNumber : 1,
                        serving: q.serving || null,
                        list: Array.isArray(q.list) ? q.list : [],
                        status: q.status || "open",
                        servedCount: typeof q.servedCount === "number" ? q.servedCount : 0
                    };
                });
                fresh.myToken = parsed.myToken || null;
                fresh.isAdmin = Boolean(parsed.isAdmin);
            }
        }
    } catch (err) {
        // Ignore invalid localStorage state
    }
    return fresh;
}

function saveState() {
    try {
        localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
        // Ignore storage errors
    }
}

function applyThemeUI() {
    document.body.classList.toggle("theme-dark", darkTheme);
    document.body.classList.toggle("theme-light", !darkTheme);
    const btn = document.getElementById("themeToggleBtn");
    if (btn) {
        btn.textContent = darkTheme ? tr("themeToggleLight") : tr("themeToggleDark");
    }
}

function toggleTheme() {
    darkTheme = !darkTheme;
    saveBoolSetting(THEME_STORAGE_KEY, darkTheme);
    applyThemeUI();
}

function applyVoiceUI() {
    const btn = document.getElementById("voiceToggleBtn");
    if (btn) {
        btn.textContent = voiceEnabled ? tr("voiceOn") : tr("voiceOff");
    }
}

function toggleVoice() {
    voiceEnabled = !voiceEnabled;
    saveBoolSetting(VOICE_STORAGE_KEY, voiceEnabled);
    applyVoiceUI();
}

function playChime() {
    if (!voiceEnabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
        const ctx = new AudioCtx();
        const notes = [587.33, 880];
        notes.forEach(function (freq, idx) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.08, ctx.currentTime + idx * 0.14);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + idx * 0.14);
            osc.stop(ctx.currentTime + idx * 0.14 + 0.36);
        });
    } catch (err) {
        // Ignore audio restrictions
    }
}

function announceToken(tokenCode, deptCode) {
    if (!voiceEnabled || !tokenCode) return;
    playChime();
    if (!("speechSynthesis" in window)) return;
    try {
        window.speechSynthesis.cancel();
        const cleanToken = tokenCode.replace("⭐ ", "");
        const msg = tr("speechAnnounce", {
            token: cleanToken,
            dept: getDepartmentName(deptCode)
        });
        const utter = new SpeechSynthesisUtterance(msg);
        if (window.QNovaI18n && typeof window.QNovaI18n.getSpeechLocale === "function") {
            utter.lang = window.QNovaI18n.getSpeechLocale();
        }
        utter.rate = 0.95;
        window.speechSynthesis.speak(utter);
    } catch (err) {
        // Ignore speech synthesis errors
    }
}

function startSystem() {
    const landing = document.getElementById("landingPage");
    const main = document.querySelector("main");
    if (landing) landing.style.display = "none";
    if (main) main.style.display = "block";
    renderAll();
}

function goHome() {
    const landing = document.getElementById("landingPage");
    const main = document.querySelector("main");
    if (main) main.style.display = "none";
    if (landing) landing.style.display = "block";
}

function renderQRCode(tokenCode, deptCode) {
    const qrContainer = document.getElementById("qrcode");
    if (!qrContainer) return;
    qrContainer.innerHTML = "";
    if (!tokenCode || typeof QRCode === "undefined") return;

    const payload = JSON.stringify({
        app: "Q Nova",
        token: tokenCode,
        department: deptCode,
        issuedAt: new Date().toISOString()
    });

    new QRCode(qrContainer, {
        text: payload,
        width: 140,
        height: 140,
        colorDark: "#0f172a",
        colorLight: "#ffffff"
    });
}

function isPriorityToken(code) {
    return typeof code === "string" && code.indexOf("⭐") === 0;
}

function getToken() {
    if (state.myToken) {
        alert(tr("alertActiveToken", { token: state.myToken.code }));
        return;
    }

    const deptSelect = document.getElementById("department");
    const prioritySelect = document.getElementById("prioritySelect");
    const dept = deptSelect ? deptSelect.value : "A";
    const isUrgent = prioritySelect && prioritySelect.value === "urgent";
    const queue = state.queues[dept];

    if (queue.status !== "open") {
        alert(tr("alertDeptUnavailable", {
            dept: getDepartmentName(dept),
            status: getStatusLabel(queue.status)
        }));
        return;
    }

    const tokenNumber = String(queue.nextNumber).padStart(3, "0");
    const rawCode = dept + "-" + tokenNumber;
    const tokenCode = isUrgent ? "⭐ " + rawCode : rawCode;

    queue.nextNumber += 1;
    if (isUrgent) {
        const firstRegularIdx = queue.list.findIndex(function (item) {
            return !isPriorityToken(item);
        });
        if (firstRegularIdx === -1) {
            queue.list.push(tokenCode);
        } else {
            queue.list.splice(firstRegularIdx, 0, tokenCode);
        }
    } else {
        queue.list.push(tokenCode);
    }

    state.myToken = {
        code: tokenCode,
        dept: dept,
        initialAhead: queue.list.indexOf(tokenCode) + (queue.serving ? 1 : 0),
        issuedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        rated: false
    };

    saveState();
    renderAll();
    renderQRCode(tokenCode, dept);
}

function cancelToken() {
    if (!state.myToken) {
        alert(tr("alertNoTokenToCancel"));
        return;
    }

    const cancelledCode = state.myToken.code;
    const dept = state.myToken.dept;
    const queue = state.queues[dept];

    queue.list = queue.list.filter(function (item) {
        return item !== cancelledCode;
    });

    if (queue.serving === cancelledCode) {
        queue.serving = null;
    }

    state.myToken = null;
    saveState();

    const qrContainer = document.getElementById("qrcode");
    if (qrContainer) qrContainer.innerHTML = "";

    renderAll();
    alert(tr("alertTokenCancelled", { token: cancelledCode }));
}

function downloadTokenPass() {
    if (!state.myToken) return;
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 380;
    const ctx = canvas.getContext("2d");

    const bgGrad = ctx.createLinearGradient(0, 0, 640, 380);
    bgGrad.addColorStop(0, "#050505");
    bgGrad.addColorStop(1, "#1a1509");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 640, 380);

    ctx.strokeStyle = "#d4af37";
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 612, 352);

    ctx.fillStyle = "#f6e27a";
    ctx.font = "bold 24px Segoe UI, sans-serif";
    ctx.fillText(tr("passTitle"), 36, 58);

    ctx.fillStyle = "#a1a1aa";
    ctx.font = "16px Segoe UI, sans-serif";
    ctx.fillText(tr("passSubtitle"), 36, 86);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 56px Segoe UI, sans-serif";
    ctx.fillText(state.myToken.code, 36, 175);

    ctx.fillStyle = "#d4af37";
    ctx.font = "bold 18px Segoe UI, sans-serif";
    ctx.fillText(tr("passDepartment") + ": " + getDepartmentName(state.myToken.dept), 36, 232);

    ctx.fillStyle = "#d4d4d8";
    ctx.font = "16px Segoe UI, sans-serif";
    ctx.fillText(tr("passIssued") + ": " + (state.myToken.issuedAt || "--"), 36, 266);

    const qrCanvas = document.querySelector("#qrcode canvas");
    const qrImg = document.querySelector("#qrcode img");
    if (qrCanvas || (qrImg && qrImg.complete)) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(438, 102, 160, 160);
        ctx.drawImage(qrCanvas || qrImg, 448, 112, 140, 140);
    }

    const link = document.createElement("a");
    link.download = "QNova-" + state.myToken.code.replace(/[^A-Za-z0-9-]/g, "") + ".png";
    link.href = canvas.toDataURL("image/png");
    link.click();
}

function submitRating(stars) {
    if (!state.myToken) return;
    state.myToken.rated = stars;
    saveState();
    renderStudentToken();
}

function adminLogin() {
    const pinInput = document.getElementById("adminPin");
    const pin = pinInput ? pinInput.value.trim() : "";

    if (pin !== ADMIN_PIN) {
        alert(tr("alertInvalidPin"));
        return;
    }

    state.isAdmin = true;
    if (pinInput) pinInput.value = "";
    saveState();
    renderAll();
}

function adminLogout() {
    state.isAdmin = false;
    saveState();
    renderAll();
}

function changeDepartmentStatus(newStatus) {
    const adminDeptSelect = document.getElementById("adminDepartment");
    const dept = adminDeptSelect ? adminDeptSelect.value : "A";
    if (!state.queues[dept]) return;
    state.queues[dept].status = newStatus;
    saveState();
    renderAll();
}

function callNext() {
    const adminDeptSelect = document.getElementById("adminDepartment");
    const dept = adminDeptSelect ? adminDeptSelect.value : "A";
    const queue = state.queues[dept];

    if (!queue.list.length) {
        alert(tr("alertNoWaitingTokens"));
        return;
    }

    queue.serving = queue.list.shift();
    queue.servedCount += 1;
    saveState();
    renderAll();
    announceToken(queue.serving, dept);
}

function recallCurrent() {
    const adminDeptSelect = document.getElementById("adminDepartment");
    const dept = adminDeptSelect ? adminDeptSelect.value : "A";
    const queue = state.queues[dept];

    if (!queue.serving) {
        alert(tr("alertNoCurrentServing"));
        return;
    }
    announceToken(queue.serving, dept);
}

function skipCurrent() {
    const adminDeptSelect = document.getElementById("adminDepartment");
    const dept = adminDeptSelect ? adminDeptSelect.value : "A";
    const queue = state.queues[dept];

    if (!queue.serving) {
        alert(tr("alertNoCurrentServing"));
        return;
    }
    queue.list.push(queue.serving);
    queue.serving = null;
    if (queue.list.length > 1) {
        queue.serving = queue.list.shift();
        announceToken(queue.serving, dept);
    }
    saveState();
    renderAll();
}

function resetDepartmentQueue() {
    const adminDeptSelect = document.getElementById("adminDepartment");
    const dept = adminDeptSelect ? adminDeptSelect.value : "A";
    if (!confirm(tr("alertConfirmReset", { dept: getDepartmentName(dept) }))) {
        return;
    }

    const currentStatus = state.queues[dept].status;
    state.queues[dept] = createEmptyQueue();
    state.queues[dept].status = currentStatus;

    if (state.myToken && state.myToken.dept === dept) {
        state.myToken = null;
    }
    saveState();
    renderAll();
}

function openKioskMode() {
    const overlay = document.getElementById("kioskOverlay");
    if (!overlay) return;
    overlay.hidden = false;
    renderKioskBoard();
}

function closeKioskMode() {
    const overlay = document.getElementById("kioskOverlay");
    if (overlay) overlay.hidden = true;
}

function renderKioskBoard() {
    const grid = document.getElementById("kioskGrid");
    if (!grid) return;
    grid.innerHTML = "";

    DEPT_CODES.forEach(function (code) {
        const q = state.queues[code];
        const card = document.createElement("div");
        card.className = "kiosk-card";

        const title = document.createElement("h3");
        title.textContent = getDepartmentName(code);

        const badge = document.createElement("span");
        badge.className = "status-pill" + (q.status === "break" ? " is-break" : (q.status === "closed" ? " is-closed" : ""));
        badge.textContent = getStatusLabel(q.status);

        const lbl1 = document.createElement("div");
        lbl1.className = "kiosk-label";
        lbl1.textContent = tr("kioskNowServing");

        const val1 = document.createElement("div");
        val1.className = "kiosk-serving";
        val1.textContent = q.serving || "--";

        const lbl2 = document.createElement("div");
        lbl2.className = "kiosk-label";
        lbl2.textContent = tr("kioskNextUp");

        const val2 = document.createElement("div");
        val2.className = "kiosk-next";
        val2.textContent = q.list[0] || "--";

        card.appendChild(title);
        card.appendChild(badge);
        card.appendChild(lbl1);
        card.appendChild(val1);
        card.appendChild(lbl2);
        card.appendChild(val2);
        grid.appendChild(card);
    });
}

function renderStudentDepartmentInfo() {
    const deptSelect = document.getElementById("department");
    const dept = deptSelect ? deptSelect.value : "A";
    const queue = state.queues[dept];

    const docsEl = document.getElementById("requiredDocs");
    if (docsEl) {
        docsEl.textContent = tr("docs" + dept);
    }

    const statusPill = document.getElementById("studentDeptStatus");
    if (statusPill) {
        statusPill.textContent = getStatusLabel(queue.status);
        statusPill.className = "status-pill" + (queue.status === "break" ? " is-break" : (queue.status === "closed" ? " is-closed" : ""));
    }
}

function renderStudentToken() {
    renderStudentDepartmentInfo();

    const tokenEl = document.getElementById("token");
    const peopleEl = document.getElementById("people");
    const waitEl = document.getElementById("wait");
    const statusEl = document.getElementById("status");
    const qrContainer = document.getElementById("qrcode");
    const downloadBtn = document.getElementById("downloadPassBtn");
    const progressWrap = document.getElementById("progressWrap");
    const progressFill = document.getElementById("progressFill");
    const progressPercent = document.getElementById("progressPercent");
    const ratingBox = document.getElementById("ratingBox");
    const ratingPromptText = document.getElementById("ratingPromptText");
    const ratingThanksText = document.getElementById("ratingThanksText");
    const starsRow = document.getElementById("starsRow");

    if (!state.myToken) {
        if (tokenEl) tokenEl.textContent = "---";
        if (peopleEl) peopleEl.textContent = tr("peopleAheadDefault");
        if (waitEl) waitEl.textContent = tr("estimatedWaitDefault");
        if (statusEl) statusEl.textContent = tr("queueStatusDefault");
        if (qrContainer) qrContainer.innerHTML = "";
        if (downloadBtn) downloadBtn.hidden = true;
        if (progressWrap) progressWrap.hidden = true;
        if (ratingBox) ratingBox.hidden = true;
        return;
    }

    const dept = state.myToken.dept;
    const code = state.myToken.code;
    const queue = state.queues[dept];
    const deptName = getDepartmentName(dept);

    if (tokenEl) tokenEl.textContent = code;
    if (downloadBtn) downloadBtn.hidden = false;
    if (progressWrap) progressWrap.hidden = false;

    if (queue.serving === code) {
        if (peopleEl) peopleEl.textContent = tr("peopleAheadValue", { count: 0 });
        if (waitEl) waitEl.textContent = tr("estimatedWaitValue", { minutes: 0 });
        if (statusEl) statusEl.textContent = tr("queueStatusServing", { dept: deptName });
        if (progressFill) progressFill.style.width = "100%";
        if (progressPercent) progressPercent.textContent = "100%";

        if (ratingBox) {
            ratingBox.hidden = false;
            if (ratingPromptText) ratingPromptText.textContent = tr("ratingPrompt", { dept: deptName });
            if (state.myToken.rated) {
                if (starsRow) starsRow.hidden = true;
                if (ratingThanksText) {
                    ratingThanksText.hidden = false;
                    ratingThanksText.textContent = tr("ratingThanks", { stars: state.myToken.rated });
                }
            } else {
                if (starsRow) starsRow.hidden = false;
                if (ratingThanksText) ratingThanksText.hidden = true;
            }
        }
    } else {
        const index = queue.list.indexOf(code);
        if (index === -1) {
            state.myToken = null;
            saveState();
            renderStudentToken();
            return;
        }
        const peopleAhead = index + (queue.serving ? 1 : 0);
        const estimatedMinutes = peopleAhead * AVG_MINUTES_PER_PERSON;
        const base = Math.max(state.myToken.initialAhead || 1, peopleAhead, 1);
        const pct = peopleAhead === 0 ? 90 : Math.max(10, Math.round(((base - peopleAhead) / base) * 100));

        if (peopleEl) peopleEl.textContent = tr("peopleAheadValue", { count: peopleAhead });
        if (waitEl) waitEl.textContent = tr("estimatedWaitValue", { minutes: estimatedMinutes });
        if (statusEl) statusEl.textContent = tr("queueStatusWaiting", { dept: deptName });
        if (progressFill) progressFill.style.width = pct + "%";
        if (progressPercent) progressPercent.textContent = pct + "%";
        if (ratingBox) ratingBox.hidden = true;
    }

    if (qrContainer && !qrContainer.hasChildNodes()) {
        renderQRCode(code, dept);
    }
}

function renderLiveQueue() {
    const liveSelect = document.getElementById("liveDepartment");
    const dept = liveSelect ? liveSelect.value : "A";
    const queue = state.queues[dept];

    const servingEl = document.getElementById("serving");
    const waitingEl = document.getElementById("waiting");
    const liveMsgEl = document.getElementById("liveMessage");

    if (servingEl) {
        servingEl.textContent = queue.serving
            ? tr("nowServingValue", { token: queue.serving })
            : tr("nowServingDefault");
    }

    if (waitingEl) {
        waitingEl.textContent = tr("waitingStudentsValue", { count: queue.list.length });
    }

    if (liveMsgEl) {
        liveMsgEl.textContent = queue.list.length > 0
            ? tr("nextInLineMessage", { token: queue.list[0] })
            : tr("noStudentsWaiting");
    }
}

function renderAdminPanel() {
    const adminPanel = document.getElementById("adminPanel");
    if (!adminPanel) return;

    adminPanel.hidden = !state.isAdmin;
    if (!state.isAdmin) return;

    const adminDeptSelect = document.getElementById("adminDepartment");
    const dept = adminDeptSelect ? adminDeptSelect.value : "A";
    const queue = state.queues[dept];

    const statusSelect = document.getElementById("adminStatusSelect");
    if (statusSelect) statusSelect.value = queue.status;

    const statServed = document.getElementById("statServedVal");
    const statWaiting = document.getElementById("statWaitingVal");
    const statWait = document.getElementById("statWaitVal");
    if (statServed) statServed.textContent = String(queue.servedCount || 0);
    if (statWaiting) statWaiting.textContent = String(queue.list.length);
    if (statWait) statWait.textContent = (queue.list.length * AVG_MINUTES_PER_PERSON) + " min";

    const adminServingEl = document.getElementById("adminServing");
    const adminWaitingEl = document.getElementById("adminWaiting");
    const queueListEl = document.getElementById("queueList");

    if (adminServingEl) {
        adminServingEl.textContent = queue.serving
            ? tr("nowServingValue", { token: queue.serving })
            : tr("nowServingDefault");
    }

    if (adminWaitingEl) {
        adminWaitingEl.textContent = tr("adminWaitingValue", { count: queue.list.length });
    }

    if (queueListEl) {
        queueListEl.innerHTML = "";
        if (!queue.list.length) {
            const li = document.createElement("li");
            li.className = "empty-queue";
            li.textContent = tr("emptyQueueItem");
            queueListEl.appendChild(li);
        } else {
            queue.list.forEach(function (tokenCode) {
                const li = document.createElement("li");
                if (isPriorityToken(tokenCode)) {
                    li.className = "priority-item";
                }
                li.textContent = tokenCode;
                queueListEl.appendChild(li);
            });
        }
    }
}

function renderAll() {
    applyThemeUI();
    applyVoiceUI();
    renderStudentToken();
    renderLiveQueue();
    renderAdminPanel();

    const kioskOverlay = document.getElementById("kioskOverlay");
    if (kioskOverlay && !kioskOverlay.hidden) {
        renderKioskBoard();
    }
}

document.addEventListener("DOMContentLoaded", function () {
    const deptSelect = document.getElementById("department");
    const liveSelect = document.getElementById("liveDepartment");
    const adminSelect = document.getElementById("adminDepartment");

    if (deptSelect) {
        deptSelect.addEventListener("change", renderStudentDepartmentInfo);
    }
    if (liveSelect) {
        liveSelect.addEventListener("change", renderLiveQueue);
    }
    if (adminSelect) {
        adminSelect.addEventListener("change", renderAdminPanel);
    }

    if (window.QNovaI18n && typeof window.QNovaI18n.onLanguageChange === "function") {
        window.QNovaI18n.onLanguageChange(renderAll);
    }

    renderAll();
});
