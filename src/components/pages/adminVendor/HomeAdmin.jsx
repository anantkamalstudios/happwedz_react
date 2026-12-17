import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { Container, Row, Col, Button, Form, Dropdown } from "react-bootstrap";
import { FiCalendar, FiUsers, FiHeart, FiRotateCcw, FiShoppingBag } from "react-icons/fi";
import "./HomeAdmin.css";
import VendorPriceOffers from "./VendorPriceOffers";
import VendorPaymentClaims from "./VendorPaymentClaims";
import ListingChecklist from "./home/ListingChecklist";
import ListingVisibilityBanner from "./shared/ListingVisibilityBanner";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Filler,
} from "chart.js";
import axiosInstance from "../../../services/api/axiosInstance";
import {
  RANGE_LABELS,
  buildBuckets,
  chartSubtitle,
  chartWindow,
  countByBucket,
  dateRange,
  granularityFor,
  sparklinePath,
} from "./home/dashboardStats";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler);

// Persist dashboard filter state so selections survive navigation
const FILTER_KEY = "homeAdmin_filters_v1";

const readSavedFilters = () => {
  try {
    return JSON.parse(localStorage.getItem(FILTER_KEY) || "{}") || {};
  } catch {
    return {};
  }
};

// The three series. "Impressions" used to label wishlist saves: no search
// impressions are recorded anywhere, so the card now says what it counts.
const SERIES = [
  { key: "leads", label: "Leads", color: "#ed1173", fill: "rgba(237, 17, 115, 0.12)", axis: "y" },
  { key: "views", label: "Profile views", color: "#be185d", fill: "rgba(190, 24, 93, 0.08)", axis: "y2" },
  { key: "saves", label: "Wishlist saves", color: "#9d174d", fill: "rgba(157, 23, 77, 0.06)", axis: "y" },
];

const Sparkline = ({ values, color }) => {
  const { d, flat } = sparklinePath(values);
  return (
    <svg
      width="110"
      height="46"
      viewBox="0 0 110 46"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="admin-stat-sparkline"
      aria-hidden="true"
    >
      <path
        d={d}
        stroke={flat ? "#e2c6d4" : color}
        strokeWidth={flat ? 2 : 2.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

const HomeAdmin = () => {
  const saved = useMemo(readSavedFilters, []);
  const [dateFilter, setDateFilter] = useState(saved.dateFilter || "all_time");
  const [customStart, setCustomStart] = useState(saved.customStart || "");
  const [customEnd, setCustomEnd] = useState(saved.customEnd || "");
  // The custom dates the chart uses: only set by "Apply filter".
  const [appliedCustom, setAppliedCustom] = useState(
    saved.dateFilter === "custom" ? { start: saved.customStart, end: saved.customEnd } : null
  );
  const [visible, setVisible] = useState({ leads: true, views: true, saves: true });
  const [events, setEvents] = useState({ leads: [], views: [], saves: [] });
  const [loading, setLoading] = useState(true);
  const { token: vendorToken, vendor } = useSelector((state) => state.vendorAuth || {});

  useEffect(() => {
    try {
      localStorage.setItem(FILTER_KEY, JSON.stringify({ dateFilter, customStart, customEnd }));
    } catch (err) {
      console.error("Failed to save dashboard filters:", err);
    }
  }, [dateFilter, customStart, customEnd]);

  // Every lead, view and save once per vendor; the date filter only recounts.
  useEffect(() => {
    if (!vendorToken) {
      setLoading(false);
      return undefined;
    }
    let alive = true;
    const headers = { Authorization: `Bearer ${vendorToken}` };
    const load = async () => {
      setLoading(true);
      const [leadsRes, viewsRes, savesRes] = await Promise.allSettled([
        axiosInstance.get("/request-pricing/vendor/dashboard", { headers }),
        vendor?.id ? axiosInstance.get(`/vendor/profile-views/${vendor.id}`, { headers }) : null,
        vendor?.id ? axiosInstance.get(`/wishlist/vendor/stats/${vendor.id}`, { headers }) : null,
      ]);
      if (!alive) return;
      const value = (res) => (res.status === "fulfilled" ? res.value?.data : null);
      if (leadsRes.status === "rejected") console.error("Failed to load leads:", leadsRes.reason);
      if (viewsRes.status === "rejected") console.error("Failed to load profile views:", viewsRes.reason);
      if (savesRes.status === "rejected") console.error("Failed to load wishlist stats:", savesRes.reason);

      setEvents({
        leads: (value(leadsRes)?.requests || []).map((l) => l.createdAt).filter(Boolean),
        views: (value(viewsRes)?.views || []).map((v) => v.createdAt || v.view_date || v.date).filter(Boolean),
        saves: (value(savesRes)?.data?.[0]?.users || []).map((u) => u.addedAt || u.createdAt).filter(Boolean),
      });
      setLoading(false);
    };
    load();
    return () => {
      alive = false;
    };
  }, [vendorToken, vendor?.id]);

  const range = useMemo(
    () =>
      dateRange(dateFilter, {
        customStart: appliedCustom?.start,
        customEnd: appliedCustom?.end,
      }),
    [dateFilter, appliedCustom]
  );

  const chart = useMemo(() => {
    if (!range) return null;
    const span = chartWindow(range, dateFilter, [...events.leads, ...events.views, ...events.saves]);
    const granularity = granularityFor(span.start, span.end);
    const buckets = buildBuckets(span.start, span.end, granularity);
    const series = {};
    const totals = {};
    for (const { key } of SERIES) {
      series[key] = countByBucket(events[key], buckets, range);
      totals[key] = series[key].reduce((sum, n) => sum + n, 0);
    }
    return { granularity, labels: buckets.map((b) => b.label), series, totals };
  }, [range, dateFilter, events]);

  const totals = chart?.totals || { leads: 0, views: 0, saves: 0 };
  const noActivity = !loading && !events.leads.length && !events.views.length && !events.saves.length;

  const leadsLink = `/vendor-dashboard/total-leads?dateFilter=${dateFilter}${
    dateFilter === "custom" && customStart && customEnd
      ? `&customStart=${encodeURIComponent(customStart)}&customEnd=${encodeURIComponent(customEnd)}`
      : ""
  }`;

  const dense = (chart?.labels.length || 0) > 20;
  const chartData = {
    labels: chart?.labels || [],
    datasets: SERIES.map((s) => ({
      label: s.label,
      data: chart?.series[s.key] || [],
      hidden: !visible[s.key],
      borderColor: s.color,
      backgroundColor: s.fill,
      tension: 0.35,
      // Smooth without bulging past the real counts (no peaks that never happened).
      cubicInterpolationMode: "monotone",
      fill: true,
      yAxisID: s.axis,
      borderWidth: 2.5,
      pointRadius: dense ? 2 : 4,
      pointHoverRadius: 6,
      pointBackgroundColor: s.color,
      pointBorderColor: "#fff",
      pointBorderWidth: dense ? 1 : 2,
    })),
  };

  const axisTitle = (text) => ({
    display: true,
    text,
    font: { size: 12, weight: "600" },
    color: "#475569",
  });
  const tickStyle = { font: { size: 11, weight: "500" }, color: "#475569" };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    animation: { duration: 600 },
    plugins: {
      legend: { display: false }, // the series toggles above the chart are the legend
      tooltip: {
        backgroundColor: "rgba(15, 23, 42, 0.92)",
        padding: 12,
        cornerRadius: 10,
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${Number(ctx.parsed.y || 0).toLocaleString()}`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        // Horizontal labels; Chart.js skips some when they would overlap.
        ticks: { ...tickStyle, maxRotation: 0, minRotation: 0, autoSkip: true, maxTicksLimit: 8 },
      },
      // Counts of things: never below zero, never a fraction.
      y: {
        display: visible.leads || visible.saves,
        position: "left",
        beginAtZero: true,
        suggestedMax: 4,
        grid: { color: "rgba(226, 232, 240, 0.6)" },
        ticks: { ...tickStyle, padding: 8, precision: 0 },
        title: axisTitle(visible.leads && visible.saves ? "Leads & saves" : visible.saves ? "Wishlist saves" : "Leads"),
      },
      y2: {
        display: visible.views,
        position: "right",
        beginAtZero: true,
        suggestedMax: 4,
        grid: { drawOnChartArea: false },
        ticks: { ...tickStyle, padding: 8, precision: 0 },
        title: axisTitle("Profile views"),
      },
    },
  };

  const cards = [
    {
      key: "leads",
      title: "Leads",
      value: totals.leads,
      subtitle: "Enquiries from couples",
      icon: <FiUsers />,
      tone: 1,
      to: leadsLink,
    },
    {
      key: "views",
      title: "Profile views",
      value: totals.views,
      subtitle: "Times couples opened your storefront",
      icon: <FiShoppingBag />,
      tone: 2,
    },
    {
      key: "saves",
      title: "Wishlist saves",
      value: totals.saves,
      subtitle: "Couples who saved your listing",
      icon: <FiHeart />,
      tone: 3,
    },
  ];

  const filterLabel = RANGE_LABELS[dateFilter] || "Select range";

  return (
    <Container className="vendor-crm-dashboard">
      {/* A price offer or a payment is waiting on an answer from this vendor,
          and both are time sensitive, so they sit on the page a vendor lands
          on at sign-in. Each renders nothing when there is nothing waiting. */}
      <VendorPriceOffers vendorToken={vendorToken} />
      <VendorPaymentClaims vendorToken={vendorToken} />

      <ListingVisibilityBanner />
      <ListingChecklist noActivity={noActivity} />

      <Row className="g-4 mb-4">
        {cards.map((card) => {
          const series = SERIES.find((s) => s.key === card.key);
          const body = (
            <div className={`admin-stat-card admin-stat-card--pink-${card.tone}`}>
              <div className="admin-stat-card-header">
                <div className="admin-stat-left">
                  <div className={`admin-stat-icon-circle admin-stat-icon-circle--pink-${card.tone}`} aria-hidden="true">
                    {card.icon}
                  </div>
                  <div>
                    <div className="admin-stat-title">{card.title}</div>
                    <h3 className="admin-stat-value">{loading ? "…" : card.value.toLocaleString()}</h3>
                  </div>
                </div>
                <Sparkline values={chart?.series[card.key]} color={series.color} />
              </div>
              <div className="admin-stat-subtitle">
                {card.subtitle} · {filterLabel.toLowerCase()}
              </div>
            </div>
          );
          return (
            <Col lg={4} md={6} xs={12} key={card.key}>
              {card.to ? (
                <Link to={card.to} className="admin-stat-card-link">
                  {body}
                </Link>
              ) : (
                body
              )}
            </Col>
          );
        })}
      </Row>

      <div className="admin-chart-section-card">
        <div className="admin-chart-top-header">
          <div>
            <h4 className="admin-chart-main-title">Performance Statistics</h4>
            <p className="admin-chart-sub-title">
              {chart ? chartSubtitle(dateFilter, chart.granularity) : "Choose both dates and apply the filter"}
            </p>
          </div>

          <div className="d-flex align-items-center gap-2">
            <Dropdown>
              <Dropdown.Toggle id="vendor-frequency-dropdown" variant="light" className="admin-frequency-dropdown-toggle">
                <FiCalendar size={15} style={{ color: "#ed1173" }} aria-hidden="true" />
                <span>{filterLabel}</span>
              </Dropdown.Toggle>

              <Dropdown.Menu className="vendor-filter-dropdown-menu">
                {["all_time", "this_week", "this_month", "last_month", "custom"].map((key) => (
                  <Dropdown.Item
                    key={key}
                    as="button"
                    className={`vendor-filter-dropdown-item ${dateFilter === key ? "active" : ""}`}
                    onClick={() => setDateFilter(key)}
                  >
                    {RANGE_LABELS[key]}
                  </Dropdown.Item>
                ))}

                {dateFilter === "custom" && (
                  <>
                    <Dropdown.Divider />
                    <div className="admin-custom-date-popover">
                      <div className="d-flex flex-column gap-2">
                        <Form.Label htmlFor="home-range-start" className="small fw-semibold mb-0">
                          Start date
                        </Form.Label>
                        <Form.Control
                          id="home-range-start"
                          type="date"
                          value={customStart}
                          onChange={(e) => setCustomStart(e.target.value)}
                        />
                        <Form.Label htmlFor="home-range-end" className="small fw-semibold mb-0 mt-1">
                          End date
                        </Form.Label>
                        <Form.Control
                          id="home-range-end"
                          type="date"
                          value={customEnd}
                          onChange={(e) => setCustomEnd(e.target.value)}
                        />
                        <Button
                          variant="primary"
                          className="w-100 mt-2 py-2 fw-semibold admin-apply-btn"
                          onClick={() => {
                            if (!customStart || !customEnd) {
                              alert("Please select both start and end dates.");
                              return;
                            }
                            if (new Date(customStart) > new Date(customEnd)) {
                              alert("Start date must be before end date.");
                              return;
                            }
                            setAppliedCustom({ start: customStart, end: customEnd });
                          }}
                        >
                          Apply filter
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </Dropdown.Menu>
            </Dropdown>

            {dateFilter !== "all_time" && (
              <button
                type="button"
                className="vendor-filter-reset-btn"
                onClick={() => {
                  setDateFilter("all_time");
                  setCustomStart("");
                  setCustomEnd("");
                  setAppliedCustom(null);
                }}
              >
                <FiRotateCcw size={13} aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Legend and series toggle in one: the totals live in the cards above. */}
        <div className="admin-chart-legend" role="group" aria-label="Show or hide a line on the chart">
          {SERIES.map((s) => (
            <button
              key={s.key}
              type="button"
              className={`admin-chart-legend-item${visible[s.key] ? "" : " is-off"}`}
              aria-pressed={visible[s.key]}
              onClick={() => setVisible((v) => ({ ...v, [s.key]: !v[s.key] }))}
            >
              <span className="admin-chart-legend-swatch" style={{ background: s.color }} aria-hidden="true" />
              {s.label}
            </button>
          ))}
        </div>

        <div className="admin-chart-canvas-container">
          <Line data={chartData} options={chartOptions} />
        </div>
      </div>
    </Container>
  );
};

export default HomeAdmin;
