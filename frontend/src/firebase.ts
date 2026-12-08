import { initializeApp, type FirebaseOptions } from "firebase/app";
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signInWithRedirect, 
  getRedirectResult, 
  signOut,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  type User,
} from "firebase/auth";
import { getFirestore, doc, setDoc, getDoc, serverTimestamp, setLogLevel } from "firebase/firestore";
import {
  getAnalytics,
  isSupported,
  setAnalyticsCollectionEnabled,
  type Analytics,
} from "firebase/analytics";

function getFirebaseWebConfig(): FirebaseOptions {
  const {
    VITE_FIREBASE_API_KEY,
    VITE_FIREBASE_AUTH_DOMAIN,
    VITE_FIREBASE_PROJECT_ID,
    VITE_FIREBASE_STORAGE_BUCKET,
    VITE_FIREBASE_MESSAGING_SENDER_ID,
    VITE_FIREBASE_APP_ID,
    VITE_FIREBASE_MEASUREMENT_ID,
  } = import.meta.env;

  if (!VITE_FIREBASE_API_KEY || !VITE_FIREBASE_AUTH_DOMAIN || !VITE_FIREBASE_PROJECT_ID) {
    throw new Error(
      "Firebase web config missing. Copy frontend/.env.example → frontend/.env and set VITE_FIREBASE_* (see README). Never commit .env."
    );
  }

  return {
    apiKey: VITE_FIREBASE_API_KEY,
    authDomain: VITE_FIREBASE_AUTH_DOMAIN,
    projectId: VITE_FIREBASE_PROJECT_ID,
    storageBucket: VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: VITE_FIREBASE_APP_ID,
    measurementId: VITE_FIREBASE_MEASUREMENT_ID || undefined,
  };
}

const firebaseConfig = getFirebaseWebConfig();
const app = initializeApp(firebaseConfig);
const firestoreDbId = import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || "(default)";

export const db = getFirestore(app, firestoreDbId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

if (!import.meta.env.DEV) {
  setLogLevel("silent");
}

export type CookieConsentState = "accepted" | "declined" | null;

const COOKIE_CONSENT_KEY = "postaura_cookie_consent";
let analyticsInstance: Analytics | null = null;
let analyticsInitPromise: Promise<Analytics | null> | null = null;

export function getCookieConsent(): CookieConsentState {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    if (stored === "accepted" || stored === "declined") {
      return stored;
    }
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  return null;
}

export async function initAnalyticsIfConsented(): Promise<Analytics | null> {
  if (typeof window === "undefined") return null;
  if (!import.meta.env.VITE_FIREBASE_MEASUREMENT_ID) return null;
  if (getCookieConsent() !== "accepted") return null;

  if (analyticsInstance) {
    setAnalyticsCollectionEnabled(analyticsInstance, true);
    return analyticsInstance;
  }

  if (!analyticsInitPromise) {
    analyticsInitPromise = isSupported()
      .then((ok) => {
        if (!ok || getCookieConsent() !== "accepted") return null;
        analyticsInstance = getAnalytics(app);
        setAnalyticsCollectionEnabled(analyticsInstance, true);
        return analyticsInstance;
      })
      .catch(() => null);
  }

  return analyticsInitPromise;
}

export function setCookieConsent(choice: "accepted" | "declined"): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(COOKIE_CONSENT_KEY, choice);
  } catch {
    // Ignore storage write errors in restricted contexts
  }
  window.dispatchEvent(new CustomEvent("postaura:cookie-consent-change", { detail: choice }));

  if (choice === "accepted") {
    void initAnalyticsIfConsented();
  } else if (analyticsInstance) {
    setAnalyticsCollectionEnabled(analyticsInstance, false);
  }
}

export function clearCookieConsent(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(COOKIE_CONSENT_KEY);
  } catch {
    // Ignore storage remove errors in restricted contexts
  }
  if (analyticsInstance) {
    setAnalyticsCollectionEnabled(analyticsInstance, false);
  }
  window.dispatchEvent(new CustomEvent("postaura:cookie-consent-change", { detail: null }));
}

if (typeof window !== "undefined" && getCookieConsent() === "accepted") {
  void initAnalyticsIfConsented();
}

async function ensureUserDocument(
  user: User,
  authMethod: "google" | "email",
  displayNameOverride?: string
): Promise<void> {
  try {
    const userRef = doc(db, "users", user.uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      await setDoc(userRef, {
        email: user.email,
        displayName: displayNameOverride || user.displayName || null,
        photoURL: authMethod === "google" ? user.photoURL || null : null,
        createdAt: serverTimestamp(),
        authMethod,
        onboardingCompleted: false,
        freeGenerationsUsed: 0,
        isPro: false,
        planType: "free",
        planActivatedAt: null,
        planExpiresAt: null,
        razorpayPaymentId: null,
      });
    }
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn("Failed to initialize Firestore user document:", err);
    }
  }
}

export const signInWithGoogle = async () => {
  try {
    // Prefer popup flow so auth doesn't depend on Firebase redirect helper hosting.
    const result = await signInWithPopup(auth, googleProvider);
    await ensureUserDocument(result.user, "google");
  } catch (error) {
    const code = (error as { code?: string })?.code;
    // Fallback to redirect where popup auth is blocked or unsupported.
    if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, googleProvider);
      return;
    }

    if (import.meta.env.DEV) {
      console.error("Error signing in with Google", error);
    } else {
      console.error("Error signing in with Google");
    }
    throw error;
  }
};


export const signUpWithEmail = async (email: string, password: string, displayName: string) => {
  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    const user = result.user;

    if (displayName) {
      try {
        await updateProfile(user, { displayName });
      } catch (profileErr) {
        if (import.meta.env.DEV) {
          console.warn("Failed to set auth displayName", profileErr);
        }
      }
    }

    await ensureUserDocument(user, "email", displayName);

    return user;
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error("Error signing up with email", error);
    }
    throw error;
  }
};

export const signInWithEmail = async (email: string, password: string) => {
  try {
    const result = await signInWithEmailAndPassword(auth, email, password);
    return result.user;
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error("Error signing in with email", error);
    }
    throw error;
  }
};

export const handleRedirectResult = async () => {
  try {
    const result = await getRedirectResult(auth);
    if (!result) return null;
    const user = result.user;

    await ensureUserDocument(user, "google");

    return user;
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error("Error handling redirect result", error);
    } else {
      console.error("Error handling redirect result");
    }
    throw error;
  }
};

export const logOut = async () => {
  try {
    await signOut(auth);
  } catch (error) {
    if (import.meta.env.DEV) {
      console.error("Error signing out", error);
    } else {
      console.error("Error signing out");
    }
    throw error;
  }
};
