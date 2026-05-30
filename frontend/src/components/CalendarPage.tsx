import { useMemo, useState } from "react";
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
    return "border-emerald-200 bg-emerald-50 text-emerald-800";
  }
  if (status === "scheduled") {
    return "border-amber-200 bg-amber-50 text-amber-800";
  }
  if (status === "failed") {
    return "border-rose-200 bg-rose-50 text-rose-800";
  }
  return "border-slate-200 bg-slate-100 text-slate-700";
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
      className={`rounded-lg transition ${statusStyles(status)}
        w-full md:px-2.5 md:py-2 md:text-left md:shadow-sm md:border md:hover:shadow-md
        p-1 flex items-center justify-center border-0 shadow-none hover:bg-black/5
      `}
      title={post.topic || "Your post"}
    >
      <div className="flex items-center justify-center md:gap-2 w-full">
        <span className="flex h-5 w-5 md:h-7 md:w-7 shrink-0 items-center justify-center rounded-md bg-transparent md:bg-white/70">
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
      onClick={(event) => event.stopPropagation()}
      className={`absolute left-4 z-50 w-64 rounded-2xl border border-border bg-white p-3 shadow-2xl ${
        placement === "above" ? "bottom-11" : "top-11"
      }`}
    >
      <p className="px-3 pb-2 pt-1 text-xs font-semibold text-muted-foreground">
        {format(day, "EEE, MMM d")}
      </p>
      {actions.map((action) => (
        <button
          key={action.label}
          type="button"
          disabled={action.disabled}
          onClick={(event) => {
            event.stopPropagation();
            if (!action.disabled) {
              action.onClick(day);
            }
          }}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold transition-all ${
            action.disabled
              ? "opacity-40 cursor-not-allowed text-muted-foreground/60 bg-slate-50/50"
              : "hover:bg-muted text-foreground"
          }`}
        >
          <span className={action.disabled ? "text-muted-foreground/50" : "text-muted-foreground"}>{action.icon}</span>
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
    <div className="flex h-full flex-1 flex-col overflow-hidden bg-[#f4f4f5]">
      <div className="shrink-0 px-4 md:px-8 py-4 md:py-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="overflow-hidden rounded-xl border border-border bg-white text-center shadow-sm shrink-0">
              <div className="bg-muted px-3 md:px-5 py-1.5 md:py-2 text-[10px] md:text-xs font-bold uppercase text-muted-foreground">
                {format(anchorDate, "MMM")}
              </div>
              <div className="px-3 md:px-5 py-1 md:py-2 text-xl md:text-2xl font-bold">{format(anchorDate, "d")}</div>
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight">{title}</h1>
              <p className="mt-0.5 text-xs md:text-sm text-muted-foreground">Plan, schedule, and review your LinkedIn content.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            <Button variant="outline" size="icon" className="h-11 w-11 rounded-xl bg-white shrink-0" onClick={goToday} title="Refresh calendar">
              <RefreshCw className="h-4 w-4" />
            </Button>
            <div className="flex flex-1 lg:flex-initial overflow-hidden rounded-xl border border-border bg-white shadow-sm">
              <Button variant="ghost" size="icon" className="h-11 w-12 rounded-none" onClick={goPrevious} title="Previous">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="ghost" className="h-11 flex-1 lg:flex-initial rounded-none border-x border-border px-3 md:px-7 text-xs md:text-base font-semibold" onClick={goToday}>
                {todayButtonText}
              </Button>
              <Button variant="ghost" size="icon" className="h-11 w-12 rounded-none" onClick={goNext} title="Next">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <button
              type="button"
              onClick={() => setView((current) => (current === "month" ? "week" : "month"))}
              className="flex h-11 w-full lg:w-40 items-center justify-between rounded-xl border border-border bg-white px-4 text-xs md:text-base font-semibold shadow-sm hover:bg-muted/50"
            >
              {view === "month" ? "Month" : "Week"}
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 px-2 md:px-8 pb-4 md:pb-8">
        <div className="h-full overflow-visible rounded-xl border border-border bg-white shadow-sm">
          {view === "month" ? (
            <>
              <div className="grid grid-cols-7 border-b border-border bg-white">
                {WEEK_DAYS.map((day) => (
                  <div key={day} className="border-r border-border py-2 md:py-4 text-center text-xs md:text-base font-bold last:border-r-0">
                    <span className="hidden sm:inline">{day}</span>
                    <span className="inline sm:hidden">{day.slice(0, 3)}</span>
                  </div>
                ))}
              </div>

              <div className="grid h-[calc(100%-57px)] grid-cols-7 auto-rows-fr bg-muted/40">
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
                      onClick={() => setOpenMenuDate(menuOpen ? null : key)}
                      className={`group relative min-h-0 border-b border-r border-border p-1 md:p-3 last:border-r-0 ${
                        muted
                          ? "bg-[repeating-linear-gradient(115deg,#fff_0,#fff_11px,#f1f1f3_12px,#f1f1f3_13px)] text-muted-foreground"
                          : isPast
                          ? "bg-slate-50/60 text-muted-foreground/60"
                          : "bg-white"
                      }`}
                    >
                      <div className="mb-1 md:mb-2 flex items-center justify-between">
                        <span className={`flex h-5 min-w-5 md:h-7 md:min-w-7 items-center justify-center rounded-lg px-1 md:px-2 text-[10px] md:text-sm font-semibold ${isToday(day) ? "bg-primary text-primary-foreground" : ""}`}>
                          {format(day, "d")}
                        </span>
                        {dayPosts.length === 0 && !muted && (
                          <span className="rounded-md p-0.5 md:p-1 text-muted-foreground opacity-0 transition group-hover:opacity-100 hidden sm:inline-block">
                            <Plus className="h-4 w-4" />
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        {dayPosts.slice(0, 3).map((post) => (
                          <PostCard key={post.id} post={post} onSelectPost={onSelectPost} />
                        ))}
                        {dayPosts.length > 3 && (
                          <p className="px-0.5 md:px-1 text-[8px] md:text-xs font-medium text-muted-foreground">+{dayPosts.length - 3} more</p>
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
            <div className="grid h-full grid-cols-7">
              {postsByDay.map(({ day, posts: dayPosts }, index) => {
                const key = format(day, "yyyy-MM-dd");
                const menuOpen = openMenuDate === key;

                return (
                  <div key={key} className="relative flex min-w-0 flex-col border-r border-border last:border-r-0">
                    <button
                      type="button"
                      onClick={() => setOpenMenuDate(menuOpen ? null : key)}
                      className="flex h-20 items-center justify-between border-b border-border px-5 text-left hover:bg-muted/40"
                    >
                      <div>
                        <p className="text-lg font-bold">{WEEK_DAYS[index]}</p>
                        <p className="text-sm text-muted-foreground">{format(day, "MMM d")}</p>
                      </div>
                      <span className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-lg font-bold ${isToday(day) ? "bg-primary text-primary-foreground" : ""}`}>
                        {format(day, "d")}
                      </span>
                    </button>

                    <div className="flex-1 space-y-3 p-4">
                      {dayPosts.length > 0 ? (
                        dayPosts.map((post) => <PostCard key={post.id} post={post} onSelectPost={onSelectPost} />)
                      ) : (
                        <button
                          type="button"
                          onClick={() => setOpenMenuDate(menuOpen ? null : key)}
                          className="flex h-28 w-full flex-col items-center justify-center rounded-xl border border-dashed border-border text-sm font-medium text-muted-foreground hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                        >
                          <CalendarDays className="mb-2 h-5 w-5" />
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
