import React, { useState, useEffect } from "react";
import {
  Container,
  Row,
  Col,
  Card,
  ProgressBar,
  Spinner,
  Alert,
  Button,
} from "react-bootstrap";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  FiHardDrive,
  FiImage,
  FiEye,
  FiShare2,
  FiActivity,
  FiClock,
  FiDownload,
} from "react-icons/fi";
import axiosInstance from "../../../../services/api/axiosInstance";
import "./analytics.css";
import { formatDay, formatWhen, storageLine, usagePercent } from "./momentsFormat";

const COLORS = [
  "#FF6384",
  "#36A2EB",
  "#FFCE56",
  "#4BC0C0",
  "#9966FF",
  "#FF9F40",
];

const Analytics = () => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const response = await axiosInstance.get("/vendor/dashboard/analytics");
      if (response.data.success) {
        setData(response.data);
      } else {
        setError("Failed to load analytics data");
      }
    } catch (err) {
      console.error("Error fetching analytics:", err);
      setError("Could not load analytics. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="analytics-loader">
        <Spinner animation="border" variant="primary" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <Container className="p-4">
        <Alert variant="danger">{error || "No data available"}</Alert>
      </Container>
    );
  }

  const { package: pkg, media, tokens, reach, activity } = data;
  const storagePct = usagePercent(pkg.usedMB, pkg.limitMB);

  // Prepare data for Recharts
  // A vendor can accumulate dozens of collections, and one slice each turned the donut
  // into a sliver with a legend twenty rows tall. The biggest few are the useful ones;
  // the rest are rolled into a single "Other" slice.
  const COLLECTION_SLICE_LIMIT = 6;

  const allCollections = media.byCollection
    .map((item) => ({ name: item.collection, value: parseInt(item.count, 10) || 0 }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value);

  const topCollections = allCollections.slice(0, COLLECTION_SLICE_LIMIT);
  const remainingCollections = allCollections.slice(COLLECTION_SLICE_LIMIT);
  const remainingTotal = remainingCollections.reduce((sum, item) => sum + item.value, 0);

  const mediaCollectionData = remainingTotal
    ? [
        ...topCollections,
        {
          name: `Other (${remainingCollections.length})`,
          value: remainingTotal,
          isOther: true,
        },
      ]
    : topCollections;

  const mediaVisibilityData = media.visibility.map((item) => ({
    name: item.visibility,
    value: parseInt(item.count),
  }));

  const tokenTypeData = tokens.byType.map((item) => ({
    name: item.type,
    value: parseInt(item.count),
  }));

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const slice = payload[0];
      return (
        <div className="custom-tooltip bg-white p-2 border shadow-sm rounded">
          <p className="mb-0 fw-bold">{`${slice.name} : ${slice.value}`}</p>
          {slice.payload?.isOther ? (
            <p className="mb-0 small text-muted">
              {remainingCollections
                .slice(0, 5)
                .map((item) => `${item.name} (${item.value})`)
                .join(", ")}
              {remainingCollections.length > 5 ? ", …" : ""}
            </p>
          ) : null}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="analytics-container p-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="fw-bold text-dark inter mb-0">Analytics Dashboard</h2>
      </div>

      {/* Storage Usage Card */}
      <Card className="mb-4 shadow-sm border-0 analytics-card">
        <Card.Body>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="card-title mb-0 inter">
              <FiHardDrive className="me-2 text-primary" />
              Storage ({pkg.name} plan)
            </h5>
            <span className="text-muted small inter">{storageLine(pkg.usedMB, pkg.limitMB)}</span>
          </div>
          <ProgressBar
            now={storagePct.value}
            label={storagePct.value >= 8 ? storagePct.label : ""}
            aria-label={`Storage used: ${storagePct.label}`}
            variant={storagePct.value > 90 ? "danger" : "primary"}
            className="mb-2"
            style={{ height: "20px" }}
          />
          {pkg.startedAt && (
            <small className="text-muted inter">Plan started {formatDay(pkg.startedAt)}</small>
          )}
        </Card.Body>
      </Card>

      {/* Key Metrics Row */}
      <Row className="g-4 mb-4">
        <Col md={4}>
          <Card className="shadow-sm border-0 h-100 analytics-stat-card">
            <Card.Body className="d-flex align-items-center">
              <div className="stat-icon-wrapper bg-light-primary text-primary">
                <FiImage size={24} color="black" />
              </div>
              <div className="ms-3">
                <h6 className="text-muted mb-1 inter">Total Media</h6>
                <h3 className="mb-0 fw-bold inter">{media.total}</h3>
              </div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={4}>
          <Card className="shadow-sm border-0 h-100 analytics-stat-card">
            <Card.Body className="d-flex align-items-center">
              <div className="stat-icon-wrapper bg-light-success text-success">
                <FiShare2 size={24} color="black" />
              </div>
              <div className="ms-3">
                <h6 className="text-muted mb-1 inter">Active Tokens</h6>
                <h3 className="mb-0 fw-bold inter">
                  {tokens.active}{" "}
                  <span className="text-muted fs-6">/ {tokens.total}</span>
                </h3>
              </div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={4}>
          <Card className="shadow-sm border-0 h-100 analytics-stat-card">
            <Card.Body className="d-flex align-items-center">
              <div className="stat-icon-wrapper bg-light-info text-info">
                <FiEye size={24} color="black" />
              </div>
              <div className="ms-3">
                <h6 className="text-muted mb-1 inter">Total Views</h6>
                <h3 className="mb-0 fw-bold inter">{reach.totalViews}</h3>
                <small className="text-muted inter">
                  Unique: {reach.uniqueViews}
                </small>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Charts Row */}
      <Row className="g-4 mb-4">
        <Col md={4}>
          <Card className="shadow-sm border-0 h-100 analytics-card">
            <Card.Body>
              <h5 className="card-title mb-4 inter">Media by Collection</h5>
              <div className="movement-chart-container" style={{ height: "300px" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={mediaCollectionData}
                      cx="50%"
                      cy="45%"
                      innerRadius={52}
                      outerRadius={74}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {mediaCollectionData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          // "Other" is deliberately grey so it reads as a roll-up
                          // rather than as another collection.
                          fill={entry.isOther ? "#B9BFCC" : COLORS[index % COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                      layout="horizontal"
                      verticalAlign="bottom"
                      align="center"
                      // Capped height so a long label list scrolls instead of
                      // squeezing the donut, as it did with every collection listed.
                      wrapperStyle={{
                        fontSize: 12,
                        lineHeight: "18px",
                        maxHeight: 76,
                        overflowY: "auto",
                        paddingTop: 4,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={4}>
          <Card className="shadow-sm border-0 h-100 analytics-card">
            <Card.Body>
              <h5 className="card-title mb-4 inter">Media Visibility</h5>
              <div className="movement-chart-container" style={{ height: "300px" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={mediaVisibilityData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {mediaVisibilityData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={COLORS[index % 2 === 0 ? 3 : 0]}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                      layout="horizontal"
                      verticalAlign="bottom"
                      align="center"
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={4}>
          <Card className="shadow-sm border-0 h-100 analytics-card">
            <Card.Body>
              <h5 className="card-title mb-4 inter">Tokens by Type</h5>
              <div className="movement-chart-container" style={{ height: "300px" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={tokenTypeData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {tokenTypeData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={COLORS[index % 2 === 0 ? 1 : 2]}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                      layout="horizontal"
                      verticalAlign="bottom"
                      align="center"
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Activity Section */}
      <Row>
        <Col md={12}>
          <Card className="shadow-sm border-0 analytics-card">
            <Card.Body>
              <h5 className="card-title mb-3 inter">
                <FiActivity className="me-2" /> Recent Activity
              </h5>
              <div className="activity-list">
                <div className="activity-item d-flex align-items-center py-3 border-bottom">
                  <FiClock className="text-muted me-3" size={20} />
                  <div>
                    <strong className="inter">Last Upload</strong>
                    <br />
                    <span className="text-muted inter">
                      {activity.lastUploadAt ? formatWhen(activity.lastUploadAt) : "Never"}
                    </span>
                  </div>
                </div>
                <div className="activity-item d-flex align-items-center py-3">
                  <FiShare2 className="text-muted me-3" size={20} />
                  <div>
                    <strong className="inter">Last Token Created</strong>
                    <br />
                    <span className="text-muted inter">
                      {activity.lastTokenCreatedAt ? formatWhen(activity.lastTokenCreatedAt) : "Never"}
                    </span>
                  </div>
                </div>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Analytics;
