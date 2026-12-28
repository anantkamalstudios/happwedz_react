// The vendor dashboard's pages, in one place.
//
// The sidebar lists these, grouped, and every page's title, description and
// breadcrumb comes from here through PageHeader — so a page can never again
// be called one thing in the menu and another on the page (CRM was "Clients",
// Leads and Messages had no title at all).
//
// `slug` is the route: /vendor-dashboard/:slug. `module` is a plan module the
// page needs (the sidebar shows a padlock without it). `only` limits a page to
// some vendors: "photographer" or "venue". `badge` names the unread count shown
// beside it (see VendorCountsContext).

import { LiaHomeSolid } from "react-icons/lia";
import {
  PiAddressBookLight,
  PiBroomLight,
  PiChatsCircleLight,
  PiEnvelopeSimpleLight,
  PiGearSixLight,
  PiInstagramLogoLight,
  PiMapPinLight,
  PiStarLight,
  PiStorefrontLight,
  PiUsersThreeLight,
  PiVideoCameraLight,
  PiWhatsappLogoLight,
  PiShoppingBagLight,
} from "react-icons/pi";
import { STORE_ORIGIN } from "../../../config/constants";

export const NAV_GROUPS = [
  { id: "overview", label: "Overview" },
  { id: "grow", label: "Grow" },
  { id: "clients", label: "Clients" },
  { id: "tools", label: "Tools" },
  { id: "account", label: "Account" },
];

export const NAV_ITEMS = [
  {
    id: "home",
    slug: "vendor-home",
    group: "overview",
    label: "Home",
    Icon: LiaHomeSolid,
    description: "How your listing is doing: views, leads and enquiries at a glance.",
  },
  {
    id: "storefront",
    slug: "vendor-store-front",
    group: "grow",
    label: "Storefront",
    Icon: PiStorefrontLight,
    description: "Everything couples see on your public listing. Fill in each section to rank higher.",
  },
  {
    id: "reviews",
    slug: "vendor-reviews",
    group: "grow",
    label: "Reviews",
    Icon: PiStarLight,
    badge: "reviews",
    description: "What couples say about you. Reply to show future couples you care.",
  },
  {
    id: "google-profile",
    slug: "vendor-google-profile",
    group: "grow",
    label: "Google Profile",
    Icon: PiMapPinLight,
    module: "google_profile",
    description: "Show up when couples search for you on Google and Google Maps.",
  },
  {
    id: "instagram",
    slug: "vendor-instagram",
    group: "grow",
    label: "Instagram",
    Icon: PiInstagramLogoLight,
    module: "instagram",
    description: "Connect Instagram to show your posts on your listing and answer messages here.",
  },
  {
    id: "enquiries",
    slug: "vendor-enquiries",
    group: "clients",
    label: "Enquiries",
    Icon: PiEnvelopeSimpleLight,
    badge: "enquiries",
    description: "Requests couples sent from your listing. Open each one to reply, accept or decline.",
  },
  {
    id: "leads",
    slug: "total-leads",
    group: "clients",
    label: "Leads",
    Icon: PiUsersThreeLight,
    description: "The same requests as a list you can search, export and send price quotes from.",
  },
  {
    id: "messages",
    slug: "vendor-messages",
    group: "clients",
    label: "Messages",
    Icon: PiChatsCircleLight,
    badge: "messages",
    description: "Your chats with couples on HappyWedz. A chat starts when a couple messages you from your listing.",
  },
  {
    id: "crm",
    slug: "vendor-crm",
    group: "clients",
    label: "CRM",
    Icon: PiAddressBookLight,
    module: "crm",
    description: "Your booked clients, with their quotations, invoices and payments in one place.",
  },
  {
    id: "whatsapp",
    slug: "vendor-whatsapp",
    group: "clients",
    label: "WhatsApp",
    Icon: PiWhatsappLogoLight,
    module: "whatsapp",
    description: "Chat with couples and send messages from your WhatsApp Business number.",
  },
  {
    id: "movments-plus",
    slug: "moments-plus",
    group: "tools",
    label: "Moments+",
    Icon: PiVideoCameraLight,
    only: "photographer",
    description: "Share wedding photos and videos with the couple and their guests.",
  },
  {
    id: "hygiene",
    slug: "vendor-hygiene",
    group: "tools",
    label: "Cleanliness Track",
    Icon: PiBroomLight,
    module: "hygiene",
    only: "venue",
    description: "Daily cleanliness and safety checklists for your venue staff, with photos and reports.",
  },
  {
    id: "settings",
    slug: "vendor-setting",
    group: "account",
    label: "Settings",
    Icon: PiGearSixLight,
    description: "Your account, notifications, payments and connected apps.",
  },
  {
    id: "my-store",
    href: `${STORE_ORIGIN}/vendor`,
    group: "account",
    label: "My Store",
    Icon: PiShoppingBagLight,
    external: "Opens HappyWedz Store in a new tab",
  },
];

/** The nav entry for a route slug (falls back to Home, as Main does). */
export const navItemForSlug = (slug) =>
  NAV_ITEMS.find((item) => item.slug === slug) || NAV_ITEMS[0];

export const dashboardPath = (slug) => `/vendor-dashboard/${slug}`;

// The public site's main sections, for the dashboard's "Explore HappyWedz"
// menu (the dashboard has its own slim header, not the public mega-menu).
// Same targets as the public Header; Shop is the separate store site, so it
// opens in a new tab there too. Moments+ also opens its sidebar, as it does
// from the public header. Planning Tools is left out: it is the couples'
// planner and sends a vendor to the couple login.
export const SITE_LINKS = [
  { label: "Venues", to: "/venues" },
  { label: "Vendors", to: "/vendors" },
  { label: "Wedding Inspiration", to: "/photography" },
  { label: "Moments+", to: "/movment-plus/home", event: "open-movment-sidebar" },
  { label: "E-Invites", to: "/einvites" },
  { label: "Shop", href: `${STORE_ORIGIN}/` },
  { label: "ShaadiAI", to: "/shaadi-ai" },
  { label: "Honeymoon", to: "/honeymoon" },
];

/** Moment+ asks for its sidebar to open, as the public header does. */
export const followSiteLink = (link) => {
  if (link.event) window.dispatchEvent(new CustomEvent(link.event));
};
