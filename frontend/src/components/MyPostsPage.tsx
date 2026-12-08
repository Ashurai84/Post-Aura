import { Post } from "../types";
import { format } from "date-fns";
import { Trash2, Edit3 } from "lucide-react";
import { Button } from "./ui/button";

interface MyPostsPageProps {
  posts: Post[];
  onSelectPost: (id: string) => void;
  onDeletePost: (id: string) => void;
}

export function MyPostsPage({ posts, onSelectPost, onDeletePost }: MyPostsPageProps) {
  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-[var(--pa-bg-base)] h-full">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-normal font-heading italic tracking-tight text-[var(--pa-text-primary)]">My Posts</h1>
          <p className="text-xs text-[var(--pa-text-secondary)] mt-1 font-light">Manage and review all your generated posts.</p>
        </div>

        {posts.length === 0 ? (
          <div className="text-center py-20 bg-[var(--pa-bg-sunken)] border-[0.5px] border-dashed border-[var(--pa-border-strong)] rounded-[var(--pa-radius-md)]">
            <p className="text-xs text-[var(--pa-text-secondary)] font-light">You haven't generated any posts yet.</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <article
                key={post.id}
                className="bg-[var(--pa-bg-raised)] rounded-[var(--pa-radius-lg)] border-[0.5px] border-[var(--pa-border)] p-5 shadow-[var(--pa-shadow-sm)] hover:border-[var(--pa-accent-border)] transition-all flex flex-col h-64 group relative"
              >
                <button
                  type="button"
                  onClick={() => onSelectPost(post.id!)}
                  aria-label={`Open post ${post.topic || "untitled"}`}
                  className="absolute inset-0 w-full h-full rounded-[var(--pa-radius-lg)] bg-transparent border-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pa-accent)]"
                />
                <div className="relative z-10 flex items-center justify-between mb-3 pointer-events-none">
                  <span className="text-[10px] font-mono tracking-wider uppercase px-2.5 py-0.5 rounded-[var(--pa-radius-sm)] bg-[var(--pa-accent-subtle)] border-[0.5px] border-[var(--pa-accent-border)] text-[var(--pa-accent)]">
                    {post.audience || "General"}
                  </span>
                  <div className="pointer-events-auto flex opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit post ${post.topic || "untitled"}`}
                      className="h-7 w-7 text-[var(--pa-text-secondary)] hover:text-[var(--pa-accent)] hover:bg-[var(--pa-bg-overlay)] cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPost(post.id!);
                      }}
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete post ${post.topic || "untitled"}`}
                      className="h-7 w-7 text-[var(--pa-text-secondary)] hover:text-[var(--pa-error)] hover:bg-[var(--pa-error)]/10 cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (post.id) onDeletePost(post.id);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                <h3 className="relative z-10 pointer-events-none font-semibold text-base text-[var(--pa-text-primary)] leading-tight mb-2 line-clamp-2">{post.topic}</h3>

                <p className="relative z-10 pointer-events-none text-xs text-[var(--pa-text-secondary)] line-clamp-4 flex-1 mb-4 leading-relaxed">
                  {post.content.replace(/\*/g, '')}
                </p>

                <div className="relative z-10 pointer-events-none mt-auto pt-3 border-t-[0.5px] border-[var(--pa-border)] text-[10px] font-mono tracking-wider text-[var(--pa-text-tertiary)] flex justify-between items-center">
                  <span>{post.createdAt ? format(new Date(post.createdAt.seconds ? post.createdAt.seconds * 1000 : post.createdAt), "MMM d, yyyy") : "Recently"}</span>
                  <span className="capitalize">{post.tone || "Professional"}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
