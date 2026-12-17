import React, { useEffect } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { Nav } from "react-bootstrap";
import {
  MdDashboard,
  MdLink,
  MdCloudUpload,
  MdPhotoLibrary,
  MdAnalytics,
  MdStorage,
  MdPeople,
  MdSettings,
  MdOutlineToken,
} from "react-icons/md";
import { LuLayoutDashboard } from "react-icons/lu";
import { FiCalendar } from "react-icons/fi";

import Dashboard from "./Dashboard";
import Events from "./Events";
import TokensSharing from "./TokensSharing";
import UploadMedia from "./UploadMedia";
import Galleries from "./Galleries";
import Analytics from "./Analytics";
import PackagesStorage from "./PackagesStorage";
import GuestsAccess from "./GuestsAccess";
import Settings from "./Settings";
import { IoCloudUploadOutline, IoSettingsOutline } from "react-icons/io5";
import { TbDeviceDesktopAnalytics, TbLibraryPhoto } from "react-icons/tb";
import { GrStorage } from "react-icons/gr";
import { GoPeople } from "react-icons/go";
import "./moments-shell.css";
import { MOMENTS_BASE, SECTION_BY_PATH, sectionUrl } from "./momentsRoutes";

const MovmentsPlus = () => {
  const { section = "" } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const activeTab = SECTION_BY_PATH[section];
  // Extra context for a section (e.g. Upload opened for one event) rides in the
  // history entry, so it survives back/forward but not a fresh link.
  const activeParams = location.state?.params ?? null;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [activeTab]);

  const handleNavigate = (tabId, params = null) => {
    navigate(sectionUrl(tabId), { state: params ? { params } : null });
  };

  const menuItems = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: <LuLayoutDashboard size={22} />,
    },
    {
      id: "events",
      label: "Events",
      icon: <FiCalendar size={22} />,
    },
    {
      id: "tokens-sharing",
      label: "Access codes",
      icon: <MdOutlineToken size={22} />,
    },
    {
      id: "upload-media",
      label: "Upload media",
      icon: <IoCloudUploadOutline size={22} />,
    },
    {
      id: "galleries",
      label: "Galleries",
      icon: <TbLibraryPhoto size={22} />,
    },
    {
      id: "analytics",
      label: "Analytics",
      icon: <TbDeviceDesktopAnalytics size={22} />,
    },
    {
      id: "packages-storage",
      label: "Packages & storage",
      icon: <GrStorage size={22} />,
    },
    // {
    //   id: "guests-access",
    //   label: "Guests Access",
    //   icon: <GoPeople size={22} />,
    // },
    // {
    //   id: "settings",
    //   label: "Settings",
    //   icon: <IoSettingsOutline size={22} />,
    // },
  ];

  // An address that isn't a section: go to the overview rather than a blank panel.
  if (!activeTab) {
    return <Navigate replace to={MOMENTS_BASE} />;
  }

  const renderContent = () => {
    switch (activeTab) {
      case "dashboard":
        return <Dashboard onNavigate={handleNavigate} />;
      case "events":
        return <Events onNavigate={handleNavigate} />;
      case "tokens-sharing":
        return <TokensSharing onNavigate={handleNavigate} />;
      case "upload-media":
        return <UploadMedia initialParams={activeParams} onNavigate={handleNavigate} />;
      case "galleries":
        return <Galleries onNavigate={handleNavigate} />;
      case "analytics":
        return <Analytics onNavigate={handleNavigate} />;
      case "packages-storage":
        return <PackagesStorage onNavigate={handleNavigate} />;
      case "guests-access":
        return <GuestsAccess />;
      case "settings":
        return <Settings />;
      default:
        return <Dashboard onNavigate={handleNavigate} />;
    }
  };

  return (
    // No extra side padding: the dashboard shell already sets the gutter, so
    // the menu lines up under the page title.
    <div className="container-fluid px-0 py-1 movments-plus-container">
      <div className="row">
        {/* Mobile Navigation */}
        <div className="col-12 d-md-none mb-3">
          <div
            className="d-flex overflow-auto pb-2 gap-2 mobile-nav-scrollbar"
            style={{ whiteSpace: "nowrap", scrollbarWidth: "none" }}
          >
            {menuItems.map((item) => (
              <Link
                key={item.id}
                to={sectionUrl(item.id)}
                aria-current={activeTab === item.id ? "page" : undefined}
                className={`btn btn-sm d-flex align-items-center gap-2 ${
                  activeTab === item.id
                    ? "bg-primary text-white border-primary"
                    : "bg-white text-secondary border"
                }`}
                style={{
                  borderRadius: "20px",
                  padding: "0.5rem 1rem",
                  flexShrink: 0,
                  transition: "all 0.2s",
                }}
              >
                <span style={{ fontSize: "1.1em" }}>{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        </div>

        <div className="mp-nav-col col-md-3 border-end pe-md-3 d-none d-md-block">
          <div className="sticky-top" style={{ top: "20px" }}>
            {/* The page title above already says Moments+; this only labels the menu. */}
            <div className="mp-nav-label">Sections</div>
            <Nav className="flex-column custom-sidebar mp-nav d-flex" aria-label="Moments+ sections">
              {menuItems.map((item) => (
                <Nav.Link
                  key={item.id}
                  as={Link}
                  to={sectionUrl(item.id)}
                  className={`sidebar-item d-flex align-items-center ${
                    activeTab === item.id ? "active" : ""
                  }`}
                  aria-current={activeTab === item.id ? "page" : undefined}
                >
                  <span className="icon-wrap">{item.icon}</span>
                  <span className="label-text">{item.label}</span>
                </Nav.Link>
              ))}
            </Nav>
          </div>
        </div>

        <div className="mp-main-col col-lg-10 col-md-9 col-12">
          <div style={{ minHeight: "500px" }}>{renderContent()}</div>
        </div>
      </div>
    </div>
  );
};

export default MovmentsPlus;
