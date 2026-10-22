import { User } from "firebase/auth";
import { BillingPage } from "./BillingPage";
import { Sidebar } from "./Sidebar";
import { Post } from "../types";

interface BillingRouteProps {
  user: User;
  posts: Post[];
  activePostId: string | null;
  setActivePostId: (id: string | null) => void;
  onDeletePost: (id: string) => void;
  isPro: boolean;
}

export default function BillingRoute({ user, posts, activePostId, setActivePostId, onDeletePost, isPro }: BillingRouteProps) {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background">
      <Sidebar
        posts={posts}
        activePostId={activePostId}
        onSelectPost={setActivePostId}
        onNewPost={() => setActivePostId(null)}
        onDeletePost={onDeletePost}
        user={user}
        onNavigate={(tab) => {
          if (tab !== "billing") window.location.href = "/dashboard";
        }}
        activeTab="billing"
        isPro={isPro}
      />
      <BillingPage />
    </div>
  );
}
