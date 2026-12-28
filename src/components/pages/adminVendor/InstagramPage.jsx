import React, { useCallback, useEffect, useState } from "react";
import { FiFilm, FiGrid, FiMessageCircle, FiSend, FiUser, FiUserCheck } from "react-icons/fi";
import { FaInstagram } from "react-icons/fa6";
import { TbCircleDashed } from "react-icons/tb";
import { useNavigate, useSearchParams } from "react-router-dom";
import instagramApi from "../../../services/api/instagramApi";
import InstagramAccountTab from "./instagram/InstagramAccountTab";
import InstagramMediaTab from "./instagram/InstagramMediaTab";
import InstagramMessagesTab from "./instagram/InstagramMessagesTab";
import InstagramStoriesTab from "./instagram/InstagramStoriesTab";
import { EmptyState, LoadingState } from "./instagram/InstagramStates";
import { useInstagramMedia, useInstagramStories } from "./instagram/useInstagramFeeds";
import "./instagram/InstagramDashboard.css";

// Connecting happens in Settings → Integrations, which owns the OAuth popup flow.
const INTEGRATIONS_PATH = "/vendor-dashboard/vendor-setting?tab=integrations";
const BILLING_PATH = "/vendor-dashboard/vendor-setting?tab=billing";

// The phone's bottom bar, in Instagram's own order.
const BOTTOM_TABS = [
  { id: "posts", label: "Posts", Icon: FiGrid },
  { id: "stories", label: "Stories", Icon: TbCircleDashed },
  { id: "reels", label: "Reels", Icon: FiFilm },
  { id: "messages", label: "Messages", Icon: FiSend },
  { id: "account", label: "Account", Icon: FiUser },
];

const TABS = [
  { id: "account", label: "Connected Account", Icon: FiUserCheck },
  // Second, not last: a customer waiting on a reply matters more than
  // browsing your own posts, and this is the one the client asked for.
  { id: "messages", label: "Messages", Icon: FiMessageCircle },
  { id: "posts", label: "Posts", Icon: FiGrid },
  { id: "stories", label: "Stories", Icon: TbCircleDashed },
  { id: "reels", label: "Reels", Icon: FiFilm },
];

export default function InstagramPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const activeTab = TABS.some((t) => t.id === requestedTab) ? requestedTab : "account";

  const [status, setStatus] = useState("loading"); // loading | failed | disconnected | connected
  const [connection, setConnection] = useState(null);
  // Why it could not load, in the server's words, and whether it is the plan.
  const [failure, setFailure] = useState({ code: "", message: "" });
  const media = useInstagramMedia();
  const stories = useInstagramStories();
  // Kept on the page rather than inside the tab so the badge survives
  // switching to Posts and back.
  const [unreadCount, setUnreadCount] = useState(0);
  // A chat is open: on a phone it fills the screen, like Instagram's.
  const [chatOpen, setChatOpen] = useState(false);

  const loadConnection = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setStatus("loading");
    try {
      const data = await instagramApi.getConnection();
      setConnection(data?.connected ? data.connection : null);
      setStatus(data?.connected ? "connected" : "disconnected");
    } catch (err) {
      console.error("Failed to load Instagram connection:", err);
      if (!silent) {
        const { code = "", message = "" } = err?.response?.data || {};
        setFailure({ code, message });
        setStatus("failed");
      }
    }
  }, []);

  useEffect(() => {
    loadConnection();
  }, [loadConnection]);

  // Lets page-wide CSS move floating widgets clear of the bottom bar.
  useEffect(() => {
    document.body.classList.add("igd-on-page");
    return () => document.body.classList.remove("igd-on-page");
  }, []);

  const selectTab = (id) => setSearchParams({ tab: id }, { replace: true });
  const goToIntegrations = () => navigate(INTEGRATIONS_PATH);

  const { reset: resetMedia } = media;
  const { reset: resetStories } = stories;
  const handleDisconnected = () => {
    setConnection(null);
    setStatus("disconnected");
    resetMedia();
    resetStories();
  };

  const renderTab = () => {
    if (status === "loading") return <LoadingState />;

    if (status === "failed" && failure.code === "PLAN_MODULE_LOCKED") {
      return (
        <EmptyState
          icon={<FaInstagram />}
          title="Instagram is not part of your plan"
          text={failure.message || "Upgrade your plan to manage Instagram from HappyWedz."}
          action={
            <button type="button" className="igd-btn igd-btn-primary" onClick={() => navigate(BILLING_PATH)}>
              See plans
            </button>
          }
        />
      );
    }

    if (status === "failed") {
      return (
        <EmptyState
          title="Couldn't load your Instagram connection"
          text={failure.message || "Something went wrong. Please try again."}
          action={
            <button type="button" className="igd-btn" onClick={() => loadConnection()}>
              Try again
            </button>
          }
        />
      );
    }

    if (activeTab === "account") {
      return (
        <InstagramAccountTab
          connection={connection}
          onRefresh={() => loadConnection({ silent: true })}
          onDisconnected={handleDisconnected}
          onConnect={goToIntegrations}
        />
      );
    }

    if (status === "disconnected") {
      return (
        <EmptyState
          icon={<FaInstagram />}
          title="Connect your Instagram"
          text="Your posts, stories and reels will appear here once your Instagram Business account is connected."
          action={
            <button type="button" className="igd-btn igd-btn-primary" onClick={goToIntegrations}>
              Connect Instagram
            </button>
          }
        />
      );
    }

    if (activeTab === "messages") {
      return (
        <InstagramMessagesTab
          onUnreadChange={setUnreadCount}
          onOpenChange={setChatOpen}
          accountName={connection?.username}
        />
      );
    }

    if (activeTab === "stories") {
      return <InstagramStoriesTab stories={stories} onReconnect={goToIntegrations} />;
    }

    return (
      <InstagramMediaTab
        key={activeTab}
        kind={activeTab}
        media={media}
        onReconnect={goToIntegrations}
      />
    );
  };

  return (
    <div className={`igd-page ${chatOpen && activeTab === "messages" ? "is-chat-open" : ""}`}>
      <div className="igd-container">
        <div className="igd-layout">
          <nav className="igd-tabs" role="tablist" aria-label="Instagram sections">
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                className={`igd-tab ${activeTab === id ? "is-active" : ""}`}
                onClick={() => selectTab(id)}
              >
                <Icon size={18} /> {label}
                {id === "messages" && unreadCount > 0 && (
                  <span className="igd-tab-badge">{unreadCount}</span>
                )}
              </button>
            ))}
          </nav>

          <div className="igd-tab-panel" role="tabpanel">
            {renderTab()}
          </div>
        </div>

        {/* Phones: Instagram-style bar along the bottom of the screen */}
        <nav className="igd-bottomnav" aria-label="Instagram sections">
          {BOTTOM_TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`igd-bottomnav-btn ${activeTab === id ? "is-active" : ""}`}
              onClick={() => selectTab(id)}
              aria-label={label}
              aria-current={activeTab === id ? "page" : undefined}
            >
              {id === "account" && connection?.profile_picture_url ? (
                <img className="igd-bottomnav-avatar" src={connection.profile_picture_url} alt="" />
              ) : (
                <Icon size={24} />
              )}
              {id === "messages" && unreadCount > 0 && (
                <span className="igd-bottomnav-badge">{unreadCount > 9 ? "9+" : unreadCount}</span>
              )}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
