import { useState, useEffect } from "react";
import { auth, db } from "./firebase";
import { onAuthStateChanged, User } from "firebase/auth";
import { collection, query, where, onSnapshot, doc } from "firebase/firestore";
import { OnboardingPage } from "./components/OnboardingPage";
import { Sidebar } from "./components/Sidebar";
import { Editor } from "./components/Editor";
import { ImageGenerator } from "./components/ImageGenerator";
import { LandingPage } from "./components/LandingPage";
import { AuthPage } from "./components/AuthPage";
import PaymentSuccess from "./PaymentSuccess";
import { BillingPage } from "./components/BillingPage";
import { GettingStartedWidget } from "./components/GettingStartedWidget";
import { TrialCountdown } from "./components/TrialCountdown";
import { MyPostsPage } from "./components/MyPostsPage";
import { CalendarPage } from "./components/CalendarPage";
import { IdeasPage } from "./components/IdeasPage";
import { SettingsPage } from "./components/SettingsPage";
import { LinkedInCallback } from "./components/LinkedInCallback";
import { HooksPage } from "./components/HooksPage";
import { Post } from "./types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { Button } from "./components/ui/button";
import { Loader2, Menu, X } from "lucide-react";
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { getApiBase } from "./lib/api";

/** Extract ms from Firestore Timestamp | Date | missing */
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
  const day = now.getDay(); // 0=Sun
  const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Monday
  const monday = new Date(now.getFullYear(), now.getMonth(), diff, 0, 0, 0, 0);
  return monday.getTime();
}

const WEEKLY_GOAL = 3;

type CalendarEditorContext = {
  intent: "create" | "schedule";
  dateISO: string;
};

function Dashboard({ user, posts, activePostId, setActivePostId, onDeletePost, isPro }: { 
  user: User, 
  posts: Post[], 
  activePostId: string | null, 
  setActivePostId: (id: string | null) => void,
  onDeletePost: (id: string) => void,
  isPro: boolean,
}) {
  const activePost = posts.find(p => p.id === activePostId) || null;
  const weekStart = getStartOfWeek();
  const weeklyPostCount = posts.filter(p => postCreatedOrUpdatedMs(p) >= weekStart).length;
  const remainingThisWeek = Math.max(WEEKLY_GOAL - weeklyPostCount, 0);

  // Posts copied 24h+ ago without a performance review
  const now = Date.now();
  const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;
  const postsToReview = posts.filter(p => {
    if (!p.copiedAt || p.performance) return false;
    const copiedMs = timestampToMs(p.copiedAt);
    return copiedMs > 0 && (now - copiedMs) >= TWENTY_FOUR_HOURS;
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
    <div className="fixed inset-0 flex overflow-hidden v2-surface">
      {isMobileSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/60 z-40 md:hidden"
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
      
      <main className="flex-1 flex flex-col h-[100dvh] min-h-0 overflow-hidden w-full">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col h-full min-h-0">
          <div className="v2-topbar px-4 md:px-8 py-4 flex items-center justify-between gap-4 shrink-0">
            <button
              onClick={() => setIsMobileSidebarOpen(true)}
              className="md:hidden text-white hover:text-indigo-200 transition-colors p-2 shrink-0"
              type="button"
              aria-label="Open menu"
            >
              <Menu className="h-6 w-6" />
            </button>
            
            <div className="flex-1 min-w-0">
              <TrialCountdown user={user} isPro={isPro} />
            </div>

            <TabsList className="shadow-none border border-indigo-300/30 bg-white/10 text-white shrink-0">
              <TabsTrigger value="editor" className="data-[state=active]:bg-white data-[state=active]:text-indigo-900 text-white/80">Editor</TabsTrigger>
              <TabsTrigger value="images" className="data-[state=active]:bg-white data-[state=active]:text-indigo-900 text-white/80">Images</TabsTrigger>
            </TabsList>
          </div>
          
          <TabsContent value="editor" className="flex-1 m-0 overflow-hidden outline-none min-h-0">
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
          
          <TabsContent value="images" className="flex-1 m-0 overflow-y-auto outline-none min-h-0">
            <ImageGenerator />
          </TabsContent>

          <TabsContent value="myposts" className="flex-1 m-0 overflow-hidden outline-none min-h-0">
            <MyPostsPage 
              posts={posts} 
              onSelectPost={(id) => {
                setActivePostId(id);
                setActiveTab("editor");
              }}
              onDeletePost={onDeletePost}
            />
          </TabsContent>

          <TabsContent value="calendar" className="flex-1 m-0 overflow-hidden outline-none min-h-0">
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

          <TabsContent value="ideas" className="flex-1 m-0 overflow-hidden outline-none min-h-0">
            <IdeasPage
              onUseIdea={useIdeaInEditor}
              onScheduleIdea={useIdeaInEditor}
            />
          </TabsContent>

          <TabsContent value="hooks" className="flex-1 m-0 overflow-hidden outline-none min-h-0">
            <HooksPage
              onNavigate={setActiveTab}
              onUseIdea={useIdeaInEditor}
            />
          </TabsContent>

          <TabsContent value="inspirations" className="flex-1 m-0 overflow-hidden outline-none min-h-0">
            <FeaturePreview
              title="Inspirations"
              description="Research high-performing LinkedIn patterns, save references, and turn them into original Postaura ideas."
              primaryAction="Build this next"
            />
          </TabsContent>

          <TabsContent value="metrics" className="flex-1 m-0 overflow-hidden outline-none min-h-0">
            <FeaturePreview
              title="Metrics"
              description="Connect LinkedIn to learn which post types, days, hooks, and topics are actually working."
              primaryAction="Connect LinkedIn"
            />
          </TabsContent>

          <TabsContent value="engagement" className="flex-1 m-0 overflow-hidden outline-none min-h-0">
            <FeaturePreview
              title="Engagement"
              description="Create creator and prospect lists, then write thoughtful replies from one focused daily workflow."
              primaryAction="Create a list"
            />
          </TabsContent>

          <TabsContent value="settings" className="flex-1 m-0 overflow-hidden outline-none">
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
    <div className="flex-1 h-full overflow-y-auto bg-muted/10 p-8">
      <div className="mx-auto flex min-h-[520px] max-w-3xl flex-col items-center justify-center text-center">
        <div className="rounded-3xl border border-border bg-white p-10 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">Coming into the workflow</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">{description}</p>
          <Button className="mt-6 rounded-xl bg-[#d4522a] hover:bg-[#a84121] text-white">
            {primaryAction}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean | null>(null);
  const [isPro, setIsPro] = useState(false);
  const [posts, setPosts] = useState<Post[]>([]);
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const isAuthenticated = !!user || !!auth.currentUser;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setOnboardingCompleted(null);
      setIsPro(false);
      return;
    }

    const userRef = doc(db, "users", user.uid);
    const unsubscribe = onSnapshot(userRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setOnboardingCompleted(data?.onboardingCompleted === true);
        setIsPro(data?.isPro === true);
      } else {
        setOnboardingCompleted(false);
        setIsPro(false);
      }
    }, (error) => {
      console.error("Error checking user onboarding status:", error);
      setOnboardingCompleted(true);
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!user) {
      setPosts([]);
      return;
    }

    // Single-field equality only — avoids composite index (userId + updatedAt).
    const q = query(collection(db, "posts"), where("userId", "==", user.uid));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedPosts = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Post[];
      fetchedPosts.sort((a, b) => postUpdatedMs(b) - postUpdatedMs(a));
      setPosts(fetchedPosts);
    }, (error) => {
      console.error("Error fetching posts:", error);
    });

    return () => unsubscribe();
  }, [user]);

  const handleDeletePost = async (postId: string) => {
    const confirmed = window.confirm("Delete this post permanently?");
    if (!confirmed) return;
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error("You must be logged in to delete a post.");

      const response = await fetch(`${getApiBase()}/api/user/posts/${postId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to delete post");
      }
      if (activePostId === postId) {
        setActivePostId(null);
      }
    } catch (error) {
      console.error("Error deleting post:", error);
      alert("Failed to delete post. Please try again.");
    }
  };

  const isAuthLoading = loading || (user !== null && onboardingCompleted === null);

  if (isAuthLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-background">
        <svg width="120" height="120" viewBox="0 0 120 120">
          <defs>
            <style dangerouslySetInnerHTML={{__html: `
              .orbit1{transform-origin:60px 60px;animation:orb1 10s linear infinite}
              .orbit2{transform-origin:60px 60px;animation:orb2 7s linear infinite}
              .orbit3{transform-origin:60px 60px;animation:orb3 4s linear infinite}
              .dot1{animation:dotpulse 10s linear infinite}
              .dot2{animation:dotpulse 7s linear infinite}
              .dot3{animation:dotpulse 4s linear infinite}
              .coreglow{animation:corepulse 2s ease-in-out infinite}
              @keyframes orb1{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
              @keyframes orb2{from{transform:rotate(0deg)}to{transform:rotate(-360deg)}}
              @keyframes orb3{from{transform:rotate(45deg)}to{transform:rotate(405deg)}}
              @keyframes dotpulse{0%,100%{opacity:1;r:3}50%{opacity:0.5;r:2}}
              @keyframes corepulse{0%,100%{r:14}50%{r:12}}
            `}} />
          </defs>
          <circle cx="60" cy="60" r="56" fill="none" stroke="rgba(212,82,42,0.06)" strokeWidth="1"/>
          <g className="orbit1">
            <circle cx="60" cy="60" r="46" fill="none" stroke="rgba(212,82,42,0.12)" strokeWidth="1" strokeDasharray="8 14"/>
            <circle cx="60" cy="14" r="3" fill="#D4522A" opacity="0.6" className="dot1"/>
          </g>
          <g className="orbit2">
            <circle cx="60" cy="60" r="34" fill="none" stroke="rgba(212,82,42,0.2)" strokeWidth="1.5" strokeDasharray="5 10"/>
            <circle cx="60" cy="26" r="3" fill="#D4522A" opacity="0.8" className="dot2"/>
          </g>
          <g className="orbit3">
            <circle cx="60" cy="60" r="22" fill="none" stroke="rgba(212,82,42,0.35)" strokeWidth="1" strokeDasharray="3 7"/>
            <circle cx="60" cy="38" r="2.5" fill="#D4522A" className="dot3"/>
          </g>
          <circle cx="60" cy="60" fill="#D4522A" className="coreglow"/>
          <text x="60" y="65" textAnchor="middle" fill="#F5F0E8" fontFamily="Georgia,serif" fontStyle="italic" fontSize="18">P</text>
        </svg>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <LandingPage />} />
        <Route path="/login" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <AuthPage />} />
        <Route path="/dashboard" element={isAuthenticated ? (
          onboardingCompleted === false ? (
            <OnboardingPage user={user} onComplete={() => setOnboardingCompleted(true)} />
          ) : (
            <Dashboard 
              user={user} 
              posts={posts} 
              activePostId={activePostId} 
              setActivePostId={setActivePostId}
              onDeletePost={handleDeletePost}
              isPro={isPro}
            />
          )
        ) : <Navigate to="/" replace />} />
        <Route path="/payment/success" element={<PaymentSuccess />} />
        <Route path="/billing" element={isAuthenticated ? (
          onboardingCompleted === false ? (
            <OnboardingPage user={user} onComplete={() => setOnboardingCompleted(true)} />
          ) : (
            <div className="flex h-screen w-screen overflow-hidden v2-surface">
              <Sidebar 
                posts={posts} 
                activePostId={null} 
                onSelectPost={setActivePostId} 
                onNewPost={() => setActivePostId(null)}
                onDeletePost={handleDeletePost}
                user={user}
                onNavigate={(tab) => {
                  if (tab !== 'billing') window.location.href = '/dashboard';
                }}
                activeTab={'billing'}
                isPro={isPro}
              />
              <BillingPage />
            </div>
          )
        ) : <Navigate to="/" replace />} />
        <Route path="/admin" element={<Navigate to="/" replace />} />
        <Route path="/auth/linkedin/callback" element={<LinkedInCallback />} />
      </Routes>

    </BrowserRouter>
  );
}
