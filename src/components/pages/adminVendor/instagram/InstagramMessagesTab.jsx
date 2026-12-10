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

const ATTACHMENT_LABELS = {
  story_mention: "Mentioned you in their story",
  story_reply: "Replied to your story",
  share: "Shared a post",
  ig_reel: "Shared a reel",
  reel: "Shared a reel",
  video: "Video",
  audio: "Voice message",
  file: "File",
};

function Attachment({ attachment }) {
  const url = attachment?.payload?.url;
  const type = attachment?.type || "attachment";
  if (type === "image" && url) {
    return <img className="igd-msg-image" src={url} alt="" loading="lazy" />;
  }
  // Instagram's attachment URLs expire, so a link is the honest fallback
  // rather than a broken thumbnail.
  const label = ATTACHMENT_LABELS[type] || "Attachment";
  return (
    <span className="igd-msg-attachment">
      <span className="igd-msg-attachment-label">{label}</span>
      {url && (
        <a href={url} target="_blank" rel="noopener noreferrer">
          View
        </a>
      )}
    </span>
  );
}

function Avatar({ url, size = 44 }) {
  return (
    <span className="igd-avatar" style={{ width: size, height: size }}>
      {url ? <img src={url} alt="" /> : <FaInstagram />}
    </span>
  );
}

// A centred time line between messages, as Instagram does, when more than an
// hour has passed (or on the first message).
const needsTimeDivider = (prev, cur) =>
  !prev || new Date(cur.sentAt) - new Date(prev.sentAt) > 60 * 60 * 1000;

const dividerLabel = (value) => {
  const d = new Date(value);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : d.toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
};

export default function InstagramMessagesTab({ onUnreadChange, onOpenChange, accountName }) {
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

  // The page hides its own header and bottom bar while a chat fills the phone.
  useEffect(() => {
    if (onOpenChange) onOpenChange(Boolean(openId));
  }, [openId, onOpenChange]);
  useEffect(() => () => onOpenChange && onOpenChange(false), [onOpenChange]);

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
          <span className="igd-inbox-list-title">{accountName ? `@${accountName}` : "Messages"}</span>
          <RefreshButton onClick={refreshNow} busy={refreshing} compact />
        </div>
        <div className="igd-inbox-list-sub">Messages</div>
        {syncError && <div className="igd-inbox-sync-error">{syncError}</div>}
        <ul>
          {threads.map((thread) => {
            const unread = thread.unreadCount > 0;
            return (
              <li key={thread.id}>
                <button
                  type="button"
                  className={`igd-inbox-row ${openId === thread.id ? "is-active" : ""} ${unread ? "is-unread" : ""}`}
                  onClick={() => openConversation(thread.id)}
                >
                  <Avatar url={thread.participantPictureUrl} size={56} />
                  <span className="igd-inbox-row-main">
                    <span className="igd-inbox-row-name">{displayName(thread)}</span>
                    <span className="igd-inbox-row-preview">
                      <span className="igd-inbox-row-text">
                        {thread.lastMessageDirection === "out" && "You: "}
                        {thread.lastMessageText || (thread.lastMessageAt ? "Sent an attachment" : "No messages yet")}
                      </span>
                      {thread.lastMessageAt && <span> · {timeOf(thread.lastMessageAt)}</span>}
                    </span>
                  </span>
                  {unread && <span className="igd-inbox-dot" aria-label={`${thread.unreadCount} unread`} />}
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      <section className="igd-inbox-thread">
        {!openId && (
          <div className="igd-inbox-placeholder">
            <span className="igd-inbox-placeholder-icon"><FiSend /></span>
            <strong>Your messages</strong>
            <span>Pick a conversation to read it and reply.</span>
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
                <FiArrowLeft size={24} />
              </button>
              <Avatar url={openThread.participantPictureUrl} size={36} />
              <span className="igd-inbox-thread-title">
                <strong>{displayName(openThread)}</strong>
                <small>
                  {canReply && remaining ? remaining : canReply ? "Instagram" : "Reply window closed"}
                </small>
              </span>
            </header>

            <div className="igd-inbox-messages">
              <div className="igd-inbox-intro">
                <Avatar url={openThread.participantPictureUrl} size={88} />
                <strong>{displayName(openThread)}</strong>
                <small>Instagram</small>
              </div>
              {messages.map((message, i) => {
                const prev = messages[i - 1];
                const next = messages[i + 1];
                // The sender's small picture sits beside the last bubble of a run.
                const lastOfRun =
                  !next || next.direction !== message.direction || needsTimeDivider(message, next);
                const failed = message.deliveryStatus === "failed";
                return (
                  <React.Fragment key={message.id}>
                    {needsTimeDivider(prev, message) && (
                      <div className="igd-msg-divider">{dividerLabel(message.sentAt)}</div>
                    )}
                    <div className={`igd-msg-row igd-msg-row-${message.direction}`}>
                      {message.direction === "in" && (
                        <span className="igd-msg-avatar">
                          {lastOfRun && <Avatar url={openThread.participantPictureUrl} size={28} />}
                        </span>
                      )}
                      <div
                        className={`igd-msg igd-msg-${message.direction} ${failed ? "is-failed" : ""}`}
                        title={timeOf(message.sentAt)}
                      >
                        {message.text && <p>{message.text}</p>}
                        {(message.attachments || []).map((attachment, k) => (
                          <Attachment key={k} attachment={attachment} />
                        ))}
                      </div>
                    </div>
                    {failed && <div className="igd-msg-failed">Not sent</div>}
                  </React.Fragment>
                );
              })}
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
                    placeholder="Message…"
                    rows={1}
                    maxLength={MAX_LENGTH}
                    onKeyDown={(e) => {
                      // Enter sends, Shift+Enter makes a new line, which is
                      // what every other chat box does.
                      if (e.key === "Enter" && !e.shiftKey) send(e);
                    }}
                  />
                  {(draft.trim() || sending) && (
                    <button type="submit" className="igd-inbox-send" disabled={sending}>
                      {sending ? <Spinner animation="border" size="sm" /> : "Send"}
                    </button>
                  )}
                </div>
                {draft.length > MAX_LENGTH - 100 && (
                  <small className="igd-inbox-counter">
                    {draft.length}/{MAX_LENGTH}
                  </small>
                )}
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
