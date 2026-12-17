import React, { useState, useEffect } from "react";
import { VscRefresh } from "react-icons/vsc";
import {
  FiUpload,
  FiImage,
  FiKey,
  FiEye,
  FiPackage,
  FiAlertCircle,
  FiCheckCircle,
  FiFolder,
  FiPlus,
  FiSettings,
  FiTrendingUp,
  FiTrendingDown,
  FiBarChart2,
  FiUsers,
  FiActivity,
  FiCalendar,
} from "react-icons/fi";
import axiosInstance from "../../../../services/api/axiosInstance";
import "./dashboard.css";
import MomentsSkeleton from "./MomentsSkeleton";
import MomentsQuotaBanner from "./MomentsQuotaBanner";
import GettingStarted from "./GettingStarted";
import { formatStorage, storageLine, usagePercent, plural, recentActivity } from "./momentsFormat";
const VendorDashboard = ({ onNavigate }) => {
  const [analytics, setAnalytics] = useState(null);
  const [quota, setQuota] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // When the numbers were last loaded. Replaces a ticking clock and an
  // "Online" badge, which told the vendor nothing about their galleries.
  const [loadedAt, setLoadedAt] = useState(null);
  useEffect(() => {
    fetchDashboardAnalytics();
  }, []);

  // Moments+ allowances: what the plan grants and how much is left.
  const quotaFor = (key) => quota?.quotas?.[key] || null;

  /** "8 of 10 used" with a bar, or "Unlimited". Renders nothing without a quota. */
  const AllowanceBar = ({ q }) => {
    if (!q) return null;

    if (q.unlimited) {
      return (
        <p className="stat-detail d-flex justify-content-center my-2 pt-2">
          Unlimited on {quota?.plan?.name || "your plan"}
        </p>
      );
    }

    const pct = usagePercent(q.used, q.limit);
    return (
      <>
        {/* mp-progress, not Bootstrap's progress-bar: that class brought its own
            layout and colours and left the bar looking empty. */}
        <div className="mp-progress" role="progressbar" aria-valuenow={Math.round(pct.value)} aria-valuemin={0} aria-valuemax={100} aria-label={`${q.label || "Allowance"} used`}>
          <div
            className="mp-progress-fill"
            style={{
              width: `${pct.value}%`,
              // Red once the allowance is gone, so it reads as a stop, not progress.
              background: q.exhausted ? "#c0392b" : undefined,
            }}
          />
        </div>
        <p className="stat-detail d-flex justify-content-center my-2 pt-2">
          {q.used.toLocaleString()} of {q.limit.toLocaleString()} used
          {q.exhausted ? " — limit reached" : ""}
        </p>
      </>
    );
  };

  const fetchDashboardAnalytics = async () => {
    try {
      setLoading(true);
      // The quota call is allowed to fail on its own — a dashboard that will not render
      // because an allowance could not be read is worse than one without the bars.
      const [response, quotaRes] = await Promise.all([
        axiosInstance.get("/vendor/dashboard/analytics"),
        axiosInstance.get("/vendor/me/moments-quota").catch(() => null),
      ]);

      if (quotaRes?.data?.success) setQuota(quotaRes.data);

      if (response.data.success) {
        setAnalytics(response.data);
        setLoadedAt(new Date());
      } else {
        setError("Failed to load dashboard data");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to fetch analytics");
      console.error("Dashboard error:", err);
    } finally {
      setLoading(false);
    }
  };



  const loadedAtLabel = loadedAt
    ? loadedAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
    : null;

  if (loading) {
    return (
      <MomentsSkeleton variant="cards" label="Loading your Moments+ overview" />
    );
  }

  // The analytics request failed (network, expired login, server error): show
  // why and let the vendor retry instead of crashing the whole page.
  if (!analytics) {
    return (
      <div className="movments-plus-dashboard-container w-100 justify-content-center">
        <div className="text-center py-5 px-3">
          <h5 className="mb-2">We couldn't load your Moments+ dashboard</h5>
          <p className="text-muted mb-3">{error || "Please check your connection and try again."}</p>
          <button type="button" className="vd-btn vd-btn-primary" onClick={fetchDashboardAnalytics}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  const { package: pkg, media, tokens, reach, activity, usage } = analytics;
  // Storage from the Moments+ plan in force, the same numbers the limits and the
  // banner use. The analytics package can be an older plan (it said 250 GB
  // while the vendor was on Basic). Falls back to it if the quota call failed.
  const storage = quotaFor("storage");
  // One storage picture for every card on this page: the plan in force.
  const storageUsed = storage ? storage.used : pkg.usedMB;
  const storageLimit = storage ? (storage.unlimited ? null : storage.limit) : pkg.limitMB;
  const storagePct = usagePercent(storageUsed, storageLimit);
  const planName = quota?.plan?.name || pkg.name;
  const eventsQuota = quotaFor("events");
  const eventsTotal = eventsQuota ? eventsQuota.used : analytics.events?.total;
  const publicCount =
    Number(media.visibility.find((v) => (v.visibility || v.type || "").toLowerCase() === "public")?.count) || 0;
  const activityItems = recentActivity(activity);

  return (
    <>
      <div className="movements-plus-dashboard-container">
        {/* Header with Status */}
        {/* A section heading under the page title "Moments+", not a second
            page title. */}
        <div className="mp-section-head">
          <div>
            <h2 className="mp-section-title">Overview</h2>
            {loadedAtLabel && (
              <p className="mp-section-sub">Updated at {loadedAtLabel}</p>
            )}
          </div>
          <button
            type="button"
            className="vd-btn vd-btn-outline"
            onClick={fetchDashboardAnalytics}
          >
            <VscRefresh size={16} aria-hidden="true" />
            Refresh
          </button>
        </div>

        {/* Plan ended, or holding more than the current plan allows. Says so before
            anything else on the page, and says plainly that nothing was deleted. */}
        <MomentsQuotaBanner
          quota={quota}
          onUpgrade={onNavigate ? () => onNavigate("packages-storage") : undefined}
        />

        <GettingStarted
          counts={{
            events: Number(eventsTotal) || 0,
            media: Number(media.total) || 0,
            codes: Number(tokens.total) || 0,
            views: Number(reach?.totalViews) || 0,
          }}
          onNavigate={onNavigate}
        />

        {/* Storage Warning */}
        {usage.storageWarning && (
          <div className="alert-warning">
            <FiAlertCircle size={20} />
            <span>
              Storage is running low! Consider upgrading your package.
            </span>
          </div>
        )}

        {/* Primary Stats - 4 Cards */}
        <div className="stats-grid">
          <div className="stat-card primary">
            <div className="stat-header">
              <div className="stat-icon-wrapper pink">
                <FiPackage size={24} />
              </div>
              {/* A share of the allowance, not a trend: grey, no arrow. */}
              <span className="stat-trend neutral">
                {storageLimit === null ? "Unlimited" : `${storagePct.label} used`}
              </span>
            </div>
            <div className="stat-body">
              <h3 className="stat-value text-black">{formatStorage(storageUsed)}</h3>
              <p className="stat-label">Storage used</p>
              {storageLimit === null ? (
                <p className="stat-detail d-flex justify-content-center my-2 pt-2">
                  Unlimited on {planName || "your plan"}
                </p>
              ) : (
                <>
                  <div className="mp-progress" role="progressbar" aria-valuenow={Math.round(storagePct.value)} aria-valuemin={0} aria-valuemax={100} aria-label="Storage used">
                    <div
                      className="mp-progress-fill"
                      style={{
                        width: `${storagePct.value}%`,
                        background: storage?.exhausted ? "#c0392b" : undefined,
                      }}
                    />
                  </div>
                  <p className="stat-detail d-flex justify-content-center my-2 pt-2">
                    {storageLine(storageUsed, storageLimit)}
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="stat-card primary">
            <div className="stat-header">
              <div className="stat-icon-wrapper pink">
                <FiImage size={24} />
              </div>
              {quotaFor("mediaFiles") && (
                <span className="stat-trend neutral">
                  {quotaFor("mediaFiles").unlimited
                    ? "Unlimited"
                    : `${usagePercent(quotaFor("mediaFiles").used, quotaFor("mediaFiles").limit).label} used`}
                </span>
              )}
            </div>
            <div className="stat-body">
              <h3 className="stat-value text-black">
                {media.total.toLocaleString()}
              </h3>
              <p className="stat-label">Media files</p>
              <AllowanceBar q={quotaFor("mediaFiles")} />
              <div className="stat-breakdown d-flex justify-content-center my-2 pt-2">
                <span>{plural(media.byCollection.length, "collection")}</span>
                <span>•</span>
                <span className="d-flex justify-content-center">{publicCount.toLocaleString("en-IN")} public</span>
              </div>
            </div>
          </div>

          {/* Events: the over-limit banner can name events, so they get a card. */}
          <div className="stat-card primary">
            <div className="stat-header">
              <div className="stat-icon-wrapper pink">
                <FiCalendar size={24} />
              </div>
              {eventsQuota && (
                <span className="stat-trend neutral">
                  {eventsQuota.unlimited ? "Unlimited" : `${usagePercent(eventsQuota.used, eventsQuota.limit).label} used`}
                </span>
              )}
            </div>
            <div className="stat-body">
              <h3 className="stat-value text-black">{Number(eventsTotal || 0).toLocaleString("en-IN")}</h3>
              <p className="stat-label">Events</p>
              <AllowanceBar q={eventsQuota} />
            </div>
          </div>

          <div className="stat-card primary">
            <div className="stat-header">
              <div className="stat-icon-wrapper pink">
                <FiKey size={24} />
              </div>
            </div>
            <div className="stat-body">
              <h3 className="stat-value text-black">{tokens.total}</h3>
              <p className="stat-label">Access codes</p>
              <AllowanceBar q={quotaFor("accessCodes")} />
              <div className="stat-breakdown d-flex justify-content-center my-2 pt-2">
                <span>{tokens.active} active</span>
                <span>•</span>
                <span>{tokens.total - tokens.active} inactive</span>
              </div>
            </div>
          </div>
        </div>

        {/* Reach: one line under the allowances, so the four plan limits sit in one row. */}
        <div className="mp-reach-strip">
          <FiEye size={18} aria-hidden="true" />
          <span>
            <strong>{plural(reach.totalViews, "gallery view")}</strong> ·{" "}
            {plural(reach.uniqueViews, "unique visitor")}
          </span>
        </div>

        {/* Middle Section - 2 Columns */}
        <div className="content-row">
          <div className="content-card collections-card">
            <div className="card-header">
              <div className="card-title-group">
                <FiFolder size={20} />
                <h5 className="inter">Media Collections</h5>
              </div>
              <button
                className="btn-icon"
                onClick={() => onNavigate && onNavigate("galleries")}
              >
                <FiPlus size={18} />
              </button>
            </div>
            <div className="collections-list">
              {media.byCollection.length > 0 ? (
                media.byCollection.map((collection, index) => (
                  <div key={index} className="collection-item">
                    <div className="collection-info">
                      <div className="collection-icon">
                        <FiFolder size={18} />
                      </div>
                      <div>
                        {/* The API sends { collection, count }: reading .name left every card nameless. */}
                        <p className="collection-name">{collection.collection || collection.name || "Untitled"}</p>
                        <p className="collection-meta">{plural(collection.count, "file")}</p>
                      </div>
                    </div>
                    <div className="collection-bar">
                      <div
                        className="collection-bar-fill"
                        style={{
                          width: `${(collection.count / media.total) * 100}%`,
                        }}
                      ></div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="empty-state-inline">
                  <FiFolder size={32} />
                  <p>No collections created yet</p>
                  {/* This button had no onClick at all, so it did nothing. A collection
                      is created by naming one while uploading, which is where it goes. */}
                  <button
                    type="button"
                    className="vd-btn vd-btn-outline vd-btn-sm"
                    onClick={() => onNavigate && onNavigate("upload-media")}
                  >
                    <FiPlus size={14} aria-hidden="true" />
                    Upload photos
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="content-card activity-card">
            <div className="card-header">
              <div className="card-title-group">
                <FiActivity size={20} />
                <h5 className="inter">Recent Activity</h5>
              </div>
            </div>
            {/* Real dates only, newest first. This used to list a hard-coded
                "Gallery viewed 2 hours ago" and "Package activated yesterday". */}
            {activityItems.length ? (
              <div className="activity-timeline">
                {activityItems.map((item) => {
                  const Icon = { view: FiEye, upload: FiUpload, code: FiKey, plan: FiCheckCircle }[item.key];
                  return (
                    <div className="timeline-item" key={item.key}>
                      <div className="timeline-dot pink"></div>
                      <div className="timeline-content">
                        <div className="timeline-header">
                          <Icon size={16} aria-hidden="true" />
                          <span className="timeline-title">{item.label}</span>
                        </div>
                        <p className="timeline-time">
                          <time dateTime={item.at}>{item.when}</time>
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-muted small mb-0">No activity yet. Uploads, new access codes and gallery views will show here.</p>
            )}
          </div>
        </div>

        {/* Bottom Section - 3 Cards */}
        <div className="bottom-row">
          <div className="content-card package-card">
            <div className="card-header">
              <div className="card-title-group">
                <FiPackage size={20} />
                <h5>Current Package</h5>
              </div>
            </div>
            <div className="package-content">
              <div className="package-badge-large">{planName} plan</div>
              <div className="package-stats">
                <div className="package-stat-item">
                  <span className="package-stat-label">Storage limit</span>
                  <strong className="package-stat-value">{formatStorage(storageLimit)}</strong>
                </div>
                <div className="package-stat-item">
                  <span className="package-stat-label">Used</span>
                  <strong className="package-stat-value">{formatStorage(storageUsed)}</strong>
                </div>
                <div className="package-stat-item">
                  <span className="package-stat-label">Available</span>
                  <strong className="package-stat-value pink-text">
                    {storageLimit === null ? "Unlimited" : formatStorage(Math.max(storageLimit - storageUsed, 0))}
                  </strong>
                </div>
              </div>
              {(planName === "Basic" || planName === "Standard" || quota?.overQuotas?.length > 0) && (
                <button
                  type="button"
                  className="vd-btn vd-btn-primary vd-btn-block"
                  onClick={() => onNavigate && onNavigate("packages-storage")}
                >
                  <FiTrendingUp size={16} aria-hidden="true" />
                  View plans
                </button>
              )}
            </div>
          </div>

          <div className="content-card tokens-card">
            <div className="card-header">
              <div className="card-title-group">
                <FiKey size={20} />
                <h5>Access codes by type</h5>
              </div>
            </div>
            <div className="tokens-content">
              {tokens.byType.length > 0 ? (
                tokens.byType.map((token, index) => (
                  <div key={index} className="token-item">
                    <div className="token-info">
                      <div className="token-icon">
                        <FiKey size={16} />
                      </div>
                      <span className="token-name">{token.type}</span>
                    </div>
                    <div className="token-count-wrapper">
                      <span className="token-count">{token.count}</span>
                      <div className="token-progress">
                        <div
                          className="token-progress-fill"
                          style={{
                            width: `${(token.count / tokens.total) * 100}%`,
                          }}
                        ></div>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="empty-state-inline">
                  <FiKey size={28} />
                  <p>No access codes yet</p>
                </div>
              )}
            </div>
          </div>

          <div className="content-card quick-actions-card">
            <div className="card-header">
              <div className="card-title-group">
                <FiSettings size={20} />
                <h5>Quick Actions</h5>
              </div>
            </div>
            <div className="quick-actions-grid">
              <button
                className="action-button"
                disabled={!usage.canUpload}
                onClick={() => onNavigate && onNavigate("upload-media")}
              >
                <div className="action-icon">
                  <FiUpload size={20} />
                </div>
                <span>Upload Media</span>
              </button>
              <button
                className="action-button"
                onClick={() => onNavigate && onNavigate("galleries")}
              >
                <div className="action-icon">
                  <FiFolder size={20} />
                </div>
                <span>New Collection</span>
              </button>
              <button
                className="action-button"
                onClick={() => onNavigate && onNavigate("tokens-sharing")}
              >
                <div className="action-icon">
                  <FiKey size={20} />
                </div>
                <span>Generate access code</span>
              </button>
              <button
                className="action-button"
                onClick={() => onNavigate && onNavigate("analytics")}
              >
                <div className="action-icon">
                  <FiBarChart2 size={20} />
                </div>
                <span>View Analytics</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default VendorDashboard;
