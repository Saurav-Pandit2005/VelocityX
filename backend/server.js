
const express = require("express");
const https = require("https");
const fs = require("fs");
const path = require("path");
const { WebSocketServer } = require("ws");
const { spawn } = require("child_process");

require("dotenv").config({
    path: path.join(__dirname, ".env")
});

const app = express();

const PORT = Number(process.env.PORT || 8443);
const HOST = process.env.HOST;
const PIN = process.env.CONTROLLER_PIN;

if (!HOST || !PIN || PIN.length < 16) {
    throw new Error("Configure HOST and CONTROLLER_PIN in .env");
}

const origin = `https://${HOST}:${PORT}`;

const server = https.createServer({
    key: fs.readFileSync(
        path.join(__dirname, "certificates/key.pem")
    ),
    cert: fs.readFileSync(
        path.join(__dirname, "certificates/cert.pem")
    )
}, app);

const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 1024
});

const allowedKeys = new Set([
    "W", "A", "S", "D",
    "SPACE", "SHIFT",
    "C", "R", "M", "ESC",
    "UP", "DOWN", "LEFT", "RIGHT"
]);

const pythonPath = path.join(
    __dirname,
    "../input-engine/venv/Scripts/python.exe"
);

const controllerPath = path.join(
    __dirname,
    "../input-engine/controller.py"
);

const python = spawn(pythonPath, [controllerPath]);

let engineReady = false;
let activeClient = null;
let lastMessage = 0;

python.stdout.on("data", (data) => {
    const output = data.toString();

    console.log(`[Python] ${output.trim()}`);

    if (output.includes("Input Engine Ready")) {
        engineReady = true;
    }
});

python.stderr.on("data", (data) => {
    console.error(`[Python Error] ${data}`);
});

function engineStopped() {
    engineReady = false;

    if (activeClient) {
        activeClient.terminate();
    }
}

python.on("error", engineStopped);
python.on("exit", engineStopped);
python.stdin.on("error", engineStopped);

function sendCommand(command) {
    if (engineReady && python.stdin.writable) {
        python.stdin.write(`${command}\n`);
    }
}

// Health check
app.get("/api/health", (req, res) => {
    res.json({
        project: "VelocityX",
        status: "running",
        inputEngine: engineReady ? "ready" : "offline"
    });
});

// Serve React production build
app.use(express.static(
    path.join(__dirname, "../frontend/dist")
));

// Accept only same-origin WebSocket connections
server.on("upgrade", (req, socket, head) => {
    if (
        req.url !== "/ws" ||
        req.headers.origin !== origin
    ) {
        socket.destroy();
        return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
    });
});

wss.on("connection", (ws) => {
    let authenticated = false;

    const authTimeout = setTimeout(() => {
        if (!authenticated) ws.terminate();
    }, 5000);

    ws.on("message", (message) => {
        try {
            const data = JSON.parse(message.toString());

            if (!authenticated) {
                if (
                    data.type !== "AUTH" ||
                    data.pin !== PIN ||
                    activeClient ||
                    !engineReady
                ) {
                    ws.close(1008, "Connection rejected");
                    return;
                }

                authenticated = true;
                activeClient = ws;
                lastMessage = Date.now();

                clearTimeout(authTimeout);

                ws.send(JSON.stringify({
                    type: "CONNECTED"
                }));

                console.log("Phone authenticated");
                return;
            }

            if (activeClient !== ws) return;

            if (data.type === "HEARTBEAT") {
                lastMessage = Date.now();
                return;
            }

            if (data.type === "RELEASE_ALL") {
                sendCommand("RELEASE_ALL");
                return;
            }

            if (
                ["PRESS", "RELEASE"].includes(data.type) &&
                allowedKeys.has(data.key)
            ) {
                lastMessage = Date.now();

                sendCommand(
                    `${data.type} ${data.key}`
                );
            }

        } catch {
            ws.close(1008, "Invalid message");
        }
    });

    ws.on("error", () => ws.terminate());

    ws.on("close", () => {
        clearTimeout(authTimeout);

        if (activeClient === ws) {
            sendCommand("RELEASE_ALL");
            activeClient = null;

            console.log("Controller disconnected");
        }
    });
});

// Disconnect inactive controller
const watchdog = setInterval(() => {
    if (
        activeClient &&
        Date.now() - lastMessage > 1500
    ) {
        sendCommand("RELEASE_ALL");
        activeClient.terminate();
    }
}, 250);

server.listen(PORT, HOST, () => {
    console.log("==============================");
    console.log("VelocityX HTTPS Server Started");
    console.log(origin);
    console.log("==============================");
});

function shutdown() {
    clearInterval(watchdog);
    sendCommand("RELEASE_ALL");
    python.stdin.end();

    for (const client of wss.clients) {
        client.terminate();
    }

    server.close();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
