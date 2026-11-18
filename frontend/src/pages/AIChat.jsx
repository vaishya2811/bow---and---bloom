
import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../services/api";
import "./AIChat.css";

const SUGGESTED_PROMPTS = [
  "Help me plan my day.",
  "Which tasks should I prioritise?",
  "Create a realistic weekly schedule.",
  "Do I have any overdue tasks?",
];

function AIChat({ token, hidden = false }) {
  const [messages, setMessages] = useState([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hello! I'm Bloom AI, your personal productivity assistant. 🌷 I can help you organise your tasks, prioritise your goals, and create realistic schedules. What would you like to work on today?",
    },
  ]);

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [failedMessage, setFailedMessage] = useState("");

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, sending]);

  async function sendMessage(messageText, isRetry = false) {
    const trimmedMessage = messageText.trim();

    if (!trimmedMessage || sending) return;

    setError("");
    setFailedMessage("");
    setSending(true);

    if (!isRetry) {
      setMessages((previousMessages) => [
        ...previousMessages,
        {
          id: `${Date.now()}-user`,
          role: "user",
          content: trimmedMessage,
        },
      ]);

      setInput("");
    }

    try {
      const response = await apiRequest(
        "/ai/chat",
        {
          method: "POST",
          body: JSON.stringify({
            message: trimmedMessage,
          }),
        },
        token
      );

      if (!response?.reply) {
        throw new Error("Bloom AI returned an empty response.");
      }

      setMessages((previousMessages) => [
        ...previousMessages,
        {
          id: `${Date.now()}-assistant`,
          role: "assistant",
          content: response.reply,
        },
      ]);
    } catch (err) {
      setError(
        err.message || "Something went wrong. Please try again."
      );
      setFailedMessage(trimmedMessage);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendMessage(input);
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage(input);
    }
  }

  function handleClearChat() {
    if (sending) return;

    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content:
          "Hello again! 🌷 What would you like to organise or plan today?",
      },
    ]);

    setInput("");
    setError("");
    setFailedMessage("");
  }

  return (
    <section className="ai-chat-page" hidden={hidden}>
      <div className="ai-chat-header">
        <div className="ai-chat-heading">
          <div className="ai-chat-avatar">✧</div>

          <div>
            <span className="ai-chat-eyebrow">
              YOUR PRODUCTIVITY COMPANION
            </span>

            <h1>Bloom AI</h1>

            <p>
              Thoughtful planning, one conversation at a time.
            </p>
          </div>
        </div>

        <button
          type="button"
          className="ai-clear-button"
          onClick={handleClearChat}
          disabled={sending}
        >
          <span>↻</span> New chat
        </button>
      </div>

      <div className="ai-chat-card">
        <div className="ai-chat-messages">
          {messages.map((message) => (
            <div
              className={`ai-message-row ${
                message.role === "user"
                  ? "user-message-row"
                  : "assistant-message-row"
              }`}
              key={message.id}
            >
              {message.role === "assistant" && (
                <div className="ai-message-avatar">✧</div>
              )}

              <div
                className={`ai-message-bubble ${
                  message.role === "user"
                    ? "user-message-bubble"
                    : "assistant-message-bubble"
                }`}
              >
                <span className="ai-message-sender">
                  {message.role === "user" ? "You" : "Bloom AI"}
                </span>

                <p>{message.content}</p>
              </div>
            </div>
          ))}

          {sending && (
            <div className="ai-message-row assistant-message-row">
              <div className="ai-message-avatar">✧</div>

              <div className="ai-message-bubble assistant-message-bubble">
                <span className="ai-message-sender">Bloom AI</span>

                <div
                  className="ai-typing-indicator"
                  aria-label="Bloom AI is thinking"
                >
                  <span />
                  <span />
                  <span />
                </div>

                <span className="ai-thinking-text">
                  Thinking of something helpful...
                </span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {messages.length === 1 && (
          <div className="ai-suggestions">
            <p>Not sure where to start? Try asking:</p>

            <div className="ai-suggestion-list">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  type="button"
                  key={prompt}
                  onClick={() => sendMessage(prompt)}
                  disabled={sending}
                >
                  {prompt}
                  <span>↗</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="ai-error-message" role="alert">
            <p>{error}</p>

            {failedMessage && (
              <button
                type="button"
                onClick={() => sendMessage(failedMessage, true)}
                disabled={sending}
              >
                Try again
              </button>
            )}
          </div>
        )}

        <form className="ai-chat-input-area" onSubmit={handleSubmit}>
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask Bloom AI anything about your tasks..."
            rows={2}
            maxLength={2000}
            disabled={sending}
            aria-label="Your message to Bloom AI"
          />

          <div className="ai-input-footer">
            <span>Press Enter to send · Shift + Enter for a new line</span>

            <div className="ai-input-actions">
              <span>{input.length}/2000</span>

              <button
                type="submit"
                disabled={!input.trim() || sending}
                aria-label="Send message"
              >
                {sending ? "..." : "Send ↑"}
              </button>
            </div>
          </div>
        </form>
      </div>

      <p className="ai-disclaimer">
        Bloom AI can make mistakes. Review suggestions before making
        important decisions.
      </p>
    </section>
  );
}

export default AIChat;
