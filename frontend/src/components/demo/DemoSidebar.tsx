import React from "react";
import {
  PlusCircle,
  PenSquare,
  Megaphone,
  Lightbulb,
  Compass,
  LayoutGrid,
  CalendarDays,
  ChartLine,
  MessageCircleMore,
  Sparkles,
} from "lucide-react";
import { Logo } from "../Logo";
import { DEMO_USER } from "./demoData";

interface DemoSidebarProps {
  activeTab: "editor" | "myposts" | "calendar";
  onSelectTab: (tab: "editor" | "myposts" | "calendar") => void;
  activePostId: string | null;
}

export const DemoSidebar: React.FC<DemoSidebarProps> = ({
  activeTab,
  onSelectTab,
  activePostId,
}) => {
  return (
    <aside
      style={{
        background: "var(--pa-bg-raised)",
        borderRight: "0.5px solid var(--pa-border)",
      }}
      className="flex flex-col h-full w-[240px] shrink-0 select-none z-20"
    >
      {/* Brand Header */}
      <div className="pt-6 pb-4 px-5 shrink-0">
        <div className="flex items-center px-1 justify-between">
          <Logo variant="horizontal" className="text-[var(--pa-text-primary)]" />
        </div>
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-5 pb-2 space-y-4">
        {/* CREATE */}
        <div>
          <p
            style={{
              fontFamily: "'Outfit', sans-serif",
              fontSize: "11px",
              fontWeight: 300,
              color: "var(--pa-text-tertiary)",
              marginBottom: "4px",
            }}
          >
            Create
          </p>
          <div className="mt-1 space-y-0.5">
            <button
              type="button"
              onClick={() => onSelectTab("editor")}
              className={`w-full flex items-center h-9 px-3 gap-3 rounded-[var(--pa-radius-sm)] border-none cursor-pointer transition-all text-sm font-sans ${activeTab === "editor" && !activePostId
                  ? "bg-[var(--pa-bg-overlay)] text-[var(--pa-text-primary)] border-l-2 border-l-[var(--pa-accent)]"
                  : "text-[var(--pa-text-tertiary)] hover:bg-[var(--pa-bg-overlay)] hover:text-[var(--pa-text-secondary)] border-l-2 border-l-transparent"
                }`}
            >
              <PlusCircle className="h-5 w-5 shrink-0" />
              <span>Generator</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectTab("editor")}
              className={`w-full flex items-center h-9 px-3 gap-3 rounded-[var(--pa-radius-sm)] border-none cursor-pointer transition-all text-sm font-sans ${activeTab === "editor" && !!activePostId
                  ? "bg-[var(--pa-bg-overlay)] text-[var(--pa-text-primary)] border-l-2 border-l-[var(--pa-accent)]"
                  : "text-[var(--pa-text-tertiary)] hover:bg-[var(--pa-bg-overlay)] hover:text-[var(--pa-text-secondary)] border-l-2 border-l-transparent"
                }`}
            >
              <PenSquare className="h-5 w-5 shrink-0" />
              <span>Editor</span>
            </button>

            <button
              type="button"
              className="w-full flex items-center h-9 px-3 gap-3 rounded-[var(--pa-radius-sm)] border-none text-sm font-sans text-[var(--pa-text-tertiary)] hover:bg-[var(--pa-bg-overlay)] border-l-2 border-l-transparent"
            >
              <Megaphone className="h-5 w-5 shrink-0" />
              <span>Hooks</span>
            </button>
          </div>
        </div>

        {/* DISCOVER */}
        <div>
          <p
            style={{
              fontFamily: "'Outfit', sans-serif",
              fontSize: "11px",
              fontWeight: 300,
              color: "var(--pa-text-tertiary)",
              marginBottom: "4px",
            }}
          >
            Discover
          </p>
          <div className="mt-1 space-y-0.5">
            <button
              type="button"
              className="w-full flex items-center h-9 px-3 gap-3 rounded-[var(--pa-radius-sm)] border-none text-sm font-sans text-[var(--pa-text-tertiary)] hover:bg-[var(--pa-bg-overlay)] border-l-2 border-l-transparent"
            >
              <Lightbulb className="h-5 w-5 shrink-0" />
              <span>Ideas</span>
            </button>
            <button
              type="button"
              className="w-full flex items-center justify-between h-9 px-3 gap-2 rounded-[var(--pa-radius-sm)] border-none text-sm font-sans text-[var(--pa-text-tertiary)] hover:bg-[var(--pa-bg-overlay)] border-l-2 border-l-transparent"
            >
              <span className="flex items-center gap-3 min-w-0">
                <Compass className="h-5 w-5 shrink-0" />
                <span>Inspirations</span>
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--pa-bg-sunken)] border border-[var(--pa-border)] text-[var(--pa-text-tertiary)] shrink-0">
                Coming soon
              </span>
            </button>
          </div>
        </div>

        {/* MANAGE */}
        <div>
          <p
            style={{
              fontFamily: "'Outfit', sans-serif",
              fontSize: "11px",
              fontWeight: 300,
              color: "var(--pa-text-tertiary)",
              marginBottom: "4px",
            }}
          >
            Manage
          </p>
          <div className="mt-1 space-y-0.5">
            <button
              type="button"
              onClick={() => onSelectTab("myposts")}
              className={`w-full flex items-center h-9 px-3 gap-3 rounded-[var(--pa-radius-sm)] border-none cursor-pointer transition-all text-sm font-sans ${activeTab === "myposts"
                  ? "bg-[var(--pa-bg-overlay)] text-[var(--pa-text-primary)] border-l-2 border-l-[var(--pa-accent)]"
                  : "text-[var(--pa-text-tertiary)] hover:bg-[var(--pa-bg-overlay)] hover:text-[var(--pa-text-secondary)] border-l-2 border-l-transparent"
                }`}
            >
              <LayoutGrid className="h-5 w-5 shrink-0" />
              <span>My Posts</span>
            </button>

            <button
              type="button"
              onClick={() => onSelectTab("calendar")}
              className={`w-full flex items-center h-9 px-3 gap-3 rounded-[var(--pa-radius-sm)] border-none cursor-pointer transition-all text-sm font-sans ${activeTab === "calendar"
                  ? "bg-[var(--pa-bg-overlay)] text-[var(--pa-text-primary)] border-l-2 border-l-[var(--pa-accent)]"
                  : "text-[var(--pa-text-tertiary)] hover:bg-[var(--pa-bg-overlay)] hover:text-[var(--pa-text-secondary)] border-l-2 border-l-transparent"
                }`}
            >
              <CalendarDays className="h-5 w-5 shrink-0" />
              <span>Calendar</span>
            </button>
          </div>
        </div>

        {/* MONITOR */}
        <div>
          <p
            style={{
              fontFamily: "'Outfit', sans-serif",
              fontSize: "11px",
              fontWeight: 300,
              color: "var(--pa-text-tertiary)",
              marginBottom: "4px",
            }}
          >
            Monitor
          </p>
          <div className="mt-1 space-y-0.5">
            <button
              type="button"
              className="w-full flex items-center justify-between h-9 px-3 gap-2 rounded-[var(--pa-radius-sm)] border-none text-sm font-sans text-[var(--pa-text-tertiary)] hover:bg-[var(--pa-bg-overlay)] border-l-2 border-l-transparent"
            >
              <span className="flex items-center gap-3 min-w-0">
                <ChartLine className="h-5 w-5 shrink-0" />
                <span>Metrics</span>
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--pa-bg-sunken)] border border-[var(--pa-border)] text-[var(--pa-text-tertiary)] shrink-0">
                Coming soon
              </span>
            </button>
            <button
              type="button"
              className="w-full flex items-center justify-between h-9 px-3 gap-2 rounded-[var(--pa-radius-sm)] border-none text-sm font-sans text-[var(--pa-text-tertiary)] hover:bg-[var(--pa-bg-overlay)] border-l-2 border-l-transparent"
            >
              <span className="flex items-center gap-3 min-w-0">
                <MessageCircleMore className="h-5 w-5 shrink-0" />
                <span>Engagement</span>
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--pa-bg-sunken)] border border-[var(--pa-border)] text-[var(--pa-text-tertiary)] shrink-0">
                Coming soon
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Pro Badge & User Footer */}
      <div className="pb-6 pt-2 px-5 space-y-3 mt-auto shrink-0">
        <div
          style={{
            borderRadius: "var(--pa-radius-lg)",
            border: "0.5px solid var(--pa-accent-border)",
            background: "var(--pa-accent-subtle)",
            padding: "14px",
          }}
        >
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="h-4 w-4 text-[var(--pa-accent)]" />
            <p className="text-[11px] font-semibold text-[var(--pa-accent)] tracking-wide uppercase">
              Sample Preview
            </p>
          </div>
          <p className="text-[11px] text-[var(--pa-text-secondary)] font-normal leading-relaxed">
            Interactive product tour with sample creator data.
          </p>
        </div>

        {/* User Card */}
        <div className="flex items-center gap-3 pt-2 border-t border-[var(--pa-border)]">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-600 to-orange-700 grid place-items-center font-semibold text-xs text-white shrink-0">
            {DEMO_USER.initials}
          </div>
          <div className="overflow-hidden min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-medium text-[var(--pa-text-primary)] truncate">
                {DEMO_USER.name}
              </p>
              <span className="text-[9px] font-mono uppercase px-1 py-0.5 rounded bg-[var(--pa-bg-sunken)] border border-[var(--pa-border)] text-[var(--pa-text-tertiary)] shrink-0">
                {DEMO_USER.sampleLabel}
              </span>
            </div>
            <p className="text-[10px] text-[var(--pa-text-tertiary)] truncate">
              {DEMO_USER.headline}
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
};
