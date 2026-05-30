import { useState } from "react";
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
    <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-muted/10 h-full">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Posts</h1>
          <p className="text-muted-foreground mt-1">Manage and review all your generated posts.</p>
        </div>

        {posts.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-border/60">
            <p className="text-muted-foreground">You haven't generated any posts yet.</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <div 
                key={post.id} 
                className="bg-white rounded-2xl border border-border p-5 shadow-sm hover:shadow-md transition-all flex flex-col h-64 group relative cursor-pointer"
                onClick={() => onSelectPost(post.id!)}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary">
                    {post.audience || "General"}
                  </span>
                  <div className="flex opacity-0 group-hover:opacity-100 transition-opacity gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPost(post.id!);
                      }}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (post.id) onDeletePost(post.id);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                
                <h3 className="font-bold text-base leading-tight mb-2 line-clamp-2">{post.topic}</h3>
                
                <p className="text-sm text-muted-foreground line-clamp-4 flex-1 mb-4">
                  {post.content.replace(/\*/g, '')}
                </p>
                
                <div className="mt-auto pt-3 border-t text-xs text-muted-foreground flex justify-between items-center">
                  <span>{post.createdAt ? format(new Date(post.createdAt.seconds ? post.createdAt.seconds * 1000 : post.createdAt), "MMM d, yyyy") : "Recently"}</span>
                  <span className="capitalize">{post.tone || "Professional"}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
