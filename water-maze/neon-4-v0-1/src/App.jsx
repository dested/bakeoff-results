import React, { useState } from "react";
import AetherWaveApp from "./AetherWaveApp.jsx";
import HydroMazeApp from "./HydroMazeApp.jsx";

export default function App() {
  const [activeApp, setActiveApp] = useState("aether");

  return activeApp === "aether" ? (
    <AetherWaveApp onSwitchApp={() => setActiveApp("hydro")} />
  ) : (
    <HydroMazeApp onSwitchApp={() => setActiveApp("aether")} />
  );
}
