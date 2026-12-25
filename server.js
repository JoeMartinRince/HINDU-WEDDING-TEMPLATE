const http = require("http");
const fs = require("fs");
const path = require("path");

const MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
    ".woff": "font/woff",
    ".ttf": "font/ttf",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".mp4": "video/mp4"
};

const server = http.createServer((req, res) => {
    let reqUrl = decodeURI(req.url.split("?")[0]);
    if (reqUrl === "/") reqUrl = "/index.html";
    
    let filePath = path.join(__dirname, reqUrl);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, "index.html");
    }
    if (!fs.existsSync(filePath)) {
        filePath = path.join(__dirname, "assets", reqUrl);
    }
    if (!fs.existsSync(filePath) && reqUrl.startsWith("/")) {
        filePath = path.join(__dirname, "assets", reqUrl.slice(1));
    }
    
    // Silence Framer editor bar probe
    if (reqUrl.includes("framer.com/edit")) {
        res.setHeader("Content-Type", "application/javascript; charset=utf-8");
        return res.end("export const createEditorBar = () => () => null; export default {};");
    }
    
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.statusCode = 404;
        res.setHeader("Content-Type", "text/plain; charset=utf-8");
        return res.end("Not found: " + reqUrl);
    }
    
    const ext = path.extname(filePath).toLowerCase();
    res.setHeader("Content-Type", MIME_TYPES[ext] || "application/octet-stream");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "no-cache");
    if (reqUrl === "/f2c-sw.js") {
        res.setHeader("Service-Worker-Allowed", "/");
    }
    fs.createReadStream(filePath).pipe(res);
});

const DEFAULT_PORT = parseInt(process.env.PORT || "8080", 10);

function startServer(port) {
    server.listen(port, () => {
        console.log(`Miren template dev server running at: http://localhost:${port}/`);
    });
    server.on("error", (err) => {
        if (err.code === "EADDRINUSE") {
            console.log(`Port ${port} in use, trying ${port + 1}...`);
            startServer(port + 1);
        } else {
            console.error("Server error:", err);
        }
    });
}

startServer(DEFAULT_PORT);
