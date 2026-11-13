import React, { useState, useEffect } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  SkipBack,
  Eye,
  EyeOff,
  Sparkles,
  Zap,
} from "lucide-react";
import { DEMO_SCENES, TOTAL_DEMO_DURATION } from "./demoData";

interface DemoControlsProps {
  time: number;
  isPlaying: boolean;
  currentSceneIndex: number;
  isManualMode: boolean;
  onTogglePlay: () => void;
  onRestart: () => void;
  onSeek: (time: number) => void;
  onSelectScene: (index: number) => void;
  onResumeAuto: () => void;
  speed: number;
  onSetSpeed: (speed: number) => void;
}

export const DemoControls: React.FC<DemoControlsProps> = ({
  time,
  isPlaying,
  currentSceneIndex,
  isManualMode,
  onTogglePlay,
  onRestart,
  onSeek,
  onSelectScene,
  onResumeAuto,
  speed,
  onSetSpeed,
}) => {
  const [isHidden, setIsHidden] = useState(false);

  // Keyboard shortcut listener (Space to play/pause, H to toggle controls)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        onTogglePlay();
      } else if (e.key.toLowerCase() === "h") {
        setIsHidden((h) => !h);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onTogglePlay]);

  const formatTime = (secs: number) => {
    const s = Math.floor(secs);
    const m = Math.floor(s / 60);
    const remS = s % 60;
    return `${m}:${remS < 10 ? "0" : ""}${remS}`;
  };

  const progressPercent = Math.min(100, (time / TOTAL_DEMO_DURATION) * 100);

  if (isHidden) {
    return (
      <button
        type="button"
        onClick={() => setIsHidden(false)}
        aria-label="Show playback controls"
        className="fixed bottom-4 right-4 z-50 p-2.5 rounded-full bg-[#1C1917]/90 text-stone-300 border border-stone-700 hover:text-white shadow-xl backdrop-blur-md transition-all cursor-pointer opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
        title="Show Playback Controls (Press H)"
      >
        <Eye className="h-4 w-4" aria-hidden="true" />
      </button>
    );
  }

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 w-[95%] max-w-4xl bg-[#141210]/95 backdrop-blur-lg border border-stone-800 rounded-2xl p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.85)] flex flex-col gap-2.5 select-none transition-all">
      {/* Top row: Timeline scrubber & Scene pills */}
      <div className="flex items-center gap-3">
        {/* Progress Bar */}
        <button
          type="button"
          aria-label="Seek demo timeline"
          className="flex-1 h-2 bg-stone-800 rounded-full overflow-hidden cursor-pointer relative border-0 p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#141210]"
          onClick={(e) => {
            if (e.detail === 0) {
              onTogglePlay();
              return;
            }
            const rect = e.currentTarget.getBoundingClientRect();
            const clickPos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            onSeek(clickPos * TOTAL_DEMO_DURATION);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              onSeek(Math.max(0, time - 5));
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              onSeek(Math.min(TOTAL_DEMO_DURATION, time + 5));
            } else if (e.key === "Home") {
              e.preventDefault();
              onSeek(0);
            } else if (e.key === "End") {
              e.preventDefault();
              onSeek(TOTAL_DEMO_DURATION);
            }
          }}
        >
          <div
            className="h-full bg-[var(--pa-accent)] rounded-full transition-all duration-75"
            style={{ width: `${progressPercent}%` }}
          />
        </button>

        {/* Time display */}
        <span className="text-[11px] font-mono text-stone-400 shrink-0">
          {formatTime(time)} / {formatTime(TOTAL_DEMO_DURATION)}
        </span>
      </div>

      {/* Bottom controls row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Play / Restart / Scrubber */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            className="h-8 px-3 rounded-lg bg-[var(--pa-accent)] hover:bg-[var(--pa-accent-hover)] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all shadow-sm shadow-[var(--pa-accent)]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#141210]"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{isPlaying ? "Pause" : "Play"}</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            aria-label="Restart demo"
            className="h-8 px-2.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white text-xs flex items-center gap-1 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
            title="Restart Demo"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {/* Speed selector */}
          <div className="flex items-center gap-1 bg-stone-900 border border-stone-800 rounded-lg p-0.5">
            {[1, 1.25, 1.5].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onSetSpeed(s)}
                aria-pressed={speed === s}
                className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] ${speed === s
                    ? "bg-stone-700 text-white font-bold"
                    : "text-stone-400 hover:text-stone-200"
                  }`}
              >
                {s}x
              </button>
            ))}
          </div>

          {isManualMode && (
            <button
              type="button"
              onClick={onResumeAuto}
              className="h-7 px-2.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px] font-mono flex items-center gap-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
            >
              <Zap className="h-3 w-3" aria-hidden="true" />
              <span>Resume Sequence</span>
            </button>
          )}
        </div>

        {/* Scene quick jumper pills */}
        <div className="hidden md:flex items-center gap-1.5 overflow-x-auto">
          {DEMO_SCENES.map((scene, idx) => (
            <button
              key={scene.id}
              type="button"
              onClick={() => onSelectScene(idx)}
              aria-current={currentSceneIndex === idx ? "step" : undefined}
              className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] ${currentSceneIndex === idx
                  ? "bg-[var(--pa-accent-subtle)] text-[var(--pa-accent)] border border-[var(--pa-accent-border)] font-semibold"
                  : "text-stone-400 hover:text-stone-200 hover:bg-stone-800 border border-transparent"
                }`}
            >
              {scene.label}
            </button>
          ))}
        </div>

        {/* Hide for Screen Recording button */}
        <button
          type="button"
          onClick={() => setIsHidden(true)}
          aria-label="Hide playback controls for screen recording"
          className="h-8 px-2.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-400 hover:text-stone-200 text-xs flex items-center gap-1.5 border border-stone-800 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
          title="Hide controls for clean 16:9 advertisement recording (Press H to unhide)"
        >
          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Ad Mode</span>
        </button>
      </div>
    </div>
  );
};
