export interface DemoPost {
  id: string;
  topic: string;
  audience: string;
  tone: string;
  hook: string;
  body: string;
  takeaway: string;
  hashtags: string[];
  score: number;
  hookScore: number;
  likes: string;
  comments: string;
  reposts: string;
  status?: "draft" | "scheduled" | "published";
  scheduledFor?: string;
  createdAt: string;
}

export const DEMO_USER = {
  name: "Alex Rivera",
  sampleLabel: "Sample",
  headline: "Sample Persona · Editorial AI Workspace · 42k followers",
  initials: "AR",
  avatarBg: "from-amber-600 to-orange-700",
  email: "alex@example.com",
  isPro: true,
};

export const DEMO_RAW_IDEA =
  "I learned an important lesson building my first product, and I want to share it with my LinkedIn audience.";

export const INITIAL_POST: DemoPost = {
  id: "demo-post-1",
  topic: "First Product Launch Lesson",
  audience: "Founders & Creators",
  tone: "Conversational",
  hook: "I spent 3 weeks building my first product in complete silence.\nThen we launched to exactly zero users.",
  body: `Here is what nobody tells you about starting out:

1. Building in private feels safe, but it is dangerous.
2. 15 minutes talking to customers teaches you more than 3 weeks of code.
3. Distribution isn't an afterthought. It is the product.`,
  takeaway: "Don't wait for launch day to find out if anyone cares.",
  hashtags: ["#Startups", "#FounderJourney", "#BuildInPublic"],
  score: 88,
  hookScore: 88,
  likes: "840",
  comments: "92",
  reposts: "18",
  status: "draft",
  createdAt: "Just now",
};

export const REFINED_POST: DemoPost = {
  id: "demo-post-1",
  topic: "First Product Launch Lesson",
  audience: "Founders & Creators",
  tone: "High Authority & Punchy",
  hook: "I spent 3 weeks building in total silence.\nYesterday, we launched.\n\nResult: Exactly 0 users.",
  body: `Here is the brutal lesson every founder learns the hard way:

1. Code does not sell itself.
2. Silence does not build an audience.
3. Launching without conversations is pure hope, not strategy.

Instead of writing code this week, ask 10 target operators what hurts most in their current workflow.`,
  takeaway: "Distribution is not what you do after you build.\nDistribution is why you build.",
  hashtags: ["#Startups", "#FounderLessons", "#BuildInPublic"],
  score: 98,
  hookScore: 98,
  likes: "1,842",
  comments: "194",
  reposts: "48",
  status: "draft",
  createdAt: "Just now",
};

export const EXISTING_LIBRARY_POSTS: DemoPost[] = [
  {
    id: "lib-post-2",
    topic: "Engineering Management",
    audience: "Tech Leads",
    tone: "Analytical",
    hook: "The best engineering teams don't write more code. They delete more code.",
    body: "Every line of code you ship is a liability you must maintain for the next 3 years. Optimize for deletion velocity.",
    takeaway: "Simplicity is an active discipline.",
    hashtags: ["#SoftwareEngineering", "#TechLeadership"],
    score: 94,
    hookScore: 96,
    likes: "2,130",
    comments: "310",
    reposts: "64",
    status: "published",
    createdAt: "3 days ago",
  },
  {
    id: "lib-post-3",
    topic: "Product Pricing Strategy",
    audience: "SaaS Founders",
    tone: "Strategic",
    hook: "If nobody has called your software expensive yet, you are undercharging by at least 50%.",
    body: "Cheap pricing attracts customers who demand everything and value nothing. Price for commitment.",
    takeaway: "Price is a positioning statement, not just a number.",
    hashtags: ["#SaaS", "#Pricing", "#Growth"],
    score: 91,
    hookScore: 93,
    likes: "1,450",
    comments: "185",
    reposts: "33",
    status: "published",
    createdAt: "1 week ago",
  },
];

export interface SceneMeta {
  id: number;
  label: string;
  title: string;
  subtitle: string;
  startSec: number;
  endSec: number;
}

export const DEMO_SCENES: SceneMeta[] = [
  {
    id: 1,
    label: "1. Workspace",
    title: "Enter the Workspace",
    subtitle: "Clean, distraction-free dashboard ready for writing",
    startSec: 0,
    endSec: 5,
  },
  {
    id: 2,
    label: "2. Generate",
    title: "Idea → First Draft",
    subtitle: "Turn raw thoughts into an algorithm-optimized post",
    startSec: 5,
    endSec: 13,
  },
  {
    id: 3,
    label: "3. Refine",
    title: "Editorial Polish",
    subtitle: "Sharpen hook and boost score with one-click iteration",
    startSec: 13,
    endSec: 23,
  },
  {
    id: 4,
    label: "4. Save",
    title: "Organize Library",
    subtitle: "Instant save to personal My Posts archive",
    startSec: 23,
    endSec: 30,
  },
  {
    id: 5,
    label: "5. Schedule",
    title: "Calendar Distribution",
    subtitle: "Queue post for peak LinkedIn engagement slot",
    startSec: 30,
    endSec: 39,
  },
  {
    id: 6,
    label: "6. Payoff",
    title: "Authority Built",
    subtitle: "Write once. Be remembered. Zero AI slop.",
    startSec: 39,
    endSec: 45,
  },
];

export const TOTAL_DEMO_DURATION = 45; // 45 seconds total
