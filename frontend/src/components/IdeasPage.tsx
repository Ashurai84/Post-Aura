import { useMemo, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CalendarPlus,
  Lightbulb,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

type IdeaType = "Actionable" | "Story" | "Opinion" | "Case study" | "Promotional";

interface Idea {
  id: string;
  title: string;
  angle: string;
  type: IdeaType;
  prompt: string;
}

interface IdeasPageProps {
  onUseIdea: (idea: string) => void;
  onScheduleIdea: (idea: string) => void;
}

const TYPE_OPTIONS: IdeaType[] = ["Actionable", "Story", "Opinion", "Case study", "Promotional"];

const IDEA_TEMPLATES: Array<Omit<Idea, "id">> = [
  {
    title: "The mistake most people make with {topic}",
    angle: "Call out a common mistake, then give a practical correction.",
    type: "Actionable",
    prompt: "Write a LinkedIn post about the biggest mistake people make with {topic}, why it happens, and a practical way to fix it.",
  },
  {
    title: "What I changed my mind about in {topic}",
    angle: "Build trust by showing a thoughtful shift in perspective.",
    type: "Story",
    prompt: "Write a personal LinkedIn post about something I changed my mind about in {topic}, what caused the shift, and what I believe now.",
  },
  {
    title: "A strong opinion about {topic}",
    angle: "Use a clear point of view without sounding hostile.",
    type: "Opinion",
    prompt: "Write a LinkedIn post with a clear, defensible opinion about {topic}. Make it sharp, useful, and respectful.",
  },
  {
    title: "A before-and-after lesson from {topic}",
    angle: "Show a visible transformation with a lesson readers can reuse.",
    type: "Case study",
    prompt: "Write a LinkedIn post showing a before-and-after transformation related to {topic}, including the exact lesson learned.",
  },
  {
    title: "The simple framework I use for {topic}",
    angle: "Turn expertise into a memorable repeatable method.",
    type: "Actionable",
    prompt: "Write a LinkedIn post introducing a simple framework for {topic}, with 3 steps and a practical example.",
  },
  {
    title: "Why {topic} is harder than it looks",
    angle: "Name hidden complexity and make the reader feel understood.",
    type: "Opinion",
    prompt: "Write a LinkedIn post explaining why {topic} is harder than it looks, what most people miss, and how to approach it better.",
  },
  {
    title: "A client-style lesson from {topic}",
    angle: "Use a concrete business lesson without overclaiming.",
    type: "Case study",
    prompt: "Write a LinkedIn case-study style post about a useful business lesson from {topic}. Keep it specific and credible.",
  },
  {
    title: "Soft launch: what I am building around {topic}",
    angle: "Share progress, invite feedback, and avoid sounding salesy.",
    type: "Promotional",
    prompt: "Write a LinkedIn post softly announcing something I am building around {topic}, why it matters, and asking for thoughtful feedback.",
  },
];

function hydrateTemplate(template: Omit<Idea, "id">, topic: string, index: number): Idea {
  const cleanTopic = topic.trim() || "LinkedIn content growth";
  return {
    ...template,
    id: `${index}-${cleanTopic.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    title: template.title.replaceAll("{topic}", cleanTopic),
    prompt: template.prompt.replaceAll("{topic}", cleanTopic),
  };
}

export function IdeasPage({ onUseIdea, onScheduleIdea }: IdeasPageProps) {
  const [topic, setTopic] = useState("LinkedIn content growth");
  const [activeType, setActiveType] = useState<IdeaType | "All">("All");
  const [pinnedIdeas, setPinnedIdeas] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("postaura_pinned_ideas") || "[]");
    } catch {
      return [];
    }
  });

  const ideas = useMemo(() => {
    const generated = IDEA_TEMPLATES.map((template, index) => hydrateTemplate(template, topic, index));
    return activeType === "All" ? generated : generated.filter((idea) => idea.type === activeType);
  }, [topic, activeType]);

  const togglePin = (idea: Idea) => {
    const next = pinnedIdeas.includes(idea.prompt)
      ? pinnedIdeas.filter((pinned) => pinned !== idea.prompt)
      : [idea.prompt, ...pinnedIdeas].slice(0, 12);
    setPinnedIdeas(next);
    localStorage.setItem("postaura_pinned_ideas", JSON.stringify(next));
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--pa-bg-base)] h-full">
      <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-[var(--pa-radius-sm)] border-[0.5px] border-[var(--pa-accent-border)] bg-[var(--pa-accent-subtle)] px-2.5 py-1 text-[11px] font-mono uppercase tracking-wider text-[var(--pa-accent)]">
              <Lightbulb className="h-3.5 w-3.5" />
              Idea engine
            </div>
            <div>
              <h1 className="text-3xl font-normal tracking-tight font-heading italic text-[var(--pa-text-primary)]">Plan what to post next</h1>
              <p className="text-[var(--pa-text-secondary)] mt-1 font-light">
                Turn a topic into original LinkedIn angles, then send the strongest idea into the editor.
              </p>
            </div>
          </div>

          <div className="w-full lg:w-[460px] rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-raised)] p-4 shadow-[var(--pa-shadow-sm)]">
            <label className="text-[10px] font-mono tracking-wider uppercase text-[var(--pa-text-tertiary)] px-1">Topic or theme</label>
            <div className="mt-2 flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pa-text-secondary)]" />
                <Input
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  placeholder="e.g. AI tools for founders"
                  className="h-11 rounded-[var(--pa-radius-md)] pl-9 border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-sunken)] text-[var(--pa-text-primary)]"
                />
              </div>
              <Button className="h-11 rounded-[var(--pa-radius-md)] bg-[var(--pa-accent)] hover:bg-[var(--pa-accent-hover)] text-white">
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {["All", ...TYPE_OPTIONS].map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setActiveType(type as IdeaType | "All")}
              className={`rounded-[var(--pa-radius-sm)] border-[0.5px] px-3.5 py-1.5 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                activeType === type
                  ? "border-[var(--pa-accent)] bg-[var(--pa-accent-subtle)] text-[var(--pa-accent)]"
                  : "border-[var(--pa-border)] bg-[var(--pa-bg-raised)] text-[var(--pa-text-secondary)] hover:bg-[var(--pa-bg-overlay)]"
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="grid gap-4 md:grid-cols-2">
            {ideas.map((idea) => {
              const pinned = pinnedIdeas.includes(idea.prompt);
              return (
                <article key={idea.id} className="rounded-[var(--pa-radius-lg)] border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-raised)] p-5 shadow-[var(--pa-shadow-sm)]">
                  <div className="flex items-start justify-between gap-3">
                    <span className="rounded-[var(--pa-radius-sm)] bg-[var(--pa-bg-overlay)] px-2.5 py-0.5 text-[10px] font-mono tracking-wider uppercase text-[var(--pa-text-secondary)]">
                      {idea.type}
                    </span>
                    <button
                      type="button"
                      onClick={() => togglePin(idea)}
                      className="rounded-[var(--pa-radius-sm)] p-2 text-[var(--pa-text-secondary)] hover:bg-[var(--pa-accent-subtle)] hover:text-[var(--pa-accent)] transition-colors cursor-pointer"
                      aria-label={pinned ? "Unpin idea" : "Pin idea"}
                    >
                      {pinned ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                    </button>
                  </div>
                  <h2 className="mt-4 text-base font-semibold leading-tight text-[var(--pa-text-primary)]">{idea.title}</h2>
                  <p className="mt-2 text-xs leading-5 text-[var(--pa-text-secondary)]">{idea.angle}</p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Button
                      onClick={() => onUseIdea(idea.prompt)}
                      className="rounded-[var(--pa-radius-md)] bg-[var(--pa-accent)] hover:bg-[var(--pa-accent-hover)] text-white"
                    >
                      Create post
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                    <Button
                      onClick={() => onScheduleIdea(idea.prompt)}
                      className="rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border-strong)] bg-transparent text-[var(--pa-text-secondary)] hover:bg-[var(--pa-bg-overlay)]"
                    >
                      <CalendarPlus className="h-4 w-4 mr-2" />
                      Schedule idea
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>

          <aside className="rounded-[var(--pa-radius-lg)] border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-raised)] p-5 shadow-[var(--pa-shadow-sm)] h-fit">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[var(--pa-accent)]" />
              <h2 className="font-semibold text-[var(--pa-text-primary)]">Pinned ideas</h2>
            </div>
            <div className="mt-4 space-y-3">
              {pinnedIdeas.length === 0 ? (
                <p className="text-xs leading-relaxed text-[var(--pa-text-secondary)] font-light">
                  Pin ideas you may want to reuse later. Keep this as your lightweight content backlog.
                </p>
              ) : (
                pinnedIdeas.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => onUseIdea(idea)}
                    className="w-full rounded-[var(--pa-radius-md)] border-[0.5px] border-[var(--pa-border)] bg-[var(--pa-bg-sunken)] p-3 text-left text-xs leading-relaxed text-[var(--pa-text-secondary)] hover:border-[var(--pa-accent-border)] hover:bg-[var(--pa-accent-subtle)] hover:text-[var(--pa-accent)] transition-all cursor-pointer"
                  >
                    {idea}
                  </button>
                ))
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
