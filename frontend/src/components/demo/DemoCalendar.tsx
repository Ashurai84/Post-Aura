import React from "react";
import {
  CalendarDays,
  Clock3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
} from "lucide-react";
import { DemoPost } from "./demoData";
import { motion } from "motion/react";

interface DemoCalendarProps {
  isScheduled: boolean;
  scheduledPost: DemoPost;
}

const WEEK_DAYS = [
  { name: "Monday", date: "Oct 20", isToday: false },
  { name: "Tuesday", date: "Oct 21", isToday: false },
  { name: "Wednesday", date: "Oct 22", isToday: false },
  { name: "Thursday", date: "Oct 23", isToday: true, isTarget: true },
  { name: "Friday", date: "Oct 24", isToday: false },
  { name: "Saturday", date: "Oct 25", isToday: false },
  { name: "Sunday", date: "Oct 26", isToday: false },
];

export const DemoCalendar: React.FC<DemoCalendarProps> = ({
  isScheduled,
  scheduledPost,
}) => {
  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-10 bg-[var(--pa-bg-base)] h-full flex flex-col">
      <div className="max-w-6xl mx-auto w-full space-y-6 flex-1 flex flex-col">
        {/* Calendar Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-normal font-heading italic tracking-tight text-[var(--pa-text-primary)]">
              Publishing Calendar
            </h1>
            <p className="text-xs text-[var(--pa-text-secondary)] mt-1 font-light">
              Plan and schedule high-retention posts for optimal LinkedIn distribution.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 bg-[var(--pa-bg-raised)] border border-[var(--pa-border)] rounded-[var(--pa-radius-sm)] p-1">
              <button
                type="button"
                className="px-3 py-1 rounded text-xs font-mono bg-[var(--pa-accent)] text-white font-medium"
              >
                Week View
              </button>
              <button
                type="button"
                className="px-3 py-1 rounded text-xs font-mono text-[var(--pa-text-tertiary)]"
              >
                Month
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-mono text-[var(--pa-text-secondary)] px-3 py-1.5 rounded-[var(--pa-radius-sm)] bg-[var(--pa-bg-raised)] border border-[var(--pa-border)]">
              <CalendarDays className="h-3.5 w-3.5 text-[var(--pa-accent)]" />
              <span>October 2026</span>
            </div>
          </div>
        </div>

        {/* Weekly Grid */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-7 gap-3 min-h-[460px]">
          {WEEK_DAYS.map((day) => (
            <div
              key={day.name}
              className={`rounded-[var(--pa-radius-lg)] border p-3 flex flex-col transition-all relative ${
                day.isTarget && isScheduled
                  ? "bg-[var(--pa-bg-raised)] border-[var(--pa-accent-border)] shadow-md shadow-[var(--pa-accent)]/10"
                  : day.isTarget
                  ? "bg-[var(--pa-bg-raised)] border-[var(--pa-border-strong)]"
                  : "bg-[var(--pa-bg-sunken)] border-[var(--pa-border)] opacity-85"
              }`}
            >
              {/* Day Header */}
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--pa-border)]">
                <div>
                  <p className="text-xs font-semibold text-[var(--pa-text-primary)]">
                    {day.name.slice(0, 3)}
                  </p>
                  <p className="text-[10px] text-[var(--pa-text-tertiary)] font-mono">
                    {day.date}
                  </p>
                </div>
                {day.isTarget && (
                  <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[var(--pa-accent-subtle)] text-[var(--pa-accent)] border border-[var(--pa-accent-border)]">
                    Target
                  </span>
                )}
              </div>

              {/* Scheduled post slot */}
              {day.isTarget && isScheduled ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.35 }}
                  className="bg-[#1C1917] border border-[var(--pa-accent)] rounded-lg p-3 space-y-2 shadow-lg"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center gap-1 font-semibold">
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      <span>Scheduled</span>
                    </span>
                    <span className="text-[10px] font-mono text-[var(--pa-accent)] flex items-center gap-1">
                      <Clock3 className="h-3 w-3" />
                      <span>9:00 AM</span>
                    </span>
                  </div>

                  <p className="text-xs font-medium text-stone-100 line-clamp-3 leading-snug">
                    {scheduledPost.hook}
                  </p>

                  <div className="pt-2 border-t border-stone-800 flex items-center justify-between text-[10px] font-mono text-stone-400">
                    <span>Score: {scheduledPost.score}</span>
                    <span className="text-[var(--pa-accent)]">Auto-Queue</span>
                  </div>
                </motion.div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-2 rounded border border-dashed border-[var(--pa-border)] hover:border-[var(--pa-border-strong)] transition-colors cursor-pointer group">
                  <Plus className="h-4 w-4 text-[var(--pa-text-disabled)] group-hover:text-[var(--pa-accent)] transition-colors" />
                  <span className="text-[10px] text-[var(--pa-text-disabled)] font-mono mt-1 group-hover:text-[var(--pa-text-secondary)]">
                    Add slot
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
