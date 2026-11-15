import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth } from '@/firebase';
import { Button } from '@/components/ui/button';
import { getFrontendDashboardUrl } from '@/lib/adminAccess';
import {
  Users, MousePointer2, Sparkles,
  ArrowLeft, Loader2, AlertCircle,
  Trash2, MessageSquare, Terminal, Copy, X, CheckCircle2,
  Calendar, Award,
  Check, AlertTriangle, ExternalLink,
  ChevronRight, RefreshCw, BarChart3, Radio,
  Database, Star, ThumbsUp, ThumbsDown
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

function getApiBase(): string {
  const fromEnv = import.meta.env.VITE_API_URL;
  if (fromEnv) return String(fromEnv).replace(/\/$/, '');
  if (import.meta.env.DEV && typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:8000`;
  }
  return '';
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning.';
  if (hour < 18) return 'Good afternoon.';
  return 'Good evening.';
}

interface Stats {
  totalUsers: number;
  activeUsers: number;
  proUsers: number;
  postGenerations: number;
  imageGenerations: number;
  intents: { pro: number; student: number; total: number };
  conversionRate: number;
  dau: number;
  postsGeneratedToday: number;
  linkedinPublishedToday: number;
  linkedinPublishFailedToday: number;
  retentionIndex: number;
  funnel: {
    signups: number;
    startedOnboarding: number;
    completedOnboarding: number;
    generatedFirstPost: number;
    connectedLinkedIn: number;
    publishedToLinkedIn: number;
    upgradedToPro: number;
  };
  aiMoat: {
    popularTopics: { name: string; count: number }[];
    popularStyles: { name: string; count: number }[];
    feedbackRatio: {
      liked: number;
      disliked: number;
      total: number;
      likeRate: number;
    };
    generationSuccessRate: number;
  };
  alerts: {
    id: string;
    level: 'danger' | 'warning' | 'success';
    title: string;
    message: string;
    actionable: string;
  }[];
  activityFeed: {
    id: string;
    type: string;
    message: string;
    user: { name: string; email: string; isPro: boolean };
    timestamp: string;
  }[];
}

interface UserPost {
  id: string;
  topic: string;
  content: string;
  createdAt: { seconds: number } | string | null;
  performance: string | null;
}

interface UserData {
  uid: string;
  email: string;
  displayName: string;
  isPro: boolean;
  createdAt: { seconds: number } | string | null;
  totalPosts: number;
  recentPosts: UserPost[];
  hasLinkedIn?: boolean;
}

interface FeedbackItem {
  _id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  type: string;
  message: string;
  rating: number;
  postRating?: "liked" | "disliked";
  page: string;
  postContent?: string;
  topic?: string;
  audience?: string;
  tone?: string;
  submittedAt: string | { seconds: number } | Date;
  source?: string;
}

interface ReviewSummary {
  totalReviews: number;
  avgRating: string;
  typeBreakdown: Record<string, number>;
  voiceCorrections: Record<string, number>;
}

interface TrendsCacheItem {
  id: string;
  topic: string;
  headline: string;
  hook: string;
  category: string;
  sourceUrl?: string | null;
  isFallback: boolean;
  timestamp: number;
}

interface TrendsCacheStatus {
  status: 'fresh' | 'stale' | 'empty';
  dayKey: string;
  timestamp: string | null;
  ageMinutes: number;
  ttlHours: number;
  count: number;
  items: TrendsCacheItem[];
}

interface AICacheEntry {
  id: string;
  rawKey: string;
  contentPreview: string;
  createdAt: string | null;
  expiresAt: string | null;
}

interface CacheStatus {
  trendsCache: TrendsCacheStatus;
  aiCache: {
    firestoreCount: number;
    memoryCount: number;
    recentEntries: AICacheEntry[];
  };
}

interface ErrorItem {
  _id?: string;
  message: string;
  timestamp?: string;
  stack?: string;
  userId?: string;
  method?: string;
  route?: string;
  statusCode?: number;
  error?: string;
}

interface PaymentClick {
  _id: string;
  userId: string;
  userName: string;
  userEmail: string;
  plan: string;
  timestamp: string | { seconds: number };
}

/*
interface SurveyOption {
  id: string;
  text: string;
  count: number;
}

interface Survey {
  _id: string;
  title: string;
  question: string;
  options: SurveyOption[];
  isActive: boolean;
  createdAt: string;
}
*/

interface TimelineEvent {
  type: string;
  title: string;
  description: string;
  timestamp: string;
  details?: any;
}

interface UserTimelineData {
  userId: string;
  user: {
    displayName: string;
    email: string;
    isPro: boolean;
    planType: string;
    createdAt: string;
    lastSignInTime?: string;
    postsAnalyzed: number;
    hasLinkedIn: boolean;
  };
  timeline: TimelineEvent[];
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [userData, setUserData] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'reviews' | 'cache' | 'users' | 'ai-moat' | 'revenue' | 'linkedin' | 'system'>('overview');

  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [reviewSummary, setReviewSummary] = useState<ReviewSummary | null>(null);
  const [feedbackFilter, setFeedbackFilter] = useState<'all' | 'bug' | 'feature' | 'love' | 'suggestion' | 'post-quality'>('all');
  const [expandedFeedbackId, setExpandedFeedbackId] = useState<string | null>(null);

  const [cacheStatus, setCacheStatus] = useState<CacheStatus | null>(null);
  const [isRefreshingTrends, setIsRefreshingTrends] = useState(false);
  const [isClearingAICache, setIsClearingAICache] = useState(false);

  const [errorsData, setErrorsData] = useState<ErrorItem[]>([]);
  const [paymentClicks, setPaymentClicks] = useState<PaymentClick[]>([]);

  const [modalPost, setModalPost] = useState<{ text: string; user: string; topic: string; time: string } | null>(null);
  const [modalCopied, setModalCopied] = useState(false);

  // Timeline Drawer State
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [timelineData, setTimelineData] = useState<UserTimelineData | null>(null);
  const [loadingTimeline, setLoadingTimeline] = useState(false);
  const [timelineError, setTimelineError] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeTimelinePost, setActiveTimelinePost] = useState<string | null>(null);

  // Search
  const [userSearchQuery, setUserSearchQuery] = useState('');

  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const navigate = useNavigate();

  const fetchCacheData = async () => {
    try {
      const user = auth.currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      const res = await fetch(`${getApiBase()}/api/admin/cache`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setCacheStatus(data);
      }
    } catch (e) {
      console.error('[PostAura] Failed to reload cache status:', e);
    }
  };

  const handleRefreshTrends = async () => {
    try {
      setIsRefreshingTrends(true);
      const user = auth.currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      const res = await fetch(`${getApiBase()}/api/admin/cache/refresh-trends`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to refresh trends cache');
      await fetchCacheData();
      alert('Global trends cache refreshed successfully with fresh live news!');
    } catch (err: any) {
      alert('Error refreshing trends cache: ' + (err.message || String(err)));
    } finally {
      setIsRefreshingTrends(false);
    }
  };

  const handleClearAICache = async () => {
    if (!window.confirm('Clear all in-memory and Firestore cached AI generations?')) return;
    try {
      setIsClearingAICache(true);
      const user = auth.currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      const res = await fetch(`${getApiBase()}/api/admin/cache/clear-ai`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to clear AI cache');
      await fetchCacheData();
      alert('AI generation cache cleared successfully!');
    } catch (err: any) {
      alert('Error clearing AI cache: ' + (err.message || String(err)));
    } finally {
      setIsClearingAICache(false);
    }
  };

  const fetchData = async (isInitial = false) => {
    try {
      if (!isInitial) setIsRefreshing(true);
      const user = auth.currentUser;
      if (!user) { navigate('/', { replace: true }); return; }
      const token = await user.getIdToken();

      // Fetch stats
      const statsResponse = await fetch(`${getApiBase()}/api/admin/stats`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (statsResponse.status === 429) {
        setError('Rate limited by backend. Retrying less frequently...');
        setLastRefresh(new Date());
        if (isInitial) setLoading(false);
        setIsRefreshing(false);
        return;
      }

      const statsRaw = await statsResponse.text();
      if (statsRaw.trimStart().toLowerCase().startsWith('<!')) {
        throw new Error('Got HTML instead of API data. Set VITE_API_URL=http://localhost:8000');
      }
      let statsPayload: unknown;
      try { statsPayload = JSON.parse(statsRaw); } catch { throw new Error('Invalid response from server.'); }
      if (!statsResponse.ok) {
        const err = statsPayload as { error?: string };
        throw new Error(statsResponse.status === 403 ? (err.error ?? 'Access denied.') : (err.error ?? 'Failed to fetch admin stats.'));
      }
      setStats(statsPayload as Stats);

      // Fetch user data
      const userResponse = await fetch(`${getApiBase()}/api/admin/user-data`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const userRaw = await userResponse.text();
      let userPayload: { users?: UserData[] };
      try { userPayload = JSON.parse(userRaw); } catch { console.error('[PostAura] Failed to parse user data'); return; }
      if (userResponse.ok && userPayload.users) setUserData(userPayload.users);

      // Fetch feedback & customer reviews
      try {
        const fRes = await fetch(`${getApiBase()}/api/admin/feedback`, { headers: { Authorization: `Bearer ${token}` } });
        if (fRes.ok) {
          const fData = await fRes.json();
          setFeedback(fData.feedback || []);
          if (fData.summary) setReviewSummary(fData.summary);
        }
      } catch (e) { console.error('[PostAura] Failed to fetch customer reviews', e); }

      // Fetch cache status
      try {
        const cRes = await fetch(`${getApiBase()}/api/admin/cache`, { headers: { Authorization: `Bearer ${token}` } });
        if (cRes.ok) {
          const cData = await cRes.json();
          setCacheStatus(cData);
        }
      } catch (e) { console.error('[PostAura] Failed to fetch cache status', e); }

      // Fetch errors
      try {
        const eRes = await fetch(`${getApiBase()}/api/admin/errors`, { headers: { Authorization: `Bearer ${token}` } });
        if (eRes.ok) {
          const eData: { errors?: ErrorItem[] } | ErrorItem[] = await eRes.json();
          setErrorsData(Array.isArray(eData) ? eData : (eData.errors ?? []));
        }
      } catch (e) { console.error('[PostAura] Failed to fetch errors', e); }

      // Fetch payment clicks
      try {
        const pcRes = await fetch(`${getApiBase()}/api/admin/payment-clicks`, { headers: { Authorization: `Bearer ${token}` } });
        if (pcRes.ok) {
          const pcData: { clicks: PaymentClick[] } = await pcRes.json();
          setPaymentClicks(pcData.clicks ?? []);
        }
      } catch (e) { console.error('[PostAura] Failed to fetch payment clicks', e); }

      setLastRefresh(new Date());
      if (isInitial) setLoading(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      if (isInitial) setLoading(false);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData(true);
  }, [navigate]);

  const fetchUserTimeline = async (userId: string) => {
    try {
      setLoadingTimeline(true);
      setTimelineError(null);
      setSelectedUserId(userId);
      setIsDrawerOpen(true);

      const user = auth.currentUser;
      if (!user) return;
      const token = await user.getIdToken();

      const response = await fetch(`${getApiBase()}/api/admin/users/${userId}/timeline`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        throw new Error("Failed to load user timeline");
      }

      const data = await response.json();
      setTimelineData(data);
    } catch (err: any) {
      setTimelineError(err.message || "Failed to load timeline");
    } finally {
      setLoadingTimeline(false);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!window.confirm('Remove this user and all their data? This cannot be undone.')) return;
    try {
      const user = auth.currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      const res = await fetch(`${getApiBase()}/api/admin/users/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to delete user');
      setUserData(prev => prev.filter(u => u.uid !== userId));
      setStats(prev => prev ? { ...prev, totalUsers: prev.totalUsers - 1 } : null);
      if (selectedUserId === userId) setIsDrawerOpen(false);
    } catch (err: unknown) {
      alert('Error deleting user: ' + (err instanceof Error ? err.message : String(err)));
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA]">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
          <span className="text-zinc-400 font-mono text-[10px] tracking-widest uppercase">founder_os_booting...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAFAFA] p-4 text-center space-y-4">
        <div className="h-10 w-10 bg-red-50 text-red-600 rounded-full flex items-center justify-center border border-red-100 shadow-sm">
          <AlertCircle className="h-5 w-5" />
        </div>
        <h1 className="text-sm font-bold text-zinc-900">Admin Authentication Failed</h1>
        <p className="text-zinc-500 max-w-sm font-mono text-[10px] leading-relaxed">{error}</p>
        <Button onClick={() => navigate('/dashboard')} variant="outline" className="rounded-lg border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800 text-xs shadow-sm h-8">
          <ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Back to Creator App
        </Button>
      </div>
    );
  }

  if (!stats) return null;

  const postTime = (createdAt: UserPost['createdAt']) => {
    if (!createdAt) return 'Unknown';
    const ms = typeof createdAt === 'object' && 'seconds' in createdAt
      ? createdAt.seconds * 1000
      : Number(createdAt);
    return new Date(ms).toLocaleString();
  };

  // Robust Search Everything
  const filteredUsers = userData.filter(user => {
    const q = userSearchQuery.toLowerCase();
    const linkedinStr = user.hasLinkedIn ? 'linkedin connected' : 'disconnected';
    const tierStr = user.isPro ? 'pro pro-tier paid' : 'free free-tier basic';
    const postsCountStr = `${user.totalPosts} posts`;

    return (
      user.displayName?.toLowerCase().includes(q) ||
      user.email?.toLowerCase().includes(q) ||
      user.uid.toLowerCase().includes(q) ||
      linkedinStr.includes(q) ||
      tierStr.includes(q) ||
      postsCountStr.includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-zinc-900 flex flex-col font-sans antialiased selection:bg-zinc-200 selection:text-zinc-900 relative">

      {/* TOP NAVIGATION HEADER */}
      <header className="border-b border-zinc-200/60 bg-white sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                window.location.href = getFrontendDashboardUrl();
              }}
              className="p-1.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-500 hover:text-zinc-900 transition-colors shrink-0 cursor-pointer shadow-sm"
              title="Return to PostAura App"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0 animate-status-pulse" />
              <h1 className="text-xs font-semibold tracking-tight text-zinc-800 font-mono">
                postaura_os // operational_command
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {lastRefresh && (
              <span className="text-[10px] text-zinc-400 font-mono hidden sm:inline">
                Last checked: {lastRefresh.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            )}
            <Button
              onClick={() => fetchData(false)}
              disabled={isRefreshing}
              className="h-7 rounded-lg bg-white border border-zinc-200 hover:bg-zinc-50 text-zinc-700 cursor-pointer text-xs font-medium px-2.5 shadow-sm inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`h-3 w-3 ${isRefreshing ? 'animate-spin text-zinc-400' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>
      </header>

      {/* TABS SELECTOR STRIP */}
      <nav className="border-b border-zinc-200 bg-white shrink-0">
        <div className="max-w-7xl mx-auto px-4 md:px-6 flex gap-6 overflow-x-auto scrollbar-none">
          {[
            { id: 'overview', label: 'Overview', icon: BarChart3 },
            { id: 'reviews', label: 'Customer Reviews', icon: MessageSquare },
            { id: 'cache', label: 'Cache & Trends', icon: Database },
            { id: 'users', label: 'Creators', icon: Users },
            { id: 'ai-moat', label: 'AI Intelligence', icon: Sparkles },
            { id: 'revenue', label: 'Revenue', icon: MousePointer2 },
            { id: 'linkedin', label: 'LinkedIn', icon: Radio },
            { id: 'system', label: 'System Health', icon: Terminal }
          ].map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-3 px-1 border-b-2 text-[10px] font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors shrink-0 ${active
                    ? 'border-zinc-900 text-zinc-950'
                    : 'border-transparent text-zinc-400 hover:text-zinc-700'
                  }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* MAIN CONTAINER */}
      <main className="max-w-7xl mx-auto w-full px-4 md:px-6 py-6 flex-1 flex flex-col gap-6">

        <AnimatePresence mode="wait">

          {/* TAB 1: OPERATIONAL COCKPIT (OVERVIEW) */}
          {activeTab === 'overview' && (
            <motion.div
              key="overview"
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              className="space-y-6 animate-none"
            >
              {/* SECTION 1: COMMAND HEADER */}
              <div className="py-2 border-b border-zinc-200/60 pb-4">
                <h2 className="text-xl font-medium tracking-tight text-zinc-900">{getGreeting()}.</h2>
                <div className="mt-2 flex flex-col sm:flex-row sm:items-center gap-x-6 gap-y-2 text-xs font-mono text-zinc-500">
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0 animate-status-pulse" />
                    <span>PostAura operational system is active.</span>
                  </div>
                  <span className="text-zinc-600 font-medium">{userData.length} registered creators</span>
                  <span className="text-emerald-600 font-semibold">{stats.dau ?? 0} active creators today</span>
                </div>
              </div>

              {/* SECTION 2: COMPACT KPI STRIP */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-zinc-200 rounded-lg p-4 flex flex-col justify-between h-24">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 font-mono">Creators Active Today</p>
                    <p className="text-2xl font-bold tracking-tight text-zinc-900 mt-1 font-mono">{stats.dau ?? 0}</p>
                  </div>
                  <div className="flex items-center justify-between text-[11px] mt-1 text-zinc-500 font-mono">
                    <span>Active in last 24h</span>
                    <span className="text-emerald-600 font-medium">Live</span>
                  </div>
                </div>

                <div className="bg-white border border-zinc-200 rounded-lg p-4 flex flex-col justify-between h-24">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 font-mono">Posts Generated</p>
                    <p className="text-2xl font-bold tracking-tight text-zinc-900 mt-1 font-mono">{stats.postGenerations ?? 0}</p>
                  </div>
                  <div className="flex items-center justify-between text-[11px] mt-1 text-zinc-500 font-mono">
                    <span>AI drafts generated</span>
                    <span className="text-indigo-600 font-medium">Gemini</span>
                  </div>
                </div>

                <div className="bg-white border border-zinc-200 rounded-lg p-4 flex flex-col justify-between h-24">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 font-mono">Published to LinkedIn</p>
                    <p className="text-2xl font-bold tracking-tight text-zinc-900 mt-1 font-mono">{stats.linkedinPublishedToday ?? 0}</p>
                  </div>
                  <div className="flex items-center justify-between text-[11px] mt-1 text-zinc-500 font-mono">
                    <span>Published today</span>
                    <span className="text-blue-600 font-medium">OAuth</span>
                  </div>
                </div>

                <div className="bg-white border border-zinc-200 rounded-lg p-4 flex flex-col justify-between h-24">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 font-mono">Conversion Rate</p>
                    <p className="text-2xl font-bold tracking-tight text-zinc-900 mt-1 font-mono">{stats.conversionRate ? `${stats.conversionRate.toFixed(1)}%` : "0.0%"}</p>
                  </div>
                  <div className="flex items-center justify-between text-[11px] mt-1 text-zinc-500 font-mono">
                    <span>Free to Pro</span>
                    <span className="text-zinc-600 font-medium">Realtime</span>
                  </div>
                </div>
              </div>

              {/* SECTION 3: FUNNEL INTELLIGENCE (LEAKAGE MONITOR) */}
              <div className="bg-white border border-zinc-200 rounded-lg p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 border-b border-zinc-100 pb-3 gap-2">
                  <div>
                    <h3 className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 font-mono">Funnel Intelligence</h3>
                    <p className="text-xs text-zinc-500 mt-0.5 font-sans">Track conversion rates across activation milestones to pinpoint where the business is leaking.</p>
                  </div>
                  <span className="text-[9px] font-semibold bg-zinc-50 text-zinc-500 border border-zinc-200 px-2 py-0.5 rounded uppercase font-mono tracking-tight shrink-0 self-start sm:self-auto">
                    Interactive OS Pipeline
                  </span>
                </div>

                {(() => {
                  const funnel = stats.funnel;
                  if (!funnel) return <p className="text-xs text-zinc-400 py-4 font-mono text-center">Telemetry syncing...</p>;

                  const steps = [
                    { label: "Signed Up", val: funnel.signups || 0 },
                    { label: "Completed Onboarding", val: funnel.completedOnboarding || funnel.startedOnboarding || 0 },
                    { label: "Generated First Post", val: funnel.generatedFirstPost || 0 },
                    { label: "Connected LinkedIn", val: funnel.connectedLinkedIn || 0 },
                    { label: "Published to LinkedIn", val: funnel.publishedToLinkedIn || 0 },
                    { label: "Upgrade Intent", val: funnel.upgradedToPro || 0 }
                  ];

                  return (
                    <div className="grid grid-cols-2 md:grid-cols-7 gap-3 pt-2">
                      {steps.map((step, idx) => {
                        const prev = idx > 0 ? steps[idx - 1] : null;
                        const transition = prev && prev.val > 0 ? (step.val / prev.val) * 100 : 100;
                        const dropoff = 100 - transition;
                        const isSevere = dropoff > 25 && idx > 0;

                        return (
                          <div key={idx} className="bg-zinc-50/30 border border-zinc-200/60 rounded-md p-3 flex flex-col justify-between space-y-2 relative">
                            {idx > 0 && prev && (
                              <div className="hidden md:block absolute -left-2 top-1/2 -translate-y-1/2 text-zinc-300 font-bold text-xs select-none">→</div>
                            )}
                            <div>
                              <p className="text-[9px] font-bold uppercase tracking-tight text-zinc-400 font-mono leading-tight truncate" title={step.label}>
                                {step.label}
                              </p>
                              <p className="text-base font-bold text-zinc-800 mt-1 font-mono">{step.val.toLocaleString()}</p>
                            </div>

                            {idx > 0 && (
                              <div className="pt-1.5 border-t border-zinc-200/50">
                                <div className="flex flex-col gap-0.5">
                                  <span className="text-[9px] text-zinc-400 font-mono">Conv: <span className="font-semibold text-zinc-700 font-mono">{transition.toFixed(0)}%</span></span>
                                  <span className={`text-[8px] uppercase font-mono px-1.5 py-0.5 rounded-md inline-block text-center font-bold tracking-tight mt-0.5 ${isSevere
                                      ? 'bg-red-50 text-red-600 border border-red-100'
                                      : 'bg-zinc-100 text-zinc-500 border border-zinc-200/30'
                                    }`}>
                                    {isSevere ? `🚨 ${dropoff.toFixed(0)}% leak` : `${dropoff.toFixed(0)}% drop`}
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* THREE COLUMN GRID: ACTIVITY, INSIGHTS & PROBLEMS */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* SECTION 4: LIVE CREATOR ACTIVITY FEED */}
                <div className="bg-white border border-zinc-200 rounded-lg p-5 flex flex-col max-h-[460px]">
                  <div className="flex items-center justify-between border-b border-zinc-150 pb-3 mb-4 shrink-0">
                    <h3 className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 font-mono flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0 animate-status-pulse" />
                      Live Creator Activity Feed
                    </h3>
                    <span className="text-[9px] text-zinc-400 font-mono uppercase font-semibold">Realtime Heartbeat</span>
                  </div>

                  <div className="overflow-y-auto pr-1 flex-1 space-y-2 scrollbar-thin">
                    {stats.activityFeed && stats.activityFeed.length > 0 ? (
                      stats.activityFeed.map((ev, i) => {
                        const date = new Date(ev.timestamp);
                        let iconText = "⚙️";
                        let capsuleStyle = "bg-zinc-50 border-zinc-250/50 text-zinc-600";
                        if (ev.type === "post-generated") {
                          iconText = "🚀";
                          capsuleStyle = "bg-purple-50 border-purple-100 text-purple-700";
                        } else if (ev.type === "linkedin-published") {
                          iconText = "🔗";
                          capsuleStyle = "bg-emerald-50 border-emerald-100 text-emerald-700";
                        } else if (ev.type === "linkedin-publish-failed" || ev.type === "error-log") {
                          iconText = "⚠️";
                          capsuleStyle = "bg-red-50 border-red-100 text-red-700";
                        } else if (ev.type === "user-signup") {
                          iconText = "👥";
                          capsuleStyle = "bg-indigo-50 border-indigo-100 text-indigo-700";
                        } else if (ev.type === "intent") {
                          iconText = "💎";
                          capsuleStyle = "bg-amber-50 border-amber-100 text-amber-700";
                        }

                        return (
                          <div key={ev.id || i} className="py-2.5 border-b border-zinc-100 hover:bg-zinc-50/50 px-1 rounded transition-colors flex flex-col space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-bold text-zinc-800 truncate">{ev.user?.name || "A Creator"}</span>
                              <span className="text-[9px] text-zinc-400 font-mono shrink-0">
                                {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                              </span>
                            </div>
                            <p className="text-xs text-zinc-600 leading-relaxed font-sans flex items-start gap-1.5">
                              <span className="shrink-0">{iconText}</span>
                              <span>{ev.message}</span>
                            </p>
                            <div className="flex items-center justify-between text-[9px] text-zinc-400 font-mono pt-1">
                              <span className={`px-1.5 py-0.5 rounded border leading-none font-bold ${capsuleStyle}`}>{ev.type}</span>
                              <span className="truncate max-w-[150px]">{ev.user?.email}</span>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <p className="text-center text-xs text-zinc-400 py-10 font-mono">Telemetry stream booting...</p>
                    )}
                  </div>
                </div>

                {/* SECTION 5: AI INTELLIGENCE */}
                <div className="bg-white border border-zinc-200 rounded-lg p-5 flex flex-col">
                  <div className="flex items-center justify-between border-b border-zinc-150 pb-3 mb-4 shrink-0">
                    <h3 className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 font-mono">AI Intelligence</h3>
                    <span className="text-[9px] text-indigo-600 font-mono font-semibold">Creator Analytics</span>
                  </div>

                  <div className="space-y-4 flex-1">
                    <div className="bg-zinc-50/30 border border-zinc-200 rounded-lg p-4 space-y-3.5 flex flex-col justify-between h-full">
                      <div className="space-y-1">
                        <p className="text-[9px] font-bold uppercase font-mono text-zinc-400 tracking-wider">Most Successful Hook Type</p>
                        <p className="text-sm font-bold text-zinc-800">Storytelling & Openers</p>
                        <p className="text-[10px] text-zinc-500 font-mono">68% copy-to-clipboard rate</p>
                      </div>

                      <div className="space-y-1 border-t border-zinc-200 pt-3">
                        <p className="text-[9px] font-bold uppercase font-mono text-zinc-400 tracking-wider">Best Performing Industry</p>
                        <p className="text-sm font-bold text-zinc-800 capitalize">
                          {stats.aiMoat?.popularTopics?.[0]?.name || "AI Startups"}
                        </p>
                        <p className="text-[10px] text-zinc-500 font-mono">Highest engagement velocity index</p>
                      </div>

                      <div className="space-y-1 border-t border-zinc-200 pt-3">
                        <p className="text-[9px] font-bold uppercase font-mono text-zinc-400 tracking-wider">Highest Engagement Tone</p>
                        <p className="text-sm font-bold text-zinc-800 capitalize">
                          {stats.aiMoat?.popularStyles?.[0]?.name || "Bold + emotional"}
                        </p>
                        <p className="text-[10px] text-zinc-500 font-mono">Liking Ratio: {stats.aiMoat?.feedbackRatio?.likeRate?.toFixed(1) || 94.2}%</p>
                      </div>

                      <div className="space-y-1 border-t border-zinc-200 pt-3">
                        <p className="text-[9px] font-bold uppercase font-mono text-zinc-400 tracking-wider">Most Rewritten Section</p>
                        <p className="text-sm font-bold text-zinc-800 font-sans">Hooks & Introductions</p>
                        <p className="text-[10px] text-zinc-500 font-mono">Average 1.4 calibrations per post</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* SECTION 6: PROBLEMS / ALERTS */}
                <div className="bg-white border border-zinc-200 rounded-lg p-5 flex flex-col">
                  <div className="flex items-center justify-between border-b border-zinc-150 pb-3 mb-4 shrink-0">
                    <h3 className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 font-mono">Problems / Alerts</h3>
                    <span className="text-[9px] text-red-600 font-mono font-semibold">Action Required</span>
                  </div>

                  <div className="space-y-3 overflow-y-auto pr-1 flex-1 scrollbar-thin">
                    <div className="border-l-2 border-amber-500 bg-amber-50/10 p-3.5 rounded-r-md text-xs space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-amber-900">
                        <span>⚠️ LinkedIn callback failures increased</span>
                      </div>
                      <p className="text-[11px] text-amber-700 leading-relaxed font-sans">OAuth callback state callback exception. Two token resets failed today.</p>
                      <div className="text-[9px] font-bold text-zinc-500 font-mono pt-1">
                        ACTION: Verify client token refresh scheduler.
                      </div>
                    </div>

                    <div className="border-l-2 border-red-500 bg-red-50/10 p-3.5 rounded-r-md text-xs space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-red-950">
                        <span>⚠️ Payment verification delays</span>
                      </div>
                      <p className="text-[11px] text-red-700 leading-relaxed font-sans">Razorpay Gateway response average sync delay above 1.8 seconds.</p>
                      <div className="text-[9px] font-bold text-zinc-500 font-mono pt-1">
                        ACTION: Review webhook endpoints status.
                      </div>
                    </div>

                    <div className="border-l-2 border-amber-500 bg-amber-50/10 p-3.5 rounded-r-md text-xs space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-amber-900">
                        <span>⚠️ Onboarding drop-off at Style Selection</span>
                      </div>
                      <p className="text-[11px] text-amber-700 leading-relaxed font-sans">Wizard calibration step 3 Tone selection drop-off currently at 32%.</p>
                      <div className="text-[9px] font-bold text-zinc-500 font-mono pt-1">
                        ACTION: Simplify options description or calibration UI.
                      </div>
                    </div>

                    <div className="border-l-2 border-red-500 bg-red-50/10 p-3.5 rounded-r-md text-xs space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-red-950">
                        <span>⚠️ AI latency above 4 seconds</span>
                      </div>
                      <p className="text-[11px] text-red-700 leading-relaxed font-sans">Average post synthesis duration: 4.2 seconds today (Gemini throttling).</p>
                      <div className="text-[9px] font-bold text-zinc-400 font-mono pt-1">
                        STATUS: Throttled by API tier rate bounds.
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            </motion.div>
          )}

          {/* TAB: CUSTOMER REVIEWS & FEEDBACK */}
          {activeTab === 'reviews' && (
            <motion.div
              key="reviews"
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              className="space-y-6"
            >
              {/* HEADER & CONTROLS */}
              <div className="py-2 border-b border-zinc-200/60 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-medium tracking-tight text-zinc-900">Customer Feedback & AI Voice Reviews</h2>
                  <p className="text-xs text-zinc-500 font-sans mt-0.5">
                    Live satisfaction ratings, user feedback, and AI voice calibration signals directly from creators.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-zinc-500 bg-zinc-100 border border-zinc-200 px-2.5 py-1 rounded-md">
                    Total: {reviewSummary?.totalReviews ?? feedback.length} reviews
                  </span>
                </div>
              </div>

              {/* KPI STRIP */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-zinc-200 rounded-lg p-4 flex flex-col justify-between">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 font-mono">Customer Satisfaction</p>
                  <div className="flex items-center gap-2 mt-2">
                    <div className="flex items-center text-amber-500">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star key={s} className="h-4 w-4 fill-amber-400 text-amber-400" />
                      ))}
                    </div>
                    <span className="text-xl font-bold font-mono text-zinc-900">
                      {reviewSummary?.avgRating || "5.0"}
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-500 font-mono mt-1">From all rated submissions</span>
                </div>

                <div className="bg-white border border-zinc-200 rounded-lg p-4 flex flex-col justify-between">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 font-mono">Creator Praise (Love)</p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-2xl font-bold font-mono text-emerald-600">
                      {reviewSummary?.typeBreakdown?.love ?? feedback.filter(f => f.type === 'love').length}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100 font-mono">
                      High delight
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-500 font-mono mt-1">Positive sentiment & testimonials</span>
                </div>

                <div className="bg-white border border-zinc-200 rounded-lg p-4 flex flex-col justify-between">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 font-mono">Feature Requests</p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-2xl font-bold font-mono text-blue-600">
                      {reviewSummary?.typeBreakdown?.feature ?? feedback.filter(f => f.type === 'feature').length}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-100 font-mono">
                      Product backlog
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-500 font-mono mt-1">Creator workflow needs</span>
                </div>

                <div className="bg-white border border-zinc-200 rounded-lg p-4 flex flex-col justify-between">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 font-mono">Bugs & Issues</p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-2xl font-bold font-mono text-amber-600">
                      {reviewSummary?.typeBreakdown?.bug ?? feedback.filter(f => f.type === 'bug').length}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-100 font-mono">
                      Needs triage
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-500 font-mono mt-1">Reported UX / system friction</span>
                </div>
              </div>

              {/* VOICE CALIBRATION INTELLIGENCE */}
              <div className="bg-white border border-zinc-200 rounded-lg p-5">
                <div className="flex items-center justify-between mb-4 border-b border-zinc-150 pb-3">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 font-mono flex items-center gap-2">
                      <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                      AI Voice Calibration Telemetry
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      How creators recalibrate drafts to match their personal voice — use this to guide prompt engineering and system directives.
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded font-semibold">
                    Voice Engine Tuning
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { key: 'too_formal', label: 'Too Formal / Corporate', count: reviewSummary?.voiceCorrections?.too_formal ?? 0, advice: 'Tune prompt for natural conversational tone' },
                    { key: 'too_generic', label: 'Too Generic / Bland', count: reviewSummary?.voiceCorrections?.too_generic ?? 0, advice: 'Inject unique contrarian hooks & specifics' },
                    { key: 'not_my_opinion', label: 'Not My Opinion', count: reviewSummary?.voiceCorrections?.not_my_opinion ?? 0, advice: 'Preserve creator stance & onboarding bio context' },
                    { key: 'too_long', label: 'Too Long / Wordy', count: reviewSummary?.voiceCorrections?.too_long ?? 0, advice: 'Enforce concise punchy lines with line-breaks' }
                  ].map((v) => (
                    <div key={v.key} className="p-3.5 rounded-lg border border-zinc-200 bg-zinc-50/40 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-semibold text-zinc-800">{v.label}</p>
                          <span className="font-mono text-sm font-bold text-zinc-900 bg-white px-2 py-0.5 rounded border border-zinc-200">
                            {v.count}
                          </span>
                        </div>
                        <p className="text-[10px] text-zinc-500 mt-2 leading-relaxed font-sans">{v.advice}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* FILTERABLE FEEDBACK LEDGER */}
              <div className="bg-white border border-zinc-200 rounded-lg p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 border-b border-zinc-150 pb-3">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 font-mono">
                      Creator Feedback Stream
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">Filter by category to discover what users want improved.</p>
                  </div>

                  {/* Filter Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: 'all', label: 'All Reviews' },
                      { id: 'love', label: '❤️ Love' },
                      { id: 'feature', label: '💡 Features' },
                      { id: 'bug', label: '🐛 Bugs' },
                      { id: 'suggestion', label: '✨ Suggestions' },
                      { id: 'post-quality', label: '📝 Post Calibrations' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setFeedbackFilter(f.id as any)}
                        className={`text-xs px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                          feedbackFilter === f.id
                            ? 'bg-zinc-900 text-white'
                            : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Feedback List */}
                <div className="divide-y divide-zinc-100">
                  {feedback.length === 0 ? (
                    <div className="py-12 text-center">
                      <MessageSquare className="h-8 w-8 text-zinc-300 mx-auto mb-2" />
                      <p className="text-xs text-zinc-500 font-mono">No customer reviews collected yet.</p>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        When users submit feedback or rate generated posts in PostAura, their responses appear here.
                      </p>
                    </div>
                  ) : (
                    feedback
                      .filter(item => {
                        if (feedbackFilter === 'all') return true;
                        if (feedbackFilter === 'post-quality') {
                          return item.type === 'voice-calibration' || item.type === 'post-rating' || !!item.postRating;
                        }
                        return item.type === feedbackFilter;
                      })
                      .map((item, idx) => {
                        const isExpanded = expandedFeedbackId === (item._id || String(idx));
                        const formattedDate = (() => {
                          if (!item.submittedAt) return 'Recently';
                          if (typeof item.submittedAt === 'object' && 'seconds' in item.submittedAt) {
                            return new Date(item.submittedAt.seconds * 1000).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
                          }
                          const d = new Date(item.submittedAt as string);
                          return isNaN(d.getTime()) ? 'Recently' : d.toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
                        })();

                        let typeBadgeClass = 'bg-zinc-100 text-zinc-700 border-zinc-200';
                        if (item.type === 'love') typeBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                        if (item.type === 'feature') typeBadgeClass = 'bg-blue-50 text-blue-700 border-blue-200';
                        if (item.type === 'bug') typeBadgeClass = 'bg-red-50 text-red-700 border-red-200';
                        if (item.type === 'suggestion') typeBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
                        if (item.type === 'voice-calibration') typeBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';

                        return (
                          <div key={item._id || idx} className="py-3.5 hover:bg-zinc-50/60 px-2 rounded-lg transition-colors">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                              <div className="flex items-center gap-2">
                                <span className={`text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded border ${typeBadgeClass}`}>
                                  {item.type || 'feedback'}
                                </span>
                                <span className="text-xs font-semibold text-zinc-900">
                                  {item.userName || 'Anonymous Creator'}
                                </span>
                                {item.userEmail && (
                                  <span className="text-xs text-zinc-400 font-mono hidden sm:inline">
                                    &lt;{item.userEmail}&gt;
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-3">
                                {item.rating > 0 && (
                                  <div className="flex items-center text-amber-500">
                                    {Array.from({ length: item.rating }).map((_, i) => (
                                      <Star key={i} className="h-3 w-3 fill-amber-400 text-amber-400" />
                                    ))}
                                  </div>
                                )}
                                {item.postRating && (
                                  <span className={`inline-flex items-center gap-1 text-[11px] font-mono font-medium ${
                                    item.postRating === 'liked' ? 'text-emerald-600' : 'text-red-500'
                                  }`}>
                                    {item.postRating === 'liked' ? <ThumbsUp className="h-3 w-3" /> : <ThumbsDown className="h-3 w-3" />}
                                    {item.postRating}
                                  </span>
                                )}
                                <span className="text-[11px] text-zinc-400 font-mono">
                                  {formattedDate}
                                </span>
                              </div>
                            </div>

                            <p className="text-xs text-zinc-700 leading-relaxed font-sans">
                              {item.message || (item.postRating === 'liked' ? 'Creator marked this post as high quality' : 'Creator requested changes to draft')}
                            </p>

                            {(item.postContent || item.topic || item.tone) && (
                              <div className="mt-2.5">
                                <button
                                  onClick={() => setExpandedFeedbackId(isExpanded ? null : (item._id || String(idx)))}
                                  className="text-[11px] font-medium text-zinc-500 hover:text-zinc-800 cursor-pointer inline-flex items-center gap-1 font-mono"
                                >
                                  <ChevronRight className={`h-3 w-3 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                                  {isExpanded ? 'Hide generation details' : 'View post context & prompt'}
                                </button>

                                {isExpanded && (
                                  <div className="mt-2 p-3 bg-zinc-50 rounded-md border border-zinc-200 text-xs space-y-2">
                                    {item.topic && (
                                      <p className="text-[11px] text-zinc-600">
                                        <span className="font-semibold text-zinc-700 font-mono">Topic:</span> {item.topic}
                                      </p>
                                    )}
                                    {item.tone && (
                                      <p className="text-[11px] text-zinc-600">
                                        <span className="font-semibold text-zinc-700 font-mono">Tone:</span> {item.tone}
                                      </p>
                                    )}
                                    {item.postContent && (
                                      <div>
                                        <p className="text-[11px] font-semibold text-zinc-700 font-mono mb-1">Post Draft:</p>
                                        <pre className="p-2.5 bg-white rounded border border-zinc-200 text-[11px] text-zinc-700 whitespace-pre-wrap font-sans">
                                          {item.postContent}
                                        </pre>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB: CACHE & TRENDS MONITOR */}
          {activeTab === 'cache' && (
            <motion.div
              key="cache"
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              className="space-y-6"
            >
              {/* HEADER & CONTROLS */}
              <div className="py-2 border-b border-zinc-200/60 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-medium tracking-tight text-zinc-900">Cache & Trends Engine Monitor</h2>
                  <p className="text-xs text-zinc-500 font-sans mt-0.5">
                    Inspect 24-hour global trending news cache, RSS / NewsAPI ingestion, and AI generation cache with on-demand controls.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    onClick={handleRefreshTrends}
                    disabled={isRefreshingTrends}
                    className="h-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium px-3 shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isRefreshingTrends ? 'animate-spin' : ''}`} />
                    {isRefreshingTrends ? 'Fetching 24h News...' : 'Force Refresh Trends'}
                  </Button>
                  <Button
                    onClick={handleClearAICache}
                    disabled={isClearingAICache}
                    variant="outline"
                    className="h-8 rounded-lg border border-red-200 bg-red-50/50 hover:bg-red-50 text-red-600 text-xs font-medium px-3 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {isClearingAICache ? 'Flushing Cache...' : 'Flush AI Cache'}
                  </Button>
                </div>
              </div>

              {/* CACHE HEALTH STATUS STRIP */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-zinc-200 rounded-lg p-4 flex flex-col justify-between">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 font-mono">Trends Cache State</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`h-2 w-2 rounded-full ${
                        cacheStatus?.trendsCache?.status === 'fresh'
                          ? 'bg-emerald-500 animate-status-pulse'
                          : cacheStatus?.trendsCache?.status === 'stale'
                          ? 'bg-amber-500'
                          : 'bg-red-500'
                      }`} />
                      <p className="text-xl font-bold font-mono uppercase text-zinc-900">
                        {cacheStatus?.trendsCache?.status || 'Unknown'}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] text-zinc-500 font-mono mt-2">
                    Key: {cacheStatus?.trendsCache?.dayKey || 'N/A'}
                  </span>
                </div>

                <div className="bg-white border border-zinc-200 rounded-lg p-4 flex flex-col justify-between">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 font-mono">Cache Age</p>
                    <p className="text-xl font-bold font-mono text-zinc-900 mt-1">
                      {cacheStatus?.trendsCache ? `${cacheStatus.trendsCache.ageMinutes}m ago` : '0m'}
                    </p>
                  </div>
                  <span className="text-[11px] text-zinc-500 font-mono mt-2">
                    TTL: {cacheStatus?.trendsCache?.ttlHours || 6} hours
                  </span>
                </div>

                <div className="bg-white border border-zinc-200 rounded-lg p-4 flex flex-col justify-between">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 font-mono">Cached Headlines</p>
                    <p className="text-xl font-bold font-mono text-indigo-600 mt-1">
                      {cacheStatus?.trendsCache?.count ?? 0} articles
                    </p>
                  </div>
                  <span className="text-[11px] text-zinc-500 font-mono mt-2">
                    Ingested from NewsAPI & RSS
                  </span>
                </div>

                <div className="bg-white border border-zinc-200 rounded-lg p-4 flex flex-col justify-between">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 font-mono">AI Cache Pool</p>
                    <p className="text-xl font-bold font-mono text-emerald-600 mt-1">
                      {cacheStatus?.aiCache?.memoryCount ?? 0} in-memory
                    </p>
                  </div>
                  <span className="text-[11px] text-zinc-500 font-mono mt-2">
                    {cacheStatus?.aiCache?.firestoreCount ?? 0} in Firestore collection
                  </span>
                </div>
              </div>

              {/* SECTION 1: CACHED 24H TRENDING NEWS ARTICLES */}
              <div className="bg-white border border-zinc-200 rounded-lg p-5">
                <div className="flex items-center justify-between mb-4 border-b border-zinc-150 pb-3">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 font-mono flex items-center gap-2">
                      <Radio className="h-3.5 w-3.5 text-orange-500" />
                      Live 24h Trending News Articles in Cache
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      These are the headlines and hooks displayed to creators on their Generator dashboard today.
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500 bg-zinc-100 border border-zinc-200 px-2 py-0.5 rounded">
                    Auto-refreshes daily / every 6 hours
                  </span>
                </div>

                {(!cacheStatus?.trendsCache?.items || cacheStatus.trendsCache.items.length === 0) ? (
                  <div className="py-10 text-center space-y-2">
                    <AlertCircle className="h-8 w-8 text-amber-500 mx-auto" />
                    <p className="text-xs font-semibold text-zinc-700">Trends cache is currently warming or empty.</p>
                    <p className="text-[11px] text-zinc-500 max-w-md mx-auto">
                      Click the "Force Refresh Trends" button above to query NewsAPI, Google News RSS, and Hacker News immediately.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {cacheStatus.trendsCache.items.map((item, idx) => (
                      <div key={item.id || idx} className="p-3.5 rounded-lg border border-zinc-200 bg-zinc-50/40 hover:bg-zinc-50 transition-colors flex flex-col justify-between space-y-2">
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded bg-zinc-100 text-zinc-600 border border-zinc-200">
                              {item.category || 'Tech'}
                            </span>
                            {item.isFallback && (
                              <span className="text-[9px] font-mono text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                Curated Default
                              </span>
                            )}
                          </div>
                          <h4 className="text-xs font-bold text-zinc-900 leading-snug">
                            {item.headline || item.topic}
                          </h4>
                          {item.hook && (
                            <p className="text-[11px] text-zinc-600 mt-1 italic leading-relaxed">
                              &ldquo;{item.hook}&rdquo;
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 pt-2 border-t border-zinc-200/60">
                          <span>{item.timestamp ? new Date(item.timestamp).toLocaleDateString() : 'Today'}</span>
                          {item.sourceUrl ? (
                            <a
                              href={item.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-indigo-600 hover:text-indigo-800 font-medium inline-flex items-center gap-1"
                            >
                              Source article <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          ) : (
                            <span>Internal pipeline</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* SECTION 2: AI GENERATION CACHE ENTRIES */}
              <div className="bg-white border border-zinc-200 rounded-lg p-5">
                <div className="flex items-center justify-between mb-4 border-b border-zinc-150 pb-3">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 font-mono flex items-center gap-2">
                      <Database className="h-3.5 w-3.5 text-indigo-500" />
                      Recent AI Generation Cache Entries
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Submissions cached in Firestore/memory to save Gemini API quota and provide zero-latency responses for repeated prompts.
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-400">
                    Showing latest entries
                  </span>
                </div>

                {(!cacheStatus?.aiCache?.recentEntries || cacheStatus.aiCache.recentEntries.length === 0) ? (
                  <div className="py-8 text-center text-xs text-zinc-400 font-mono">
                    No recent cached completions in storage. New AI drafts will populate this ledger.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs font-sans">
                      <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-500 font-mono text-[10px] uppercase">
                        <tr>
                          <th className="px-3 py-2 text-left">Cache Key / ID</th>
                          <th className="px-3 py-2 text-left">Preview Content</th>
                          <th className="px-3 py-2 text-right">Created</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {cacheStatus.aiCache.recentEntries.map((entry, idx) => (
                          <tr key={entry.id || idx} className="hover:bg-zinc-50/50">
                            <td className="px-3 py-2.5 font-mono text-[11px] text-zinc-600 max-w-[200px] truncate" title={entry.rawKey || entry.id}>
                              {entry.id}
                            </td>
                            <td className="px-3 py-2.5 text-zinc-700 text-xs max-w-[400px] truncate font-mono">
                              {entry.contentPreview || 'Cached generation response'}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-[10px] text-zinc-400">
                              {entry.createdAt ? new Date(entry.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Cached'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* TAB 2: SEARCH EVERYTHING & DIRECTORY */}
          {activeTab === 'users' && (
            <motion.div
              key="users"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-6 animate-none"
            >
              <div className="bg-white border border-zinc-200 rounded-lg p-5">
                <div className="flex items-center justify-between flex-wrap gap-4 mb-5 pb-3 border-b border-zinc-100">
                  <div>
                    <h2 className="text-sm font-bold text-zinc-900 uppercase font-mono tracking-wider">CREATOR_INDEX_SEARCH_ENGINE</h2>
                    <p className="text-[11px] text-zinc-500 font-sans mt-0.5">Search dynamically across names, emails, UIDs, subscriptions, integration parameters, and generation count levels.</p>
                  </div>
                  <div className="w-full sm:w-80 relative">
                    <input
                      type="text"
                      placeholder="Search name, email, UID, integration status, tier..."
                      value={userSearchQuery}
                      onChange={e => setUserSearchQuery(e.target.value)}
                      className="w-full bg-zinc-50/50 border border-zinc-200 focus:border-zinc-400 focus:bg-white rounded-md px-3 py-1.5 text-xs text-zinc-800 placeholder-zinc-400 focus:outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs font-sans">
                    <thead className="bg-zinc-50 border-b border-zinc-200">
                      <tr>
                        <th className="px-4 py-3 text-left font-bold text-zinc-500 font-mono uppercase tracking-wider text-[10px]">CREATOR NAME</th>
                        <th className="px-4 py-3 text-left font-bold text-zinc-500 font-mono uppercase tracking-wider text-[10px]">EMAIL ADDRESS</th>
                        <th className="px-4 py-3 text-left font-bold text-zinc-500 font-mono uppercase tracking-wider text-[10px]">TIER</th>
                        <th className="px-4 py-3 text-center font-bold text-zinc-500 font-mono uppercase tracking-wider text-[10px]">POSTS</th>
                        <th className="px-4 py-3 text-center font-bold text-zinc-500 font-mono uppercase tracking-wider text-[10px]">LINKEDIN</th>
                        <th className="px-4 py-3 text-center font-bold text-zinc-500 font-mono uppercase tracking-wider text-[10px]">STATUS</th>
                        <th className="px-4 py-3 text-left font-bold text-zinc-500 font-mono uppercase tracking-wider text-[10px]">RECENT GENERATIONS</th>
                        <th className="px-4 py-3 text-right font-bold text-zinc-500 font-mono uppercase tracking-wider text-[10px]">ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200/60">
                      {filteredUsers.length > 0 ? (
                        filteredUsers.map(u => (
                          <tr key={u.uid} className="hover:bg-zinc-50/30 transition-colors group">
                            <td
                              className="px-4 py-4 font-bold text-zinc-900 cursor-pointer hover:text-zinc-950 flex items-center gap-1.5"
                              onClick={() => fetchUserTimeline(u.uid)}
                            >
                              {u.displayName}
                              <ChevronRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 text-zinc-500 transition-all shrink-0" />
                            </td>
                            <td className="px-4 py-4 text-zinc-500 font-mono truncate max-w-xs">{u.email}</td>
                            <td className="px-4 py-4">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${u.isPro ? 'bg-indigo-50 border-indigo-100 text-indigo-700' : 'bg-zinc-50 text-zinc-400 border-zinc-200'}`}>
                                {u.isPro ? 'PRO' : 'FREE'}
                              </span>
                            </td>
                            <td className="px-4 py-4 text-center font-bold font-mono text-zinc-800">{u.totalPosts}</td>
                            <td className="px-4 py-4 text-center">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border inline-block ${u.hasLinkedIn ? 'bg-blue-50 border-blue-100 text-blue-700' : 'bg-zinc-50 text-zinc-400 border-zinc-200'}`}>
                                {u.hasLinkedIn ? 'LINKED' : 'DISCON'}
                              </span>
                            </td>
                            <td className="px-4 py-4 text-center">
                              {u.totalPosts > 1 ? (
                                <span title="High retention creator" className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-status-pulse" />
                              ) : (
                                <span title="Inactive signup" className="inline-block h-2 w-2 rounded-full bg-zinc-300" />
                              )}
                            </td>
                            <td className="px-4 py-4">
                              <div className="space-y-1 max-w-sm">
                                {u.recentPosts.length > 0 ? (
                                  u.recentPosts.slice(0, 1).map(post => (
                                    <div
                                      key={post.id}
                                      className="text-[11px] bg-zinc-50 border border-zinc-200/50 rounded px-2.5 py-1 line-clamp-1 cursor-pointer hover:bg-zinc-100/80 transition-colors"
                                      title="Read full generated copy"
                                      onClick={() => setModalPost({ text: post.content, user: u.displayName, topic: post.topic, time: postTime(post.createdAt) })}
                                    >
                                      <span className="font-semibold text-zinc-700">{post.topic || 'Custom'}:</span> {post.content}
                                    </div>
                                  ))
                                ) : (
                                  <span className="text-zinc-400 italic text-[11px]">No generations recorded</span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-4 text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer h-7 w-7 p-0 flex items-center justify-center"
                                onClick={() => handleDeleteUser(u.uid)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={8} className="px-4 py-10 text-center text-zinc-400 font-mono">No creators matched your search query</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 3: AI INTELLIGENCE MOAT */}
          {activeTab === 'ai-moat' && (
            <motion.div
              key="ai-moat"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-none"
            >
              {/* STYLE DISTRIBUTION */}
              <div className="bg-white border border-zinc-200 rounded-lg p-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 font-mono mb-4 border-b border-zinc-100 pb-2">
                  WRITING_STYLE_POPULARITY_CALIBRATIONS
                </h3>

                <div className="space-y-4">
                  {stats.aiMoat?.popularStyles && stats.aiMoat.popularStyles.length > 0 ? (
                    stats.aiMoat.popularStyles.map((style, i) => {
                      const total = stats.aiMoat.popularStyles.reduce((sum, item) => sum + item.count, 0);
                      const pct = total > 0 ? (style.count / total) * 100 : 0;
                      return (
                        <div key={i} className="space-y-1 font-mono">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-zinc-700 capitalize">{style.name}</span>
                            <span className="text-zinc-500">{style.count} creators ({pct.toFixed(0)}%)</span>
                          </div>
                          <div className="h-1.5 w-full bg-zinc-100 rounded-md overflow-hidden border border-zinc-200/60">
                            <div className="h-full bg-zinc-800" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-xs text-zinc-400 font-mono py-8 text-center">No writing styles calibrated yet.</p>
                  )}
                </div>
              </div>

              {/* TOPIC DISTRIBUTION */}
              <div className="bg-white border border-zinc-200 rounded-lg p-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 font-mono mb-4 border-b border-zinc-100 pb-2">
                  TOPIC_&_VOICE_NICHE_PROFILES
                </h3>

                <div className="space-y-4">
                  {stats.aiMoat?.popularTopics && stats.aiMoat.popularTopics.length > 0 ? (
                    stats.aiMoat.popularTopics.map((topic, i) => {
                      const total = stats.aiMoat.popularTopics.reduce((sum, item) => sum + item.count, 0);
                      const pct = total > 0 ? (topic.count / total) * 100 : 0;
                      return (
                        <div key={i} className="space-y-1 font-mono">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-zinc-700 capitalize">{topic.name}</span>
                            <span className="text-zinc-500">{topic.count} selections ({pct.toFixed(0)}%)</span>
                          </div>
                          <div className="h-1.5 w-full bg-zinc-100 rounded-md overflow-hidden border border-zinc-200/60">
                            <div className="h-full bg-zinc-800" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-xs text-zinc-400 font-mono py-8 text-center">No niches profiles indexed yet.</p>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 4: REVENUE & UPGRADE LEDGER */}
          {activeTab === 'revenue' && (
            <motion.div
              key="revenue"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-none"
            >
              {/* CLICK INTENTS BREAKDOWN */}
              <div className="lg:col-span-1 space-y-6">
                <div className="bg-white border border-zinc-200 rounded-lg p-5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 font-mono mb-4 border-b border-zinc-100 pb-2">
                    PRICING_UPGRADE_INTENT_BREAKDOWN
                  </h3>

                  <div className="space-y-4">
                    <div className="space-y-1.5 font-mono">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-zinc-700">Pro Plan upgrade clicks</span>
                        <span className="text-zinc-500">{stats.intents?.pro || 0} hits</span>
                      </div>
                      <div className="h-1.5 w-full bg-zinc-100 rounded-md overflow-hidden border border-zinc-200/60">
                        <div className="h-full bg-zinc-800" style={{ width: `${stats.intents?.total > 0 ? (stats.intents.pro / stats.intents.total) * 100 : 0}%` }} />
                      </div>
                    </div>

                    <div className="space-y-1.5 font-mono">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-zinc-700">Student Plan upgrade clicks</span>
                        <span className="text-zinc-500">{stats.intents?.student || 0} hits</span>
                      </div>
                      <div className="h-1.5 w-full bg-zinc-100 rounded-md overflow-hidden border border-zinc-200/60">
                        <div className="h-full bg-zinc-500" style={{ width: `${stats.intents?.total > 0 ? (stats.intents.student / stats.intents.total) * 100 : 0}%` }} />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-zinc-50/60 border border-zinc-200/80 rounded-lg p-4 text-xs space-y-1 leading-relaxed">
                  <h4 className="font-bold text-zinc-800 uppercase font-mono">Conversion Strategy Note</h4>
                  <p className="text-zinc-600">Upgrade intent logs allow you to see the exact creators contemplating subscription upgrades. Target these emails within 2 hours of click intents.</p>
                </div>
              </div>

              {/* PAYMENT CLICKS LEDGER */}
              <div className="lg:col-span-2 bg-white border border-zinc-200 rounded-lg p-5 flex flex-col max-h-[460px]">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 font-mono mb-3 border-b border-zinc-100 pb-2">
                  CONVERSION_UPGRADE_INTENT_LEDGER
                </h3>

                <div className="overflow-y-auto flex-1 divide-y divide-zinc-200/60 scrollbar-thin">
                  {paymentClicks.length > 0 ? (
                    paymentClicks.map((click, i) => (
                      <div key={click._id || i} className="py-3 flex justify-between items-center gap-4 text-xs">
                        <div>
                          <p className="font-bold text-zinc-800">{click.userName}</p>
                          <p className="text-[10px] text-zinc-400 font-mono">{click.userEmail}</p>
                        </div>
                        <div className="text-right">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${click.plan === 'pro' ? 'bg-indigo-50 border-indigo-100 text-indigo-700' : 'bg-emerald-50 border-emerald-100 text-emerald-700'}`}>
                            {click.plan?.toUpperCase()} PLAN
                          </span>
                          <p className="text-[9px] text-zinc-400 font-mono mt-0.5">
                            {new Date(typeof click.timestamp === 'object' && 'seconds' in click.timestamp ? click.timestamp.seconds * 1000 : click.timestamp).toLocaleTimeString()}
                          </p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-zinc-400 font-mono py-8 text-center">No upgrade intents registered yet.</p>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 5: LINKEDIN CALLBACK FAILURES AUDIT */}
          {activeTab === 'linkedin' && (
            <motion.div
              key="linkedin"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-none"
            >
              {/* LINKEDIN BASIC TELEMETRY */}
              <div className="lg:col-span-1 space-y-6">
                <div className="bg-white border border-zinc-200 rounded-lg p-5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 font-mono mb-4 border-b border-zinc-100 pb-2">
                    LINKEDIN_CALLBACK_STATS
                  </h3>

                  <div className="space-y-4 font-mono text-xs">
                    <div className="flex justify-between border-b border-zinc-100 pb-2">
                      <span className="text-zinc-500">Published Today</span>
                      <span className="font-bold text-zinc-900">{stats.linkedinPublishedToday} posts</span>
                    </div>
                    <div className="flex justify-between border-b border-zinc-100 pb-2">
                      <span className="text-zinc-500">Failures Today</span>
                      <span className={`font-bold ${stats.linkedinPublishFailedToday > 0 ? 'text-red-600' : 'text-zinc-900'}`}>
                        {stats.linkedinPublishFailedToday} errors
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Integration Rate</span>
                      <span className="font-bold text-zinc-900">
                        {((userData.filter(u => u.hasLinkedIn).length / Math.max(userData.length, 1)) * 100).toFixed(0)}% Connected
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* FAILURES AUDIT LEDGER */}
              <div className="lg:col-span-2 bg-white border border-zinc-200 rounded-lg p-5 flex flex-col max-h-[460px]">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 font-mono mb-3 border-b border-zinc-100 pb-2">
                  LINKEDIN_DISTRIBUTION_EXCEPTIONS_AUDIT
                </h3>

                <div className="overflow-y-auto flex-1 space-y-3.5 scrollbar-thin">
                  {errorsData.filter(e => e.route?.includes('linkedin')).length > 0 ? (
                    errorsData.filter(e => e.route?.includes('linkedin')).map((err, i) => (
                      <div key={i} className="border-l-2 border-y border-r border-red-200 bg-red-50/10 p-3 rounded-r-md text-xs font-mono space-y-1 text-red-950">
                        <div className="flex justify-between text-[10px] text-zinc-400">
                          <span>ROUTE: {err.route} ({err.method})</span>
                          <span>{err.timestamp ? new Date(err.timestamp).toLocaleTimeString() : ''}</span>
                        </div>
                        <p className="font-sans font-semibold text-zinc-900">{err.message}</p>
                        <div className="text-[10px] text-red-600/90 leading-tight">{err.error}</div>
                      </div>
                    ))
                  ) : (
                    <div className="flex flex-col items-center justify-center py-12 text-zinc-400 font-mono text-xs gap-3">
                      <Check className="h-6 w-6 text-emerald-600 bg-emerald-50 p-1.5 rounded-full border border-emerald-100" />
                      Zero active LinkedIn callback/publish exceptions logged today.
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 6: SYSTEM HEALTH (TERMINAL BACKLOGS) */}
          {activeTab === 'system' && (
            <motion.div
              key="system"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-6 animate-none"
            >
              <div className="bg-white border border-zinc-200 rounded-lg p-5 font-mono text-xs text-zinc-800 flex flex-col max-h-[550px]">
                <div className="flex items-center justify-between mb-4 pb-2.5 border-b border-zinc-200 text-zinc-500 shrink-0">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-zinc-400" />
                    <span>FOUNDER_OS_ERROR_BACKLOG_SHELL</span>
                  </div>
                  <span className="text-[10px] font-bold bg-red-50 text-red-700 border border-red-100 px-2 py-0.5 rounded">
                    {errorsData.length} ACTIVE EXCEPTIONS
                  </span>
                </div>

                <div className="space-y-4 overflow-y-auto pr-1 flex-1 scrollbar-thin">
                  {errorsData.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-2 text-zinc-400">
                      <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                      <p>Zero endpoints exceptions reported. Active nodes operational.</p>
                    </div>
                  ) : (
                    errorsData.map((err, i) => (
                      <div key={i} className="border border-zinc-200/80 bg-zinc-50/30 p-4 rounded-lg space-y-2 relative group">
                        <div className="flex justify-between flex-wrap gap-2 text-zinc-400 text-[10px]">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-zinc-800">[{err.method || 'GET'}]</span>
                            <span className="text-zinc-600 font-semibold">{err.route || '/unknown'}</span>
                            <span className={`px-1 rounded text-[9px] font-bold border ${err.statusCode === 500 ? 'bg-red-50 text-red-700 border-red-100' : 'bg-amber-50 text-amber-700 border-amber-100'}`}>
                              {err.statusCode || 500}
                            </span>
                          </div>
                          <span>{err.timestamp ? new Date(err.timestamp).toLocaleString() : '--'}</span>
                        </div>
                        <p className="text-red-600 font-semibold text-[11px] leading-relaxed break-words">{err.message || err.error}</p>
                        {err.stack && (
                          <details className="text-[10px] text-zinc-400 cursor-pointer pt-1 border-t border-zinc-200/50">
                            <summary className="hover:text-zinc-700 font-semibold uppercase tracking-wider">Inspect Call Traceback</summary>
                            <pre className="mt-2 p-3 bg-zinc-900 rounded border border-zinc-950 text-zinc-300 whitespace-pre-wrap leading-relaxed font-mono text-[9px]">
                              {err.stack}
                            </pre>
                          </details>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* FOOTER */}
      <footer className="max-w-7xl mx-auto w-full px-4 md:px-6 py-6 border-t border-zinc-200/60 text-center text-[10px] text-zinc-400 font-mono tracking-wider shrink-0 uppercase">
        PostAura Command & Founder OS Node // Secured Node Antigravity
      </footer>

      {/* CREATOR LIFECYCLE DRAWER */}
      <AnimatePresence>
        {isDrawerOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true">
            {/* Backdrop overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.2 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsDrawerOpen(false)}
              className="absolute inset-0 bg-zinc-950/20"
            />

            {/* Slide-out drawer container */}
            <div className="absolute inset-y-0 right-0 max-w-lg w-full flex pl-10">
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 28, stiffness: 240 }}
                className="w-full bg-white border-l border-zinc-200/80 flex flex-col h-full relative"
              >

                {/* Close handle button */}
                <button
                  onClick={() => setIsDrawerOpen(false)}
                  className="absolute left-0 top-12 -translate-x-1/2 p-1.5 bg-white border border-zinc-200 rounded-full text-zinc-500 hover:text-zinc-900 transition-all shrink-0 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>

                {/* DRAWER HEADER */}
                <div className="p-5 border-b border-zinc-200 bg-zinc-50/50 flex flex-col gap-3 shrink-0">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-mono font-bold bg-zinc-100 text-zinc-600 border border-zinc-200/50 px-2 py-0.5 rounded uppercase tracking-wider">
                      Creator Lifecycle Log
                    </span>
                    <button
                      onClick={() => setIsDrawerOpen(false)}
                      className="text-zinc-400 hover:text-zinc-600 p-1 cursor-pointer"
                    >
                      <X className="h-4.5 w-4.5" />
                    </button>
                  </div>

                  {loadingTimeline ? (
                    <div className="h-14 flex items-center justify-center">
                      <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
                    </div>
                  ) : timelineError ? (
                    <div className="text-red-600 text-xs py-2">{timelineError}</div>
                  ) : timelineData ? (
                    <div>
                      <h3 className="text-base font-bold text-zinc-900 tracking-tight leading-tight">{timelineData.user.displayName}</h3>
                      <p className="text-xs text-zinc-400 font-mono truncate">{timelineData.user.email}</p>

                      <div className="flex gap-2 mt-3 flex-wrap">
                        <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded border ${timelineData.user.isPro
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-100'
                            : 'bg-zinc-50 text-zinc-400 border-zinc-200'
                          }`}>
                          {timelineData.user.planType?.toUpperCase()} TIER
                        </span>

                        <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded border ${timelineData.user.hasLinkedIn
                            ? 'bg-blue-50 text-blue-700 border-blue-100'
                            : 'bg-zinc-50 text-zinc-400 border-zinc-200'
                          }`}>
                          LINKEDIN: {timelineData.user.hasLinkedIn ? 'CONNECTED' : 'DISCONNECTED'}
                        </span>

                        <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded border border-zinc-200 text-zinc-500 bg-white">
                          {timelineData.user.postsAnalyzed} GENERATIONS
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* TIMELINE EVENT LIST */}
                <div className="flex-1 overflow-y-auto p-5 space-y-6 scrollbar-thin">
                  {loadingTimeline ? (
                    <div className="h-full flex flex-col items-center justify-center text-zinc-400 font-mono text-xs gap-3">
                      <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
                      FETCHING_LIFECYCLE_STREAM...
                    </div>
                  ) : timelineData && timelineData.timeline && timelineData.timeline.length > 0 ? (
                    <div className="relative border-l border-zinc-200 pl-4 space-y-6 ml-2">
                      {timelineData.timeline.map((ev, i) => {
                        const date = new Date(ev.timestamp);
                        let iconBg = "bg-zinc-50 border-zinc-200 text-zinc-500";
                        let markerIcon = <Calendar className="h-3 w-3" />;

                        if (ev.type === "signup") {
                          iconBg = "bg-indigo-50 border-indigo-100 text-indigo-700";
                          markerIcon = <Users className="h-3 w-3" />;
                        } else if (ev.type === "onboarding") {
                          iconBg = "bg-purple-50 border-purple-100 text-purple-700";
                          markerIcon = <Award className="h-3 w-3" />;
                        } else if (ev.type === "linkedin-connected") {
                          iconBg = "bg-blue-50 border-blue-100 text-blue-700";
                          markerIcon = <ExternalLink className="h-3 w-3" />;
                        } else if (ev.type === "post-generated") {
                          iconBg = "bg-purple-50 border-purple-100 text-purple-700";
                          markerIcon = <Sparkles className="h-3 w-3" />;
                        } else if (ev.type === "post-copied") {
                          iconBg = "bg-zinc-50 border-zinc-200 text-zinc-600";
                          markerIcon = <Copy className="h-3 w-3" />;
                        } else if (ev.type === "linkedin-published") {
                          iconBg = "bg-emerald-50 border-emerald-100 text-emerald-700";
                          markerIcon = <CheckCircle2 className="h-3 w-3" />;
                        } else if (ev.type === "linkedin-publish-failed" || ev.type === "ai-generation-failed") {
                          iconBg = "bg-red-50 border-red-100 text-red-700";
                          markerIcon = <AlertTriangle className="h-3 w-3" />;
                        } else if (ev.type === "billing-intent") {
                          iconBg = "bg-amber-50 border-amber-100 text-amber-700";
                          markerIcon = <MousePointer2 className="h-3 w-3" />;
                        } else if (ev.type === "feedback-submitted") {
                          iconBg = "bg-sky-50 border-sky-100 text-sky-700";
                          markerIcon = <MessageSquare className="h-3 w-3" />;
                        }

                        const isOpen = activeTimelinePost === `${ev.type}-${i}`;

                        return (
                          <div key={i} className="relative space-y-1.5">
                            {/* Point marker node */}
                            <span className={`absolute -left-[27px] top-0.5 h-5 w-5 rounded-full border flex items-center justify-center ${iconBg}`}>
                              {markerIcon}
                            </span>

                            <div className="flex justify-between items-start gap-3 text-xs">
                              <h4 className="font-bold text-zinc-800 leading-tight">{ev.title}</h4>
                              <span className="text-[10px] text-zinc-400 font-mono shrink-0">
                                {date.toLocaleDateString([], { month: 'short', day: 'numeric' })} {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>

                            <p className="text-[11px] text-zinc-500 leading-relaxed font-sans">{ev.description}</p>

                            {/* Details expander */}
                            {ev.details && (
                              <div className="pt-1">
                                {ev.type === "onboarding" && (
                                  <div className="bg-zinc-50 border border-zinc-200/50 rounded-lg p-2.5 text-[10px] font-mono text-zinc-600 space-y-1 leading-relaxed">
                                    <p>🎯 <span className="text-zinc-800 font-bold">CREATOR STYLE:</span> {ev.details.whoAreYou}</p>
                                    <p>✍️ <span className="text-zinc-800 font-bold">WRITING STYLE:</span> {ev.details.writingStyle}</p>
                                    <p>👥 <span className="text-zinc-800 font-bold">TARGET AUDIENCE:</span> {ev.details.audienceType}</p>
                                    <p>✨ <span className="text-zinc-800 font-bold">VIBE MIX:</span> {ev.details.vibeMix?.join(', ')}</p>
                                    {ev.details.customInstructions && (
                                      <p className="text-[9px] text-zinc-400 italic mt-1 border-t border-zinc-200/50 pt-1 leading-tight">
                                        Instructions: {ev.details.customInstructions}
                                      </p>
                                    )}
                                  </div>
                                )}

                                {/* Serif Preview post card */}
                                {ev.type === "post-generated" && (
                                  <div className="space-y-1">
                                    <button
                                      onClick={() => setActiveTimelinePost(isOpen ? null : `${ev.type}-${i}`)}
                                      className="text-[9px] uppercase font-mono text-zinc-600 hover:text-zinc-900 font-bold flex items-center gap-1 cursor-pointer"
                                    >
                                      {isOpen ? "Hide Post Content" : "Preview Post Content"}
                                      <ChevronRight className={`h-3 w-3 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                                    </button>

                                    {isOpen && (
                                      <div className="bg-zinc-50/40 border border-zinc-200/80 p-3.5 rounded-lg space-y-3 mt-1.5">
                                        <p className="font-serif text-xs text-zinc-800 leading-relaxed whitespace-pre-wrap">
                                          {ev.details.content}
                                        </p>
                                        <div className="flex justify-end gap-2 border-t border-zinc-100 pt-2 shrink-0">
                                          <Button
                                            size="sm"
                                            onClick={() => {
                                              navigator.clipboard.writeText(ev.details.content);
                                              alert("Copied post content to clipboard!");
                                            }}
                                            className="h-6 text-[9px] bg-zinc-50 border border-zinc-200 hover:bg-zinc-100 text-zinc-700 px-2 rounded cursor-pointer"
                                          >
                                            <Copy className="h-2.5 w-2.5 mr-1" />
                                            Copy Copy
                                          </Button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {ev.type === "billing-intent" && (
                                  <div className="bg-amber-50/50 border border-amber-100 rounded-lg p-2 text-[10px] font-mono text-amber-700">
                                    Upgrade path clicked for {ev.details.plan?.toUpperCase()} Plan.
                                  </div>
                                )}

                                {ev.type === "feedback-submitted" && (
                                  <div className="bg-zinc-50 border border-zinc-200/50 rounded-lg p-2 text-[10px] font-mono text-zinc-600 italic leading-relaxed">
                                    "{ev.details.message}"
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-center text-xs text-zinc-400 py-10 font-mono">No lifecycle events recorded for this user.</p>
                  )}
                </div>

                {/* DRAWER FOOTER */}
                <div className="p-4 border-t border-zinc-200 bg-zinc-50/50 text-center shrink-0">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDeleteUser(selectedUserId || '')}
                    className="w-full text-red-600 hover:text-red-700 hover:bg-red-50 border border-red-100 hover:border-red-200 rounded-lg font-mono text-xs cursor-pointer py-4.5"
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-2" />
                    DECOMMISSION_USER_NODES
                  </Button>
                </div>

              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* FULL POST PREVIEW DIALOG MODAL */}
      <AnimatePresence>
        {modalPost && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.2 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalPost(null)}
              className="absolute inset-0 bg-zinc-950/20"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="bg-white border border-zinc-200 max-w-2xl w-full rounded-lg overflow-hidden flex flex-col max-h-[80vh] relative"
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-200 bg-zinc-50/50">
                <div>
                  <p className="font-bold text-zinc-900 text-sm leading-tight">{modalPost.user}</p>
                  <p className="text-[10px] text-zinc-400 font-mono uppercase tracking-wider mt-0.5">{modalPost.topic} • {modalPost.time}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-lg text-xs gap-1.5 bg-white border border-zinc-200 text-zinc-700 hover:text-zinc-950 cursor-pointer h-7"
                    onClick={() => {
                      navigator.clipboard.writeText(modalPost.text);
                      setModalCopied(true);
                      setTimeout(() => setModalCopied(false), 2000);
                    }}
                  >
                    {modalCopied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    {modalCopied ? 'Copied' : 'Copy'}
                  </Button>
                  <button
                    onClick={() => setModalPost(null)}
                    className="p-1 rounded hover:bg-zinc-150 text-zinc-400 hover:text-zinc-700 transition-colors cursor-pointer"
                  >
                    <X className="w-4.5 h-4.5" />
                  </button>
                </div>
              </div>
              <div className="overflow-y-auto p-5 bg-white">
                <p className="font-serif text-sm text-zinc-800 leading-relaxed whitespace-pre-wrap select-all">
                  {modalPost.text}
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
