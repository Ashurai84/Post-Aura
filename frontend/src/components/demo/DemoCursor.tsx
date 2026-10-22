import React from "react";
import { CursorState } from "./useDemoController";

interface DemoCursorProps {
  cursor: CursorState;
}

export const DemoCursor: React.FC<DemoCursorProps> = ({ cursor }) => {
  if (!cursor.visible) return null;

  return (
    <div
      className="pointer-events-none fixed z-50 transition-transform duration-75 ease-out"
      style={{
        left: `${cursor.x}%`,
        top: `${cursor.y}%`,
        transform: "translate(-3px, -3px)",
      }}
    >
      {/* Click ripple animation */}
      {cursor.clicking && (
        <span
          className="absolute -top-3 -left-3 h-9 w-9 rounded-full bg-[var(--pa-accent)]/40 animate-ping pointer-events-none"
          style={{ animationDuration: "400ms" }}
        />
      )}

      {/* Realistic macOS Arrow Pointer SVG */}
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`filter drop-shadow-[0_4px_10px_rgba(0,0,0,0.6)] transition-transform duration-100 ${
          cursor.clicking ? "scale-90" : "scale-100"
        }`}
      >
        <path
          d="M5.5 3.5L18.5 13.5L12 14.5L9.5 20.5L6.5 19.5L9 13.5L5.5 3.5Z"
          fill="#FFFFFF"
          stroke="#000000"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
