import {
  AlertCircle,
  ArrowRight,
  Bot,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  FileText,
  Menu,
  MessageCircle,
  Mic,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserRound,
  X,
  XCircle,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import aiService from "../../services/aiService";

const suggestedQuestions = [
  "Which schemes are available for students?",
  "Am I eligible for a scholarship?",
  "What documents are required for PM-KISAN?",
  "Show schemes available in Uttar Pradesh",
];

function ChatPage() {
  const messageIdRef = useRef(0);
  const [messages, setMessages] = useState([]);
  const [messageInput, setMessageInput] = useState("");
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [showSchemeResults, setShowSchemeResults] = useState(false);
  const [schemeResults, setSchemeResults] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);

  const canSend = useMemo(
    () => messageInput.trim().length > 0 && !isTyping,
    [isTyping, messageInput],
  );

  const sendMessage = async (text) => {
    const trimmedMessage = text.trim();

    if (!trimmedMessage || isTyping) {
      return;
    }

    const userMessage = {
      id: ++messageIdRef.current,
      sender: "user",
      text: trimmedMessage,
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setMessages((current) => [...current, userMessage]);
    setMessageInput("");
    setIsTyping(true);

    try {
      const response = await aiService.chat({
        message: trimmedMessage,
        conversationId: activeConversationId,
      });

      const resData = response?.data || response;
      if (resData?.conversationId) {
        setActiveConversationId(resData.conversationId);
      }

      const assistantMessage = {
        id: ++messageIdRef.current,
        sender: "assistant",
        text: resData?.message || "Response generated successfully.",
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        sources: resData?.sources || [],
        eligibility: resData?.eligibility || null,
        scheme: resData?.scheme || null,
      };

      setMessages((current) => [...current, assistantMessage]);
      if (resData?.scheme) {
        setSchemeResults(Array.isArray(resData.scheme) ? resData.scheme : [resData.scheme]);
        setShowSchemeResults(true);
      } else {
        setSchemeResults([]);
      }
    } catch (err) {
      console.warn("Backend chat endpoint fallback:", err?.message);
      // Fallback message for offline / disconnected backend state
      const assistantMessage = {
        id: ++messageIdRef.current,
        sender: "assistant",
        text: err?.message || "Unable to reach JanSahayak AI service. Please check your backend connection.",
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      setMessages((current) => [...current, assistantMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage(messageInput);
  };

  const handleClearChat = () => {
    setMessages([]);
    setShowSchemeResults(false);
    setSchemeResults([]);
    setMessageInput("");
    setActiveConversationId(null);
  };

  return (
    <div className="mx-auto max-w-[1500px]">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-r from-[#0b3473] via-[#1451a4] to-[#246fd3] p-6 text-white shadow-lg shadow-blue-900/10 sm:p-8">
        <div className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_330px] xl:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-50">
              <Sparkles className="h-4 w-4" />
              AI-powered citizen assistance
            </div>

            <h1 className="mt-4 text-3xl font-bold sm:text-4xl">
              Ask JanSahayak AI
            </h1>

            <p className="mt-3 max-w-3xl text-sm leading-7 text-blue-100 sm:text-base">
              Ask questions about government schemes, eligibility, documents,
              applications and public services in simple Hindi or English.
            </p>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur">
            <div className="flex items-center gap-3">
              <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-white text-blue-700">
                <Bot className="h-7 w-7" />

                <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-blue-700 bg-emerald-400" />
              </div>

              <div>
                <p className="text-sm font-bold">JanSahayak AI</p>
                <p className="mt-1 text-xs text-blue-100">
                  Online and ready to help
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />

              <span className="text-xs text-blue-50">
                Uses your profile for personalized answers
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-6 grid min-h-[720px] overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm xl:grid-cols-[290px_minmax(0,1fr)]">
        <aside className="hidden border-r border-slate-200 bg-slate-50 xl:flex xl:flex-col">
          <div className="border-b border-slate-200 p-4">
            <button
              type="button"
              onClick={handleClearChat}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              New Conversation
            </button>
          </div>

          <div className="p-4">
            <div className="flex items-center rounded-xl border border-slate-200 bg-white px-3">
              <Search className="h-4 w-4 text-slate-400" />

              <input
                type="search"
                placeholder="Search conversations..."
                className="w-full bg-transparent px-3 py-2.5 text-sm outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <p className="mb-3 px-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
              Recent Conversations
            </p>

            <div className="space-y-2">
              {[].map((conversation) => (
                <button
                  key={conversation.id}
                  type="button"
                  className={`w-full rounded-xl p-3 text-left transition ${
                    conversation.active
                      ? "bg-blue-100 text-blue-900"
                      : "hover:bg-white"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <MessageCircle
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        conversation.active
                          ? "text-blue-700"
                          : "text-slate-400"
                      }`}
                    />

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">
                        {conversation.title}
                      </p>

                      <p className="mt-1 truncate text-xs text-slate-500">
                        {conversation.preview}
                      </p>

                      <p className="mt-2 text-[10px] font-semibold text-slate-400">
                        {conversation.time}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-200 p-4">
            <div className="rounded-2xl bg-blue-50 p-4">
              <Bot className="h-6 w-6 text-blue-700" />

              <h2 className="mt-3 text-sm font-bold text-blue-900">
                Need better results?
              </h2>

              <p className="mt-2 text-xs leading-5 text-blue-700">
                Complete your profile to receive more accurate scheme
                recommendations.
              </p>

              <Link
                to="/profile"
                className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-blue-800 hover:underline"
              >
                Complete Profile
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </aside>

        {isHistoryOpen && (
          <div className="fixed inset-0 z-[70] xl:hidden">
            <button
              type="button"
              onClick={() => setIsHistoryOpen(false)}
              className="absolute inset-0 bg-slate-950/50"
              aria-label="Close conversation history"
            />

            <aside className="absolute inset-y-0 left-0 w-full max-w-sm overflow-y-auto bg-white p-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-slate-900">
                  Conversations
                </h2>

                <button
                  type="button"
                  onClick={() => setIsHistoryOpen(false)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  handleClearChat();
                  setIsHistoryOpen(false);
                }}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-800"
              >
                <Plus className="h-4 w-4" />
                New Conversation
              </button>

              <div className="mt-5 space-y-2">
                {[].map((conversation) => (
                  <button
                    key={conversation.id}
                    type="button"
                    onClick={() => setIsHistoryOpen(false)}
                    className="w-full rounded-xl border border-slate-200 p-3 text-left"
                  >
                    <p className="text-sm font-bold text-slate-800">
                      {conversation.title}
                    </p>

                    <p className="mt-1 truncate text-xs text-slate-500">
                      {conversation.preview}
                    </p>
                  </button>
                ))}
              </div>
            </aside>
          </div>
        )}

        <main className="flex min-w-0 flex-col">
          <header className="flex items-center justify-between border-b border-slate-200 px-4 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsHistoryOpen(true)}
                className="rounded-xl border border-slate-200 p-2.5 text-slate-600 xl:hidden"
                aria-label="Open conversation history"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <Bot className="h-5 w-5" />
              </div>

              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  JanSahayak AI Assistant
                </h2>

                <p className="mt-0.5 text-xs text-emerald-600">
                  ● Online
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClearChat}
              className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-slate-500 transition hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="h-4 w-4" />

              <span className="hidden sm:inline">Clear Chat</span>
            </button>
          </header>

          <section className="flex-1 overflow-y-auto bg-[#f7f9fc] px-4 py-6 sm:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="mx-auto max-w-4xl space-y-5">
              {messages.map((message) => (
                <ChatMessage key={message.id} message={message} />
              ))}

              {isTyping && (
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white">
                    <Bot className="h-5 w-5" />
                  </div>

                  <div className="rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3 shadow-sm">
                    <div className="flex items-center gap-1">
                      <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.3s]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.15s]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" />
                    </div>
                  </div>
                </div>
              )}

              {showSchemeResults && !isTyping && (
                <div className="ml-0 sm:ml-12">
                  <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-blue-700" />

                      <h3 className="text-sm font-bold text-blue-900">
                        Profile-matched schemes
                      </h3>
                    </div>

                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      {schemeResults.map((scheme) => (
                        <article
                          key={scheme.id}
                          className="rounded-xl border border-blue-100 bg-white p-4"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                              {typeof scheme.matchPercentage === "number"
                                ? `${scheme.matchPercentage}% Match`
                                : scheme.eligibilityStatus || "Eligibility status unavailable"}
                            </span>

                            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">
                              {scheme.category || "Government Scheme"}
                            </span>
                          </div>

                          <h4 className="mt-3 text-sm font-bold text-slate-900">
                            {scheme.title || scheme.name}
                          </h4>

                          <p className="mt-2 text-xs font-semibold text-emerald-700">
                            {scheme.benefits?.[0] || scheme.benefit || "Benefits unavailable"}
                          </p>

                          <div className="mt-4 flex gap-2">
                            <button
                              type="button"
                              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
                              aria-label="Save scheme"
                            >
                              <Bookmark className="h-4 w-4" />
                            </button>

                            <Link
                              to={`/schemes/${scheme._id || scheme.id || scheme.schemeId}`}
                              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white hover:bg-blue-800"
                            >
                              View Details
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="border-t border-slate-200 bg-white p-4 sm:p-5">
            <div className="mx-auto max-w-4xl">
              {messages.length <= 2 && (
                <div className="mb-4">
                  <p className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-400">
                    Suggested Questions
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {suggestedQuestions.map((question) => (
                      <button
                        key={question}
                        type="button"
                        onClick={() => sendMessage(question)}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-semibold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                      >
                        {question}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 transition focus-within:border-blue-500 focus-within:ring-4 focus-within:ring-blue-100"
              >
                <button
                  type="button"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-white hover:text-blue-700"
                  aria-label="Attach document"
                >
                  <FileText className="h-5 w-5" />
                </button>

                <textarea
                  rows="1"
                  value={messageInput}
                  onChange={(event) => setMessageInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey
                    ) {
                      event.preventDefault();

                      if (canSend) {
                        sendMessage(messageInput);
                      }
                    }
                  }}
                  placeholder="Ask about schemes, documents or eligibility..."
                  className="max-h-32 min-h-11 flex-1 resize-none bg-transparent px-2 py-3 text-sm text-slate-800 outline-none placeholder:text-slate-400"
                />

                <button
                  type="button"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-white hover:text-blue-700"
                  aria-label="Use voice input"
                >
                  <Mic className="h-5 w-5" />
                </button>

                <button
                  type="submit"
                  disabled={!canSend}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                  aria-label="Send message"
                >
                  <Send className="h-5 w-5" />
                </button>
              </form>

              <p className="mt-2 text-center text-[10px] leading-4 text-slate-400">
                JanSahayak AI may make mistakes. Confirm important scheme
                information from official government sources.
              </p>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}

function ChatMessage({ message }) {
  const isUser = message.sender === "user";
  const hasEligibility = !isUser && message.eligibility;
  const hasSources = !isUser && Array.isArray(message.sources) && message.sources.length > 0;

  return (
    <div
      className={`flex items-start gap-3 ${
        isUser ? "justify-end" : "justify-start"
      }`}
    >
      {!isUser && (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-700 text-white shadow-sm">
          <Bot className="h-5 w-5" />
        </div>
      )}

      <div className="max-w-[85%] sm:max-w-[75%] space-y-2">
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-6 shadow-sm whitespace-pre-line ${
            isUser
              ? "rounded-tr-md bg-blue-700 text-white"
              : "rounded-tl-md border border-slate-200 bg-white text-slate-700"
          }`}
        >
          {message.text}

          {/* Official Deterministic Eligibility Evaluation Card */}
          {hasEligibility && (
            <div className="mt-3.5 pt-3.5 border-t border-slate-100">
              {message.eligibility.status === "Eligible" || message.eligibility.eligible ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-emerald-900">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="font-bold text-xs uppercase tracking-wide text-emerald-700">
                      Deterministic Eligibility: Criteria Matched
                    </span>
                    {typeof message.eligibility.matchPercentage === "number" && (
                      <span className="ml-auto rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        {message.eligibility.matchPercentage}% Match
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-emerald-800 font-medium">
                    You meet the published criteria for <span className="font-bold">{message.eligibility.schemeTitle}</span>.
                  </p>
                </div>
              ) : message.eligibility.status === "Incomplete Profile" ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-amber-900">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                    <span className="font-bold text-xs uppercase tracking-wide text-amber-800">
                      Official Eligibility: Incomplete Profile
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-amber-800">
                    Your profile lacks required details to verify eligibility for{" "}
                    <span className="font-bold">{message.eligibility.schemeTitle}</span>:
                  </p>
                  {message.eligibility.missingFields && message.eligibility.missingFields.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {message.eligibility.missingFields.map((field, idx) => (
                        <span
                          key={idx}
                          className="rounded-md bg-amber-100/80 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                        >
                          {field}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="mt-2.5">
                    <Link
                      to="/profile"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:text-blue-900 hover:underline"
                    >
                      Complete Profile to Verify
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3 text-rose-900">
                  <div className="flex items-center gap-2">
                    <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                    <span className="font-bold text-xs uppercase tracking-wide text-rose-800">
                      Official Eligibility: Ineligible
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-rose-800">
                    Based on official government guidelines for{" "}
                    <span className="font-bold">{message.eligibility.schemeTitle}</span>, you currently do not qualify:
                  </p>
                  {message.eligibility.reasons && message.eligibility.reasons.length > 0 && (
                    <ul className="mt-1.5 space-y-1 pl-4 list-disc text-xs text-rose-700">
                      {message.eligibility.reasons.map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Official Grounded Sources & Citations */}
          {hasSources && (
            <div className="mt-3.5 pt-3.5 border-t border-slate-100">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2">
                <FileText className="h-3.5 w-3.5 text-blue-700" />
                <span>Official Policy Sources ({message.sources.length})</span>
              </div>
              <div className="space-y-2">
                {message.sources.map((source, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5 text-xs transition hover:bg-slate-100/70"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold text-slate-900 truncate">
                          {source.documentTitle || source.schemeTitle || "Official Document"}
                        </span>
                        {source.version && (
                          <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">
                            v{source.version}
                          </span>
                        )}
                      </div>
                      {typeof source.score === "number" && (
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                          Match: {Math.round(source.score * 100)}%
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      {source.section && (
                        <span>Section: <strong className="text-slate-700">{source.section}</strong></span>
                      )}
                      {source.publishedAt && (
                        <span>Published: {new Date(source.publishedAt).toLocaleDateString()}</span>
                      )}
                    </div>

                    {source.applicationLink && (
                      <div className="mt-2 pt-1.5 border-t border-slate-200/60">
                        <a
                          href={source.applicationLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:text-blue-900 hover:underline"
                        >
                          Official Portal
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <p
          className={`text-[10px] text-slate-400 ${
            isUser ? "text-right" : "text-left"
          }`}
        >
          {message.time}
        </p>
      </div>

      {isUser && (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700 shadow-sm">
          <UserRound className="h-5 w-5" />
        </div>
      )}
    </div>
  );
}

export default ChatPage;