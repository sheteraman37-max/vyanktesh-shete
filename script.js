const departments = {
    A: "College Office",
    B: "Accounts Department",
    C: "Admission Department",
    D: "Examination Department"
};

function createQueues() {
    return {
        A: { next: 1, serving: 0, waiting: [] },
        B: { next: 1, serving: 0, waiting: [] },
        C: { next: 1, serving: 0, waiting: [] },
        D: { next: 1, serving: 0, waiting: [] }
    };
}

function loadQueues() {
    try {
        const saved = JSON.parse(
            localStorage.getItem("smartCollegeQueues")
        );

        if (!saved) return createQueues();

        for (const dept of Object.keys(departments)) {
            if (
                !saved[dept] ||
                !Array.isArray(saved[dept].waiting) ||
                typeof saved[dept].next !== "number" ||
                typeof saved[dept].serving !== "number"
            ) {
                return createQueues();
            }
        }

        return saved;
    } catch {
        return createQueues();
    }
}

let queues = loadQueues();

let myToken = JSON.parse(
    localStorage.getItem("myCollegeToken") || "null"
);

function saveData() {
    localStorage.setItem(
        "smartCollegeQueues",
        JSON.stringify(queues)
    );

    localStorage.setItem(
        "myCollegeToken",
        JSON.stringify(myToken)
    );
}

// FEATURE 1: GENERATE TOKEN

function getToken() {

    const dept = document.getElementById("department").value;

    if (myToken !== null) {
        alert("Please cancel your current token first.");
        return;
    }

    const number = queues[dept].next++;

    myToken = {
        department: dept,
        number: number
    };

    queues[dept].waiting.push(number);

    saveData();
    updateAll();

    alert("Your Token Generated Successfully!");
}

// FEATURE 2: QR CODE

function generateQR() {

    const qrBox = document.getElementById("qrcode");

    qrBox.innerHTML = "";

    if (myToken === null) return;

    const qrText =
        "Smart College Queue | Department: " +
        departments[myToken.department] +
        " | Token: " +
        myToken.department + "-" +
        String(myToken.number).padStart(3, "0");

    if (typeof QRCode !== "undefined") {

        new QRCode(qrBox, {
            text: qrText,
            width: 150,
            height: 150
        });

    } else {
        qrBox.innerText = "QR library unavailable. Connect to internet.";
    }
}

// FEATURE 3: LIVE QUEUE STATUS

function updateLiveQueue() {

    const dept = document.getElementById("liveDepartment").value;

    const data = queues[dept];

    document.getElementById("serving").innerText =
        "Now Serving: " +
        (data.serving === 0
            ? "--"
            : dept + "-" + String(data.serving).padStart(3, "0"));

    document.getElementById("waiting").innerText =
        "Waiting Students: " + data.waiting.length;

    document.getElementById("liveMessage").innerText =
        data.waiting.length === 0
            ? "No students waiting."
            : "Students are waiting for their turn.";
}

// STUDENT TOKEN INFORMATION

function updateStudentToken() {

    if (myToken === null) {

        document.getElementById("token").innerText = "---";
        document.getElementById("people").innerText =
            "People Ahead: --";
        document.getElementById("wait").innerText =
            "Estimated Wait: --";
        document.getElementById("status").innerText =
            "Queue Status: No Token";

        document.getElementById("qrcode").innerHTML = "";

        return;
    }

    const dept = myToken.department;
    const number = myToken.number;
    const data = queues[dept];

    document.getElementById("token").innerText =
        dept + "-" + String(number).padStart(3, "0");

    if (data.serving === number) {

        document.getElementById("people").innerText =
            "People Ahead: 0";

        document.getElementById("wait").innerText =
            "Estimated Wait: Your turn";

        document.getElementById("status").innerText =
            "Queue Status: NOW SERVING";

        return;
    }

    const position = data.waiting.indexOf(number);

    if (position === -1) {

        document.getElementById("people").innerText =
            "People Ahead: --";

        document.getElementById("wait").innerText =
            "Estimated Wait: --";

        document.getElementById("status").innerText =
            "Queue Status: Completed or unavailable";

        return;
    }

    document.getElementById("people").innerText =
        "People Ahead: " + position;

    document.getElementById("wait").innerText =
        "Estimated Wait: " + (position * 2) + " min";

    document.getElementById("status").innerText =
        position === 0
            ? "Queue Status: You are next!"
            : "Queue Status: Waiting";
}

// ADMIN LOGIN

function adminLogin() {

    const pin = document.getElementById("adminPin").value;

    if (pin === "1234") {

        document.getElementById("adminPanel").hidden = false;

        document.getElementById("adminPin").value = "";

        updateAdmin();

        alert("Admin Login Successful!");

    } else {

        alert("Incorrect Admin PIN!");
    }
}

function adminLogout() {

    document.getElementById("adminPanel").hidden = true;
}

// ADMIN DASHBOARD

function updateAdmin() {

    const dept =
        document.getElementById("adminDepartment").value;

    const data = queues[dept];

    document.getElementById("adminServing").innerText =
        "Now Serving: " +
        (data.serving === 0
            ? "--"
            : dept + "-" + String(data.serving).padStart(3, "0"));

    document.getElementById("adminWaiting").innerText =
        "Waiting: " + data.waiting.length;

    const list = document.getElementById("queueList");

    list.innerHTML = "";

    data.waiting.forEach(number => {

        const item = document.createElement("li");

        item.textContent =
            dept + "-" + String(number).padStart(3, "0");

        list.appendChild(item);

    });
}

// ADMIN CALL NEXT TOKEN

function callNext() {

    const dept =
        document.getElementById("adminDepartment").value;

    const data = queues[dept];

    if (data.waiting.length === 0) {

        alert("No students are waiting!");
        return;
    }

    data.serving = data.waiting.shift();

    saveData();
    updateAll();

    alert(
        "Now Serving Token: " +
        dept + "-" + String(data.serving).padStart(3, "0")
    );
}

// CANCEL STUDENT TOKEN

function cancelToken() {

    if (myToken === null) {
        alert("No active token to cancel.");
        return;
    }

    const dept = myToken.department;
    const number = myToken.number;

    if (!confirm("Are you sure you want to cancel your token?")) {
        return;
    }

    const data = queues[dept];

    // Remove token from waiting list
    data.waiting = data.waiting.filter(
        n => n !== number
    );

    // If token is currently being served, stop it
    if (data.serving === number) {
        data.serving = 0;
    }

    myToken = null;

    saveData();
    updateAll();

    alert("Your Token Cancelled Successfully!");
}

function updateAll() {

    updateStudentToken();
    updateLiveQueue();
    updateAdmin();
    generateQR();
}

// DEPARTMENT CHANGE EVENTS

document.getElementById("liveDepartment").addEventListener(
    "change", updateLiveQueue
);

document.getElementById("adminDepartment").addEventListener(
    "change", updateAdmin
);

// REFRESH WHEN OTHER BROWSER TAB CHANGES DATA

window.addEventListener("storage", function(event) {

    if (
        event.key === "smartCollegeQueues" ||
        event.key === "myCollegeToken"
    ) {
        queues = loadQueues();

        myToken = JSON.parse(
            localStorage.getItem("myCollegeToken") || "null"
        );

        updateAll();
    }
});

// INITIAL DISPLAY

updateAll();
function startSystem() {
    document.getElementById("landingPage").style.display = "none";
    document.querySelector("main").style.display = "block";
}
