
import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../services/api";
import "./AIChat.css";

const SUGGESTED_PROMPTS = [
  "Help me plan my day.",
  "Which tasks should I prioritise?",
  "Create a realistic weekly schedule.",
  "Do I have any overdue tasks?",
];

const WELCOME_MESSAGE = {
  id: "welcome",
  role: "assistant",
  content:
    "Hello! I'm Bloom AI, your personal productivity assistant. 🌷 I can help you organise your tasks, prioritise your goals, and create realistic schedules. What would you like to work on today?",
};

function AIChat({ token, hidden = false }) {
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [input, setInput] = useState("");

  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState("");
  const [failedMessage, setFailedMessage] = useState("");

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  // Load saved conversations whenever the authenticated user changes.
  useEffect(() => {
    let cancelled = false;

    async function loadConversations() {
      if (!token) {
        setMessages([WELCOME_MESSAGE]);
        setConversations([]);
        setActiveConversationId(null);
        setError("");
        setFailedMessage("");
        return;
      }

      setLoadingHistory(true);
      setError("");

      try {
        const data = await apiRequest(
          "/ai/conversations",
          { method: "GET" },
          token
        );

        if (cancelled) return;

        const savedConversations = Array.isArray(data) ? data : [];

        setConversations(savedConversations);

        if (savedConversations.length > 0) {
          const latestConversation = savedConversations[0];

          const detail = await apiRequest(
            `/ai/conversations/${latestConversation.id}`,
            { method: "GET" },
            token
          );

          if (cancelled) return;

          setActiveConversationId(detail.id);
          setMessages(
            detail.messages?.length
              ? detail.messages
              : [WELCOME_MESSAGE]
          );
        } else {
          setActiveConversationId(null);
          setMessages([WELCOME_MESSAGE]);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.message || "Unable to load your saved conversations."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingHistory(false);
        }
      }
    }

    loadConversations();

    return () => {
      cancelled = true;
    };
  }, [token]);

  // Keep the latest message visible.
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, sending]);

  // Open a saved conversation.
  async function openConversation(conversationId) {
    if (sending || loadingHistory) return;

    setError("");
    setFailedMessage("");
    setLoadingHistory(true);

    try {
      const detail = await apiRequest(
        `/ai/conversations/${conversationId}`,
        { method: "GET" },
        token
      );

      setActiveConversationId(detail.id);
      setMessages(
        detail.messages?.length
          ? detail.messages
          : [WELCOME_MESSAGE]
      );
      setInput("");
    } catch (err) {
      setError(err.message || "Unable to open this conversation.");
    } finally {
      setLoadingHistory(false);
    }
  }

  // Start a new chat. The database conversation is created
  // when the user sends the first message.
  function handleNewChat() {
    if (sending || loadingHistory) return;

    setActiveConversationId(null);
    setMessages([WELCOME_MESSAGE]);
    setInput("");
    setError("");
    setFailedMessage("");
  }

  // Send a message to the active conversation.
  async function sendMessage(messageText, isRetry = false) {
    const trimmedMessage = messageText.trim();

    if (!trimmedMessage || sending || loadingHistory) return;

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
      let conversationId = activeConversationId;

      // Create a database conversation before sending the first message.
      // This ensures its ID is retained even if AI generation fails.
      if (!conversationId) {
        const title =
          trimmedMessage.length > 50
            ? `${trimmedMessage.slice(0, 47)}...`
            : trimmedMessage;

        const createdConversation = await apiRequest(
          "/ai/conversations",
          {
            method: "POST",
            body: JSON.stringify({ title }),
          },
          token
        );

        conversationId = createdConversation.id;

        setActiveConversationId(conversationId);

        setConversations((previous) => [
          createdConversation,
          ...previous,
        ]);
      }

      const response = await apiRequest(
        "/ai/chat",
        {
          method: "POST",
          body: JSON.stringify({
            message: trimmedMessage,
            conversation_id: conversationId,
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

      // Refresh the conversation list so its latest activity is reflected.
      const updatedConversations = await apiRequest(
        "/ai/conversations",
        { method: "GET" },
        token
      );

      setConversations(updatedConversations);
    } catch (err) {
      setError(
        err.message || "Something went wrong. Please try again."
      );
      setFailedMessage(trimmedMessage);
    } finally {
      setSending(false);
    }
  }

  // Rename a saved conversation.
  async function handleRenameConversation(conversation) {
    if (sending || loadingHistory) return;

    const newTitle = window.prompt(
      "Enter a new conversation title:",
      conversation.title
    );

    if (newTitle === null) return;

    const trimmedTitle = newTitle.trim();

    if (!trimmedTitle) {
      setError("Conversation title cannot be empty.");
      return;
    }

    try {
      const updatedConversation = await apiRequest(
        `/ai/conversations/${conversation.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ title: trimmedTitle }),
        },
        token
      );

      setConversations((previous) =>
        previous.map((item) =>
          item.id === conversation.id
            ? updatedConversation
            : item
        )
      );
    } catch (err) {
      setError(err.message || "Unable to rename this conversation.");
    }
  }

  // Delete a saved conversation.
  async function handleDeleteConversation(conversation) {
    if (sending || loadingHistory) return;

    const confirmed = window.confirm(
      `Delete "${conversation.title}"? This will permanently delete its messages.`
    );

    if (!confirmed) return;

    try {
      await apiRequest(
        `/ai/conversations/${conversation.id}`,
        { method: "DELETE" },
        token
      );

      const remainingConversations = conversations.filter(
        (item) => item.id !== conversation.id
      );

      setConversations(remainingConversations);

      if (activeConversationId === conversation.id) {
        if (remainingConversations.length > 0) {
          await openConversation(remainingConversations[0].id);
        } else {
          setActiveConversationId(null);
          setMessages([WELCOME_MESSAGE]);
        }
      }
    } catch (err) {
      setError(err.message || "Unable to delete this conversation.");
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
          onClick={handleNewChat}
          disabled={sending || loadingHistory}
        >
          <span>↻</span> New chat
        </button>
      </div>

      <div className="ai-chat-layout">
        <aside className="ai-conversation-sidebar">
          <div className="ai-sidebar-heading">
            <h2>Conversations</h2>
            <span>{conversations.length}</span>
          </div>

          {loadingHistory && (
            <p className="ai-history-status">
              Loading conversations...
            </p>
          )}

          {!loadingHistory && conversations.length === 0 && (
            <p className="ai-history-empty">
              Your conversations will appear here.
            </p>
          )}

          <div className="ai-conversation-list">
            {conversations.map((conversation) => (
              <div
                className={`ai-conversation-item ${
                  activeConversationId === conversation.id
                    ? "active"
                    : ""
                }`}
                key={conversation.id}
              >
                <button
                  type="button"
                  className="ai-conversation-select"
                  onClick={() => openConversation(conversation.id)}
                  disabled={sending || loadingHistory}
                  title={conversation.title}
                >
                  <span className="ai-conversation-icon">✧</span>
                  <span className="ai-conversation-title">
                    {conversation.title}
                  </span>
                </button>

                <div className="ai-conversation-actions">
                  <button
                    type="button"
                    onClick={() =>
                      handleRenameConversation(conversation)
                    }
                    disabled={sending || loadingHistory}
                    aria-label={`Rename ${conversation.title}`}
                    title="Rename conversation"
                  >
                    ✎
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleDeleteConversation(conversation)
                    }
                    disabled={sending || loadingHistory}
                    aria-label={`Delete ${conversation.title}`}
                    title="Delete conversation"
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
        </aside>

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
                    disabled={sending || loadingHistory}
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
                  disabled={sending || loadingHistory}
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
              disabled={sending || loadingHistory}
              aria-label="Your message to Bloom AI"
            />

            <div className="ai-input-footer">
              <span>Press Enter to send · Shift + Enter for a new line</span>

              <div className="ai-input-actions">
                <span>{input.length}/2000</span>

                <button
                  type="submit"
                  disabled={!input.trim() || sending || loadingHistory}
                  aria-label="Send message"
                >
                  {sending ? "..." : "Send ↑"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <p className="ai-disclaimer">
        Bloom AI can make mistakes. Review suggestions before making
        important decisions.
      </p>
    </section>
  );
}

export default AIChat;
