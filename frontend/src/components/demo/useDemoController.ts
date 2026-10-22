import { useState, useEffect, useRef, useCallback } from "react";
import {
  DEMO_RAW_IDEA,
  INITIAL_POST,
  REFINED_POST,
  EXISTING_LIBRARY_POSTS,
  DEMO_SCENES,
  TOTAL_DEMO_DURATION,
  DemoPost,
} from "./demoData";

export interface CursorState {
  x: number; // percentage 0 - 100
  y: number; // percentage 0 - 100
  visible: boolean;
  clicking: boolean;
}

export function useDemoController() {
  const [time, setTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<"editor" | "myposts" | "calendar">("editor");
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [isManualMode, setIsManualMode] = useState(false);

  const requestRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  // Main animation ticker
  useEffect(() => {
    if (!isPlaying) {
      lastTimeRef.current = null;
      return;
    }

    const updateTimer = (performanceNow: number) => {
      if (lastTimeRef.current === null) {
        lastTimeRef.current = performanceNow;
      }
      const delta = (performanceNow - lastTimeRef.current) / 1000;
      lastTimeRef.current = performanceNow;

      setTime((prevTime) => {
        const nextTime = prevTime + delta * speed;
        if (nextTime >= TOTAL_DEMO_DURATION) {
          return TOTAL_DEMO_DURATION;
        }
        return nextTime;
      });

      requestRef.current = requestAnimationFrame(updateTimer);
    };

    requestRef.current = requestAnimationFrame(updateTimer);

    return () => {
      if (requestRef.current !== null) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [isPlaying, speed]);

  // Handle loop or end
  useEffect(() => {
    if (time >= TOTAL_DEMO_DURATION) {
      setIsPlaying(false);
    }
  }, [time]);

  // Helper for linear interpolation
  const lerp = (start: number, end: number, factor: number) => {
    return start + (end - start) * Math.min(Math.max(factor, 0), 1);
  };

  // Derive current scene index (0 - 5)
  const currentSceneIndex = DEMO_SCENES.findIndex(
    (s) => time >= s.startSec && time < s.endSec
  ) !== -1
    ? DEMO_SCENES.findIndex((s) => time >= s.startSec && time < s.endSec)
    : time >= TOTAL_DEMO_DURATION
    ? 5
    : 0;

  // Derive typed text in Scene 2 (5.5s to 9.5s)
  let typedIdea = "";
  if (time >= 5.5 && time < 9.5) {
    const progress = (time - 5.5) / 4.0;
    const charCount = Math.floor(progress * DEMO_RAW_IDEA.length);
    typedIdea = DEMO_RAW_IDEA.slice(0, charCount);
  } else if (time >= 9.5) {
    typedIdea = DEMO_RAW_IDEA;
  }

  // Derive generation state
  const isGenerating = time >= 10.8 && time < 12.8;

  // Derive refinement state
  const isRefining = time >= 16.0 && time < 17.6;

  // Derive current post object
  let post: DemoPost | null = null;
  if (time >= 12.8 && time < 17.6) {
    post = INITIAL_POST;
  } else if (time >= 17.6) {
    post = REFINED_POST;
  }

  // Score delta dopamine trigger
  const showScoreCelebration = time >= 17.6 && time < 22.0;

  // Saved to library state
  const isPostSaved = time >= 24.2;
  const savedPosts = isPostSaved
    ? [REFINED_POST, ...EXISTING_LIBRARY_POSTS]
    : EXISTING_LIBRARY_POSTS;

  // Calendar scheduled state
  const isScheduled = time >= 34.6;

  // Active tab derivation (unless overridden manually)
  useEffect(() => {
    if (isManualMode) return;
    if (time < 26.5) {
      setActiveTab("editor");
      if (time >= 12.8) {
        setActivePostId("demo-post-1");
      } else {
        setActivePostId(null);
      }
    } else if (time >= 26.5 && time < 31.5) {
      setActiveTab("myposts");
      setActivePostId(null);
    } else if (time >= 31.5) {
      setActiveTab("calendar");
      setActivePostId(null);
    }
  }, [time, isManualMode]);

  // Toast notifications
  let toast: { message: string; type: "success" | "info" } | null = null;
  if (time >= 24.2 && time < 26.5) {
    toast = { message: "Post saved to My Posts", type: "success" };
  } else if (time >= 34.6 && time < 38.5) {
    toast = {
      message: "Scheduled for Thursday, Oct 23 at 9:00 AM",
      type: "success",
    };
  }

  // Cursor interpolation across timeline
  const cursor: CursorState = {
    x: 85,
    y: 85,
    visible: time < 39.0, // Fade cursor during Scene 6 payoff
    clicking: false,
  };

  if (time < 2.0) {
    // Scene 1: Entering workspace
    const p = time / 2.0;
    cursor.x = lerp(85, 9, p);
    cursor.y = lerp(85, 17, p);
  } else if (time >= 2.0 && time < 3.2) {
    // Click generator
    cursor.x = 9;
    cursor.y = 17;
    cursor.clicking = time >= 2.3 && time <= 2.6;
  } else if (time >= 3.2 && time < 5.2) {
    // Move to input
    const p = (time - 3.2) / 2.0;
    cursor.x = lerp(9, 44, p);
    cursor.y = lerp(17, 34, p);
    cursor.clicking = time >= 5.0 && time <= 5.2;
  } else if (time >= 5.2 && time < 9.6) {
    // Typing idea (subtle natural drift)
    cursor.x = 44 + Math.sin(time * 3) * 0.5;
    cursor.y = 34 + Math.cos(time * 2) * 0.3;
  } else if (time >= 9.6 && time < 11.2) {
    // Move to Generate Button & click
    const p = (time - 9.6) / 1.4;
    cursor.x = lerp(44, 76, p);
    cursor.y = lerp(34, 46, p);
    cursor.clicking = time >= 10.8 && time <= 11.1;
  } else if (time >= 11.2 && time < 13.5) {
    // Wait for generation
    cursor.x = 76;
    cursor.y = 46;
  } else if (time >= 13.5 && time < 16.2) {
    // Scene 3: Move to "Punchier" chip in editor
    const p = (time - 13.5) / 2.5;
    cursor.x = lerp(76, 36, p);
    cursor.y = lerp(46, 21.5, p);
    cursor.clicking = time >= 15.8 && time <= 16.1;
  } else if (time >= 16.2 && time < 21.0) {
    // Inspect refined post
    const p = (time - 16.2) / 4.8;
    cursor.x = lerp(36, 68, p);
    cursor.y = lerp(21.5, 38, p);
  } else if (time >= 21.0 && time < 24.2) {
    // Scene 4: Move to "Save to My Posts" button
    const p = (time - 21.0) / 3.0;
    cursor.x = lerp(68, 88, p);
    cursor.y = lerp(38, 7.5, p);
    cursor.clicking = time >= 23.9 && time <= 24.2;
  } else if (time >= 24.2 && time < 27.0) {
    // Move to sidebar My Posts
    const p = (time - 24.2) / 2.6;
    cursor.x = lerp(88, 9, p);
    cursor.y = lerp(7.5, 34, p);
    cursor.clicking = time >= 26.6 && time <= 26.9;
  } else if (time >= 27.0 && time < 31.0) {
    // Hover saved card in library
    const p = (time - 27.0) / 4.0;
    cursor.x = lerp(9, 36, p);
    cursor.y = lerp(34, 30, p);
  } else if (time >= 31.0 && time < 32.2) {
    // Scene 5: Move to sidebar Calendar
    const p = (time - 31.0) / 1.2;
    cursor.x = lerp(36, 9, p);
    cursor.y = lerp(30, 39, p);
    cursor.clicking = time >= 31.9 && time <= 32.2;
  } else if (time >= 32.2 && time < 35.0) {
    // Move to Thursday 9am slot
    const p = (time - 32.2) / 2.6;
    cursor.x = lerp(9, 64, p);
    cursor.y = lerp(39, 44, p);
    cursor.clicking = time >= 34.5 && time <= 34.8;
  } else if (time >= 35.0 && time < 39.0) {
    // Rest on scheduled card
    cursor.x = 64;
    cursor.y = 44;
  }

  // Playback control actions
  const play = useCallback(() => setIsPlaying(true), []);
  const pause = useCallback(() => setIsPlaying(false), []);
  const togglePlay = useCallback(() => setIsPlaying((p) => !p), []);

  const restart = useCallback(() => {
    setTime(0);
    setIsPlaying(true);
    setIsManualMode(false);
  }, []);

  const seek = useCallback((targetTime: number) => {
    setTime(Math.max(0, Math.min(targetTime, TOTAL_DEMO_DURATION)));
    lastTimeRef.current = null;
  }, []);

  const seekToScene = useCallback(
    (index: number) => {
      const scene = DEMO_SCENES[index];
      if (scene) {
        seek(scene.startSec + 0.1);
        setIsManualMode(false);
      }
    },
    [seek]
  );

  const nextScene = useCallback(() => {
    const nextIdx = Math.min(currentSceneIndex + 1, DEMO_SCENES.length - 1);
    seekToScene(nextIdx);
  }, [currentSceneIndex, seekToScene]);

  const prevScene = useCallback(() => {
    const prevIdx = Math.max(currentSceneIndex - 1, 0);
    seekToScene(prevIdx);
  }, [currentSceneIndex, seekToScene]);

  return {
    time,
    isPlaying,
    speed,
    setSpeed,
    play,
    pause,
    togglePlay,
    restart,
    seek,
    seekToScene,
    nextScene,
    prevScene,
    currentSceneIndex,
    currentScene: DEMO_SCENES[currentSceneIndex],
    cursor,
    activeTab,
    setActiveTab: (tab: "editor" | "myposts" | "calendar") => {
      setActiveTab(tab);
      setIsManualMode(true);
    },
    activePostId,
    setActivePostId,
    typedIdea,
    isGenerating,
    isRefining,
    post,
    showScoreCelebration,
    savedPosts,
    isScheduled,
    toast,
    isManualMode,
    resumeAutoMode: () => setIsManualMode(false),
  };
}
