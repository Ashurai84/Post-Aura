import { useState, type ReactNode } from "react";
import {
  PlusCircle,
  LogOut,
  PenSquare,
  Megaphone,
  Lightbulb,
  Compass,
  LayoutGrid,
  CalendarDays,
  ChartLine,
  MessageCircleMore,
  ChevronsLeft,
  TriangleAlert,
  ChevronDown,
  DollarSign,
  BookOpen,
  CreditCard,
  Settings,
  Wand2,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "./ui/button";
import { ScrollArea } from "./ui/scroll-area";
import { Post } from "../types";
import { logOut } from "../firebase";
import { useNavigate } from "react-router-dom";
import { useTrialStatus } from "./TrialCountdown";
import { Logo } from "./Logo";

interface SidebarProps {
  posts: Post[];
  activePostId: string | null;
  onSelectPost: (id: string) => void;
  onNewPost: () => void;
  onDeletePost: (id: string) => void;
  user: any;
  onNavigate: (tab: string) => void;
  activeTab: string;
  isPro?: boolean;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

function SectionLabel({ title, isCollapsed }: { title: string, isCollapsed?: boolean }) {
  if (isCollapsed) return <div className="h-px w-full bg-border/50 my-4" />;
  return <p className="text-[11px] font-semibold tracking-wider text-muted-foreground/60 mb-2">{title}</p>;
}

function NavRow({ icon, label, active = false, onClick, isCollapsed }: { icon: ReactNode; label: string; active?: boolean; onClick?: () => void, isCollapsed?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={isCollapsed ? label : undefined}
      className={`w-full flex items-center rounded-lg py-2 text-left transition-all ${
        isCollapsed ? "justify-center px-0" : "gap-3 px-3"
      } ${
        active ? "text-[#d4522a] bg-[#d4522a]/10 font-medium" : "text-foreground/70 hover:bg-muted/50 hover:text-foreground font-medium"
      }`}
      type="button"
    >
      <span className="shrink-0">{icon}</span>
      {!isCollapsed && <span className="text-[14px] leading-none">{label}</span>}
    </button>
  );
}

export function Sidebar({ posts, activePostId, onSelectPost, onNewPost, onDeletePost, user, onNavigate, activeTab, isPro = false, isMobileOpen = false, onCloseMobile }: SidebarProps) {
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const navigate = useNavigate();
  const { hasEnded, timeLeft } = useTrialStatus(user);

  return (
    <aside className={`v2-sidebar flex flex-col h-full shrink-0 z-50 md:z-20 transition-all duration-300 
      fixed md:relative inset-y-0 md:inset-auto
      ${isMobileOpen ? "left-0 shadow-2xl" : "left-[-100%] md:left-0"}
      ${isCollapsed ? "md:w-[72px]" : "md:w-64"} w-64
    `}>
      <div className={`pt-6 pb-4 shrink-0 ${isCollapsed ? "px-3" : "px-5"}`}>
        <div className={`flex items-center px-1 ${isCollapsed ? "justify-center" : "justify-between"}`}>
          {!isCollapsed ? (
            <Logo variant="horizontal" className="text-foreground" />
          ) : (
            <Logo variant="icon" />
          )}
          
          <button 
            className="md:hidden text-muted-foreground hover:text-foreground p-1 shrink-0"
            type="button"
            onClick={onCloseMobile}
            aria-label="Close menu"
          >
            <X className="h-6 w-6" />
          </button>

          <button 
            className={`hidden md:block text-muted-foreground hover:text-foreground transition-transform ${isCollapsed ? "rotate-180 absolute -right-3 top-7 bg-white border border-border rounded-full p-0.5 shadow-sm" : ""}`}
            type="button" 
            aria-label="Toggle menu"
            onClick={() => setIsCollapsed(!isCollapsed)}
          >
            <ChevronsLeft className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className={`flex-1 overflow-y-auto min-h-0 custom-scrollbar pb-2 ${isCollapsed ? "px-3" : "px-5"}`}>
        <div className="space-y-4">
          <div>
            <SectionLabel title="CREATE" isCollapsed={isCollapsed} />
            <div className="mt-1 space-y-0.5">
              <NavRow isCollapsed={isCollapsed} icon={<PlusCircle className="h-5 w-5" />} label="Generator" active={activeTab === 'editor' && !activePostId} onClick={() => { onNavigate('editor'); onNewPost(); }} />
              <NavRow isCollapsed={isCollapsed} icon={<PenSquare className="h-5 w-5" />} label="Editor" active={activeTab === 'editor' && !!activePostId} onClick={() => onNavigate('editor')} />
              <NavRow isCollapsed={isCollapsed} icon={<Megaphone className="h-5 w-5" />} label="Hooks" active={activeTab === 'hooks'} onClick={() => onNavigate('hooks')} />
            </div>
          </div>

          <div>
            <SectionLabel title="DISCOVER" isCollapsed={isCollapsed} />
            <div className="mt-1 space-y-0.5">
              <NavRow isCollapsed={isCollapsed} icon={<Lightbulb className="h-5 w-5" />} label="Ideas" active={activeTab === 'ideas'} onClick={() => onNavigate('ideas')} />
              <NavRow isCollapsed={isCollapsed} icon={<Compass className="h-5 w-5" />} label="Inspirations" active={activeTab === 'inspirations'} onClick={() => onNavigate('inspirations')} />
            </div>
          </div>

          <div>
            <SectionLabel title="MANAGE" isCollapsed={isCollapsed} />
            <div className="mt-1 space-y-0.5 flex flex-col">
              <NavRow isCollapsed={isCollapsed} icon={<LayoutGrid className="h-5 w-5" />} label="My Posts" active={activeTab === 'myposts'} onClick={() => onNavigate('myposts')} />
              <NavRow isCollapsed={isCollapsed} icon={<CalendarDays className="h-5 w-5" />} label="Calendar" active={activeTab === 'calendar'} onClick={() => onNavigate('calendar')} />
            </div>
          </div>

          <div>
            <SectionLabel title="MONITOR" isCollapsed={isCollapsed} />
            <div className="mt-1 space-y-0.5">
              <NavRow isCollapsed={isCollapsed} icon={<ChartLine className="h-5 w-5" />} label="Metrics" active={activeTab === 'metrics'} onClick={() => onNavigate('metrics')} />
              <NavRow isCollapsed={isCollapsed} icon={<MessageCircleMore className="h-5 w-5" />} label="Engagement" active={activeTab === 'engagement'} onClick={() => onNavigate('engagement')} />
            </div>
          </div>
        </div>
      </div>

      <div className={`pb-8 pt-4 space-y-3 relative shrink-0 mt-auto ${isCollapsed ? "px-2" : "px-5"}`}>
        {!isPro && hasEnded && !isCollapsed && (
          <div className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 flex items-center gap-2.5">
            <TriangleAlert className="h-4 w-4 text-orange-500 shrink-0" />
            <p className="text-xs font-medium text-orange-600">Your free trial has ended</p>
          </div>
        )}
        {!isPro && hasEnded && isCollapsed && (
          <div className="rounded-lg border border-orange-200 bg-orange-50 p-2 flex items-center justify-center" title="Your free trial has ended">
            <TriangleAlert className="h-4 w-4 text-orange-500 shrink-0" />
          </div>
        )}

        {!isPro && (
          <Button 
            onClick={() => navigate('/billing')}
            title={isCollapsed ? "Choose a plan" : undefined}
            className={`bg-[#d4522a] hover:bg-[#a84121] text-white h-10 w-full rounded-lg text-sm font-semibold tracking-wide flex items-center justify-center shadow-sm transition-all ${isCollapsed ? "p-0" : "gap-2"}`}
          >
            <PlusCircle className="h-4 w-4" /> {!isCollapsed && "Choose a plan"}
          </Button>
        )}

        {isPro && !isCollapsed && (
          <div className="rounded-2xl border border-[#d4522a]/15 bg-gradient-to-br from-[#d4522a]/10 to-amber-500/5 p-4 space-y-3 relative overflow-hidden shadow-xs">
            <div className="flex items-center gap-2">
              <span className="text-sm">✨</span>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#d4522a] dark:text-[#e86b43]">Aura+ Active Perks</p>
            </div>
            <div className="space-y-1.5 pl-0.5">
              <div className="flex items-center gap-2 text-[11px] text-foreground/80 font-medium">
                <span className="text-[#d4522a]">✓</span>
                <span>Unlimited AI writing</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-foreground/80 font-medium">
                <span className="text-[#d4522a]">✓</span>
                <span>Advanced post scoring</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-foreground/80 font-medium">
                <span className="text-[#d4522a]">✓</span>
                <span>Smart trend engine</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-foreground/80 font-medium">
                <span className="text-[#d4522a]">✓</span>
                <span>LinkedIn publishing</span>
              </div>
            </div>
          </div>
        )}

        {isPro && isCollapsed && (
          <div className="rounded-lg border border-[#d4522a]/15 bg-[#d4522a]/5 p-2 flex items-center justify-center" title="Aura+ Active Perks">
            <span className="text-xs">✨</span>
          </div>
        )}

        <div className="relative pt-2 flex flex-col">
          {isUserMenuOpen && (
            <>
              <div 
                className="fixed inset-0 z-40" 
                onClick={() => setIsUserMenuOpen(false)}
              />
              <div className="absolute bottom-full left-0 mb-2 w-full rounded-xl border border-border bg-background shadow-lg overflow-hidden flex flex-col z-50 py-1 origin-bottom-left animate-in fade-in zoom-in-95 duration-150">
                <div className="px-4 py-3 border-b border-border">
                  <p className="text-sm font-semibold">{user?.displayName || "Ashutosh rai"}</p>
                  <p className="text-xs text-muted-foreground truncate">{user?.email || "raia40094@gmail.com"}</p>
                </div>
                
                <button className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-muted text-left transition-colors">
                  <DollarSign className="h-4 w-4 text-pink-500" />
                  <span className="font-semibold text-pink-600">Earn with referrals</span>
                </button>
                <button 
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    window.dispatchEvent(new CustomEvent("open-getting-started"));
                  }}
                  className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-muted text-left text-foreground transition-colors w-full"
                >
                  <BookOpen className="h-4 w-4 text-muted-foreground" />
                  Getting started tutorials
                </button>
                <div className="px-2 py-1">
                  <button 
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      navigate('/billing');
                    }}
                    className="w-full flex items-center gap-3 px-2 py-2 text-sm bg-primary/10 hover:bg-primary/20 rounded-md text-left text-foreground transition-colors"
                  >
                    <CreditCard className="h-4 w-4 text-muted-foreground" />
                    Subscribe to a plan
                  </button>
                </div>
                <div className="px-2 py-1">
                  <button className="w-full flex items-center justify-between px-2 py-2 text-sm bg-primary/10 hover:bg-primary/20 rounded-md text-left text-foreground transition-colors">
                    <div className="flex items-center gap-3">
                      <Wand2 className="h-4 w-4 text-muted-foreground" />
                      Finish AI setup
                    </div>
                    <div className="h-2 w-2 rounded-full bg-[#d4522a]" />
                  </button>
                </div>
                <button 
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    onNavigate('settings');
                  }}
                  className="w-full flex items-center gap-3 px-4 py-2 text-sm hover:bg-muted text-left text-foreground transition-colors"
                >
                  <Settings className="h-4 w-4 text-muted-foreground" />
                  Account settings
                </button>
                <div className="border-t border-border mt-1 pt-1">
                  <button onClick={logOut} className="w-full flex items-center gap-3 px-4 py-2 text-sm hover:bg-muted text-left text-foreground transition-colors">
                    <LogOut className="h-4 w-4 text-muted-foreground" />
                    Log out
                  </button>
                </div>
              </div>
            </>
          )}

          <button 
            onClick={() => {
              if (isCollapsed) {
                setIsCollapsed(false);
              } else {
                setIsUserMenuOpen(!isUserMenuOpen);
              }
            }}
            className={`flex items-center hover:bg-muted/60 p-2 rounded-xl transition-colors ${isUserMenuOpen && !isCollapsed ? "bg-muted/60" : ""} ${isCollapsed ? "justify-center" : "justify-between -mx-2"}`}
            title={isCollapsed ? "Open user menu" : undefined}
          >
            <div className={`flex items-center gap-2.5 min-w-0 ${isCollapsed ? "justify-center" : ""}`}>
              {user?.photoURL ? (
                <img src={user.photoURL} alt="Avatar" className="w-8 h-8 rounded-full border border-border object-cover" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#d4522a]/10 border border-[#d4522a]/20 flex items-center justify-center text-[#d4522a] font-medium text-xs">
                  {user?.displayName?.[0] || "A"}
                </div>
              )}
              {!isCollapsed && (
                <div className="min-w-0 text-left flex flex-col justify-center">
                  <p className="text-sm font-medium leading-none truncate text-foreground mb-1">{user?.displayName || "User"}</p>
                  <p className="text-[11px] leading-none text-muted-foreground truncate">{isPro ? "Aura+ plan" : "Free plan"}</p>
                </div>
              )}
            </div>
            {!isCollapsed && <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${isUserMenuOpen ? "rotate-180" : ""}`} />}
          </button>
        </div>
      </div>
    </aside>
  );
}
