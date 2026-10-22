import { useState } from "react";
import { User } from "firebase/auth";
import { Menu } from "lucide-react";
import { CalendarPage } from "./CalendarPage";
import { Editor } from "./Editor";
import { GettingStartedWidget } from "./GettingStartedWidget";
import { HooksPage } from "./HooksPage";
import { IdeasPage } from "./IdeasPage";
import { MyPostsPage } from "./MyPostsPage";
import { SettingsPage } from "./SettingsPage";
import { Sidebar } from "./Sidebar";
import { TrialCountdown } from "./TrialCountdown";
import { Tabs, TabsContent } from "./ui/tabs";
import { Post } from "../types";

function timestampToMs(ts: any): number {
  if (!ts) return 0;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (typeof ts.seconds === "number") return ts.seconds * 1000;
  if (ts instanceof Date) return ts.getTime();
  return 0;
}

function postUpdatedMs(p: Post): number {
  return timestampToMs(p.updatedAt);
}

function postCreatedOrUpdatedMs(p: Post): number {
  const createdMs = timestampToMs(p.createdAt);
  if (createdMs > 0) return createdMs;
  return postUpdatedMs(p);
}

function getStartOfWeek(): number {
  const now = new Date();
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(now.getFullYear(), now.getMonth(), diff, 0, 0, 0, 0);
  return monday.getTime();
}

const WEEKLY_GOAL = 3;

type CalendarEditorContext = {
  intent: "create" | "schedule";
  dateISO: string;
};

interface DashboardProps {
  user: User;
  posts: Post[];
  activePostId: string | null;
  setActivePostId: (id: string | null) => void;
  onDeletePost: (id: string) => void;
  isPro: boolean;
}

export default function Dashboard({ user, posts, activePostId, setActivePostId, onDeletePost, isPro }: DashboardProps) {
  const activePost = posts.find((p) => p.id === activePostId) || null;
  const weekStart = getStartOfWeek();
  const weeklyPostCount = posts.filter((p) => postCreatedOrUpdatedMs(p) >= weekStart).length;

  const now = Date.now();
  const twentyFourHours = 24 * 60 * 60 * 1000;
  const postsToReview = posts.filter((p) => {
    if (!p.copiedAt || p.performance) return false;
    const copiedMs = timestampToMs(p.copiedAt);
    return copiedMs > 0 && now - copiedMs >= twentyFourHours;
  });

  const [activeTab, setActiveTab] = useState("editor");
  const [starterIdea, setStarterIdea] = useState("");
  const [calendarContext, setCalendarContext] = useState<CalendarEditorContext | null>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const useIdeaInEditor = (idea: string) => {
    setActivePostId(null);
    setStarterIdea(idea);
    setCalendarContext(null);
    setActiveTab("editor");
    localStorage.setItem("ideas_generated", "true");
  };

  const createPostFromCalendar = (date: Date) => {
    setActivePostId(null);
    setStarterIdea("");
    setCalendarContext({ intent: "create", dateISO: date.toISOString() });
    setActiveTab("editor");
  };

  const schedulePostFromCalendar = (date: Date) => {
    setActivePostId(null);
    setStarterIdea("");
    setCalendarContext({ intent: "schedule", dateISO: date.toISOString() });
    setActiveTab("editor");
  };

  const insertIdeaFromCalendar = (date: Date) => {
    setActiveTab("ideas");
    localStorage.setItem("postaura_calendar_target_date", date.toISOString());
  };

  return (
    <div className="fixed inset-0 flex overflow-hidden bg-background">
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}
      <Sidebar
        posts={posts}
        activePostId={activePostId}
        onSelectPost={(id) => {
          setActivePostId(id);
          setActiveTab("editor");
          setIsMobileSidebarOpen(false);
        }}
        onNewPost={() => {
          setActivePostId(null);
          setStarterIdea("");
          setCalendarContext(null);
          setActiveTab("editor");
          setIsMobileSidebarOpen(false);
        }}
        onDeletePost={onDeletePost}
        user={user}
        onNavigate={(tab) => {
          setActiveTab(tab);
          setIsMobileSidebarOpen(false);
        }}
        activeTab={activeTab}
        isPro={isPro}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      <main className="flex h-[100dvh] min-h-0 w-full flex-1 flex-col overflow-hidden">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex h-full min-h-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-4 border-b border-border bg-card px-4 py-4 md:px-8">
            <button
              onClick={() => setIsMobileSidebarOpen(true)}
              className="shrink-0 p-2 text-foreground/80 transition-colors hover:text-foreground md:hidden"
              type="button"
              aria-label="Open menu"
            >
              <Menu className="size-6" />
            </button>

            <div className="min-w-0 flex-1">
              <TrialCountdown user={user} isPro={isPro} />
            </div>
          </div>

          <TabsContent value="editor" className="m-0 min-h-0 flex-1 overflow-hidden outline-none">
            <Editor
              post={activePost}
              userId={user.uid}
              onDeletePost={onDeletePost}
              weeklyPostCount={weeklyPostCount}
              weeklyGoal={WEEKLY_GOAL}
              postsToReview={postsToReview}
              onPostUpdated={(updatedPost) => {
                if (!activePostId && updatedPost.id) {
                  setActivePostId(updatedPost.id);
                }
              }}
              onStartNewPost={() => {
                setActivePostId(null);
                setCalendarContext(null);
              }}
              starterIdea={starterIdea}
              onStarterIdeaConsumed={() => setStarterIdea("")}
              calendarContext={calendarContext}
              onClearCalendarContext={() => setCalendarContext(null)}
              onNavigate={setActiveTab}
            />
          </TabsContent>

          <TabsContent value="myposts" className="m-0 min-h-0 flex-1 overflow-hidden outline-none">
            <MyPostsPage
              posts={posts}
              onSelectPost={(id) => {
                setActivePostId(id);
                setActiveTab("editor");
              }}
              onDeletePost={onDeletePost}
            />
          </TabsContent>

          <TabsContent value="calendar" className="m-0 min-h-0 flex-1 overflow-hidden outline-none">
            <CalendarPage
              posts={posts}
              onSelectPost={(id) => {
                setActivePostId(id);
                setActiveTab("editor");
              }}
              onCreatePost={createPostFromCalendar}
              onSchedulePost={schedulePostFromCalendar}
              onInsertIdea={insertIdeaFromCalendar}
            />
          </TabsContent>

          <TabsContent value="ideas" className="m-0 min-h-0 flex-1 overflow-hidden outline-none">
            <IdeasPage onUseIdea={useIdeaInEditor} onScheduleIdea={useIdeaInEditor} />
          </TabsContent>

          <TabsContent value="hooks" className="m-0 min-h-0 flex-1 overflow-hidden outline-none">
            <HooksPage onNavigate={setActiveTab} onUseIdea={useIdeaInEditor} />
          </TabsContent>

          <TabsContent value="inspirations" className="m-0 min-h-0 flex-1 overflow-hidden outline-none">
            <FeaturePreview
              title="Inspirations"
              description="Research high-performing LinkedIn patterns, save references, and turn them into original PostAura ideas."
              primaryAction="Build this next"
            />
          </TabsContent>

          <TabsContent value="metrics" className="m-0 min-h-0 flex-1 overflow-hidden outline-none">
            <FeaturePreview
              title="Metrics"
              description="Connect LinkedIn to learn which post types, days, hooks, and topics are actually working."
              primaryAction="Connect LinkedIn"
            />
          </TabsContent>

          <TabsContent value="engagement" className="m-0 min-h-0 flex-1 overflow-hidden outline-none">
            <FeaturePreview
              title="Engagement"
              description="Create creator and prospect lists, then write thoughtful replies from one focused daily workflow."
              primaryAction="Create a list"
            />
          </TabsContent>

          <TabsContent value="settings" className="m-0 flex-1 overflow-hidden outline-none">
            <SettingsPage user={user} />
          </TabsContent>
        </Tabs>
      </main>
      <GettingStartedWidget hasGeneratedPost={posts.length > 0} onNavigate={setActiveTab} />
    </div>
  );
}

function FeaturePreview({ title, description, primaryAction }: { title: string; description: string; primaryAction: string }) {
  return (
    <div className="h-full flex-1 overflow-y-auto bg-[var(--pa-bg-base)] p-8">
      <div className="mx-auto flex min-h-[520px] max-w-3xl flex-col items-center justify-center text-center">
        <div className="max-w-xl rounded-[var(--pa-radius-lg)] border border-[var(--pa-border-strong)] bg-[var(--pa-bg-raised)] p-10 shadow-[var(--pa-shadow-md)]">
          <p className="pa-section-label text-primary">Coming into the workflow</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[var(--pa-text-secondary)]">{description}</p>
          <button className="pa-btn-primary mt-6 h-10 px-6 text-[13px]">
            {primaryAction}
          </button>
        </div>
      </div>
    </div>
  );
}
