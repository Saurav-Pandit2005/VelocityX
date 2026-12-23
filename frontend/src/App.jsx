
import {
  Gamepad2,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Wifi,
  WifiOff
} from "lucide-react";

import useWebSocket from "./hooks/useWebSocket";

function App() {
  const { connected, send, connect } = useWebSocket();

  function ControlButton({ label, keyName, Icon, color }) {
    return (
      <button
        disabled={!connected}
        onPointerDown={(event) => {
          event.preventDefault();
          event.currentTarget.setPointerCapture(
            event.pointerId
          );
          send("PRESS", keyName);
        }}
        onPointerUp={() => send("RELEASE", keyName)}
        onPointerCancel={() => send("RELEASE", keyName)}
        onLostPointerCapture={() =>
          send("RELEASE", keyName)
        }
        onContextMenu={(event) => event.preventDefault()}
        className={`flex flex-col items-center justify-center
          gap-2 rounded-2xl p-6 border border-white/10
          active:scale-95 transition-transform
          select-none touch-none disabled:opacity-30
          ${color}`}
      >
        {Icon && <Icon size={32} />}
        <span className="font-bold">{label}</span>
        <span className="text-xs opacity-60">
          {keyName}
        </span>
      </button>
    );
  }

  return (
    <main className="min-h-screen bg-[#090d16] p-6">
      <header className="flex justify-between items-center
        border-b border-slate-800 pb-5">

        <div className="flex items-center gap-3">
          <Gamepad2 className="text-sky-400" size={32} />

          <h1 className="text-3xl font-black italic">
            Velocity<span className="text-sky-400">X</span>
          </h1>
        </div>

        <div className={`flex items-center gap-2 text-sm
          ${connected ? "text-green-400" : "text-red-400"}`}>
          {connected ? <Wifi size={18} /> : <WifiOff size={18} />}
          {connected ? "Connected" : "Disconnected"}
        </div>
      </header>

      {!connected && (
    <div className="flex justify-center mt-6">
        <button
            onClick={() => {
                const pin = window.prompt(
                    "Enter VelocityX connection code"
                );

                if (pin) connect(pin.trim());
            }}
            className="bg-sky-500 px-6 py-3
                rounded-xl font-semibold"
        >
            Connect Controller
        </button>
    </div>
)}

      <section className="max-w-3xl mx-auto mt-10">
        <h2 className="text-xl font-bold mb-2">
          Keyboard Controller
        </h2>

        <p className="text-slate-400 mb-8">
          Real-time wireless gaming controls
        </p>

        <div className="grid grid-cols-2 gap-6">

          <div className="grid grid-cols-2 gap-3">
            <ControlButton
              label="Left"
              keyName="A"
              Icon={ArrowLeft}
              color="bg-slate-800"
            />

            <ControlButton
              label="Right"
              keyName="D"
              Icon={ArrowRight}
              color="bg-slate-800"
            />

            <ControlButton
              label="Drift"
              keyName="SPACE"
              color="bg-slate-800"
            />

            <ControlButton
              label="Boost"
              keyName="SHIFT"
              color="bg-sky-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <ControlButton
              label="Brake"
              keyName="S"
              Icon={ArrowDown}
              color="bg-red-950 text-red-400"
            />

            <ControlButton
              label="Gas"
              keyName="W"
              Icon={ArrowUp}
              color="bg-green-950 text-green-400"
            />
          </div>
        </div>

        <button
          onClick={() => send("RELEASE_ALL")}
          className="mt-8 w-full rounded-xl
            border border-slate-700 p-3 text-slate-400"
        >
          Release All Controls
        </button>
      </section>
    </main>
  );
}

export default App;
