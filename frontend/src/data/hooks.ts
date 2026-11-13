export interface HookFormula {
  formula: string;
  example: string;
}

export interface HookCategory {
  title: string;
  icon: string;
  hooks: HookFormula[];
}

export const HOOK_CATEGORIES: HookCategory[] = [
  {
    title: "Bold Hooks",
    icon: "🔥",
    hooks: [
      {
        formula: "I was wrong about [X].",
        example: "I was wrong about remote work. After 3 years of defending it, I realize we lost something massive: spontaneous learning."
      },
      {
        formula: "Hot take: [opinion]",
        example: "Hot take: Side projects are a waste of time for junior devs. You don't need another generic todo app. You need one real project with real users."
      },
      {
        formula: "Nobody talks about [X].",
        example: "Nobody talks about the loneliness of being a solo founder. Everyone celebrates the seed round, but nobody mentions the 14-hour Sundays alone."
      },
      {
        formula: "Stop doing [X]. Do [Y] instead.",
        example: "Stop sending 50 generic job applications a day. Do this instead: write 3 highly tailored, value-first teardowns for your top 3 companies."
      },
      {
        formula: "Unpopular opinion: [opinion]",
        example: "Unpopular opinion: You don't need a computer science degree to earn 6-figures. You just need high agency and a solid Github portfolio."
      }
    ]
  },
  {
    title: "Story Hooks",
    icon: "📖",
    hooks: [
      {
        formula: "[X] months ago I had [problem].",
        example: "6 months ago I had exactly 0 followers and 0 leads. I was sending cold DMs daily and getting completely ignored. Here is what changed."
      },
      {
        formula: "My [mentor] told me something I'll never forget.",
        example: "My engineering lead told me something 5 years ago that completely changed how I write code: 'Make it work, make it right, make it fast.'"
      },
      {
        formula: "I failed at [X]. Here's why.",
        example: "I failed at my first SaaS launch. I spent 4 months coding in secret, launched on ProductHunt, and got exactly 0 signups. Here's why."
      },
      {
        formula: "I almost quit [thing] until...",
        example: "I almost quit web development last year. The constant shift of frameworks felt like running on a treadmill. Then I built a tool purely for myself."
      },
      {
        formula: "This changed how I think about [X].",
        example: "This simple visual changed how I think about system design. If you struggle with caching, here's a 2-minute breakdown."
      }
    ]
  },
  {
    title: "Data Hooks",
    icon: "📊",
    hooks: [
      {
        formula: "[Number] things about [topic].",
        example: "5 harsh truths about coding bootcamps. Before you spend $15,000 on a 12-week course, here is what you need to know."
      },
      {
        formula: "I did [X] for [N] days.",
        example: "I wrote code every single day for 100 days. No weekends off, no sick days. Here's exactly how it transformed my career."
      },
      {
        formula: "I applied to [N] companies.",
        example: "I applied to 120 tech companies. Got 4 interviews, 2 final rounds, and 1 offer. Here's a breakdown of the conversion funnel."
      },
      {
        formula: "[N] things I wish I knew before [Y].",
        example: "7 things I wish I knew before starting my first React job. Number 3 would have saved me weeks of debugging."
      },
      {
        formula: "We just hit [milestone]. Here's what worked.",
        example: "We just hit 1,000 monthly active users on our developer tool. Zero spend on ads. Here's the exact content workflow that worked."
      }
    ]
  },
  {
    title: "Question Hooks",
    icon: "❓",
    hooks: [
      {
        formula: "Am I the only one who [X]?",
        example: "Am I the only one who secretly struggles with CSS grid? Every single time I have to build a multi-column layout, I go back to the docs."
      },
      {
        formula: "What if [common belief] is wrong?",
        example: "What if 'writing clean code' is actually slowing you down? In early-stage startups, speed of delivery is 10x more valuable than perfect test coverage."
      },
      {
        formula: "Why does nobody talk about [X]?",
        example: "Why does nobody talk about technical debt in business terms? If you can't explain to your CEO why refactoring saves money, they'll never approve it."
      },
      {
        formula: "Is [thing] actually worth it?",
        example: "Is TypeScript actually worth it for small teams? I spent 3 days setting up strict type checks for an MVP and here's my honest conclusion."
      },
      {
        formula: "What [industry] gets wrong about [X].",
        example: "What the tech industry gets completely wrong about junior developers. Hint: It's not their lack of skills, it's our lack of mentoring."
      }
    ]
  },
  {
    title: "Career Hooks",
    icon: "💼",
    hooks: [
      {
        formula: "I got [opportunity] without [path].",
        example: "I got my first remote US developer job without a computer science degree or referrals. Here's the exact portfolio that did it."
      },
      {
        formula: "The skill nobody mentions in [field].",
        example: "The #1 skill nobody mentions in software engineering. It's not DSA or system architecture. It's knowing how to write a clear ticket."
      },
      {
        formula: "I built [project] in [time]. Here's how.",
        example: "I built a real-time multiplayer game in 48 hours using WebSockets and Bun. Here is the architecture diagram and the lessons learned."
      },
      {
        formula: "My first [milestone]. Here's what I learned.",
        example: "My first week as a tech lead. I went from coding 8 hours a day to talking 8 hours a day. Here's what I learned about leadership."
      },
      {
        formula: "[Role] told me something I'll never forget.",
        example: "A Google staff engineer told me something that completely changed my view on career growth: 'Optimize for impact, not lines of code.'"
      }
    ]
  }
];

export const HOOK_OF_THE_DAY_FORMULAS: HookFormula[] = [
  {
    formula: "I did [X] for [N] days. Here's the truth.",
    example: "I did 50 cold calls a day for 30 days. Here's the absolute truth about sales outbound in 2026."
  },
  {
    formula: "Most people overcomplicate [X]. It's actually [Y] steps.",
    example: "Most people overcomplicate Docker. It's actually just 3 simple steps to containerize any Node.js application."
  },
  {
    formula: "Built this in [N] days. Here's the code.",
    example: "Built a fully functional LinkedIn scheduling tool in 3 days. Here is the entire code and architecture breakdown."
  },
  {
    formula: "If you are still [doing X], you are losing [Y].",
    example: "If you are still manually formatting your posts, you are losing hours of creative energy. Let AI do the legwork."
  },
  {
    formula: "Unpopular opinion: [X] is better than [Y].",
    example: "Unpopular opinion: Standard CSS variables are better than Tailwind utility classes for 90% of layout components."
  },
  {
    formula: "The smartest career advice I ever got about [X].",
    example: "The smartest career advice I ever got about negotiating equity. It saved me over $40,000 in my latest role."
  },
  {
    formula: "What if [industry standard] is holding you back?",
    example: "What if using Next.js for a simple landing page is holding you back? Here's why plain HTML and Tailwind are making a comeback."
  }
];
