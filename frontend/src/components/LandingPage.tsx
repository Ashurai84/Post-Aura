import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Logo } from "./Logo";
import { Hero } from "./landing/Hero";
import { CoreFeatures } from "./landing/CoreFeatures";
import { WorkflowSection } from "./landing/WorkflowSection";
import { PricingSection } from "./landing/PricingSection";
import { FinalCta } from "./landing/FinalCta";
import { Footer } from "./landing/Footer";

export function LandingPage() {
  const navigate = useNavigate();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  // Native scroll progress calculation (performant, no heavy runtime)
  useEffect(() => {
    const handleScroll = () => {
      const totalScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (totalScroll > 0) {
        const currentProgress = (window.scrollY / totalScroll) * 100;
        setScrollProgress(currentProgress);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleStart = () => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    navigate("/register");
  };

  const scrollTo = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <div className="min-h-screen bg-[#0C0A09] text-stone-100 selection:bg-[#D4522A]/30 selection:text-white">
      {/* ─── Global Scroll Progress Bar ─── */}
      <div
        className="fixed top-0 left-0 h-[2.5px] z-50 bg-[#D4522A] transition-all duration-75 ease-out"
        style={{ width: `${scrollProgress}%` }}
        aria-hidden="true"
      />

      {/* ─── STICKY HEADER & MINIMAL NAVIGATION ─── */}
      <header className="fixed top-0 left-0 w-full h-[68px] z-40 bg-[#0C0A09]/85 backdrop-blur-md border-b border-stone-800/80">
        <div className="max-w-[1280px] mx-auto h-full flex items-center justify-between px-6 sm:px-10 lg:px-16">
          {/* Brand Wordmark */}
          <Link
            to="/"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="flex items-center text-stone-100 hover:opacity-90 transition-opacity rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
            aria-label="PostAura Home"
          >
            <Logo variant="horizontal" className="h-8 w-auto text-stone-100" />
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-8 text-xs font-mono text-stone-300">
            <button
              type="button"
              onClick={() => scrollTo("product")}
              className="hover:text-white transition-colors cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
            >
              Product
            </button>
            <button
              type="button"
              onClick={() => scrollTo("workflow")}
              className="hover:text-white transition-colors cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
            >
              Workflow
            </button>
            <button
              type="button"
              onClick={() => scrollTo("pricing")}
              className="hover:text-white transition-colors cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
            >
              Pricing
            </button>
          </nav>

          {/* Action CTAs */}
          <div className="hidden sm:flex items-center gap-4">
            <Link
              to="/login"
              id="nav-signin-link"
              className="text-xs font-mono text-stone-300 hover:text-white px-3 py-1.5 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
            >
              Sign in
            </Link>

            <Link
              to="/register"
              id="nav-start-writing-btn"
              className="text-xs font-medium px-4 py-2 rounded-lg bg-[#D4522A] hover:bg-[#b8431e] text-white shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C0A09]"
            >
              Start Writing Free
            </Link>
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            id="mobile-menu-toggle"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="sm:hidden p-2 text-stone-300 hover:text-white transition-colors cursor-pointer rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="sm:hidden bg-stone-900 border-b border-stone-800 px-6 py-5 space-y-4 shadow-xl"
          >
            <div className="flex flex-col space-y-3 text-sm font-mono text-stone-300">
              <button
                type="button"
                onClick={() => scrollTo("product")}
                className="text-left py-1 hover:text-white transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
              >
                Product
              </button>
              <button
                type="button"
                onClick={() => scrollTo("workflow")}
                className="text-left py-1 hover:text-white transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
              >
                Workflow
              </button>
              <button
                type="button"
                onClick={() => scrollTo("pricing")}
                className="text-left py-1 hover:text-white transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
              >
                Pricing
              </button>
            </div>

            <div className="pt-3 border-t border-stone-800 flex flex-col gap-2">
              <Link
                to="/login"
                id="mobile-signin-link"
                className="text-xs font-mono text-center text-stone-300 hover:text-white py-2 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                id="mobile-start-writing-btn"
                className="w-full text-xs font-medium py-2.5 rounded-lg bg-[#D4522A] hover:bg-[#b8431e] text-white text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
              >
                Start Writing Free
              </Link>
            </div>
          </nav>
        )}
      </header>

      {/* ─── MAIN LANDING PAGE CONTENT ─── */}
      <main id="main-content">
        {/* 1. Hero with embedded interactive demo */}
        <Hero onStart={handleStart} isSigningIn={isSigningIn} />

        {/* 2. Core 4-feature capabilities section (#product) */}
        <CoreFeatures onStart={handleStart} />

        {/* 3. 5-step publishing workflow explanation (#workflow) */}
        <WorkflowSection />

        {/* 4. Real implemented pricing (#pricing) */}
        <PricingSection onStart={handleStart} />

        {/* 5. Editorial Final CTA invitation */}
        <FinalCta onStart={handleStart} />
      </main>

      {/* ─── MINIMAL FOOTER ─── */}
      <Footer />
    </div>
  );
}
