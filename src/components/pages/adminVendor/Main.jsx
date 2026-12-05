import React, { useState, useEffect } from "react";
import Navbar from "../../layouts/vendors/Navbar";
import WhatsAppPage from "./crm/WhatsAppPage";
import HomeAdmin from "./HomeAdmin";
import Storefront from "./Storefront";
import { useParams } from "react-router-dom";
import VendorDashboard from "./VendorDashboard";
import StorefrontPage from "./StorefrontPage";
import ReviewsPage from "./ReviewsPage";
import EnquiryManagement from "./EnquiryManagement";
import Settings from "./Settings";
import ReviewsDashboard from "./subVendors/ReviewsDashboard";
import Reviews from "./subVendors/Reviews";
import VendorMessages from "./messages/VendorMessages";
import VendorLeadsPage from "./VendorLeadsPage";
import MovmentsPlus from "./movments-plus/MovmentsPlus";
import InstagramPage from "./InstagramPage";
import CrmPage from "./crm/CrmPage";
import GoogleProfilePage from "./GoogleProfilePage";
import PlanFeatureNotice from "./PlanFeatureNotice";
import { useVendorAccess } from "../../../context/VendorAccessContext";
import { VendorAccessProvider } from "../../../context/VendorAccessContext";
import VendorTrialFunnel from "./subscription/VendorTrialFunnel";
import "./subscription/VendorTrialFunnel.css";

/**
 * A dashboard tool sold with a subscription plan. The tab is hidden when the plan
 * doesn't include it; this covers anyone who arrives by URL or an old open tab.
 * It lives inside VendorAccessProvider, which is why it is a component and not a
 * check inside Main.
 */
const FeatureGuard = ({ module, title, description, children }) => {
  const access = useVendorAccess();
  if (access.loading) return null;
  return access.hasModule(module) ? children : <PlanFeatureNotice title={title} description={description} />;
};

const Main = () => {
  const { slug } = useParams();
  const [storefrontCompletion, setStorefrontCompletion] = useState(() => {
    const stored = localStorage.getItem("storefrontCompletion");
    return stored ? parseInt(stored, 10) : 0;
  });

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [slug]);

  const renderContent = () => {
    switch (slug) {
      case "vendor-home":
        return <HomeAdmin />;
      case "vendor-store-front":
        return <Storefront setCompletion={setStorefrontCompletion} />;
      case "vendor-reviews":
        return <ReviewsPage />;
      case "vendor-setting":
        return <Settings />;
      case "vendor-messages":
        return <VendorMessages />;
      case "vendor-enquiries":
        return <EnquiryManagement />;
      case "total-leads":
        return <VendorLeadsPage />;
      case "movments-plus":
        return <MovmentsPlus />;
      case "vendor-instagram":
        return (
          <FeatureGuard
            module="instagram"
            title="Instagram Connect"
            description="Connect your Instagram account and show your posts and stories on your listing."
          >
            <InstagramPage />
          </FeatureGuard>
        );
      case "vendor-crm":
        return (
          <FeatureGuard
            module="crm"
            title="CRM"
            description="Keep your clients, quotations, invoices and payments in one place."
          >
            <CrmPage />
          </FeatureGuard>
        );
      case "vendor-whatsapp":
        return (
          <FeatureGuard
            module="crm"
            title="WhatsApp"
            description="Talk to your clients on WhatsApp from here: their replies, your templates and your broadcasts."
          >
            <WhatsAppPage />
          </FeatureGuard>
        );
      case "vendor-google-profile":
        return (
          <FeatureGuard
            module="google_profile"
            title="Google Profile"
            description="Show up when couples search on Google and Maps. Available on plans that include Google Profile."
          >
            <GoogleProfilePage />
          </FeatureGuard>
        );
      default:
        return <HomeAdmin />;
    }
  };

  return (
    // The route sits inside MainLayout, which already renders the HappyWedz
    // header (sticky, so it stays while the dashboard scrolls) and the
    // FilterProvider. Rendering either again here drew a second navigation bar
    // under the first one as soon as the page was scrolled.
    //
    // Fetched once here and shared by the navbar, the storefront and the settings tab,
    // so the dashboard does not ask the server the same question three times per load.
    <VendorAccessProvider>
      {/* The navigation is a rail down the left on a desktop and a row
          across the top on a phone, so the page it sits beside has to be a
          column of its own rather than everything below it. */}
      <div className="vendor-shell">
        <Navbar storefrontCompletion={storefrontCompletion} />
        <VendorTrialFunnel />
        <div className="vendor-shell-main">{renderContent()}</div>
      </div>
    </VendorAccessProvider>
  );
};

export default Main;
