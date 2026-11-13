import { useEffect, useMemo, useState } from "react";
import { Post } from "../types";
import {
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import {
  AlertTriangle,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ImageIcon,
  Lightbulb,
  Plus,
  RefreshCw,
} from "lucide-react";
import { Button } from "./ui/button";

type CalendarView = "month" | "week";

interface CalendarPageProps {
  posts: Post[];
  onSelectPost: (id: string) => void;
  onCreatePost: (date: Date) => void;
  onSchedulePost: (date: Date) => void;
  onInsertIdea: (date: Date) => void;
}

const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function toDate(value: any): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value.toDate === "function") return value.toDate();
  if (typeof value.seconds === "number") return new Date(value.seconds * 1000);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getPostDate(post: Post): Date {
  return toDate(post.scheduledAt) || toDate(post.publishedAt) || toDate(post.createdAt) || new Date();
}

function getPostStatus(post: Post): NonNullable<Post["status"]> | "draft" {
  if (post.status) return post.status;
  if (post.publishedAt || post.linkedinPostId) return "published";
  return "draft";
}

function isPastDay(day: Date): boolean {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(day);
  target.setHours(0, 0, 0, 0);
  return target.getTime() < today.getTime();
}

function statusStyles(status: ReturnType<typeof getPostStatus>) {
  if (status === "published") {
    return "border-[0.5px] border-[rgba(59,109,17,0.2)] bg-[rgba(59,109,17,0.06)] text-[var(--pa-success)]";
  }
  if (status === "scheduled") {
    return "border-[0.5px] border-[var(--pa-accent-border)] bg-[var(--pa-accent-subtle)] text-[var(--pa-accent)]";
  }
  if (status === "failed") {
    return "border-[0.5px] border-[rgba(163,45,45,0.2)] bg-[rgba(163,45,45,0.06)] text-[var(--pa-error)]";
  }
  return "border-[0.5px] border-[var(--pa-border-strong)] bg-[var(--pa-bg-sunken)] text-[var(--pa-text-secondary)]";
}

function StatusIcon({ status }: { status: ReturnType<typeof getPostStatus> }) {
  if (status === "published") return <CheckCircle2 className="h-3 w-3 md:h-3.5 md:w-3.5" />;
  if (status === "scheduled") return <Clock3 className="h-3 w-3 md:h-3.5 md:w-3.5" />;
  if (status === "failed") return <AlertTriangle className="h-3 w-3 md:h-3.5 md:w-3.5" />;
  return <ImageIcon className="h-3 w-3 md:h-3.5 md:w-3.5" />;
}

function PostCard({ post, onSelectPost }: { post: Post; onSelectPost: (id: string) => void }) {
  const status = getPostStatus(post);
  const date = getPostDate(post);

  return (
    <button
      type="button"
      onClick={() => post.id && onSelectPost(post.id)}
      className={`rounded-[var(--pa-radius-sm)] transition ${statusStyles(status)}
        w-full md:px-2.5 md:py-2 md:text-left md:shadow-[var(--pa-shadow-sm)] md:border-[0.5px]
        p-1 flex items-center justify-center border-0 shadow-none hover:bg-[var(--pa-bg-overlay)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)]
      `}
      title={post.topic || "Your post"}
    >
      <div className="flex items-center justify-center md:gap-2 w-full">
        <span className="flex h-5 w-5 md:h-7 md:w-7 shrink-0 items-center justify-center rounded-md bg-transparent md:bg-[var(--pa-bg-sunken)]">
          <StatusIcon status={status} />
        </span>
        <div className="hidden md:block min-w-0">
          <p className="truncate text-xs font-semibold">{post.topic || "Your post"}</p>
          <p className="mt-0.5 text-[10px] capitalize opacity-75">
            {status} {status === "scheduled" ? format(date, "h:mm a") : ""}
          </p>
        </div>
      </div>
    </button>
  );
}

function DayActionMenu({
  day,
  placement = "below",
  onCreatePost,
  onSchedulePost,
  onInsertIdea,
}: {
  day: Date;
  placement?: "below" | "above";
  onCreatePost: (date: Date) => void;
  onSchedulePost: (date: Date) => void;
  onInsertIdea: (date: Date) => void;
}) {
  const isPast = isPastDay(day);

  const actions = [
    { label: "Create a post", icon: <Plus className="h-4 w-4" />, onClick: onCreatePost, disabled: isPast },
    { label: "Schedule a post", icon: <CalendarPlus className="h-4 w-4" />, onClick: onSchedulePost, disabled: isPast },
    { label: "Insert an idea", icon: <Lightbulb className="h-4 w-4" />, onClick: onInsertIdea, disabled: false },
  ];

  return (
    <div
      role="menu"
      aria-label={`Actions for ${format(day, "EEEE, MMMM d")}`}
      className={`absolute left-4 z-50 w-64 rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border-strong)] bg-[var(--pa-bg-elevated)] p-3 shadow-[var(--pa-shadow-md)] ${placement === "above" ? "bottom-11" : "top-11"
        }`}
    >
      <p className="px-3 pb-2 pt-1 text-[10px] font-mono tracking-wider uppercase text-[var(--pa-text-secondary)]">
        {format(day, "EEE, MMM d")}
      </p>
      {actions.map((action) => (
        <button
          key={action.label}
          type="button"
          role="menuitem"
          disabled={action.disabled}
          onClick={(event) => {
            event.stopPropagation();
            if (!action.disabled) {
              action.onClick(day);
            }
          }}
          className={`flex w-full items-center gap-3 rounded-[var(--pa-radius-sm)] px-3 py-3 text-left text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)] ${action.disabled
              ? "opacity-30 cursor-not-allowed text-[var(--pa-text-disabled)]"
              : "hover:bg-[var(--pa-bg-overlay)] text-[var(--pa-text-primary)]"
            }`}
        >
          <span className={action.disabled ? "text-[var(--pa-text-disabled)]" : "text-[var(--pa-text-secondary)]"}>{action.icon}</span>
          {action.label}
        </button>
      ))}
    </div>
  );
}

export function CalendarPage({ posts, onSelectPost, onCreatePost, onSchedulePost, onInsertIdea }: CalendarPageProps) {
  const [anchorDate, setAnchorDate] = useState(new Date());
  const [view, setView] = useState<CalendarView>("month");
  const [openMenuDate, setOpenMenuDate] = useState<string | null>(null);

  useEffect(() => {
    if (!openMenuDate) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenuDate(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [openMenuDate]);

  const visibleDays = useMemo(() => {
    if (view === "week") {
      const start = startOfWeek(anchorDate, { weekStartsOn: 1 });
      const end = endOfWeek(anchorDate, { weekStartsOn: 1 });
      return eachDayOfInterval({ start, end });
    }

    const start = startOfWeek(startOfMonth(anchorDate), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(anchorDate), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [anchorDate, view]);

  const postsByDay = useMemo(() => {
    return visibleDays.map((day) => ({
      day,
      posts: posts
        .filter((post) => isSameDay(getPostDate(post), day))
        .sort((a, b) => getPostDate(a).getTime() - getPostDate(b).getTime()),
    }));
  }, [posts, visibleDays]);

  const goPrevious = () => setAnchorDate((date) => (view === "month" ? subMonths(date, 1) : subWeeks(date, 1)));
  const goNext = () => setAnchorDate((date) => (view === "month" ? addMonths(date, 1) : addWeeks(date, 1)));
  const goToday = () => setAnchorDate(new Date());

  const todayButtonText = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const anchor = new Date(anchorDate);
    anchor.setHours(0, 0, 0, 0);

    // If anchor is exactly yesterday
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (isSameDay(anchor, yesterday)) {
      return "Yesterday";
    }

    // If anchor is exactly tomorrow
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    if (isSameDay(anchor, tomorrow)) {
      return "Tomorrow";
    }

    if (view === "month") {
      if (isSameMonth(anchor, today)) {
        return "Today";
      }
      const prevMonth = subMonths(today, 1);
      if (isSameMonth(anchor, prevMonth)) {
        return "Last Month";
      }
      const nextMonth = addMonths(today, 1);
      if (isSameMonth(anchor, nextMonth)) {
        return "Next Month";
      }
    } else if (view === "week") {
      const todayStartOfWeek = startOfWeek(today, { weekStartsOn: 1 });
      const anchorStartOfWeek = startOfWeek(anchor, { weekStartsOn: 1 });

      if (isSameDay(todayStartOfWeek, anchorStartOfWeek)) {
        return "Today";
      }
      const prevWeekStart = startOfWeek(subWeeks(today, 1), { weekStartsOn: 1 });
      if (isSameDay(anchorStartOfWeek, prevWeekStart)) {
        return "Last Week";
      }
      const nextWeekStart = startOfWeek(addWeeks(today, 1), { weekStartsOn: 1 });
      if (isSameDay(anchorStartOfWeek, nextWeekStart)) {
        return "Next Week";
      }
    }

    return "Today";
  }, [anchorDate, view]);

  const title = view === "month"
    ? format(anchorDate, "MMMM yyyy")
    : `${format(visibleDays[0], "MMM d")} - ${format(visibleDays[6], "MMM d, yyyy")}`;

  return (
    <div className="flex h-full flex-1 flex-col overflow-hidden bg-[var(--pa-bg-base)]">
      <div className="shrink-0 px-4 md:px-8 py-4 md:py-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="overflow-hidden rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border-strong)] bg-[var(--pa-bg-raised)] text-center shadow-[var(--pa-shadow-sm)] shrink-0">
              <div className="bg-[var(--pa-bg-sunken)] border-b-[0.5px] border-[var(--pa-border)] px-3 md:px-5 py-1.5 md:py-2 text-[10px] md:text-xs font-mono uppercase tracking-wider text-[var(--pa-text-secondary)]">
                {format(anchorDate, "MMM")}
              </div>
              <div className="px-3 md:px-5 py-1 md:py-2 text-xl md:text-2xl font-semibold text-[var(--pa-text-primary)]">{format(anchorDate, "d")}</div>
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-normal tracking-tight font-heading italic text-[var(--pa-text-primary)]">{title}</h1>
              <p className="mt-0.5 text-xs md:text-sm text-[var(--pa-text-secondary)]">Plan, schedule, and review your LinkedIn content.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            <Button variant="outline" size="icon" className="h-11 w-11 rounded-[var(--pa-radius-md)] bg-[var(--pa-bg-raised)] hover:bg-[var(--pa-bg-overlay)] border-[0.5px] border-[var(--pa-border)] text-[var(--pa-text-primary)] shrink-0" onClick={goToday} title="Refresh calendar">
              <RefreshCw className="h-4 w-4" />
            </Button>
            <div className="flex flex-1 lg:flex-initial overflow-hidden rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-raised)] shadow-[var(--pa-shadow-sm)]">
              <Button variant="ghost" size="icon" className="h-11 w-12 rounded-none hover:bg-[var(--pa-bg-overlay)] text-[var(--pa-text-primary)]" onClick={goPrevious} title="Previous">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="ghost" className="h-11 flex-1 lg:flex-initial rounded-none border-x-[0.5px] border-[var(--pa-border)] px-3 md:px-7 text-xs md:text-base font-semibold hover:bg-[var(--pa-bg-overlay)] text-[var(--pa-text-primary)]" onClick={goToday}>
                {todayButtonText}
              </Button>
              <Button variant="ghost" size="icon" className="h-11 w-12 rounded-none hover:bg-[var(--pa-bg-overlay)] text-[var(--pa-text-primary)]" onClick={goNext} title="Next">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <button
              type="button"
              onClick={() => setView((current) => (current === "month" ? "week" : "month"))}
              className="flex h-11 w-full lg:w-40 items-center justify-between rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-raised)] px-4 text-xs md:text-base font-medium text-[var(--pa-text-primary)] shadow-[var(--pa-shadow-sm)] hover:bg-[var(--pa-bg-overlay)] transition"
            >
              {view === "month" ? "Month" : "Week"}
              <ChevronDown className="h-4 w-4 text-[var(--pa-text-secondary)]" />
            </button>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 px-2 md:px-8 pb-4 md:pb-8">
        <div className="h-full overflow-visible rounded-[var(--pa-radius-lg)] border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-raised)] shadow-[var(--pa-shadow-sm)]">
          {view === "month" ? (
            <>
              <div className="grid grid-cols-7 border-b-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-raised)]">
                {WEEK_DAYS.map((day) => (
                  <div key={day} className="border-r-[0.5px] border-[var(--pa-border)] py-3 text-center text-xs font-mono uppercase tracking-wider text-[var(--pa-text-secondary)] last:border-r-0">
                    <span className="hidden sm:inline">{day}</span>
                    <span className="inline sm:hidden">{day.slice(0, 3)}</span>
                  </div>
                ))}
              </div>

              <div className="grid h-[calc(100%-49px)] grid-cols-7 auto-rows-fr bg-[var(--pa-bg-sunken)]">
                {postsByDay.map(({ day, posts: dayPosts }, index) => {
                  const key = format(day, "yyyy-MM-dd");
                  const muted = !isSameMonth(day, anchorDate);
                  const isPast = isPastDay(day);
                  const menuOpen = openMenuDate === key;
                  const rowIndex = Math.floor(index / 7);
                  const rowCount = Math.ceil(postsByDay.length / 7);
                  const menuPlacement = rowIndex >= rowCount - 2 ? "above" : "below";

                  return (
                    <div
                      key={key}
                      className={`group relative min-h-0 border-b-[0.5px] border-r-[0.5px] border-[var(--pa-border)] p-1.5 md:p-3 last:border-r-0 transition-colors ${muted
                          ? "bg-[repeating-linear-gradient(115deg,var(--pa-bg-sunken)_0,var(--pa-bg-sunken)_11px,var(--pa-bg-base)_12px,var(--pa-bg-base)_13px)] text-[var(--pa-text-disabled)]"
                          : isPast
                            ? "bg-[var(--pa-bg-sunken)]/40 text-[var(--pa-text-secondary)]/50"
                            : "bg-[var(--pa-bg-raised)] text-[var(--pa-text-primary)] hover:bg-[var(--pa-bg-overlay)]/40"
                        }`}
                    >
                      <button
                        type="button"
                        aria-label={`Day actions for ${format(day, "EEEE, MMMM d")}`}
                        aria-expanded={menuOpen}
                        onClick={() => setOpenMenuDate(menuOpen ? null : key)}
                        className="absolute inset-0 w-full h-full bg-transparent border-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--pa-accent)]"
                      />
                      <div className="relative z-10 pointer-events-none mb-1 md:mb-2 flex items-center justify-between">
                        <span className={`flex h-5 min-w-5 md:h-7 md:min-w-7 items-center justify-center rounded-[var(--pa-radius-sm)] px-1 md:px-2 text-[10px] md:text-sm font-semibold ${isToday(day) ? "bg-[var(--pa-accent)] text-white" : ""}`}>
                          {format(day, "d")}
                        </span>
                        {dayPosts.length === 0 && !muted && (
                          <span className="rounded-[var(--pa-radius-sm)] p-0.5 md:p-1 text-[var(--pa-text-secondary)] opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100 hidden sm:inline-block">
                            <Plus className="h-4 w-4" aria-hidden="true" />
                          </span>
                        )}
                      </div>

                      <div className="relative z-10 space-y-1">
                        {dayPosts.slice(0, 3).map((post) => (
                          <PostCard key={post.id} post={post} onSelectPost={onSelectPost} />
                        ))}
                        {dayPosts.length > 3 && (
                          <p className="px-0.5 md:px-1 text-[8px] md:text-[10px] font-medium text-[var(--pa-text-secondary)] pointer-events-none">+{dayPosts.length - 3} more</p>
                        )}
                      </div>

                      {menuOpen && (
                        <DayActionMenu
                          day={day}
                          placement={menuPlacement}
                          onCreatePost={onCreatePost}
                          onSchedulePost={onSchedulePost}
                          onInsertIdea={onInsertIdea}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="grid h-full grid-cols-7 bg-[var(--pa-bg-sunken)]">
              {postsByDay.map(({ day, posts: dayPosts }, index) => {
                const key = format(day, "yyyy-MM-dd");
                const menuOpen = openMenuDate === key;

                return (
                  <div key={key} className="relative flex min-w-0 flex-col border-r-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-raised)] last:border-r-0">
                    <button
                      type="button"
                      aria-expanded={menuOpen}
                      onClick={() => setOpenMenuDate(menuOpen ? null : key)}
                      className="flex h-20 items-center justify-between border-b-[0.5px] border-[var(--pa-border)] px-5 text-left hover:bg-[var(--pa-bg-overlay)]/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--pa-accent)]"
                    >
                      <div>
                        <p className="text-base font-semibold text-[var(--pa-text-primary)]">{WEEK_DAYS[index]}</p>
                        <p className="text-xs text-[var(--pa-text-secondary)] font-mono">{format(day, "MMM d")}</p>
                      </div>
                      <span className={`flex h-8 min-w-8 items-center justify-center rounded-[var(--pa-radius-sm)] px-2 text-base font-semibold ${isToday(day) ? "bg-[var(--pa-accent)] text-white" : ""}`}>
                        {format(day, "d")}
                      </span>
                    </button>

                    <div className="flex-1 space-y-3 p-4">
                      {dayPosts.length > 0 ? (
                        dayPosts.map((post) => <PostCard key={post.id} post={post} onSelectPost={onSelectPost} />)
                      ) : (
                        <button
                          type="button"
                          aria-expanded={menuOpen}
                          onClick={() => setOpenMenuDate(menuOpen ? null : key)}
                          className="flex h-28 w-full flex-col items-center justify-center rounded-[var(--pa-radius-md)] border-[0.5px] border-dashed border-[var(--pa-border-strong)] bg-[var(--pa-bg-sunken)] text-xs font-medium text-[var(--pa-text-secondary)] hover:border-[var(--pa-accent)] hover:bg-[var(--pa-accent-subtle)] hover:text-[var(--pa-accent)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)]"
                        >
                          <CalendarDays className="mb-2 h-5 w-5 text-[var(--pa-text-secondary)]" />
                          Add content
                        </button>
                      )}
                    </div>

                    {menuOpen && (
                      <DayActionMenu
                        day={day}
                        placement={index >= 5 ? "above" : "below"}
                        onCreatePost={onCreatePost}
                        onSchedulePost={onSchedulePost}
                        onInsertIdea={onInsertIdea}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
