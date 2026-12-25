import path from 'path';

const CHITCHAT_ONLY_REGEX =
  /^(?:(?:hello|hi|hey|greetings|howdy|sup|yo|good\s+(?:morning|afternoon|evening|day|night)|how\s+are\s+you|how's\s+it\s+going|what's\s+up|who\s+are\s+you|what\s+are\s+you|what\s+can\s+you\s+do|introduce\s+yourself|help\s+me|can\s+you\s+help(?:\s+me)?|thanks?(?:\s+a\s+lot|\s+so\s+much|\s+very\s+much|\s+again|\s+buddy|\s+mate)?|thank\s+you(?:\s+(?:very|so)\s+much|\s+a\s+lot|\s+again)?|appreciate\s+(?:it|that|your\s+help)|much\s+appreciated|cheers|thx|ty|bye|goodbye|see\s+ya|see\s+you|have\s+a\s+(?:good|great|nice)\s+(?:day|one|evening)|ok|okay|got\s+it|sounds\s+good|cool|nice|great|awesome|perfect|amazing|wonderful|yes|yeah|yep|no|nope|sure)(?:\s+(?:there|ghostbrain|assistant|friend|buddy|everyone|today))?[\s!.,?]*)+$/i;

const META_SYSTEM_REGEX =
  /\b(?:system\s+prompt|your\s+instructions|who\s+created\s+you|browse\s+the\s+(?:web|internet)|look\s+this\s+up(?:\s+online)?)\b/i;

const APP_HELP_EXCLUSION_REGEX =
  /\b(?:invoice|inv-\d+|sow|northstar|beacon(?:health)?|retainer|pto|confidentiality|nda|deductible|bitcoin|equity|stock\s+options|kickoff|timeline|milestone|budget|proposal|contract|agreement|hr\s+policy|employee\s+policy|clinic|patient|manual|server)\b/i;

const APP_HELP_REGEX =
  /\b(?:what\s+can\s+(?:ghostbrain|this\s+app|you)\s+do|what\s+(?:is|does)\s+ghostbrain(?:\s+do)?|how\s+(?:do\s+i|to|does)\s+use\s+(?:ghostbrain|this\s+app)|tell\s+me\s+about\s+ghostbrain|explain\s+ghostbrain|ghostbrain(?:'s)?\s+(?:features?|settings?|privacy|backups?|licen[sc]es?|pricing|plans?|tiers?|shortcuts?|remote|mobile|phone|folders?|storage|data|models?|reset|citations?)|connect\s+(?:my\s+|a\s+|the\s+)?(?:phone|mobile|device)|pair\s+(?:my\s+|a\s+|the\s+)?(?:phone|mobile|device)|link\s+(?:my\s+|a\s+|the\s+)?(?:phone|mobile)|qr\s+code|pairing\s+code|8[\s-]?character\s+code|\/remote\b|send\s+note\s+to\s+pc|quick-note|remote\s+connectivity(?:\s+service)?|device\s+approval|paired\s+devices|revoke\s+(?:a\s+|my\s+)?device|how\s+(?:do\s+|does\s+)?(?:\.?bak\s+)?backups?\s+work|where\s+(?:are|do)\s+(?:my\s+|the\s+)?\.?bak\s+backups?|document\s+studio|focus\s+pinning|this\s+file\s+vs\s+all\s+folders|office\s+action\s+chips|unsaved\s+guard|(?:activate|claim|recover|buy|upgrade|redeem|enter)\s+(?:my\s+|a\s+|the\s+)?(?:licen[sc]e|plan|subscription|product\s+key|gb1\s+key)|how\s+(?:do\s+i|to)\s+(?:get|find|activate|recover)\s+(?:my\s+)?(?:licen[sc]e|key)|free\s+starter|personal\s+pro|cloud\+|clinic\s+air[\s-]?gap|payment\s+id|\/claim\b|work\s+without\s+(?:the\s+)?internet|without\s+internet|connect\s+to\s+(?:the\s+)?internet|are\s+you\s+(?:offline|online|local)|does\s+(?:this|it|ghostbrain)\s+work\s+offline|is\s+(?:my\s+data|this|ghostbrain)\s+(?:private|offline|local|uploaded|sent\s+to\s+(?:the\s+)?cloud)|where\s+(?:are|is)\s+(?:my\s+)?(?:files|data|folders|index|database|sqlite|models?|chats?)\s+(?:stored|saved|kept|located)|zero\s+telemetry|%appdata%|reset\s+(?:app|application)\s+data|hardware\s+tiers?|search[\s-]?only\s+(?:mode|tier)|force\s+cpu[\s-]?only|2\s*gb\s+(?:os\s+)?ram|qwen3\.?5|which\s+(?:ai\s+|local\s+)?model\s+should\s+i\s+(?:use|pick|choose)|switch\s+(?:my\s+|the\s+)?(?:model|tier|theme)|how\s+(?:do\s+i|to)\s+(?:add|watch|index|remove|reindex)\s+(?:a\s+|my\s+)?folders?|how\s+(?:do\s+i|to)\s+(?:use|change|open|find)\s+(?:settings|appearance|citations?|focus\s+pinning|dark\s+mode|light\s+mode|the\s+app)|how\s+do\s+citations?\s+work|ctrl\+s\s+save|my\s+knowledge\s+tab|activities|knowledge\s*&\s*documents)\b/i;

const PREFERENCE_REGEX =
  /^(?:i\s+prefer|please\s+always|always\s+(?:use|reply|respond)|never\s+use|remember\s+that\s+i|from\s+now\s+on)\b/i;

const DRAFT_REGEX =
  /\b(?:draft|compose|write|create|prepare|turn\s+(?:that|this|it)\s+into)\s+(?:a|an|the|me\s+a|me\s+an|short|brief|polite|quick|concise|professional|client|follow[\s-]?up|status)?\s*(?:email|reply|response|message|note|checklist|action\s+items?|memo|update)\b|\b(?:reply\s+email|follow[\s-]?up\s+email|turn\s+(?:that|this|it)\s+into\s+an?\s+(?:email|checklist|message|note|list))\b/i;

const EDIT_REGEX =
  /\b(?:write\s+file|create\s+file|save\s+file|update\s+file|change\s+(?:the\s+)?(?:name|text|word|title|value|[a-z0-9_.-]+)\s+(?:in\s+[^\s]+\s+)?(?:to|into)\s+|replace\s+.+\s+with\s+|edit\s+[^\s]+\.[a-z0-9]{2,5})\b/i;

const QUESTION_WORD_REGEX =
  /\b(?:what|when|where|who|whom|whose|which|how|why|is|are|was|were|can|could|does|do|did|list|show|find|check|compare|summarize|summarise|explain|tell\s+me|give\s+me|draft|write|turn)\b/i;

const FOLLOWUP_PRONOUN_OR_OPENER_REGEX =
  /^(?:(?:and|also|ok|okay|got\s+it|thanks|wait|btw)[,.\s]+)?(?:what\s+about|how\s+about|who\s+owns|who\s+handles|who\s+is\s+responsible\s+for|what(?:'s|\s+is)\s+(?:that|it|the\s+penalty|the\s+fee|the\s+deadline|the\s+total|the\s+rate|the\s+limit|the\s+term)|when\s+is\s+(?:it|that)\s+due|turn\s+(?:that|this|it)\s+into|draft\s+(?:a|an)\s+(?:email|reply|message|checklist)\s+(?:about|for|from|using|mentioning)\s+(?:that|this|it)|put\s+(?:that|this|it)\s+in|send\s+(?:that|this|it)|summarize\s+(?:that|this|it)|can\s+you\s+(?:clarify|expand\s+on|draft\s+(?:that|this|it))|is\s+(?:it|that)\b|does\s+(?:it|that)\b|where\s+is\s+(?:it|that)\b|why\s+is\s+(?:it|that)\b|tell\s+me\s+more)\b/i;

const HAS_ANAPHORA_REGEX = /\b(?:that|this|it|its|they|them|their|those|these|same\s+(?:doc|file|contract|invoice|client|clause))\b/i;

const FILENAME_REGEX = /[a-zA-Z0-9][a-zA-Z0-9_.-]*\.(?:pdf|docx?|xlsx?|xlsb|csv|md|markdown|txt|json|html?|ts|tsx|js|jsx|py|go|rs|java|c|cpp|ya?ml)\b/gi;

const FOLLOWUP_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'what', 'where', 'when', 'how', 'why', 'who', 'whom', 'whose', 'which',
  'can', 'could', 'would', 'should', 'will', 'shall', 'may', 'might', 'must', 'you', 'your', 'yours', 'are', 'was',
  'were', 'been', 'being', 'have', 'has', 'had', 'having', 'does', 'did', 'doing', 'from', 'into', 'about', 'above',
  'below', 'under', 'over', 'between', 'among', 'through', 'during', 'before', 'after', 'since', 'until', 'while',
  'because', 'some', 'any', 'more', 'most', 'other', 'such', 'only', 'own', 'same', 'than', 'too', 'very', 'just',
  'now', 'here', 'there', 'then', 'also', 'well', 'please', 'tell', 'give', 'show', 'turn', 'draft', 'write', 'email',
  'reply', 'message', 'checklist', 'note', 'short', 'brief', 'polite', 'quick', 'hello', 'hey', 'thanks', 'thank',
  'find', 'look', 'know', 'said', 'mentioned', 'according', 'based', 'files', 'file', 'document', 'documents', 'yes',
  'no', 'not', 'our', 'their', 'they', 'them', 'its', 'used', 'using', 'make', 'made', 'like', 'need', 'want', 'got'
]);

function extractTopicKeywords(text) {
  if (!text || typeof text !== 'string') return [];
  const raw = text
    .replace(/\[S\d+\]/g, ' ')
    .replace(/[^\w\s.-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^[.-]+|[.-]+$/g, '').trim())
    .filter((t) => t.length >= 3 && !FOLLOWUP_STOPWORDS.has(t.toLowerCase()));

  const unique = [];
  const seen = new Set();
  for (const token of raw) {
    const lower = token.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      unique.push(token);
    }
  }
  return unique;
}

function extractFilenameMentions(text) {
  if (!text || typeof text !== 'string') return [];
  FILENAME_REGEX.lastIndex = 0;
  const matches = text.match(FILENAME_REGEX) || [];
  return Array.from(new Set(matches.map((m) => m.trim())));
}

/**
 * Deterministic pre-retrieval intent router for GhostBrain's Day 3 RAG brain.
 * Separates CHITCHAT, APP_HELP, DOC_QA, and DOC_DRAFT before running hybrid retrieval.
 */
export function classifyRagIntent(rawQuery, _history = []) {
  if (!rawQuery || typeof rawQuery !== 'string') return 'CHITCHAT';
  const q = rawQuery.trim();
  const qLower = q.toLowerCase();
  if (!qLower) return 'CHITCHAT';

  // 1. Meta / system prompt guard -> CHITCHAT (never inject random docs)
  if (META_SYSTEM_REGEX.test(qLower)) {
    return 'CHITCHAT';
  }

  // 2. Product / feature / how-to questions about GhostBrain itself -> APP_HELP
  const mentionedFiles = extractFilenameMentions(q).filter(
    (f) => f.toLowerCase() !== 'ghostbrain-quickstart-guide.md'
  );
  if (
    mentionedFiles.length === 0 &&
    !APP_HELP_EXCLUSION_REGEX.test(qLower) &&
    APP_HELP_REGEX.test(qLower)
  ) {
    return 'APP_HELP';
  }

  // 3. Pure conversational greetings, thanks ("thanks a lot"), closings, short acks -> CHITCHAT
  if (CHITCHAT_ONLY_REGEX.test(qLower)) {
    return 'CHITCHAT';
  }

  // 4. Explicit preference statements with no file mention -> CHITCHAT
  if (PREFERENCE_REGEX.test(qLower) && extractFilenameMentions(q).length === 0) {
    return 'CHITCHAT';
  }

  // 5. Strip leading greeting ONLY to inspect if a real question follows (e.g. "Hello, what is the notice period?")
  const withoutGreeting = q.replace(/^(?:hello|hi|hey|good\s+(?:morning|afternoon|evening))[,!.\s]+/i, '').trim();
  if (!withoutGreeting || CHITCHAT_ONLY_REGEX.test(withoutGreeting.toLowerCase())) {
    return 'CHITCHAT';
  }

  // 6. Drafting requests (emails, replies, checklists, "turn that into an email") -> DOC_DRAFT
  if (DRAFT_REGEX.test(withoutGreeting)) {
    return 'DOC_DRAFT';
  }

  // 7. Explicit question, filename, or topic query -> DOC_QA
  if (
    extractFilenameMentions(withoutGreeting).length > 0 ||
    QUESTION_WORD_REGEX.test(withoutGreeting) ||
    extractTopicKeywords(withoutGreeting).length > 0
  ) {
    return 'DOC_QA';
  }

  return 'CHITCHAT';
}

/**
 * Legacy compatibility wrapper returning 'CHIT_CHAT' | 'WORKSPACE_EDIT' | 'KNOWLEDGE_SEARCH'.
 */
export function classifyLegacySemanticIntent(rawQuery, history = []) {
  if (!rawQuery || typeof rawQuery !== 'string') return 'CHIT_CHAT';
  const q = rawQuery.trim();
  if (!q) return 'CHIT_CHAT';
  if (EDIT_REGEX.test(q)) return 'WORKSPACE_EDIT';
  const intent = classifyRagIntent(q, history);
  return intent === 'CHITCHAT' || intent === 'APP_HELP' ? 'CHIT_CHAT' : 'KNOWLEDGE_SEARCH';
}

/**
 * Rewrites short/pronoun/implicit follow-up queries using the last 2-3 turns of conversation history.
 * Returns { searchQuery, originalQuery, wasRewritten, inferredActiveFile }.
 */
export function rewriteFollowUpQuery(rawQuery, recentHistory = [], activeFilePath = null) {
  const originalQuery = (rawQuery || '').trim();
  if (!originalQuery) {
    return { searchQuery: '', originalQuery, wasRewritten: false, inferredActiveFile: activeFilePath || null };
  }

  const historyArr = Array.isArray(recentHistory) ? recentHistory.slice(-6) : [];
  const currentFiles = extractFilenameMentions(originalQuery);
  const words = originalQuery.split(/\s+/).filter(Boolean);

  // Determine whether the query likely references a prior turn
  const matchesFollowUpOpener = FOLLOWUP_PRONOUN_OR_OPENER_REGEX.test(originalQuery);
  const shortImplicitQuery = words.length <= 7 && (HAS_ANAPHORA_REGEX.test(originalQuery) || /^what\s+about\b|^and\s+the\b|^how\s+about\b/i.test(originalQuery));
  const draftReferencingPrior = DRAFT_REGEX.test(originalQuery) && (HAS_ANAPHORA_REGEX.test(originalQuery) || currentFiles.length === 0);

  // Infer active file from explicit mention, passed activeFilePath, or recent citations/turns
  let inferredActiveFile = activeFilePath || null;
  if (!inferredActiveFile && currentFiles.length === 0) {
    for (let i = historyArr.length - 1; i >= 0; i--) {
      const turn = historyArr[i];
      if (Array.isArray(turn?.citations) && turn.citations.length > 0) {
        const cited = turn.citations[0].relPath || turn.citations[0].docPath || turn.citations[0].filePath;
        if (cited) {
          inferredActiveFile = String(cited);
          break;
        }
      }
      const turnFiles = extractFilenameMentions(turn?.content || '');
      if (turnFiles.length > 0) {
        inferredActiveFile = turnFiles[0];
        break;
      }
    }
  }

  const needsRewrite =
    historyArr.length > 0 &&
    currentFiles.length === 0 &&
    (matchesFollowUpOpener || shortImplicitQuery || draftReferencingPrior);

  if (!needsRewrite) {
    return {
      searchQuery: originalQuery,
      originalQuery,
      wasRewritten: false,
      inferredActiveFile
    };
  }

  // Pull contextual keywords from the last 2-3 turns (prioritizing the most recent user turn, then assistant citations/keywords)
  const contextTurns = historyArr.slice(-4);
  const lastUserTurns = contextTurns.filter((t) => t && t.role === 'user' && typeof t.content === 'string');
  const priorUserText = lastUserTurns.slice(-2).map((t) => t.content).join(' ');
  const priorAssistantText = contextTurns
    .filter((t) => t && t.role === 'assistant' && typeof t.content === 'string')
    .slice(-1)
    .map((t) => t.content.slice(0, 400))
    .join(' ');

  const currentKeywords = new Set(extractTopicKeywords(originalQuery).map((k) => k.toLowerCase()));
  const priorUserKeywords = extractTopicKeywords(priorUserText).filter((k) => !currentKeywords.has(k.toLowerCase()));
  const priorAssistantKeywords = extractTopicKeywords(priorAssistantText).filter(
    (k) => !currentKeywords.has(k.toLowerCase()) && !priorUserKeywords.some((u) => u.toLowerCase() === k.toLowerCase())
  );

  const additions = [];
  if (inferredActiveFile) {
    additions.push(path.basename(inferredActiveFile));
  }
  for (const kw of [...priorUserKeywords.slice(0, 5), ...priorAssistantKeywords.slice(0, 3)]) {
    if (!additions.some((a) => a.toLowerCase() === kw.toLowerCase())) {
      additions.push(kw);
    }
    if (additions.length >= 6) break;
  }

  if (additions.length === 0) {
    return {
      searchQuery: originalQuery,
      originalQuery,
      wasRewritten: false,
      inferredActiveFile
    };
  }

  // Clean pronouns/filler only minimally so vector + FTS5 both see crisp terms
  const searchQuery = `${originalQuery} ${additions.join(' ')}`.trim();
  return {
    searchQuery,
    originalQuery,
    wasRewritten: true,
    inferredActiveFile
  };
}
