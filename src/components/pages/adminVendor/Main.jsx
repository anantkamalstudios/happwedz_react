import React, { useEffect } from "react";
import VendorSidebar from "../../layouts/vendors/VendorSidebar";
import PageHeader from "./shared/PageHeader";
import { navItemForSlug } from "./vendorNav";
import WhatsAppPage from "./crm/WhatsAppPage";
import HomeAdmin from "./HomeAdmin";
import Storefront from "./Storefront";
import { Navigate, useLocation, useParams } from "react-router-dom";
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
import HygienePage from "./hygiene/HygienePage";
import CrmPage from "./crm/CrmPage";
import GoogleProfilePage from "./GoogleProfilePage";
import PlanFeatureNotice from "./PlanFeatureNotice";
import { useVendorAccess } from "../../../context/VendorAccessContext";

/**
 * A dashboard tool sold with a subscription plan. The tab is hidden when the plan
 * doesn't include it; this covers anyone who arrives by URL or an old open tab.
 * It lives inside VendorAccessProvider, which is why it is a component and not a
 * check inside Main.
 */
const FeatureGuard = ({ module, title, description, features, children }) => {
  const access = useVendorAccess();
  if (access.loading) return null;
  // Not "not in your plan": the plan could not be read.
  if (access.failed) {
    return (
      <div className="container py-5 text-center" role="alert">
        <p className="mb-3">We could not load your plan just now. Please check your internet and try again.</p>
        <button type="button" className="vd-btn vd-btn-primary" onClick={access.retry}>
          Try again
        </button>
      </div>
    );
  }
  return access.hasModule(module) ? (
    children
  ) : (
    <PlanFeatureNotice title={title} description={description} features={features} />
  );
};

const Main = () => {
  const { slug, section } = useParams();
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [slug]);

  const renderContent = () => {
    switch (slug) {
      case "vendor-home":
        return <HomeAdmin />;
      case "vendor-store-front":
        return <Storefront />;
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
      case "moments-plus":
        return <MovmentsPlus />;
      case "vendor-hygiene":
        return (
          <FeatureGuard
            module="hygiene"
            title="Cleanliness Track"
            description="Daily cleanliness and safety checklists for your venue staff on WhatsApp, with photos, problems and reports in one place."
          >
            <HygienePage />
          </FeatureGuard>
        );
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
        // Its own module, not the CRM's: a plan can carry the pipeline without
        // the inbox. Plans that had CRM before the 2026-12-09 split were
        // granted whatsapp by migration 20261209120000, so nobody using it lost
        // it — this notice is for plans sold without it from now on.
        return (
          <FeatureGuard
            module="whatsapp"
            title="WhatsApp lead management"
            description="Chase every lead on the one app they actually reply on, without leaving the dashboard."
            features={[
              "One shared inbox for every WhatsApp enquiry, with your whole team working the same list",
              "Approved message templates — follow-ups, reminders and greetings ready to send",
              "Broadcast to a filtered audience: by status, by date, by the tools you already filter leads with",
              "Send quotations, invoices and receipts as the PDF itself, not a link",
              "Every message logged against the client, so nobody chases a lead twice",
            ]}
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

  // The old, misspelt address: bookmarks and emails still use it. Keeps the section.
  if (slug === "movments-plus") {
    return (
      <Navigate
        replace
        to={`/vendor-dashboard/moments-plus${section ? `/${section}` : ""}${location.search}`}
      />
    );
  }

  // Unknown slugs fall back to Home (as renderContent does), so the header does too.
  const page = navItemForSlug(slug) || navItemForSlug("vendor-home");
  const crumbs = page.slug === "vendor-home" ? [] : [{ label: "Home", slug: "vendor-home" }, { label: page.label }];

  return (
    // VendorDashboardLayout (picked by MainLayout on /vendor-dashboard paths)
    // draws the slim header and footer and provides plan access, storefront
    // status and unread counts. The sidebar is a rail down the left on a
    // desktop and a drawer on a phone.
    <div className="vd-shell">
      <VendorSidebar />
      <div className="vd-shell-main">
        <PageHeader title={page.label} description={page.description} crumbs={crumbs} />
        {renderContent()}
      </div>
    </div>
  );
};

export default Main;
