import React, { useState, useEffect, useRef } from "react";
import { io } from "socket.io-client";
import "./App.css";

// === 1. यहाँ अपना Render Backend लिंक डालें ===
const RENDER_BACKEND_URL = "https://remote-control-car.onrender.com";
const socket = io(RENDER_BACKEND_URL);

function App() {
  // === 2. स्टेट वेरिएबल्स ===
  const [isConnected, setIsConnected] = useState(false); // सर्वर जुड़ा है या नहीं
  const [isUnlocked, setIsUnlocked] = useState(false); // कार अनलॉक है या लॉक
  const [pinInput, setPinInput] = useState(""); // यूजर द्वारा डाला गया पासवर्ड
  const [authError, setAuthError] = useState(""); // गलत पासवर्ड का मैसेज

  const [speed, setSpeed] = useState(50);
  const [lastCommand, setLastCommand] = useState("STOPPED");
  const [headlights, setHeadlights] = useState(false);
  const [autoAvoid, setAutoAvoid] = useState(false);
  const [isCamOn, setIsCamOn] = useState(false);

  const videoRef = useRef(null);

  // === 3. सर्वर कनेक्शन और पासवर्ड रिजल्ट सुनना ===
  useEffect(() => {
    socket.on("connect", () => {
      setIsConnected(true);
    });

    socket.on("disconnect", () => {
      setIsConnected(false);
      setIsUnlocked(false); // सर्वर डिस्कनेक्ट होते ही सुरक्षा के लिए लॉक कर दें
    });

    // Backend से पासवर्ड सही या गलत होने का जवाब सुनना
    socket.on("auth_result", (res) => {
      if (res.success) {
        setIsUnlocked(true);
        setAuthError("");
      } else {
        setAuthError("❌ गलत पासवर्ड! कृपया सही PIN डालें।");
        setPinInput("");
      }
    });

    return () => {
      socket.off("connect");
      socket.off("disconnect");
      socket.off("auth_result");
    };
  }, []);

  // === 4. कीबोर्ड कंट्रोल (केवल तभी काम करेगा जब कार अनलॉक हो) ===
  useEffect(() => {
    if (!isUnlocked) return;

    const handleKeyDown = (event) => {
      if (event.key === "ArrowUp") sendCommand("FORWARD");
      if (event.key === "ArrowDown") sendCommand("BACKWARD");
      if (event.key === "ArrowLeft") sendCommand("LEFT");
      if (event.key === "ArrowRight") sendCommand("RIGHT");
      if (event.key === " ") sendCommand("STOP");
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isUnlocked]);

  // === 5. पासवर्ड सबमिट करने का फ़ंक्शन ===
  const handleUnlockSubmit = (e) => {
    e.preventDefault();
    if (!isConnected) {
      setAuthError("⏳ सर्वर से जुड़ने का इंतज़ार करें (15-20 सेकंड)...");
      return;
    }
    socket.emit("verify_password", pinInput); // Backend को पासवर्ड जांचने के लिए भेजें
  };

  // === 6. कमांड और स्पीड भेजने के फ़ंक्शन ===
  const sendCommand = (cmd) => {
    setLastCommand(cmd);
    socket.emit("robot_command", cmd);
  };

  const handleSpeedChange = (e) => {
    const newSpeed = e.target.value;
    setSpeed(newSpeed);
    socket.emit("speed_change", newSpeed);
  };

  // === 7. कैमरा चालू/बंद करना ===
  const toggleLaptopCamera = async () => {
    if (isCamOn) {
      const stream = videoRef.current?.srcObject;
      if (stream) stream.getTracks().forEach((track) => track.stop());
      setIsCamOn(false);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (videoRef.current) videoRef.current.srcObject = stream;
        setIsCamOn(true);
      } catch (err) {
        alert("कैमरा चालू नहीं हो सका। ब्राउज़र में Camera Permission Allow करें।");
      }
    }
  };
  // =========================================================
  // अगर कार लॉक (Locked) है, तो पहले पासवर्ड स्क्रीन दिखाएं
  // =========================================================
  if (!isUnlocked) {
    return (
      <div className="hud-container" style={{ maxWidth: "440px", textAlign: "center" }}>
        <div className="hud-header" style={{ justifyContent: "center" }}>
          <div className="hud-title">🔒 ROVER SECURITY LOCK</div>
        </div>

        <div
          className="connection-badge"
          style={{
            display: "inline-block",
            marginBottom: "20px",
            borderColor: isConnected ? "#00f5d4" : "#ff0055",
            color: isConnected ? "#00f5d4" : "#ff4d88",
          }}
        >
          {isConnected ? "● SERVER ONLINE" : "● CONNECTING TO SERVER..."}
        </div>

        <p style={{ color: "#90e0ef", fontSize: "0.9rem", marginBottom: "18px" }}>
          कार का कंट्रोल अनलॉक करने के लिए अपना सीक्रेट पासवर्ड डालें
        </p>

        <form onSubmit={handleUnlockSubmit}>
          <input
            type="password"
            placeholder="Enter Secret PIN"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            style={{
              width: "100%",
              padding: "14px",
              borderRadius: "12px",
              border: "1.5px solid #00bbf9",
              background: "rgba(0, 0, 0, 0.6)",
              color: "#00f5d4",
              fontSize: "1.2rem",
              textAlign: "center",
              letterSpacing: "4px",
              outline: "none",
              marginBottom: "15px",
            }}
          />

          {authError && (
            <div style={{ color: "#ff4d88", fontSize: "0.85rem", marginBottom: "12px" }}>
              {authError}
            </div>
          )}

          <button
            type="submit"
            className="mode-btn active"
            style={{ width: "100%", padding: "12px", fontSize: "1rem" }}
          >
            🔓 UNLOCK ROVER
          </button>
        </form>
      </div>
    );
  }

  // =========================================================
  // पासवर्ड सही होने पर असली Smart Rover डैशबोर्ड दिखाएं
  // =========================================================
  return (
    <div className="hud-container">
      <div className="hud-header">
        <div className="hud-title">⚡ SMART ROVER FPV HUD</div>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <div
            className="connection-badge"
            style={{
              borderColor: isConnected ? "#00f5d4" : "#ff0055",
              color: isConnected ? "#00f5d4" : "#ff4d88",
            }}
          >
            {isConnected ? "● UNLOCKED & LIVE" : "● OFFLINE"}
          </div>
          {/* तुरंत लॉक करने का बटन */}
          <button
            className="mode-btn"
            style={{ borderColor: "#ff0055", color: "#ff4d88", padding: "5px 12px" }}
            onClick={() => {
              setIsUnlocked(false);
              setPinInput("");
            }}
          >
            🔒 LOCK
          </button>
        </div>
      </div>

      <div className="dashboard-grid">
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
