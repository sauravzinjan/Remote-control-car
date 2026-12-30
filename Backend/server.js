
// === 1. जरूरी पैकेजेस को इम्पोर्ट करना ===
const express = require("express"); // वेब सर्वर बनाने के लिए
const http = require("http"); // Node.js का इन-बिल्ट HTTP सर्वर (Socket.io के लिए जरूरी)
const { Server } = require("socket.io"); // रियल-टाइम कम्युनिकेशन (WebSockets) के लिए
const cors = require("cors"); // Frontend (React) को Backend से जुड़ने की अनुमति देने के लिए

// === 2. Express ऐप और HTTP सर्वर सेटअप करना ===
const app = express();
app.use(cors()); // सभी ओरिजिन से रिक्वेस्ट की अनुमति दें

const server = http.createServer(app); // Express ऐप को HTTP सर्वर में लपेटना

// === 3. Socket.io सर्वर को कॉन्फ़िगर करना ===
const io = new Server(server, {
  cors: {
    origin: "*", // डेवलपमेंट के दौरान किसी भी पोर्ट (जैसे Vite 5173) से कनेक्शन की अनुमति दें
    methods: ["GET", "POST"],
  },
});

// === 4. जब कोई डिवाइस (React वेबसाइट या रोबोट ESP32) सर्वर से जुड़ेगा ===
io.on("connection", (socket) => {
  console.log(`✅ नया डिवाइस जुड़ गया है! ID: ${socket.id}`);

  // A. वेबसाइट (Frontend) से आने वाले ड्राइविंग कमांड्स (FORWARD, STOP आदि) सुनना
  socket.on("robot_command", (data) => {
    console.log("🚗 कमांड प्राप्त हुआ:", data);

    // इस कमांड को बाकी सभी जुड़े हुए डिवाइसेज (जैसे रोबोट ESP32) को तुरंत आगे भेजें
    socket.broadcast.emit("execute_command", data);
  });

  // B. वेबसाइट से आने वाले स्पीड बदलाव (Speed Slider) को सुनना
  socket.on("speed_change", (speedValue) => {
    console.log("⚡ स्पीड बदली गई:", speedValue + "%");

    // नई स्पीड रोबोट को भेजें
    socket.broadcast.emit("update_speed", speedValue);
  });

  // C. जब कोई डिवाइस डिस्कनेक्ट हो (बंद हो या इंटरनेट जाए)
  socket.on("disconnect", () => {
    console.log(`❌ डिवाइस डिस्कनेक्ट हो गया: ${socket.id}`);
  });
});

// === 5. टेस्टिंग के लिए एक साधारण ब्राउज़र रूट ===
app.get("/", (req, res) => {
  res.send("Smart Rover Backend Server चल रहा है! 🚀");
});

// === 6. सर्वर को Render के पोर्ट या 5000 पर चालू करना ===
const PORT = process.env.PORT || 5000;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 सर्वर पोर्ट ${PORT} पर चालू हो गया है`);
});
