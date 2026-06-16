import { useState, useRef, useEffect, useCallback } from "react";
import {
  Send,
  Plus,
  Mic,
  MicOff,
  Paperclip,
  Sparkles,
  Menu,
  X,
  ImageIcon,
  Wand2,
  MoreHorizontal,
  Briefcase,
  Home,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

// Pollinations.AI — free, no API key needed
function buildImageUrls(prompt: string, count = 4): GeneratedImage[] {
  const seeds = Array.from({ length: count }, (_, i) => Math.floor(Math.random() * 99999) + i * 1337);
  const stylePrefix = "high quality artistic digital art, ";
  return seeds.map((seed, i) => ({
    url: `https://image.pollinations.ai/prompt/${encodeURIComponent(stylePrefix + prompt)}?width=512&height=512&seed=${seed}&model=turbo&nologo=true`,
    alt: `Generated image ${i + 1} — ${prompt.slice(0, 50)}`,
  }));
}

interface GeneratedImage {
  url: string;
  alt: string;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  images?: GeneratedImage[];
  isTyping?: boolean;
}

interface Conversation {
  id: string;
  title: string;
  time: string;
}

const CONVERSATIONS: Conversation[] = [
  { id: "1", title: "Last year's emotional landscape", time: "Now" },
  { id: "2", title: "Renaissance portrait from photo", time: "2h" },
  { id: "3", title: "Kids storybook: The Silver Fox", time: "Yesterday" },
  { id: "4", title: "Slow item signage — House Blend", time: "2d" },
  { id: "5", title: "Product visuals for Luma Candle Co.", time: "3d" },
  { id: "6", title: "Anniversary memento for Table 9", time: "5d" },
];

const INITIAL_MESSAGES: Message[] = [
  {
    id: "m1",
    role: "user",
    content: "Paint something that feels like how my last year felt.",
  },
  {
    id: "m2",
    role: "assistant",
    content:
      "Here are four paintings — each one a different layer of a year like that. Turbulence and contrast in the first two; the light that comes after in the last two. Tell me which direction resonates and I'll go deeper.",
    images: buildImageUrls("emotional abstract painting turbulent year growth transformation"),
  },
];

const SUGGESTIONS = [
  { icon: "🎨", label: "Paint my last year", prompt: "Paint something that feels like how my last year felt." },
  { icon: "🌌", label: "Dreamlike memory", prompt: "Create a dreamlike surreal landscape from a fading memory." },
  { icon: "✨", label: "Vision board", prompt: "Make a vision board with goals, dreams, and aspirations for the next 3 years." },
  { icon: "📖", label: "Kids storybook", prompt: "Visualize a magical storybook scene for children with a silver fox in an enchanted forest." },
  { icon: "🏪", label: "Product visuals", prompt: "Create premium luxurious product photography for a minimalist candle brand." },
  { icon: "🖼️", label: "Quote poster", prompt: "Design an inspirational typographic poster artwork with warm golden tones." },
];

// Web Speech API types
declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognition;
    webkitSpeechRecognition: new () => SpeechRecognition;
  }
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResultList {
  readonly length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  readonly length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
  isFinal: boolean;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

function useSpeechRecognition(onResult: (text: string) => void) {
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  useEffect(() => {
    const SpeechRecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognitionClass) {
      setIsSupported(true);
      const recognition = new SpeechRecognitionClass();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = "en-US";

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        const transcript = event.results[0][0].transcript;
        onResult(transcript);
      };

      recognition.onerror = () => {
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, [onResult]);

  const toggle = useCallback(() => {
    if (!recognitionRef.current) return;
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      recognitionRef.current.start();
      setIsListening(true);
    }
  }, [isListening]);

  return { isListening, isSupported, toggle };
}

function TypingDots() {
  return (
    <div className="flex items-center gap-1 py-1">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="w-2 h-2 rounded-full bg-accent/60"
          animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
          transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
        />
      ))}
    </div>
  );
}

// Single image with shimmer loading + auto-retry
function AIImage({
  url,
  alt,
  onClick,
}: {
  url: string;
  alt: string;
  onClick: () => void;
}) {
  const MAX_RETRIES = 4;
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Bust cache on each retry
  const src = attempt === 0 ? url : `${url}&_retry=${attempt}`;

  const handleError = () => {
    if (attempt < MAX_RETRIES) {
      const delay = 5000 * (attempt + 1); // 5s, 10s, 15s, 20s
      timerRef.current = setTimeout(() => setAttempt((a) => a + 1), delay);
    } else {
      setFailed(true);
    }
  };

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const retryNow = (e: React.MouseEvent) => {
    e.stopPropagation();
    setFailed(false);
    setLoaded(false);
    setAttempt((a) => a + 1);
  };

  return (
    <div
      className="relative group cursor-pointer overflow-hidden rounded-xl aspect-square bg-muted"
      onClick={() => loaded && onClick()}
    >
      {/* Shimmer while loading */}
      {!loaded && !failed && (
        <div className="absolute inset-0 overflow-hidden">
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(110deg, #1c1c28 25%, #252535 50%, #1c1c28 75%)",
              backgroundSize: "200% 100%",
              animation: "shimmer 1.6s infinite linear",
            }}
          />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            >
              <Sparkles size={18} className="text-accent/50" />
            </motion.div>
            <span className="text-[10px] text-muted-foreground/60">
              {attempt > 0 ? `Retrying… (${attempt}/${MAX_RETRIES})` : "Generating…"}
            </span>
          </div>
        </div>
      )}

      {/* Failed state */}
      {failed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          <ImageIcon size={22} className="text-muted-foreground/30" />
          <button
            onClick={retryNow}
            className="text-xs text-accent/70 hover:text-accent border border-accent/20 hover:border-accent/40 px-3 py-1.5 rounded-lg transition-colors bg-accent/5 hover:bg-accent/10"
          >
            Retry
          </button>
        </div>
      )}

      {/* Actual image */}
      {!failed && (
        <img
          key={src}
          src={src}
          alt={alt}
          onLoad={() => setLoaded(true)}
          onError={handleError}
          className={`w-full h-full object-cover transition-all duration-500 group-hover:scale-105 ${loaded ? "opacity-100" : "opacity-0 absolute inset-0"}`}
        />
      )}

      {/* Hover overlay */}
      {loaded && (
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-end p-2">
          <span className="bg-black/50 backdrop-blur-sm text-white text-[10px] px-2 py-1 rounded-md border border-white/10">
            View full size
          </span>
        </div>
      )}
    </div>
  );
}

function ImageGrid({ images }: { images: GeneratedImage[] }) {
  const [selected, setSelected] = useState<number | null>(null);

  return (
    <>
      <div className="grid grid-cols-2 gap-2 mt-3 max-w-lg">
        {images.map((img, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35, delay: i * 0.08 }}
          >
            <AIImage url={img.url} alt={img.alt} onClick={() => setSelected(i)} />
          </motion.div>
        ))}
      </div>

      <div className="flex items-center gap-2 mt-2">
        <button className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-accent transition-colors px-2 py-1 rounded-lg hover:bg-accent/10">
          <Wand2 size={12} />
          Refine all
        </button>
        <button className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-accent transition-colors px-2 py-1 rounded-lg hover:bg-accent/10">
          <ImageIcon size={12} />
          Generate more
        </button>
      </div>

      <AnimatePresence>
        {selected !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setSelected(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="relative max-w-2xl w-full"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={images[selected].url}
                alt={images[selected].alt}
                className="w-full rounded-2xl shadow-2xl"
              />
              <button
                onClick={() => setSelected(null)}
                className="absolute top-3 right-3 bg-black/50 backdrop-blur-sm border border-white/10 text-white rounded-full p-2 hover:bg-black/70 transition-colors"
              >
                <X size={16} />
              </button>
              <div className="absolute bottom-3 left-3 right-3 flex justify-between items-center">
                <span className="text-white/70 text-xs bg-black/50 backdrop-blur-sm px-3 py-1 rounded-full border border-white/10 truncate max-w-[60%]">
                  {images[selected].alt}
                </span>
                <div className="flex gap-2">
                  {images.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setSelected(i)}
                      className={`w-2 h-2 rounded-full transition-all ${i === selected ? "bg-accent scale-125" : "bg-white/30 hover:bg-white/60"}`}
                    />
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function UserMessage({ message }: { message: Message }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex justify-end"
    >
      <div className="max-w-[75%] px-4 py-3 rounded-2xl rounded-tr-sm bg-secondary text-foreground text-sm leading-relaxed">
        {message.content}
      </div>
    </motion.div>
  );
}

function AssistantMessage({ message }: { message: Message }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex gap-3"
    >
      <div className="shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-purple-700 flex items-center justify-center shadow-lg shadow-violet-900/30 mt-0.5">
        <Sparkles size={14} className="text-white" />
      </div>
      <div className="flex-1 min-w-0 pt-1">
        {message.isTyping ? (
          <TypingDots />
        ) : (
          <>
            <p className="text-sm text-foreground leading-relaxed">{message.content}</p>
            {message.images && message.images.length > 0 && (
              <ImageGrid images={message.images} />
            )}
          </>
        )}
      </div>
    </motion.div>
  );
}

function EmptyState({ onSuggest }: { onSuggest: (prompt: string) => void }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center px-6 pb-10">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="text-center mb-10"
      >
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-700 flex items-center justify-center mx-auto mb-5 shadow-xl shadow-violet-900/40">
          <Sparkles size={28} className="text-white" />
        </div>
        <h2
          className="text-2xl font-semibold text-foreground mb-2"
          style={{ fontFamily: "var(--font-display)" }}
        >
          What would you like to create?
        </h2>
        <p className="text-sm text-muted-foreground max-w-sm">
          Describe anything — artwork, posters, vision boards, story scenes, product visuals — and I'll bring it to life.
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        className="grid grid-cols-2 sm:grid-cols-3 gap-2 w-full max-w-xl"
      >
        {SUGGESTIONS.map((s, i) => (
          <motion.button
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.1 + i * 0.05 }}
            onClick={() => onSuggest(s.prompt)}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-card border border-border text-left text-sm text-muted-foreground hover:text-foreground hover:border-accent/30 hover:bg-secondary transition-all duration-200 group"
          >
            <span className="text-base">{s.icon}</span>
            <span className="text-xs font-medium group-hover:text-accent transition-colors">{s.label}</span>
          </motion.button>
        ))}
      </motion.div>
    </div>
  );
}

export default function App() {
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeConv, setActiveConv] = useState("1");
  const [mode, setMode] = useState<"home" | "business">("home");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Speech recognition
  const appendTranscript = useCallback((text: string) => {
    setInput((prev) => (prev ? prev + " " + text : text));
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 160) + "px";
    }
  }, []);

  const { isListening, isSupported, toggle: toggleMic } = useSpeechRecognition(appendTranscript);

  useEffect(() => {
    if (activeConv === "1") {
      setMessages(INITIAL_MESSAGES);
    } else {
      setMessages([]);
    }
  }, [activeConv]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    const ta = e.target;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 160) + "px";
  };

  const sendMessage = useCallback(
    async (text?: string) => {
      const content = (text ?? input).trim();
      if (!content || isGenerating) return;

      const userMsg: Message = {
        id: `u-${Date.now()}`,
        role: "user",
        content,
      };

      const typingMsg: Message = {
        id: "typing",
        role: "assistant",
        content: "",
        isTyping: true,
      };

      setMessages((prev) => [...prev, userMsg, typingMsg]);
      setInput("");
      setIsGenerating(true);
      if (textareaRef.current) textareaRef.current.style.height = "auto";

      // Pollinations.AI — just needs time to receive the URL, images load async
      await new Promise((r) => setTimeout(r, 1000));

      const assistantMsg: Message = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content:
          "Here are four interpretations generated from your prompt. Each explores a different visual angle — click any to view full size, or ask me to refine a specific direction.",
        images: buildImageUrls(content),
      };

      setMessages((prev) => prev.filter((m) => !m.isTyping).concat(assistantMsg));
      setIsGenerating(false);
    },
    [input, isGenerating]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="flex h-screen bg-background overflow-hidden" style={{ fontFamily: "var(--font-sans)" }}>
      {/* Ambient glow */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[500px] opacity-[0.07]"
          style={{ background: "radial-gradient(ellipse at center, #8b5cf6 0%, transparent 70%)" }}
        />
      </div>

      {/* Sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.aside
            initial={{ x: -280, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -280, opacity: 0 }}
            transition={{ type: "spring", damping: 30, stiffness: 300 }}
            className="w-64 shrink-0 flex flex-col bg-sidebar border-r border-sidebar-border z-20 absolute md:relative h-full"
          >
            <div className="px-4 pt-5 pb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-700 flex items-center justify-center shadow-lg shadow-violet-900/40">
                  <Sparkles size={15} className="text-white" />
                </div>
                <span className="text-foreground font-semibold text-lg tracking-tight" style={{ fontFamily: "var(--font-display)" }}>
                  ArtifexiaAI
                </span>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-lg hover:bg-secondary md:hidden"
              >
                <X size={16} />
              </button>
            </div>

            <div className="px-3 pb-3">
              <button
                onClick={() => { setActiveConv("new"); setMessages([]); if (window.innerWidth < 768) setSidebarOpen(false); }}
                className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl border border-border text-sm text-muted-foreground hover:text-foreground hover:border-accent/30 hover:bg-secondary transition-all duration-200 group"
              >
                <Plus size={15} className="group-hover:text-accent transition-colors" />
                New creation
              </button>
            </div>

            {/* Mode toggle */}
            <div className="px-3 pb-4">
              <div className="flex rounded-xl bg-muted p-1 gap-1">
                {(["home", "business"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMode(m)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                      mode === m ? "bg-secondary text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {m === "home" ? <Home size={12} /> : <Briefcase size={12} />}
                    {m === "home" ? "Home" : "Business"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-2 pb-4 scrollbar-hide">
              <p className="text-xs text-muted-foreground px-2 pb-2 font-medium uppercase tracking-wider">Recent</p>
              <div className="flex flex-col gap-0.5">
                {CONVERSATIONS.map((conv) => (
                  <button
                    key={conv.id}
                    onClick={() => { setActiveConv(conv.id); if (window.innerWidth < 768) setSidebarOpen(false); }}
                    className={`w-full flex items-start gap-2 px-2 py-2.5 rounded-xl text-left transition-all duration-150 group ${
                      activeConv === conv.id ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                    }`}
                  >
                    <div className="flex-1 min-w-0 pt-0.5">
                      <p className="text-xs font-medium truncate leading-snug">{conv.title}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{conv.time}</p>
                    </div>
                    {activeConv === conv.id && <div className="w-1.5 h-1.5 rounded-full bg-accent mt-1.5 shrink-0" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="px-3 py-3 border-t border-sidebar-border">
              <div className="flex items-center gap-2 px-2 py-2 rounded-xl hover:bg-secondary transition-colors cursor-pointer group">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-400 to-purple-600 flex items-center justify-center text-xs font-semibold text-white shrink-0">
                  A
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground truncate">Aditya</p>
                  <p className="text-[10px] text-muted-foreground truncate">Free plan</p>
                </div>
                <MoreHorizontal size={14} className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-10 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Top bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="text-muted-foreground hover:text-foreground transition-colors p-1.5 rounded-lg hover:bg-secondary"
              >
                <Menu size={18} />
              </button>
            )}
            {!sidebarOpen && (
              <div className="flex items-center gap-1.5">
                <div className="w-6 h-6 rounded-md bg-gradient-to-br from-violet-500 to-purple-700 flex items-center justify-center">
                  <Sparkles size={12} className="text-white" />
                </div>
                <span className="text-sm font-semibold text-foreground" style={{ fontFamily: "var(--font-display)" }}>Vizzy</span>
              </div>
            )}
            {messages.length > 0 && (
              <span className="hidden sm:block text-sm font-medium text-foreground">
                {CONVERSATIONS.find((c) => c.id === activeConv)?.title ?? "New creation"}
              </span>
            )}
          </div>
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
              mode === "home"
                ? "border-violet-500/30 bg-violet-500/10 text-violet-300"
                : "border-blue-500/30 bg-blue-500/10 text-blue-300"
            }`}
          >
            {mode === "home" ? <Home size={10} /> : <Briefcase size={10} />}
            {mode === "home" ? "Home" : "Business"}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto scrollbar-hide">
          {messages.length === 0 ? (
            <EmptyState onSuggest={(p) => sendMessage(p)} />
          ) : (
            <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-6">
              {messages.map((msg) =>
                msg.role === "user" ? (
                  <UserMessage key={msg.id} message={msg} />
                ) : (
                  <AssistantMessage key={msg.id} message={msg} />
                )
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input */}
        <div className="px-4 py-4 border-t border-border shrink-0">
          <div className="max-w-2xl mx-auto">
            <div
              className={`relative flex items-end gap-2 rounded-2xl bg-card border transition-all duration-200 px-3 py-2.5 ${
                isListening
                  ? "border-red-500/50 shadow-lg shadow-red-900/20"
                  : isGenerating
                    ? "border-accent/20"
                    : "border-border focus-within:border-accent/40 focus-within:shadow-lg focus-within:shadow-violet-900/20"
              }`}
            >
              <button
                className="shrink-0 p-1.5 rounded-lg text-muted-foreground hover:text-accent hover:bg-accent/10 transition-all duration-150 mb-0.5"
                title="Attach file"
              >
                <Paperclip size={17} />
              </button>

              <textarea
                ref={textareaRef}
                value={input}
                onChange={handleInput}
                onKeyDown={handleKeyDown}
                disabled={isGenerating}
                placeholder={
                  isListening
                    ? "Listening…"
                    : mode === "home"
                      ? "Describe what you want to create…"
                      : "Describe your campaign, product, or visual need…"
                }
                rows={1}
                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground resize-none outline-none min-h-[28px] max-h-[160px] leading-relaxed py-0.5 scrollbar-hide disabled:opacity-50"
              />

              {/* Mic button */}
              <button
                onClick={toggleMic}
                disabled={!isSupported}
                title={!isSupported ? "Speech recognition not supported in this browser" : isListening ? "Stop listening" : "Start voice input"}
                className={`shrink-0 p-1.5 rounded-lg transition-all duration-150 mb-0.5 ${
                  !isSupported
                    ? "text-muted-foreground/30 cursor-not-allowed"
                    : isListening
                      ? "text-red-400 bg-red-500/15 hover:bg-red-500/25 animate-pulse"
                      : "text-muted-foreground hover:text-accent hover:bg-accent/10"
                }`}
              >
                {isListening ? <MicOff size={17} /> : <Mic size={17} />}
              </button>

              <motion.button
                onClick={() => sendMessage()}
                disabled={!input.trim() || isGenerating}
                whileTap={{ scale: 0.92 }}
                className={`shrink-0 p-2 rounded-xl transition-all duration-200 mb-0.5 ${
                  input.trim() && !isGenerating
                    ? "bg-primary text-primary-foreground hover:bg-violet-500 shadow-lg shadow-violet-900/30"
                    : "bg-muted text-muted-foreground cursor-not-allowed"
                }`}
              >
                {isGenerating ? (
                  <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}>
                    <Sparkles size={16} />
                  </motion.div>
                ) : (
                  <Send size={16} />
                )}
              </motion.button>
            </div>

            {isListening && (
              <motion.p
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center text-xs text-red-400 mt-2"
              >
                Listening — speak your prompt, then click the mic again to stop
              </motion.p>
            )}

            {!isListening && (
              <p className="text-center text-[11px] text-muted-foreground mt-2">
                Images generated by{" "}
                <a href="https://pollinations.ai" target="_blank" rel="noopener noreferrer" className="text-accent/70 hover:text-accent transition-colors">
                  Pollinations.AI
                </a>{" "}
                · Press{" "}
                <kbd className="px-1 py-0.5 rounded bg-muted text-muted-foreground font-mono text-[10px]">↵</kbd> to send,{" "}
                <kbd className="px-1 py-0.5 rounded bg-muted text-muted-foreground font-mono text-[10px]">⇧↵</kbd> for new line
              </p>
            )}
          </div>
        </div>
      </div>

      <style>{`
        .scrollbar-hide { scrollbar-width: none; -ms-overflow-style: none; }
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>
    </div>
  );
}
