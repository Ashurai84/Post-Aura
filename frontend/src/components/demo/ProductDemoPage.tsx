import React from "react";
import { useDemoController } from "./useDemoController";
import { DemoSidebar } from "./DemoSidebar";
import { DemoGenerator } from "./DemoGenerator";
import { DemoEditor } from "./DemoEditor";
import { DemoMyPosts } from "./DemoMyPosts";
import { DemoCalendar } from "./DemoCalendar";
import { DemoPayoff } from "./DemoPayoff";
import { DemoCursor } from "./DemoCursor";
import { DemoControls } from "./DemoControls";
import { REFINED_POST } from "./demoData";
import { motion, AnimatePresence } from "motion/react";
import { CheckCircle2, AlertCircle } from "lucide-react";

export default function ProductDemoPage() {
  const {
    time,
    isPlaying,
    speed,
    setSpeed,
    togglePlay,
    restart,
    seek,
    seekToScene,
    currentSceneIndex,
    cursor,
    activeTab,
    setActiveTab,
    activePostId,
    typedIdea,
    isGenerating,
    isRefining,
    post,
    showScoreCelebration,
    savedPosts,
    isScheduled,
    toast,
    isManualMode,
    resumeAutoMode,
  } = useDemoController();

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#0C0A09] text-[var(--pa-text-primary)] font-sans flex flex-col relative select-none">
      {/* Main Dashboard Layout Shell */}
      <div className="flex-1 flex w-full h-full overflow-hidden relative">
        {/* PostAura Sidebar */}
        <DemoSidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          activePostId={activePostId}
        />

        {/* Dynamic Workspace Panel */}
        <main className="flex-1 flex flex-col h-full overflow-hidden relative">
          <AnimatePresence mode="wait">
            {activeTab === "editor" && !post && (
              <motion.div
                key="generator-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="flex-1 flex flex-col h-full overflow-hidden"
              >
                <DemoGenerator
                  typedIdea={typedIdea}
                  isGenerating={isGenerating}
                  onGenerateClick={() => seek(12.8)}
                />
              </motion.div>
            )}

            {activeTab === "editor" && post && (
              <motion.div
                key="editor-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="flex-1 flex flex-col h-full overflow-hidden"
              >
                <DemoEditor
                  post={post}
                  isRefining={isRefining}
                  showScoreCelebration={showScoreCelebration}
                  onSaveClick={() => seek(24.5)}
                  onScheduleClick={() => seek(32.0)}
                />
              </motion.div>
            )}

            {activeTab === "myposts" && (
              <motion.div
                key="myposts-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="flex-1 flex flex-col h-full overflow-hidden"
              >
                <DemoMyPosts posts={savedPosts} highlightNewId="demo-post-1" />
              </motion.div>
            )}

            {activeTab === "calendar" && (
              <motion.div
                key="calendar-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="flex-1 flex flex-col h-full overflow-hidden"
              >
                <DemoCalendar
                  isScheduled={isScheduled}
                  scheduledPost={REFINED_POST}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Toast Notification Container */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.25 }}
            className="fixed top-6 right-8 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#1C1917] border border-emerald-500/50 text-emerald-400 font-sans text-xs shadow-2xl shadow-emerald-950/40"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span className="font-medium text-stone-200">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Scene 6: Cinematic Payoff Modal Overlay */}
      <DemoPayoff
        visible={currentSceneIndex === 5}
        onReplay={restart}
      />

      {/* Simulated Realistic macOS Cursor */}
      <DemoCursor cursor={cursor} />

      {/* Video Ad Recording Playback Controls */}
      <DemoControls
        time={time}
        isPlaying={isPlaying}
        currentSceneIndex={currentSceneIndex}
        isManualMode={isManualMode}
        onTogglePlay={togglePlay}
        onRestart={restart}
        onSeek={seek}
        onSelectScene={seekToScene}
        onResumeAuto={resumeAutoMode}
        speed={speed}
        onSetSpeed={setSpeed}
      />
    </div>
  );
}
