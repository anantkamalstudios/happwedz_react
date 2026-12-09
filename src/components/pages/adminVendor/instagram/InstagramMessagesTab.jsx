import React, { useCallback, useEffect, useRef, useState } from "react";
import { Spinner } from "react-bootstrap";
import { FiArrowLeft, FiSend } from "react-icons/fi";
import { FaInstagram } from "react-icons/fa6";
import instagramApi from "../../../../services/api/instagramApi";
import { EmptyState, LoadingState, RefreshButton } from "./InstagramStates";

// Instagram's own limit on a message sent through the API.
const MAX_LENGTH = 1000;

// New messages arrive by webhook, so there is nothing to push them at the
// browser. Polling the list is the honest option; 30 seconds is often enough
// for a conversation and cheap, because the list is one query against our own
// database rather than a call out to Instagram.
const POLL_MS = 30000;

const timeOf = (value) => {
  if (!value) return "";
  const date = new Date(value);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  return sameDay
    ? date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : date.toLocaleDateString([], { day: "numeric", month: "short" });
};

/**
 * How long is left to reply, in the words a person would use.
 *
 * Instagram shuts the window 24 hours after the customer's last message. A
 * countdown to the minute would be noise; what a vendor needs to know is
 * whether this is urgent.
 */
const windowLabel = (closesAt) => {
  if (!closesAt) return null;
  const minutes = Math.round((new Date(closesAt).getTime() - Date.now()) / 60000);
  if (minutes <= 0) return null;
  if (minutes < 60) return `${minutes} min left to reply`;
  const hours = Math.round(minutes / 60);
  return `${hours} ${hours === 1 ? "hour" : "hours"} left to reply`;
};

const displayName = (thread) =>
  thread.participantUsername
    ? `@${thread.participantUsername}`
    : thread.participantName || "Instagram user";

function Attachment({ attachment }) {
  const url = attachment?.payload?.url;
  if (attachment?.type === "image" && url) {
    return <img className="igd-msg-image" src={url} alt="" loading="lazy" />;
  }
  // Instagram's attachment URLs expire, so a link is the honest fallback
  // rather than a broken thumbnail.
  return (
    <span className="igd-msg-attachment">
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer">
          {attachment.type || "attachment"}
        </a>
      ) : (
        `[${attachment?.type || "attachment"}]`
      )}
    </span>
  );
}

export default function InstagramMessagesTab({ onUnreadChange }) {
  const [threads, setThreads] = useState([]);
  const [listStatus, setListStatus] = useState("loading");
  const [refreshing, setRefreshing] = useState(false);
  // Why Instagram refused the last fetch, shown instead of a silent empty inbox.
  const [syncError, setSyncError] = useState("");

  const [openId, setOpenId] = useState(null);
  const [openThread, setOpenThread] = useState(null);
  const [messages, setMessages] = useState([]);
  const [threadStatus, setThreadStatus] = useState("idle");

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  const bottomRef = useRef(null);
  // Which conversation the user has open, readable from inside the poll
  // without making the poll restart every time it changes.
  const openIdRef = useRef(openId);
  openIdRef.current = openId;

  const loadThreads = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setListStatus("loading");
      else setRefreshing(true);
      try {
        const data = await instagramApi.getInboxThreads();
        setThreads(data?.threads || []);
        setListStatus("ready");
      } catch (err) {
        console.error("Failed to load Instagram conversations:", err);
        if (!silent) setListStatus("failed");
      } finally {
        setRefreshing(false);
      }
    },
    []
  );

  // Refresh asks Instagram for new messages first, then reads the list.
  const refreshNow = useCallback(async () => {
    setRefreshing(true);
    try {
      await instagramApi.syncInbox();
      setSyncError("");
    } catch (err) {
      setSyncError(err?.response?.data?.message || "Could not reach Instagram. Please try again.");
    }
    await loadThreads({ silent: true });
  }, [loadThreads]);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  const openConversation = useCallback(
    async (id, { silent = false } = {}) => {
      setOpenId(id);
      if (!silent) {
        setThreadStatus("loading");
        setSendError("");
      }
      try {
        const data = await instagramApi.getInboxThread(id);
        setOpenThread(data?.thread || null);
        setMessages(data?.messages || []);
        setThreadStatus("ready");
        // Opening marks it read on the server, so take the badge down here
        // too rather than waiting for the next poll.
        setThreads((prev) =>
          prev.map((t) => (t.id === id ? { ...t, unreadCount: 0 } : t))
        );
      } catch (err) {
        console.error("Failed to load Instagram conversation:", err);
        if (!silent) setThreadStatus("failed");
      }
    },
    []
  );

  // Keep the unread total in step with what the list now holds, so the tab
  // badge drops as conversations are read.
  useEffect(() => {
    if (onUnreadChange) {
      onUnreadChange(threads.reduce((sum, t) => sum + (t.unreadCount || 0), 0));
    }
  }, [threads, onUnreadChange]);

  useEffect(() => {
    const timer = setInterval(() => {
      loadThreads({ silent: true });
      if (openIdRef.current) openConversation(openIdRef.current, { silent: true });
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [loadThreads, openConversation]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  const send = async (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending || !openId) return;

    setSending(true);
    setSendError("");
    try {
      const data = await instagramApi.sendInboxReply(openId, text);
      setMessages((prev) => prev.concat(data.message));
      setOpenThread(data.thread);
      setDraft("");
      setThreads((prev) =>
        prev.map((t) => (t.id === openId ? { ...t, ...data.thread } : t))
      );
    } catch (err) {
      // The draft is deliberately left in the box. Whatever went wrong, the
      // vendor should not have to retype what they wrote.
      setSendError(
        err?.response?.data?.message ||
          "That message could not be sent. Please try again."
      );
      if (err?.response?.data?.code === "REPLY_WINDOW_CLOSED") {
        openConversation(openId, { silent: true });
      }
    } finally {
      setSending(false);
    }
  };

  if (listStatus === "loading") return <LoadingState />;

  if (listStatus === "failed") {
    return (
      <EmptyState
        title="Couldn't load your messages"
        text="Something went wrong. Please try again."
        action={
          <button type="button" className="igd-btn" onClick={() => loadThreads()}>
            Try again
          </button>
        }
      />
    );
  }

  if (!threads.length) {
    return (
      <EmptyState
        icon={<FaInstagram />}
        title="No messages yet"
        text={
          syncError
            ? syncError
            : "When someone sends your Instagram account a direct message, it will appear here within about a minute, and you can reply without leaving HappyWedz."
        }
        action={<RefreshButton onClick={refreshNow} busy={refreshing} />}
      />
    );
  }

  const canReply = openThread?.canReply;
  const remaining = windowLabel(openThread?.replyWindowClosesAt);

  return (
    <div className={`igd-inbox ${openId ? "has-open" : ""}`}>
      <aside className="igd-inbox-list">
        <div className="igd-inbox-list-head">
          <span>Conversations</span>
          <RefreshButton onClick={refreshNow} busy={refreshing} />
        </div>
        <ul>
          {threads.map((thread) => (
            <li key={thread.id}>
              <button
                type="button"
                className={`igd-inbox-row ${openId === thread.id ? "is-active" : ""}`}
                onClick={() => openConversation(thread.id)}
              >
                <span className="igd-inbox-avatar">
                  {thread.participantPictureUrl ? (
                    <img src={thread.participantPictureUrl} alt="" />
                  ) : (
                    <FaInstagram />
                  )}
                </span>
                <span className="igd-inbox-row-main">
                  <span className="igd-inbox-row-top">
                    <strong>{displayName(thread)}</strong>
                    <small>{timeOf(thread.lastMessageAt)}</small>
                  </span>
                  <span className="igd-inbox-row-preview">
                    {thread.lastMessageDirection === "out" && "You: "}
                    {thread.lastMessageText || (thread.lastMessageAt ? "[message]" : "No messages yet")}
                  </span>
                </span>
                {thread.unreadCount > 0 && (
                  <span className="igd-inbox-unread">{thread.unreadCount}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="igd-inbox-thread">
        {!openId && (
          <div className="igd-inbox-placeholder">
            Pick a conversation to read it and reply.
          </div>
        )}

        {openId && threadStatus === "loading" && <LoadingState />}

        {openId && threadStatus === "failed" && (
          <EmptyState
            title="Couldn't open that conversation"
            text="Something went wrong. Please try again."
            action={
              <button type="button" className="igd-btn" onClick={() => openConversation(openId)}>
                Try again
              </button>
            }
          />
        )}

        {openId && threadStatus === "ready" && openThread && (
          <>
            <header className="igd-inbox-thread-head">
              <button
                type="button"
                className="igd-inbox-back"
                onClick={() => setOpenId(null)}
                aria-label="Back to conversations"
              >
                <FiArrowLeft />
              </button>
              <strong>{displayName(openThread)}</strong>
              {canReply && remaining && <span className="igd-inbox-window">{remaining}</span>}
            </header>

            <div className="igd-inbox-messages">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`igd-msg igd-msg-${message.direction} ${
                    message.deliveryStatus === "failed" ? "is-failed" : ""
                  }`}
                >
                  {message.text && <p>{message.text}</p>}
                  {(message.attachments || []).map((attachment, i) => (
                    <Attachment key={i} attachment={attachment} />
                  ))}
                  <span className="igd-msg-meta">
                    {timeOf(message.sentAt)}
                    {message.deliveryStatus === "failed" && " · not sent"}
                  </span>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>

            {canReply ? (
              <form className="igd-inbox-compose" onSubmit={send}>
                {sendError && (
                  <div className="igd-alert" role="alert">
                    {sendError}
                  </div>
                )}
                <div className="igd-inbox-compose-row">
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value.slice(0, MAX_LENGTH))}
                    placeholder="Write a reply…"
                    rows={2}
                    maxLength={MAX_LENGTH}
                    onKeyDown={(e) => {
                      // Enter sends, Shift+Enter makes a new line, which is
                      // what every other chat box does.
                      if (e.key === "Enter" && !e.shiftKey) send(e);
                    }}
                  />
                  <button
                    type="submit"
                    className="igd-btn igd-btn-primary"
                    disabled={!draft.trim() || sending}
                  >
                    {sending ? <Spinner animation="border" size="sm" /> : <FiSend size={16} />}
                    Send
                  </button>
                </div>
                <small className="igd-inbox-counter">
                  {draft.length}/{MAX_LENGTH}
                </small>
              </form>
            ) : (
              <div className="igd-inbox-closed" role="note">
                <strong>You can't reply to this conversation right now.</strong>
                <span>
                  Instagram only allows a reply within 24 hours of the customer's last
                  message. They'll need to message you again before you can answer here.
                </span>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
