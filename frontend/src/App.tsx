import { lazy, Suspense, useEffect, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { auth, db } from "./firebase";
import { getApiBase } from "./lib/api";
import { Post } from "./types";
import { CookieConsentBanner } from "./components/CookieConsentBanner";

const LandingPage = lazy(() => import("./components/LandingPage").then((module) => ({ default: module.LandingPage })));
const AuthPage = lazy(() => import("./components/AuthPage").then((module) => ({ default: module.AuthPage })));
const Dashboard = lazy(() => import("./components/Dashboard"));
const OnboardingPage = lazy(() => import("./components/OnboardingPage").then((module) => ({ default: module.OnboardingPage })));
const BillingRoute = lazy(() => import("./components/BillingRoute"));
const PaymentSuccess = lazy(() => import("./PaymentSuccess"));
const ProductDemoPage = lazy(() => import("./components/demo/ProductDemoPage"));
const LinkedInCallback = lazy(() => import("./components/LinkedInCallback").then((module) => ({ default: module.LinkedInCallback })));
const PrivacyPolicyPage = lazy(() => import("./components/legal/PrivacyPolicyPage").then((module) => ({ default: module.PrivacyPolicyPage })));
const TermsOfServicePage = lazy(() => import("./components/legal/TermsOfServicePage").then((module) => ({ default: module.TermsOfServicePage })));
const CookiePolicyPage = lazy(() => import("./components/legal/CookiePolicyPage").then((module) => ({ default: module.CookiePolicyPage })));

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

function AppLoading() {
  return (
    <div className="flex h-screen w-screen items-center justify-center bg-background">
      <div className="grid size-16 place-items-center rounded-full border border-primary/20 bg-primary/10">
        <span className="font-serif text-xl italic text-primary">P</span>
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
        const hasLegacyIdentity = typeof data?.whoAreYou === "string" && data.whoAreYou.trim().length > 0;
        setOnboardingCompleted(
          data?.onboardingCompleted === true ||
          (data?.onboardingCompleted === undefined && hasLegacyIdentity)
        );
        setIsPro(data?.isPro === true);
      } else {
        setOnboardingCompleted(false);
        setIsPro(false);
      }
    }, (error) => {
      console.error("Error checking user plan status:", error);
      setOnboardingCompleted(true);
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!user) {
      setPosts([]);
      return;
    }

    const q = query(collection(db, "posts"), where("userId", "==", user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedPosts = snapshot.docs.map((postDoc) => ({
        id: postDoc.id,
        ...postDoc.data(),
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
    return <AppLoading />;
  }

  return (
    <BrowserRouter>
      <Suspense fallback={<AppLoading />}>
        <Routes>
          <Route path="/" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <LandingPage />} />
          <Route path="/login" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <AuthPage mode="login" />} />
          <Route path="/register" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <AuthPage mode="register" />} />
          <Route path="/signup" element={<Navigate to="/register" replace />} />
          <Route path="/forgot-password" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <AuthPage mode="forgot-password" />} />
          <Route
            path="/dashboard"
            element={isAuthenticated && user ? (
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
            ) : <Navigate to="/" replace />}
          />
          <Route path="/payment/success" element={<PaymentSuccess />} />
          <Route
            path="/billing"
            element={isAuthenticated && user ? (
              onboardingCompleted === false ? (
                <OnboardingPage user={user} onComplete={() => setOnboardingCompleted(true)} />
              ) : (
                <BillingRoute
                  user={user}
                  posts={posts}
                  activePostId={activePostId}
                  setActivePostId={setActivePostId}
                  onDeletePost={handleDeletePost}
                  isPro={isPro}
                />
              )
            ) : <Navigate to="/" replace />}
          />
          <Route path="/admin" element={<Navigate to="/" replace />} />
          <Route path="/auth/linkedin/callback" element={<LinkedInCallback />} />
          <Route path="/product-demo" element={<ProductDemoPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsOfServicePage />} />
          <Route path="/cookies" element={<CookiePolicyPage />} />
        </Routes>
      </Suspense>
      <CookieConsentBanner />
    </BrowserRouter>
  );
}
