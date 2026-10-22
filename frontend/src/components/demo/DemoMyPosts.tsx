import React from "react";
import { Edit3, Trash2, Sparkles, Check, Bookmark } from "lucide-react";
import { DemoPost } from "./demoData";
import { motion } from "motion/react";

interface DemoMyPostsProps {
  posts: DemoPost[];
  highlightNewId?: string;
}

export const DemoMyPosts: React.FC<DemoMyPostsProps> = ({
  posts,
  highlightNewId = "demo-post-1",
}) => {
  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-10 bg-[var(--pa-bg-base)] h-full">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-normal font-heading italic tracking-tight text-[var(--pa-text-primary)]">
              My Posts
            </h1>
            <p className="text-xs text-[var(--pa-text-secondary)] mt-1 font-light">
              Manage, refine, and review all your generated posts.
            </p>
          </div>
          <span className="text-xs font-mono px-3 py-1 rounded-full bg-[var(--pa-bg-raised)] border border-[var(--pa-border)] text-[var(--pa-text-secondary)]">
            {posts.length} Posts Saved
          </span>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((post, idx) => {
            const isNewlySaved = post.id === highlightNewId && idx === 0;

            return (
              <motion.div
                key={post.id}
                layout
                initial={isNewlySaved ? { scale: 0.9, opacity: 0, y: 15 } : false}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className={`bg-[var(--pa-bg-raised)] rounded-[var(--pa-radius-lg)] border p-5 shadow-[var(--pa-shadow-sm)] flex flex-col h-64 relative select-none transition-all ${
                  isNewlySaved
                    ? "border-[var(--pa-accent)] shadow-[0_0_25px_rgba(206,80,39,0.2)]"
                    : "border-[var(--pa-border)]"
                }`}
              >
                {/* Top Badge Row */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono tracking-wider uppercase px-2.5 py-0.5 rounded-[var(--pa-radius-sm)] bg-[var(--pa-accent-subtle)] border border-[var(--pa-accent-border)] text-[var(--pa-accent)]">
                      {post.audience}
                    </span>
                    {isNewlySaved && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center gap-1">
                        <Check className="h-2.5 w-2.5" />
                        <span>Saved</span>
                      </span>
                    )}
                  </div>

                  <span className="text-[11px] font-mono font-bold text-[var(--pa-accent)]">
                    Score: {post.score}
                  </span>
                </div>

                {/* Content preview */}
                <div className="flex-1 overflow-hidden space-y-1.5">
                  <p className="text-xs font-semibold text-[var(--pa-text-primary)] line-clamp-2">
                    {post.hook}
                  </p>
                  <p className="text-[11px] text-[var(--pa-text-tertiary)] font-light line-clamp-3">
                    {post.body}
                  </p>
                </div>

                {/* Footer Metadata */}
                <div className="pt-3 border-t border-[var(--pa-border)] flex items-center justify-between text-[11px] font-mono text-[var(--pa-text-tertiary)]">
                  <span>{post.createdAt}</span>
                  <div className="flex items-center gap-2 text-[var(--pa-text-secondary)]">
                    <Edit3 className="h-3.5 w-3.5 hover:text-[var(--pa-accent)] cursor-pointer" />
                    <Trash2 className="h-3.5 w-3.5 hover:text-red-400 cursor-pointer" />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
