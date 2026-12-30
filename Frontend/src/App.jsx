import React, { useState, useEffect, useRef } from "react";
import { io } from "socket.io-client"; // Backend से जुड़ने के लिए
import "./App.css"; // आपकी डार्क HUD स्टाइलिंग फाइल

// === 1. Backend सर्वर (पोर्ट 5000) से कनेक्शन बनाना ===
const socket = io("https://remote-control-car.onrender.com");

function App() {
  // === 2. स्टेट वेरिएबल्स (State Management) ===
  const [isConnected, setIsConnected] = useState(false); // सर्वर जुड़ा है या नहीं
  const [speed, setSpeed] = useState(50); // स्पीड (0 से 100%)
  const [lastCommand, setLastCommand] = useState("STOPPED"); // आखिरी कमांड
  const [headlights, setHeadlights] = useState(false); // हेडलाइट्स On/Off
  const [autoAvoid, setAutoAvoid] = useState(false); // ऑटो मोड On/Off
  const [isCamOn, setIsCamOn] = useState(false); // कैमरा चालू है या बंद

  const videoRef = useRef(null); // लैपटॉप कैमरा दिखाने के लिए रेफरेंस

  // === 3. सर्वर कनेक्शन और कीबोर्ड कंट्रोल सेट करना ===
  useEffect(() => {
    // जब Backend से जुड़ जाए
    socket.on("connect", () => {
      setIsConnected(true);
      console.log("✅ Backend सर्वर से जुड़ गए! ID:", socket.id);
    });

    // जब Backend से संपर्क टूट जाए
    socket.on("disconnect", () => {
      setIsConnected(false);
      console.log("❌ Backend से संपर्क टूट गया");
    });

    // कीबोर्ड के Arrow Keys और Spacebar से गाड़ी चलाने का लॉजिक
    const handleKeyDown = (event) => {
      if (event.key === "ArrowUp") sendCommand("FORWARD");
      if (event.key === "ArrowDown") sendCommand("BACKWARD");
      if (event.key === "ArrowLeft") sendCommand("LEFT");
      if (event.key === "ArrowRight") sendCommand("RIGHT");
      if (event.key === " ") sendCommand("STOP");
    };

    window.addEventListener("keydown", handleKeyDown);

    // कंपोनेंट बंद होने पर इवेंट साफ करना
    return () => {
      socket.off("connect");
      socket.off("disconnect");
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // === 4. Backend को ड्राइविंग कमांड भेजने का फ़ंक्शन ===
  const sendCommand = (cmd) => {
    setLastCommand(cmd); // स्क्रीन पर नया कमांड दिखाएं
    socket.emit("robot_command", cmd); // Backend सर्वर को सिग्नल भेजें
  };

  // === 5. स्पीड स्लाइडर बदलने और Backend को भेजने का फ़ंक्शन ===
  const handleSpeedChange = (e) => {
    const newSpeed = e.target.value;
    setSpeed(newSpeed);
    socket.emit("speed_change", newSpeed); // Backend को नई स्पीड भेजें
  };

  // === 6. लैपटॉप/मोबाइल कैमरा चालू/बंद करने का फ़ंक्शन ===
  const toggleLaptopCamera = async () => {
    if (isCamOn) {
      // कैमरा बंद करें
      const stream = videoRef.current?.srcObject;
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      setIsCamOn(false);
    } else {
      // कैमरा चालू करें
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setIsCamOn(true);
      } catch (err) {
        alert("कैमरा चालू नहीं हो सका। ब्राउज़र में Camera Permission Allow करें।");
      }
    }
  };

  return (
    <div className="hud-container">
      {/* === ऊपर का हेडर और लाइव सर्वर स्टेटस === */}
      <div className="hud-header">
        <div className="hud-title">⚡ SMART ROVER FPV HUD</div>
        <div
          className="connection-badge"
          style={{
            borderColor: isConnected ? "#00f5d4" : "#ff0055",
            color: isConnected ? "#00f5d4" : "#ff4d88",
          }}
        >
          {isConnected ? "● SERVER CONNECTED" : "● SERVER OFFLINE"}
        </div>
      </div>

      {/* === मुख्य 3-कॉलम डैशबोर्ड === */}
      <div className="dashboard-grid">
        {/* बायां कॉलम: स्पीड मीटर */}
        <div className="telemetry-panel">
          <div className="speed-circle">
            <span className="speed-value">{speed}</span>
            <span className="speed-unit">SPEED %</span>
          </div>
          <label style={{ fontSize: "0.78rem", color: "#90e0ef" }}>
            THROTTLE POWER
          </label>
          <input
            type="range"
            min="0"
            max="100"
            value={speed}
            onChange={handleSpeedChange}
          />
        </div>

        {/* बीच का कॉलम: लाइव कैमरा स्क्रीन */}
        <div className="camera-panel">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: isCamOn ? "block" : "none",
            }}
          />

          {!isCamOn && (
            <div className="cam-placeholder">
              <div style={{ fontSize: "2rem", marginBottom: "8px" }}>📷</div>
              <div style={{ fontWeight: "bold", letterSpacing: "1px" }}>
                FRONT CAMERA FEED
              </div>
              <div style={{ fontSize: "0.75rem", color: "#8d99ae", marginTop: "5px" }}>
                नीचे "TEST LAPTOP CAM" दबाकर कैमरा चेक करें
              </div>
            </div>
          )}

          <div className="hud-overlay-lines"></div>
          <div className="cam-top-tag">
            {isCamOn ? "● LIVE FEED" : "● STANDBY"}
          </div>
          <div className="cam-bottom-bar">
            <span>CMD: {lastCommand}</span>
            <span>SPEED: {speed}%</span>
          </div>
        </div>

        {/* दायां कॉलम: ड्राइविंग कंट्रोल बटन्स */}
        <div className="controls-panel">
          <div></div>
          <button className="ctrl-btn" onClick={() => sendCommand("FORWARD")}>
            ▲
          </button>
          <div></div>

          <button className="ctrl-btn" onClick={() => sendCommand("LEFT")}>
            ◀
          </button>
          <button
            className="ctrl-btn btn-stop"
            onClick={() => sendCommand("STOP")}
          >
            STOP
          </button>
          <button className="ctrl-btn" onClick={() => sendCommand("RIGHT")}>
            ▶
          </button>

          <div></div>
          <button className="ctrl-btn" onClick={() => sendCommand("BACKWARD")}>
            ▼
          </button>
          <div></div>
        </div>
      </div>

      {/* === नीचे के एक्स्ट्रा फीचर बटन्स === */}
      <div className="bottom-bar">
        <button
          className={`mode-btn ${isCamOn ? "active" : ""}`}
          onClick={toggleLaptopCamera}
        >
          {isCamOn ? "⏹ STOP CAMERA" : "📷 TEST LAPTOP CAM"}
        </button>

        <button
          className={`mode-btn ${headlights ? "active" : ""}`}
          onClick={() => {
            const nextState = !headlights;
            setHeadlights(nextState);
            sendCommand(nextState ? "HEADLIGHTS ON" : "HEADLIGHTS OFF");
          }}
        >
          💡 HEADLIGHTS
        </button>

        <button
          className={`mode-btn ${autoAvoid ? "active" : ""}`}
          onClick={() => {
            const nextState = !autoAvoid;
            setAutoAvoid(nextState);
            sendCommand(nextState ? "AUTOPILOT ON" : "AUTOPILOT OFF");
          }}
        >
          🤖 AUTO AVOID
        </button>

        <button className="mode-btn" onClick={() => sendCommand("HORN")}>
          📢 HORN
        </button>
      </div>
    </div>
  );
}

export default App;
