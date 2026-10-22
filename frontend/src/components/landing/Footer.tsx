import { Link } from "react-router-dom";
import { Logo } from "../Logo";

export function Footer() {
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <footer className="border-t border-stone-800/80 py-12 px-6 sm:px-10 lg:px-16 bg-[#0C0A09] text-stone-400 text-xs font-mono">
      <div className="max-w-[1280px] mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
        {/* Brand / Logo */}
        <div className="flex items-center gap-3">
          <Logo variant="horizontal" className="h-7 w-auto text-stone-200" />
        </div>

        {/* Anchor Links */}
        <div className="flex flex-wrap items-center justify-center gap-6 text-stone-400">
          <button
            type="button"
            onClick={() => scrollTo("product")}
            className="hover:text-stone-200 transition-colors cursor-pointer"
          >
            Product
          </button>
          <button
            type="button"
            onClick={() => scrollTo("workflow")}
            className="hover:text-stone-200 transition-colors cursor-pointer"
          >
            Workflow
          </button>
          <button
            type="button"
            onClick={() => scrollTo("pricing")}
            className="hover:text-stone-200 transition-colors cursor-pointer"
          >
            Pricing
          </button>
          <Link to="/login" className="hover:text-stone-200 transition-colors">
            Sign In
          </Link>
          <Link to="/register" className="hover:text-stone-200 transition-colors">
            Create Account
          </Link>
        </div>

        {/* Support & Copyright */}
        <div className="flex flex-col sm:flex-row items-center gap-4 text-stone-500 text-[11px]">
          <span>© 2026 PostAura.</span>
          <a
            href="mailto:hello@postaura.dev"
            className="hover:text-[#D4522A] transition-colors"
          >
            hello@postaura.dev
          </a>
        </div>
      </div>
    </footer>
  );
}
