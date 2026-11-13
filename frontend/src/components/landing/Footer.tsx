import { Link } from "react-router-dom";
import { Logo } from "../Logo";
import { OPERATOR_DETAILS } from "../../data/legal";

export function Footer() {
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <footer className="border-t border-stone-800/80 py-12 px-6 sm:px-10 lg:px-16 bg-[#0C0A09] text-stone-400 text-xs font-mono">
      <div className="max-w-[1280px] mx-auto flex flex-col gap-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Brand / Logo */}
          <div className="flex items-center gap-3">
            <Logo variant="horizontal" className="h-7 w-auto text-stone-200" />
          </div>

          {/* Anchor & Account Links */}
          <div className="flex flex-wrap items-center justify-center gap-6 text-stone-300">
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
            <Link
              to="/login"
              className="hover:text-white transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="hover:text-white transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
            >
              Create Account
            </Link>
          </div>

          {/* Legal Links */}
          <div className="flex flex-wrap items-center justify-center gap-5 text-stone-300 text-[11px]">
            <Link
              to="/privacy"
              className="hover:text-white transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms"
              className="hover:text-white transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
            >
              Terms of Service
            </Link>
            <Link
              to="/cookies"
              className="hover:text-white transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
            >
              Cookie Policy
            </Link>
          </div>
        </div>

        {/* Operator Business Details & Contact */}
        <div className="border-t border-stone-800/80 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-stone-400 text-[11px]">
          <span>
            © 2026 {OPERATOR_DETAILS.brandName} · Operated by {OPERATOR_DETAILS.ownerName},{" "}
            {OPERATOR_DETAILS.city}, {OPERATOR_DETAILS.country}
          </span>
          <a
            href={`mailto:${OPERATOR_DETAILS.contactEmail}`}
            className="hover:text-[#D4522A] transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4522A]"
          >
            {OPERATOR_DETAILS.contactEmail}
          </a>
        </div>
      </div>
    </footer>
  );
}
