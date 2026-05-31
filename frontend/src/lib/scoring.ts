export interface ScoreResult {
  total: number;
  hook: number;
  format: number;
  algo: number;
  voice: number;
  suggestions: string[];
  strengths: string[];
  weaknesses: string[];
}

export interface HookScoreResult {
  score: number;
  strengths: string[];
  weaknesses: string[];
  suggestion: string;
}

const POWER_WORDS = [
  'never',
  'always',
  'stop',
  'nobody',
  'secret',
  'truth'
];

const BANNED_WORDS = [
  'delve',
  'tapestry',
  'game-changer',
  'unlock',
  'leverage',
  'synergy',
  'utilize',
  'holistic',
  'robust',
  'seamless',
  'innovative'
];

const PERSONAL_PRONOUNS = [
  'i', 'me', 'my', 'myself',
  'we', 'our', 'us', 'ourselves',
  'you', 'your', 'yourselves'
];

// Helper to count words in a string
function countWords(str: string): number {
  return str.trim().split(/\s+/).filter(Boolean).length;
}

export function scoreHook(firstLine: string): HookScoreResult {
  let score = 0;
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const suggestions: { text: string; weight: number }[] = [];

  const trimmed = firstLine.trim();

  if (!trimmed) {
    return {
      score: 0,
      strengths: [],
      weaknesses: [
        "⚡ Paste your first line to see evaluation",
      ],
      suggestion: "Write a short, punchy first sentence to capture your readers' attention."
    };
  }

  // 1. First line under 12 words (+8)
  const hookWordCount = countWords(trimmed);
  if (hookWordCount > 0 && hookWordCount < 12) {
    score += 8;
    strengths.push("✓ First line under 12 words");
  } else {
    weaknesses.push("⚡ First line too long");
    suggestions.push({ text: "Shorten your first line to under 12 words to make it scannable.", weight: 8 });
  }

  // 2. First line has number (+8)
  const hasNumber = /\b\d+\b/.test(trimmed) || 
                    /\b(one|two|three|four|five|six|seven|eight|nine|ten|first|second|third)\b/i.test(trimmed);
  if (hasNumber) {
    score += 8;
    strengths.push("🔥 First line has number");
  } else {
    weaknesses.push("⚡ Add a number to first line");
    suggestions.push({ text: "Add a specific number (e.g., '3 lessons', '7 days') for instant credibility.", weight: 8 });
  }

  // 3. First line has question (+7)
  const hasQuestion = trimmed.includes('?');
  if (hasQuestion) {
    score += 7;
    strengths.push("🔥 First line is a question");
  } else {
    weaknesses.push("⚡ First line missing question");
    suggestions.push({ text: "Ask a provoking question in your first line to stir up immediate curiosity.", weight: 7 });
  }

  // 4. Contains "I" in first line (+4)
  const hasFirstPersonI = /\bI\b/.test(trimmed) || /\bmy\b/i.test(trimmed);
  if (hasFirstPersonI) {
    score += 4;
    strengths.push("✓ First person ('I'/'my') used");
  } else {
    weaknesses.push("⚡ First line lacks personal framing");
    suggestions.push({ text: "Frame the hook in first person ('I' or 'my') to sound authentic.", weight: 4 });
  }

  // 5. Has power word (+3)
  const hasPowerWord = POWER_WORDS.some(word => {
    const regex = new RegExp(`\\b${word}\\b`, 'i');
    return regex.test(trimmed);
  });
  if (hasPowerWord) {
    score += 3;
    strengths.push("✓ Contains power word");
  } else {
    weaknesses.push("⚡ Missing power word");
    suggestions.push({ text: `Inject a high-friction power word (e.g. ${POWER_WORDS.map(w => `'${w}'`).join(', ')}) to build tension.`, weight: 3 });
  }

  // Determine highest missing score opportunity suggestion
  suggestions.sort((a, b) => b.weight - a.weight);
  const bestSuggestion = suggestions[0]?.text || "Excellent hook! Ready to write the rest of your post.";

  return {
    score,
    strengths,
    weaknesses,
    suggestion: bestSuggestion
  };
}

export function scorePost(text: string): ScoreResult {
  const trimmedText = text.trim();
  if (!trimmedText) {
    return {
      total: 0,
      hook: 0,
      format: 0,
      algo: 0,
      voice: 0,
      suggestions: ["Start typing to calculate your real-time score."],
      strengths: [],
      weaknesses: []
    };
  }

  let hookScore = 0;
  let formatScore = 0;
  let algoScore = 0;
  let voiceScore = 0;

  const suggestions: { text: string; weight: number }[] = [];
  const strengths: string[] = [];
  const weaknesses: string[] = [];

  // Parse lines
  const lines = text.split('\n').map(line => line.trim());
  const nonBlankLines = lines.filter(Boolean);
  const firstLine = nonBlankLines[0] || "";

  // ────────────────────────────────────────────────────────
  // 1. HOOK SCORING (0-30 max)
  // ────────────────────────────────────────────────────────
  const hookResult = scoreHook(firstLine);
  hookScore = hookResult.score;
  
  // Map hook strengths / weaknesses to post score
  hookResult.strengths.forEach(s => strengths.push(s));
  hookResult.weaknesses.forEach(w => weaknesses.push(w));
  if (hookResult.score < 30) {
    suggestions.push({ text: hookResult.suggestion, weight: 30 - hookResult.score });
  }

  // ────────────────────────────────────────────────────────
  // 2. FORMAT SCORING (0-25 max)
  // ────────────────────────────────────────────────────────
  const paragraphs = text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  
  // Rule A: Short paragraphs under 40 words each (+8)
  const allParagraphsShort = paragraphs.every(p => countWords(p) < 40);
  if (paragraphs.length > 0 && allParagraphsShort) {
    formatScore += 8;
    strengths.push("✓ Short paragraphs (under 40 words)");
  } else {
    weaknesses.push("⚡ Long paragraphs detected");
    suggestions.push({ text: "Break long text walls into readable, single-idea lines under 40 words.", weight: 8 });
  }

  // Rule B: 2+ blank lines used (+7)
  const blankLinesCount = lines.length - nonBlankLines.length;
  if (blankLinesCount >= 2) {
    formatScore += 7;
    strengths.push("✓ Generous blank lines used");
  } else {
    weaknesses.push("⚡ Lacks spacing");
    suggestions.push({ text: "Add at least 2 empty line breaks between sections to enhance skimmability.", weight: 7 });
  }

  // Rule C: Avg sentence under 15 words (+5)
  const sentences = text.split(/[.!?]+\s+/).filter(Boolean);
  const totalWords = countWords(text);
  const avgSentenceLength = sentences.length > 0 ? totalWords / sentences.length : 0;
  if (avgSentenceLength > 0 && avgSentenceLength < 15) {
    formatScore += 5;
    strengths.push("✓ Short average sentence length");
  } else {
    weaknesses.push("⚡ Long average sentences");
    suggestions.push({ text: "Keep your sentences short (average under 15 words) to avoid reader fatigue.", weight: 5 });
  }

  // Rule D: Ends with question (+5)
  const lastChar = trimmedText.charAt(trimmedText.length - 1);
  const endsWithQuestion = lastChar === '?';
  if (endsWithQuestion) {
    formatScore += 5;
    strengths.push("🔥 Ends with closing question");
  } else {
    weaknesses.push("⚡ Missing closing question");
    suggestions.push({ text: "Ask a question at the very end to drive comments and engagement.", weight: 5 });
  }

  // ────────────────────────────────────────────────────────
  // 3. ALGO SCORING (0-25 max)
  // ────────────────────────────────────────────────────────
  
  // Rule A: 3-7 hashtags (+8)
  const hashtags = text.match(/#\w+/g) || [];
  if (hashtags.length >= 3 && hashtags.length <= 7) {
    algoScore += 8;
    strengths.push(`✓ Optimized hashtag count (${hashtags.length})`);
  } else {
    weaknesses.push("⚡ Hashtag count unoptimized");
    suggestions.push({ text: "Limit hashtags to between 3 and 7 to feed the algorithm optimally.", weight: 8 });
  }

  // Rule B: 150-300 word count (+8)
  if (totalWords >= 150 && totalWords <= 300) {
    algoScore += 8;
    strengths.push(`✓ Perfect length (${totalWords} words)`);
  } else {
    weaknesses.push("⚡ Word count unoptimized");
    suggestions.push({ text: `Target 150-300 words (currently ${totalWords}). LinkedIn rewards detailed but punchy posts.`, weight: 8 });
  }

  // Rule C: No external links (+5)
  const hasLinks = /https?:\/\/[^\s]+|www\.[^\s]+/i.test(text);
  if (!hasLinks) {
    algoScore += 5;
    strengths.push("✓ Clean post (no links)");
  } else {
    weaknesses.push("⚡ Contains external links");
    suggestions.push({ text: "Move external links to the comments. LinkedIn penalizes posts that lead users away.", weight: 5 });
  }

  // Rule D: Has emojis (+4)
  const hasEmoji = /[\uD800-\uDBFF][\uDC00-\uDFFF]|\p{Extended_Pictographic}/u.test(text);
  if (hasEmoji) {
    algoScore += 4;
    strengths.push("✓ Emojis used effectively");
  } else {
    weaknesses.push("⚡ Lacks emojis");
    suggestions.push({ text: "Sprinkle 1-3 emojis to break up text visually and increase engagement.", weight: 4 });
  }

  // ────────────────────────────────────────────────────────
  // 4. VOICE SCORING (0-20 max)
  // ────────────────────────────────────────────────────────
  
  // Rule A: Zero banned words (+10)
  const foundBannedWords: string[] = [];
  BANNED_WORDS.forEach(word => {
    const regex = new RegExp(`\\b${word}\\b`, 'i');
    if (regex.test(text)) {
      foundBannedWords.push(word);
    }
  });

  if (foundBannedWords.length === 0) {
    voiceScore += 10;
    strengths.push("✓ Free of corporate buzzwords");
  } else {
    weaknesses.push("⚡ Corporate jargon detected");
    suggestions.push({ text: `Remove banned buzzwords: ${foundBannedWords.map(w => `'${w}'`).join(', ')}. Write conversationally.`, weight: 10 });
  }

  // Rule B: First person "I" used (+5)
  const hasI = /\bI\b/.test(text) || /\bme\b/i.test(text) || /\bmy\b/i.test(text);
  if (hasI) {
    voiceScore += 5;
    strengths.push("✓ Conversational 'I' used");
  } else {
    weaknesses.push("⚡ Lacks first-person voice");
    suggestions.push({ text: "Write in the first-person ('I', 'me') to establish authentic, lived experience.", weight: 5 });
  }

  // Rule C: 5+ personal pronouns (+5)
  let pronounCount = 0;
  PERSONAL_PRONOUNS.forEach(pronoun => {
    const regex = new RegExp(`\\b${pronoun}\\b`, 'gi');
    const matches = text.match(regex);
    if (matches) {
      pronounCount += matches.length;
    }
  });

  if (pronounCount >= 5) {
    voiceScore += 5;
    strengths.push(`✓ High personal pronoun count (${pronounCount})`);
  } else {
    weaknesses.push("⚡ Conversational tone low");
    suggestions.push({ text: "Add more conversational pronouns ('you', 'we', 'your') to invite readers in.", weight: 5 });
  }

  // Compile totals
  const total = hookScore + formatScore + algoScore + voiceScore;

  // Sort suggestions by weight descending
  suggestions.sort((a, b) => b.weight - a.weight);

  return {
    total,
    hook: hookScore,
    format: formatScore,
    algo: algoScore,
    voice: voiceScore,
    suggestions: suggestions.map(s => s.text),
    strengths,
    weaknesses
  };
}
