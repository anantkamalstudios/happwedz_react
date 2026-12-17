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
} from "react-icons/fi";
import axiosInstance from "../../../../services/api/axiosInstance";
import "./dashboard.css";
import Loader from "../../../ui/Loader";
import MomentsQuotaBanner from "./MomentsQuotaBanner";
import { formatDate as fmtDate } from "../../../../utils/dateFormat";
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

    return (
      <>
        {/* mp-progress, not Bootstrap's progress-bar: that class brought its own
            layout and colours and left the bar looking empty. */}
        <div className="mp-progress" role="progressbar" aria-valuenow={q.percentUsed} aria-valuemin={0} aria-valuemax={100} aria-label={`${q.label || "Allowance"} used`}>
          <div
            className="mp-progress-fill"
            style={{
              width: `${q.percentUsed}%`,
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

  const formatDate = (dateString) => {
    if (!dateString) return "Never";
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return fmtDate(date);
  };

  const formatBytes = (mb) => {
    if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
    return `${mb.toFixed(0)} MB`;
  };

  const loadedAtLabel = loadedAt
    ? loadedAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
    : null;

  if (loading) {
    return (
      <div className="movments-plus-dashboard-container w-100 justify-content-center">
        <div className="loading-state">
          <Loader />
        </div>
      </div>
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
          <button type="button" className="btn btn-primary" onClick={fetchDashboardAnalytics}>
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
              {storage && (
                <span className="stat-trend neutral">
                  {storage.unlimited ? "Unlimited" : `${storage.percentUsed}% used`}
                </span>
              )}
            </div>
            <div className="stat-body">
              <h3 className="stat-value text-black">
                {formatBytes(storage ? storage.used : pkg.usedMB)}
              </h3>
              <p className="stat-label">Storage used</p>
              {storage ? (
                storage.unlimited ? (
                  <p className="stat-detail d-flex justify-content-center my-2 pt-2">
                    Unlimited on {quota?.plan?.name || "your plan"}
                  </p>
                ) : (
                  <>
                    <div className="mp-progress" role="progressbar" aria-valuenow={storage.percentUsed} aria-valuemin={0} aria-valuemax={100} aria-label="Storage used">
                      <div
                        className="mp-progress-fill"
                        style={{
                          width: `${storage.percentUsed}%`,
                          background: storage.exhausted ? "#c0392b" : undefined,
                        }}
                      />
                    </div>
                    <p className="stat-detail d-flex justify-content-center my-2 pt-2">
                      {formatBytes(storage.remaining)} of {formatBytes(storage.limit)} remaining
                    </p>
                  </>
                )
              ) : (
                <>
                  <div className="mp-progress" role="progressbar" aria-valuenow={pkg.usagePercent} aria-valuemin={0} aria-valuemax={100} aria-label="Storage used">
                    <div className="mp-progress-fill" style={{ width: `${pkg.usagePercent}%` }} />
                  </div>
                  <p className="stat-detail d-flex justify-content-center my-2 pt-2">
                    {formatBytes(pkg.remainingMB)} of {formatBytes(pkg.limitMB)} remaining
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
                    : `${quotaFor("mediaFiles").percentUsed}% used`}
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
                <span>{media.byCollection.length} collections</span>
                <span>•</span>
                <span className="d-flex justify-content-center">
                  {media.visibility.find((v) => v.type === "Public")?.count ||
                    0}{" "}
                  public
                </span>
              </div>
            </div>
          </div>

          <div className="stat-card primary">
            <div className="stat-header">
              <div className="stat-icon-wrapper pink">
                <FiEye size={24} />
              </div>
            </div>
            <div className="stat-body">
              <h3 className="stat-value text-black">
                {reach.totalViews.toLocaleString()}
              </h3>
              <p className="stat-label">Gallery views</p>
              <div className="stat-breakdown d-flex justify-content-center my-2 pt-2">
                <span>
                  {reach.uniqueViews.toLocaleString()} unique visitors
                </span>
              </div>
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
                        <p className="collection-name">{collection.name}</p>
                        <p className="collection-meta">
                          {collection.count} files
                        </p>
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
                    className="btn-outline-small"
                    onClick={() => onNavigate && onNavigate("upload-media")}
                  >
                    <FiPlus size={14} />
                    Create Collection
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
              <span className="badge-today inter">Today</span>
            </div>
            <div className="activity-timeline">
              <div className="timeline-item">
                <div className="timeline-dot pink"></div>
                <div className="timeline-content">
                  <div className="timeline-header">
                    <FiUpload size={16} />
                    <span className="timeline-title">Media Upload</span>
                  </div>
                  <p className="timeline-time">
                    {formatDate(activity.lastUploadAt)}
                  </p>
                </div>
              </div>
              <div className="timeline-item">
                <div className="timeline-dot pink"></div>
                <div className="timeline-content">
                  <div className="timeline-header">
                    <FiKey size={16} />
                    <span className="timeline-title">Token Generated</span>
                  </div>
                  <p className="timeline-time">
                    {formatDate(activity.lastTokenCreatedAt)}
                  </p>
                </div>
              </div>
              <div className="timeline-item">
                <div className="timeline-dot pink"></div>
                <div className="timeline-content">
                  <div className="timeline-header">
                    <FiEye size={16} />
                    <span className="timeline-title">Gallery Viewed</span>
                  </div>
                  <p className="timeline-time">2 hours ago</p>
                </div>
              </div>
              <div className="timeline-item">
                <div className="timeline-dot"></div>
                <div className="timeline-content">
                  <div className="timeline-header">
                    <FiCheckCircle size={16} />
                    <span className="timeline-title">Package Activated</span>
                  </div>
                  <p className="timeline-time">Yesterday</p>
                </div>
              </div>
            </div>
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
              <div className="package-badge-large">{pkg.name} Plan</div>
              <div className="package-stats">
                <div className="package-stat-item">
                  <span className="package-stat-label">Storage Limit</span>
                  <strong className="package-stat-value">
                    {formatBytes(pkg.limitMB)}
                  </strong>
                </div>
                <div className="package-stat-item">
                  <span className="package-stat-label">Used Space</span>
                  <strong className="package-stat-value">
                    {formatBytes(pkg.usedMB)}
                  </strong>
                </div>
                <div className="package-stat-item">
                  <span className="package-stat-label">Available</span>
                  <strong className="package-stat-value pink-text">
                    {formatBytes(pkg.remainingMB)}
                  </strong>
                </div>
              </div>
              {(pkg.name === "Basic" || pkg.name === "Standard") && (
                <button
                  className="btn-primary full-width"
                  onClick={() => onNavigate && onNavigate("packages-storage")}
                >
                  <FiTrendingUp size={16} />
                  Upgrade Package
                </button>
              )}
            </div>
          </div>

          <div className="content-card tokens-card">
            <div className="card-header">
              <div className="card-title-group">
                <FiKey size={20} />
                <h5>Token Distribution</h5>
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
                  <p>No tokens created</p>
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
                <span>Generate Token</span>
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
