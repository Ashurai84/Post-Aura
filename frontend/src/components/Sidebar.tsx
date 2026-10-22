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
  ChevronDown,
  DollarSign,
  BookOpen,
  CreditCard,
  Settings,
  Wand2,
  Sparkles,
  X,
} from "lucide-react";
import { Post } from "../types";
import { logOut } from "../firebase";
import { useNavigate } from "react-router-dom";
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
  if (isCollapsed) return <div style={{ height: '0.5px', background: 'var(--pa-border)', margin: '16px 0' }} />;
  return (
    <p style={{
      fontFamily: "'Outfit', sans-serif",
      fontSize: '11px',
      fontWeight: 300,
      color: 'var(--pa-text-tertiary)',
      marginBottom: '4px',
      lineHeight: 1.2,
    }}>
      {title}
    </p>
  );
}

function NavRow({ icon, label, active = false, onClick, isCollapsed }: { icon: ReactNode; label: string; active?: boolean; onClick?: () => void, isCollapsed?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={isCollapsed ? label : undefined}
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        height: '36px',
        padding: isCollapsed ? '0' : '0 12px',
        justifyContent: isCollapsed ? 'center' : 'flex-start',
        gap: isCollapsed ? '0' : '12px',
        borderRadius: 'var(--pa-radius-sm)',
        border: 'none',
        cursor: 'pointer',
        transition: 'all 0.15s ease',
        fontFamily: "'Outfit', sans-serif",
        fontWeight: 400,
        fontSize: '14px',
        background: active ? 'var(--pa-bg-overlay)' : 'transparent',
        color: active ? 'var(--pa-text-primary)' : 'var(--pa-text-tertiary)',
        borderLeft: active ? '2px solid var(--pa-accent)' : '2px solid transparent',
      }}
      onMouseEnter={(e) => {
        if (!active) {
          e.currentTarget.style.background = 'var(--pa-bg-overlay)';
          e.currentTarget.style.color = 'var(--pa-text-secondary)';
        }
      }}
      onMouseLeave={(e) => {
        if (!active) {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.color = 'var(--pa-text-tertiary)';
        }
      }}
      type="button"
    >
      <span className="shrink-0">{icon}</span>
      {!isCollapsed && <span style={{ lineHeight: 1, whiteSpace: 'nowrap' }}>{label}</span>}
    </button>
  );
}

export function Sidebar({ activePostId, onNewPost, user, onNavigate, activeTab, isPro = false, isMobileOpen = false, onCloseMobile }: SidebarProps) {
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const navigate = useNavigate();

  return (
    <aside
      style={{
        background: 'var(--pa-bg-raised)',
        borderRight: '0.5px solid var(--pa-border)',
      }}
      className={`flex flex-col h-full shrink-0 z-50 md:z-20 transition-all duration-300 
      fixed md:relative inset-y-0 md:inset-auto
      ${isMobileOpen ? "left-0 shadow-2xl" : "left-[-100%] md:left-0"}
      ${isCollapsed ? "md:w-[60px]" : "md:w-[240px]"} w-[240px]
    `}>
      <div className={`pt-6 pb-4 shrink-0 ${isCollapsed ? "px-3" : "px-5"}`}>
        <div className={`flex items-center px-1 ${isCollapsed ? "justify-center" : "justify-between"}`}>
          {!isCollapsed ? (
            <Logo variant="horizontal" className="text-foreground" />
          ) : (
            <Logo variant="icon" />
          )}
          
          <button 
            className="md:hidden p-1 shrink-0"
            style={{ color: 'var(--pa-text-secondary)' }}
            type="button"
            onClick={onCloseMobile}
            aria-label="Close menu"
          >
            <X className="h-6 w-6" />
          </button>

          <button 
            className={`hidden md:block transition-transform ${isCollapsed ? "rotate-180 absolute -right-3 top-7 rounded-full p-0.5 shadow-sm" : ""}`}
            style={{
              color: 'var(--pa-text-secondary)',
              ...(isCollapsed ? {
                background: 'var(--pa-bg-raised)',
                border: '0.5px solid var(--pa-border)',
              } : {}),
            }}
            type="button" 
            aria-label="Toggle menu"
            onClick={() => setIsCollapsed(!isCollapsed)}
          >
            <ChevronsLeft className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className={`flex-1 overflow-y-auto min-h-0 pb-2 ${isCollapsed ? "px-3" : "px-5"}`}>
        <div className="space-y-4">
          <div>
            <SectionLabel title="Create" isCollapsed={isCollapsed} />
            <div className="mt-1 space-y-0.5">
              <NavRow isCollapsed={isCollapsed} icon={<PlusCircle className="h-5 w-5" />} label="Generator" active={activeTab === 'editor' && !activePostId} onClick={() => { onNavigate('editor'); onNewPost(); }} />
              <NavRow isCollapsed={isCollapsed} icon={<PenSquare className="h-5 w-5" />} label="Editor" active={activeTab === 'editor' && !!activePostId} onClick={() => onNavigate('editor')} />
              <NavRow isCollapsed={isCollapsed} icon={<Megaphone className="h-5 w-5" />} label="Hooks" active={activeTab === 'hooks'} onClick={() => onNavigate('hooks')} />
            </div>
          </div>

          <div>
            <SectionLabel title="Discover" isCollapsed={isCollapsed} />
            <div className="mt-1 space-y-0.5">
              <NavRow isCollapsed={isCollapsed} icon={<Lightbulb className="h-5 w-5" />} label="Ideas" active={activeTab === 'ideas'} onClick={() => onNavigate('ideas')} />
              <NavRow isCollapsed={isCollapsed} icon={<Compass className="h-5 w-5" />} label="Inspirations" active={activeTab === 'inspirations'} onClick={() => onNavigate('inspirations')} />
            </div>
          </div>

          <div>
            <SectionLabel title="Manage" isCollapsed={isCollapsed} />
            <div className="mt-1 space-y-0.5 flex flex-col">
              <NavRow isCollapsed={isCollapsed} icon={<LayoutGrid className="h-5 w-5" />} label="My Posts" active={activeTab === 'myposts'} onClick={() => onNavigate('myposts')} />
              <NavRow isCollapsed={isCollapsed} icon={<CalendarDays className="h-5 w-5" />} label="Calendar" active={activeTab === 'calendar'} onClick={() => onNavigate('calendar')} />
            </div>
          </div>

          <div>
            <SectionLabel title="Monitor" isCollapsed={isCollapsed} />
            <div className="mt-1 space-y-0.5">
              <NavRow isCollapsed={isCollapsed} icon={<ChartLine className="h-5 w-5" />} label="Metrics" active={activeTab === 'metrics'} onClick={() => onNavigate('metrics')} />
              <NavRow isCollapsed={isCollapsed} icon={<MessageCircleMore className="h-5 w-5" />} label="Engagement" active={activeTab === 'engagement'} onClick={() => onNavigate('engagement')} />
            </div>
          </div>
        </div>
      </div>

      <div className={`pb-8 pt-4 space-y-3 relative shrink-0 mt-auto ${isCollapsed ? "px-2" : "px-5"}`}>
        {isPro && !isCollapsed && (
          <div
            style={{
              borderRadius: 'var(--pa-radius-lg)',
              border: '0.5px solid var(--pa-accent-border)',
              background: 'var(--pa-accent-subtle)',
              padding: '16px',
            }}
          >
            <div className="flex items-center gap-2" style={{ marginBottom: '12px' }}>
              <Sparkles className="h-4 w-4 text-[var(--pa-accent)]" />
              <p className="pa-badge-accent" style={{ padding: '2px 8px' }}>Pro Active Perks</p>
            </div>
            <div className="space-y-1.5 pl-0.5">
              {["Unlimited AI writing", "Advanced post scoring", "Smart trend engine", "LinkedIn publishing"].map((perk) => (
                <div key={perk} className="flex items-center gap-2" style={{ fontSize: '11px', color: 'var(--pa-text-secondary)', fontWeight: 500 }}>
                  <span style={{ color: 'var(--pa-accent)' }}>✓</span>
                  <span>{perk}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {isPro && isCollapsed && (
          <div
            style={{
              borderRadius: 'var(--pa-radius-md)',
              border: '0.5px solid var(--pa-accent-border)',
              background: 'var(--pa-accent-subtle)',
              padding: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            title="Aura+ Active Perks"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--pa-accent)]" />
          </div>
        )}

        <div className="relative pt-2 flex flex-col">
          {isUserMenuOpen && (
            <>
              <div 
                className="fixed inset-0 z-40" 
                onClick={() => setIsUserMenuOpen(false)}
              />
              <div
                style={{
                  background: 'var(--pa-bg-overlay)',
                  border: '0.5px solid var(--pa-border-strong)',
                  borderRadius: 'var(--pa-radius-lg)',
                }}
                className="absolute bottom-full left-0 mb-2 w-full shadow-lg overflow-hidden flex flex-col z-50 py-1 origin-bottom-left animate-in fade-in zoom-in-95 duration-150"
              >
                <div style={{ padding: '12px 16px', borderBottom: '0.5px solid var(--pa-border)' }}>
                  <p style={{ fontSize: '14px', fontWeight: 600, color: 'var(--pa-text-primary)' }}>{user?.displayName || "User"}</p>
                  <p style={{ fontSize: '12px', color: 'var(--pa-text-tertiary)' }} className="truncate">{user?.email || ""}</p>
                </div>
                
                <button
                  style={{ color: 'var(--pa-accent)', fontSize: '13px', padding: '8px 16px' }}
                  className="flex items-center gap-3 text-left transition-colors w-full hover:opacity-80"
                >
                  <DollarSign className="h-4 w-4" />
                  <span style={{ fontWeight: 600 }}>Earn with referrals</span>
                </button>
                <button 
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    window.dispatchEvent(new CustomEvent("open-getting-started"));
                  }}
                  style={{ color: 'var(--pa-text-secondary)', fontSize: '13px', padding: '8px 16px' }}
                  className="flex items-center gap-3 text-left transition-colors w-full hover:opacity-80"
                >
                  <BookOpen className="h-4 w-4" style={{ color: 'var(--pa-text-tertiary)' }} />
                  Getting started tutorials
                </button>
                <div className="px-2 py-1">
                  <button 
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      navigate('/billing');
                    }}
                    style={{
                      background: 'var(--pa-accent-subtle)',
                      color: 'var(--pa-text-secondary)',
                      fontSize: '13px',
                      padding: '8px',
                      borderRadius: 'var(--pa-radius-sm)',
                    }}
                    className="w-full flex items-center gap-3 text-left transition-colors hover:opacity-80"
                  >
                    <CreditCard className="h-4 w-4" style={{ color: 'var(--pa-text-tertiary)' }} />
                    Subscribe to a plan
                  </button>
                </div>
                <div className="px-2 py-1">
                  <button
                    style={{
                      background: 'var(--pa-accent-subtle)',
                      color: 'var(--pa-text-secondary)',
                      fontSize: '13px',
                      padding: '8px',
                      borderRadius: 'var(--pa-radius-sm)',
                    }}
                    className="w-full flex items-center justify-between text-left transition-colors hover:opacity-80"
                  >
                    <div className="flex items-center gap-3">
                      <Wand2 className="h-4 w-4" style={{ color: 'var(--pa-text-tertiary)' }} />
                      Finish AI setup
                    </div>
                    <div style={{ height: '8px', width: '8px', borderRadius: '50%', background: 'var(--pa-accent)' }} />
                  </button>
                </div>
                <button 
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    onNavigate('settings');
                  }}
                  style={{ color: 'var(--pa-text-secondary)', fontSize: '13px', padding: '8px 16px' }}
                  className="w-full flex items-center gap-3 text-left transition-colors hover:opacity-80"
                >
                  <Settings className="h-4 w-4" style={{ color: 'var(--pa-text-tertiary)' }} />
                  Account settings
                </button>
                <div style={{ borderTop: '0.5px solid var(--pa-border)', marginTop: '4px', paddingTop: '4px' }}>
                  <button
                    onClick={logOut}
                    style={{ color: 'var(--pa-text-secondary)', fontSize: '13px', padding: '8px 16px' }}
                    className="w-full flex items-center gap-3 text-left transition-colors hover:opacity-80"
                  >
                    <LogOut className="h-4 w-4" style={{ color: 'var(--pa-text-tertiary)' }} />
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
            style={{
              borderRadius: 'var(--pa-radius-md)',
              background: isUserMenuOpen && !isCollapsed ? 'var(--pa-bg-overlay)' : 'transparent',
              padding: '8px',
              transition: 'background 0.15s ease',
            }}
            className={`flex items-center ${isCollapsed ? "justify-center" : "justify-between -mx-2"}`}
            title={isCollapsed ? "Open user menu" : undefined}
          >
            <div className={`flex items-center gap-2.5 min-w-0 ${isCollapsed ? "justify-center" : ""}`}>
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt="Avatar"
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '50%',
                    border: '0.5px solid var(--pa-border)',
                    objectFit: 'cover',
                  }}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: 'var(--pa-accent-subtle)',
                  border: '0.5px solid var(--pa-accent-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--pa-accent)',
                  fontWeight: 500,
                  fontSize: '12px',
                }}>
                  {user?.displayName?.[0] || "A"}
                </div>
              )}
              {!isCollapsed && (
                <div className="min-w-0 text-left flex flex-col justify-center">
                  <p style={{ fontSize: '14px', fontWeight: 500, color: 'var(--pa-text-primary)', lineHeight: 1 }} className="truncate mb-1">{user?.displayName || "User"}</p>
                  <p style={{ fontSize: '11px', color: 'var(--pa-text-tertiary)', lineHeight: 1 }} className="truncate">{isPro ? "Pro plan" : "Free plan"}</p>
                </div>
              )}
            </div>
            {!isCollapsed && <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${isUserMenuOpen ? "rotate-180" : ""}`} style={{ color: 'var(--pa-text-tertiary)' }} />}
          </button>
        </div>
      </div>
    </aside>
  );
}
