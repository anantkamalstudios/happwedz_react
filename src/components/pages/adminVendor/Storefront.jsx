import { IMAGE_BASE_URL } from "../../../config/constants.js";
import React, { useMemo, useState, useEffect, useCallback, useRef } from "react";
import { useSelector } from "react-redux";
import { Nav } from "react-bootstrap";
import "./Storefront.css";
import {
  CiBullhorn,
  CiCircleQuestion,
  CiLocationOn,
  CiShoppingTag,
} from "react-icons/ci";
import {
  serialiseGuestPricing,
  serialiseOffers,
} from "../../../utils/guestPricing";
import BusinessDetails from "./subVendors/BusinessDetails";
import PromoForm from "./subVendors/PromoForm";
import PhotoGallery from "./subVendors/PhotoGallery";
import VideoGallery from "./subVendors/VideoGallery";
// import SocialDetails from "./subVendors/SocialDetails";
// Vendor Form Sections
import VendorBasicInfo from "./subVendors/VendorBasicInfo";
import VendorContact from "./subVendors/VendorContact";
import VendorLocation from "./subVendors/VendorLocation";
import { useStorefrontStatus } from "../../../context/StorefrontStatusContext";
import { STOREFRONT_SECTIONS, tabStatuses } from "./storefront/storefrontChecklist";
import ListingVisibilityBanner from "./shared/ListingVisibilityBanner";
import VendorMedia from "./subVendors/VendorMedia";
import VendorPricing from "./subVendors/VendorPricing";
import VendorFacilities from "./subVendors/VendorFacilities";
import VendorPolicies from "./subVendors/VendorPolicies";
import VendorAvailability from "./subVendors/VendorAvailability";
import VendorMarketing from "./subVendors/VendorMarketing";
import SaveBar from "./shared/SaveBar";
import { StorefrontSaveProvider } from "./storefront/StorefrontSaveContext";
import { firstFieldError, snapshotKey } from "./storefront/saveSnapshot";
import { useToast } from "../../layouts/toasts/Toast";
import { useNavigate } from "react-router-dom";
import { PiForkKnife, PiPhoneCall } from "react-icons/pi";
import { IoIosInformationCircleOutline } from "react-icons/io";
import { HiOutlineDocument } from "react-icons/hi2";
import {
  MdCurrencyRupee,
  MdOutlineAccountBalance,
  MdOutlineEventAvailable,
  MdOutlineFiberNew,
} from "react-icons/md";

import { PiShareNetworkDuotone } from "react-icons/pi";

import {
  IoCameraOutline,
  IoCheckmarkCircleOutline,
  IoVideocamOutline,
} from "react-icons/io5";
import Faq from "./subVendors/Faq.jsx";
import { GoGift } from "react-icons/go";
import VendorMenus from "./subVendors/VendorMenus";
import vendorServicesApi from "../../../services/api/vendorServicesApi";
import { name } from "dayjs/locale/en.js";
import Swal from "sweetalert2";
import PreferredVendors from "./subVendors/PreferredVendors";
import SocialDetails from "./subVendors/SocialDetails";
import axiosInstance from "../../../services/api/axiosInstance";
import { TbView360Number } from "react-icons/tb";
import View360 from "./subVendors/View360";
import { FiCheck, FiLock } from "react-icons/fi";
import { useVendorAccess } from "../../../context/VendorAccessContext";
import LockedTabOverlay from "./LockedTabOverlay";
import { serialisePackages, serialiseRentals } from "../../../utils/priceOptionsForm";
// Reusable New Tag component
const NewTag = () => (
  <span
    style={{
      background: "none",
      fontWeight: "600",
      marginLeft: "8px",
      display: "inline-flex",
      alignItems: "center",
      height: "16px",
      lineHeight: "12px",
      whiteSpace: "nowrap",
    }}
  >
    <MdOutlineFiberNew size={25} color="red" />
  </span>
);

const normalizeServiceStatus = (value) => {
  const normalized = String(value || "").trim().toLowerCase();
  if (normalized === "publish" || normalized === "published") return "publish";
  if (
    normalized === "hide" ||
    normalized === "draft" ||
    normalized === "archived"
  )
    return "hide";
  return "";
};

/**
 * Subcategory ids for the multi-select, primary first.
 * Reads the `subcategories` join the API now returns, falling back to whatever
 * we already had locally, then to the single primary id.
 */
const buildSubcategoryIds = (apiData, prev) => {
  const primary = apiData?.vendor_subcategory_id;
  let ids = [];

  if (Array.isArray(apiData?.subcategories) && apiData.subcategories.length) {
    ids = apiData.subcategories.map((s) => s.id);
  } else if (Array.isArray(prev?.vendor_subcategory_ids)) {
    ids = [...prev.vendor_subcategory_ids];
  }

  if (primary && !ids.some((id) => id == primary)) ids.unshift(primary);

  // Keep the primary at index 0 — VendorBasicInfo treats the first as primary
  return primary ? [primary, ...ids.filter((id) => id != primary)] : ids;
};

/** Ignore React click events mistakenly passed as onClick={onSave} */
const isFormSavePayload = (payload) =>
  payload &&
  typeof payload === "object" &&
  !Array.isArray(payload) &&
  !payload.nativeEvent &&
  !(payload instanceof Event);

const safeStringifyFormData = (value) => {
  try {
    return JSON.stringify(value);
  } catch {
    return "{}";
  }
};

const Storefront = () => {
  const [active, setActive] = useState("business");
  const { refresh: refreshStorefrontStatus, items: storefrontItems, failed: storefrontUnknown } = useStorefrontStatus();
  const { addToast } = useToast() || {};
  const navigate = useNavigate();
  // A save started from the save bar is announced by the bar. handleSave records how
  // it went (true saved, false failed and already explained) for the bar to read.
  const barSavingRef = useRef(false);
  const saveOutcomeRef = useRef(null);
  // Completion (sidebar, Home, tab marks) is worked out from the saved listing, so
  // it is re-read after every save. Saves made outside the bar (Promotions' per-deal
  // saves) still get a toast here.
  const notifySaved = useCallback(() => {
    refreshStorefrontStatus();
    if (!barSavingRef.current) addToast?.("Your changes are saved.", "success");
  }, [refreshStorefrontStatus, addToast]);
  const { token, vendor } = useSelector((state) => state.vendorAuth || {});
  const access = useVendorAccess();

  /** Can the vendor edit this tab right now? Used for the sidebar lock glyphs. */
  const isTabEditable = useCallback(
    (tabId) => {
      if (access.loading || !access.stage) return true;
      if (tabId === "business") return access.canEditBusinessDetails;
      return access.editableTabs.includes(tabId);
    },
    [access.loading, access.stage, access.canEditBusinessDetails, access.editableTabs]
  );
  const [formData, setFormData] = useState({ attributes: vendor || {} });
  const formDataRef = useRef(formData);
  const hadSavedMediaRef = useRef(false);
  useEffect(() => {
    formDataRef.current = formData;
  }, [formData]);
  const [photoDrafts, setPhotoDrafts] = useState([]);
  const [videoDrafts, setVideoDrafts] = useState([]);
  const [view360Images, setView360Images] = useState([]);
  const [view360Videos, setView360Videos] = useState([]);
  const [view360Url, setView360Url] = useState("");
  const [vendorTypeName, setVendorTypeName] = useState("");
  // Persist active tab per-vendor so refresh/navigation keeps you on the same section
  const storageKey = React.useMemo(
    () =>
      vendor?.id ? `storefrontActiveTab_${vendor.id}` : "storefrontActiveTab",
    [vendor?.id]
  );

  const fetchServiceData = useCallback(async () => {
    if (vendor?.id && token) {
      try {
        const lastVendorId = localStorage.getItem("lastVendorId");
        if (lastVendorId && lastVendorId !== vendor.id.toString()) {
          localStorage.removeItem("vendorFormData");
          localStorage.removeItem("photoDraftsMeta");
          localStorage.removeItem("videoDraftsMeta");
          localStorage.removeItem("vendorServiceId");
          setFormData({});
          setPhotoDrafts([]);
          setVideoDrafts([]);
          setView360Url("");
        }
        localStorage.setItem("lastVendorId", vendor.id.toString());

        const serviceData = await vendorServicesApi.getVendorServiceByVendorId(
          vendor.id,
          token
        );
        
        const actualData = serviceData 
          ? (Array.isArray(serviceData) ? serviceData[0] : serviceData) 
          : null;

        // Fetch vendor type name from API (like VendorBasicInfo)
        if (vendor.vendor_type_id) {
          try {
            const response = await axiosInstance.get(
              `/vendor-types/${vendor.vendor_type_id}`
            );
            const vendorTypeData = response.data || {};
            const subcategoryId = actualData?.vendor_subcategory_id || vendor.vendor_subcategory_id;
            const subcats = vendorTypeData.subcategories || [];
            const subcat = subcats.find(s => s.id == subcategoryId);
            
            if (subcat && subcat.name) {
              setVendorTypeName(subcat.name);
            } else {
              setVendorTypeName(vendorTypeData.name || "");
            }
          } catch (err) {
            console.error(err);
          }
        }

        // If data exists, merge it into formData.
        if (serviceData) {
          if (actualData) {
            let gallery = [];
            let videos = [];
            let panoImages = [];
            let panoVideos = [];

            if (actualData.media) {
              if (Array.isArray(actualData.media)) {
                gallery = actualData.media.map((item) =>
                  typeof item === "string"
                    ? item
                    : item.url || item.path || null
                );
              } else if (
                actualData.media &&
                typeof actualData.media === "object"
              ) {
                // legacy shape: { gallery: [...], videos: [...] }
                gallery = Array.isArray(actualData.media.gallery)
                  ? actualData.media.gallery.map((g) =>
                    typeof g === "string" ? g : g.url || g.path || null
                  )
                  : [];
                videos = Array.isArray(actualData.media.videos)
                  ? actualData.media.videos.map((v) =>
                    typeof v === "string" ? v : v.url || v.path || null
                  )
                  : [];
              }
            }

            if (actualData.attributes) {
              setView360Url(actualData.attributes.view360_url || "");
              const videosFromAttr =
                actualData.attributes.video ||
                actualData.attributes.vedio ||
                [];
              if (Array.isArray(videosFromAttr)) {
                const normalizedVideos = videosFromAttr
                  .map((v) =>
                    typeof v === "string" ? v : v.url || v.path || null
                  )
                  .filter(Boolean);
                videos = [...new Set([...videos, ...normalizedVideos])];
              }

              // Prefer whichever source is actually present rather than merging both:
              // a union can only grow, so a stale entry left behind in either location
              // (e.g. after a removal that only updated one of the two) would otherwise
              // resurrect forever.
              const toUrlList = (val) => {
                if (Array.isArray(val)) {
                  return val
                    .map((v) =>
                      typeof v === "string" ? v : v.url || v.path || null
                    )
                    .filter(Boolean);
                }
                if (typeof val === "string" && val.trim()) return [val];
                return null; // not provided by this source
              };

              const topImages = toUrlList(
                actualData.view360_images ?? actualData.view360_image
              );
              const attrImages = toUrlList(
                actualData.attributes.view360_images
              );
              panoImages = topImages ?? attrImages ?? [];

              const topVideos = toUrlList(
                actualData.view360_video ?? actualData.view360Videos
              );
              const attrVideos = toUrlList(
                actualData.attributes.view360_video
              );
              panoVideos = topVideos ?? attrVideos ?? [];
            }

            // Deduplicate 360 media
            panoImages = [...new Set(panoImages)];
            panoVideos = [...new Set(panoVideos)];

            // Normalize gallery and videos: prefix relative paths and build draft objects
            const cleanUrl = (s) =>
              s && typeof s === "string"
                ? s.replace(/^\s*`|`\s*$/g, "").trim()
                : s;

            const photoDraftsData = Array.isArray(gallery)
              ? gallery.map((item, index) => {
                let preview = cleanUrl(item || "");
                if (preview && preview.startsWith("/uploads/"))
                  preview = IMAGE_BASE_URL + preview;
                return {
                  preview,
                  file: null,
                };
              })
              : [];
            setPhotoDrafts(photoDraftsData.filter((p) => p.preview));

            const videoDraftsData = Array.isArray(videos)
              ? videos.map((item, index) => {
                let preview = cleanUrl(item || "");
                if (preview && preview.startsWith("/uploads/"))
                  preview = IMAGE_BASE_URL + preview;
                return {
                  id: `video_${index}`,
                  title: "",
                  type: "video",
                  preview,
                  file: null,
                };
              })
              : [];
            setVideoDrafts(videoDraftsData.filter((v) => v.preview));
            const panoImageDrafts = Array.isArray(panoImages)
              ? panoImages.map((item, index) => {
                let preview = cleanUrl(item || "");
                if (preview && preview.startsWith("/uploads/"))
                  preview = IMAGE_BASE_URL + preview;
                return {
                  id: `pano_${index}`,
                  preview,
                  file: null,
                };
              })
              : [];
            setView360Images(panoImageDrafts.filter((v) => v.preview));
            const panoVideoDrafts = Array.isArray(panoVideos)
              ? panoVideos.map((item, index) => {
                let preview = cleanUrl(item || "");
                if (preview && preview.startsWith("/uploads/"))
                  preview = IMAGE_BASE_URL + preview;
                return {
                  id: `pano_video_${index}`,
                  preview,
                  file: null,
                };
              })
              : [];
            setView360Videos(panoVideoDrafts.filter((v) => v.preview));

            if (actualData) {
              const attrs = actualData.attributes || {};
              hadSavedMediaRef.current = gallery.length > 0;
              setFormData((prev) => ({
                ...prev,
                ...actualData,
                // Prioritize API response, as it reflects successful updates, then local state, then Redux
                vendor_subcategory_id: actualData.vendor_subcategory_id || prev.vendor_subcategory_id || vendor.vendor_subcategory_id,
                // Full subcategory set from the join table; falls back to the primary
                vendor_subcategory_ids: buildSubcategoryIds(actualData, prev),
                id: actualData.id ?? prev.id,
                status: normalizeServiceStatus(actualData.status),
                statusExplicit: false,
                availabilityActive: attrs.availability_active !== false,
                deals: attrs.deals || [],
                contact: attrs.contact
                  ? {
                    contactName: attrs.contact.name || "",
                    phone: attrs.contact.phone || "",
                    altPhone: attrs.contact.altPhone || "",
                    email: attrs.contact.email || "",
                    website: attrs.contact.website || "",
                    whatsappNumber: attrs.contact.whatsapp || "",
                    inquiryEmail: attrs.contact.inquiryEmail || "",
                  }
                  : {},
                city: attrs.city || "",

                location: attrs.location
                  ? {
                    address: attrs.address || "",
                    city: attrs.city || "",
                    state: attrs.location.state || "",
                    country: attrs.location.country || "India",
                    pincode: attrs.location.pincode || "",
                    latitude: attrs.latitude || "",
                    longitude: attrs.longitude || "",
                    exact_location_text:
                      attrs.venue_master?.identity?.exact_location_text || "",
                    map_pin_url:
                      attrs.venue_master?.identity?.map_pin_url || "",
                    serviceAreas: attrs.location.serviceAreas || [],
                  }
                  : {},

                // Pricing fields mapping
                startingPrice: attrs.starting_price || "",
                priceRange: attrs.price_range || {
                  min: "",
                  max: "",
                },
                PriceRange: attrs.PriceRange || "",
                pricingDescription: attrs.pricing_description || "",
                pricingModel: attrs.pricing_model || "",
                packages: Array.isArray(attrs.packages)
                  ? attrs.packages
                  : attrs.package_details && typeof attrs.package_details === "object"
                    ? [attrs.package_details]
                    : [],
                essentialExtras: Array.isArray(attrs.essential_extras) ? attrs.essential_extras : [],
                optionalExtras: Array.isArray(attrs.optional_extras) ? attrs.optional_extras : [],
                exclusions: attrs.exclusions || "",
                rentalOptions: Array.isArray(attrs.rental_options) ? attrs.rental_options : [],
                gstPercent: attrs.gst_percent ?? "",
                guestPricing: attrs.guest_pricing || null,
                googleRating: attrs.google_rating || {},
                discountOffers: Array.isArray(attrs.discount_offers)
                  ? attrs.discount_offers
                  : [],
                pricingBrochureUrl: attrs.pricing_brochure_url || null,
                // base64 brochure (images only — PDFs skip base64 due to DB size limits)
                pricingBrochureBase64: attrs.pricing_brochure_base64 || null,
                // Restore filename independently — works for both images and PDFs
                pricingFileName: attrs.pricing_brochure_name || null,
                pricingFileType: attrs.pricing_brochure_base64
                  ? (attrs.pricing_brochure_base64.startsWith("data:image") ? "image" : "pdf")
                  : (attrs.pricing_brochure_name
                    ? (attrs.pricing_brochure_name.toLowerCase().endsWith(".pdf") ? "pdf" : "image")
                    : null),
                pricingFilePreview: attrs.pricing_brochure_base64?.startsWith("data:image")
                  ? attrs.pricing_brochure_base64
                  : null,

                capacity: attrs.capacity || {
                  min: "",
                  max: "",
                },
                // indoorOutdoor: attrs.indoor_outdoor || "",
                // alcoholPolicy: attrs.alcohol_policy || "",
                outside_alcohol: attrs.outside_alcohol || "",
                cateringPolicy: attrs.catering_policy || "",
                rooms: attrs.rooms || "",
                cancellationPolicy: attrs.cancellation_policy || "",
                refundPolicy: attrs.refund_policy || "",

                payment_terms: attrs.payment_terms || "",
                parking: attrs.parking || "",

                // tnc: actualData.attributes.tnc || "",

                // isFeatureAvailable: actualData.attributes.is_feature_available,
                // within24HrAvailable:
                //   actualData.attributes.within_24hr_available,
                // djPolicy: actualData.attributes.dj_policy || "",
                // primaryCTA: actualData.attributes.primary_cta || "enquire",
                // sortWeight: actualData.attributes.sort_weight || "",
                timing: attrs.timing || {
                  open: "",
                  close: "",
                  lastEntry: "",
                },
                // ctaUrl: attrs.cta_url || "",
                // ctaPhone: attrs.cta_phone || "",
                // autoReply: attrs.auto_reply || "",

                veg_price: attrs.veg_price || "",
                non_veg_price: attrs.non_veg_price || "",
                veg_description: attrs.veg_description || "",
                non_veg_description: attrs.non_veg_description || "",
                menu_description: attrs.menu_description || "",
                photo_package_price: attrs.photo_package_price || "",
                photo_video_package_price: attrs.photo_video_package_price || "",
                happywedz_since: attrs.happywedz_since || attrs.HappyWedz || "",
                travel_info: attrs.travel_info || "",
                offerings: attrs.offerings || "",
                delivery_time: attrs.delivery_time || "",
                decorPolicy: attrs.decor_policy || "",
                area: attrs.area || "",
                start_venue: attrs.start_venue || "",
                space: attrs.space || "",
                dJ_policy: attrs.dJ_policy || "",
                video: attrs.video || [],
                availableSlots: attrs.available_slots || [],
                // Master Profiles from both branches
                venue_master: attrs.venue_master || {},
                caterer_master: attrs.caterer_master || {},
                photographer_master: attrs.photographer_master || {},
                makeup_artist_master: attrs.makeup_artist_master || {},
                jewellery_master: attrs.jewellery_master || {},
                jewellery_rental_master: attrs.jewellery_rental_master || {},
                bridal_outfit_master: attrs.bridal_outfit_master || {},
                rental_outfit_master: attrs.rental_outfit_master || {},
                cocktail_gown_master: attrs.cocktail_gown_master || {},
                accessories_master: attrs.accessories_master || {},
                flower_jewellery_master: attrs.flower_jewellery_master || {},
                wedding_planner_master: attrs.wedding_planner_master || {},
                decorator_master: attrs.decorator_master || {},
                trousseau_master: attrs.trousseau_master || {},
                gift_master: attrs.gift_master || {},
                favor_master: attrs.favor_master || {},
                invitation_master: attrs.invitation_master || {},
                wedding_suit_master: attrs.wedding_suit_master || {},
                sherwani_master: attrs.sherwani_master || {},
                mehndi_artist_master: attrs.mehndi_artist_master || {},
                florist_master: attrs.florist_master || {},
                pandit_master: attrs.pandit_master || {},
                dj_master: attrs.dj_master || actualData.dj_master || {},
                sangeet_choreographer_master: attrs.sangeet_choreographer_master || actualData.sangeet_choreographer_master || {},
                wedding_entertainer_master: attrs.wedding_entertainer_master || actualData.wedding_entertainer_master || {},
                pre_wedding_location_master: attrs.pre_wedding_location_master || null,
                pre_wedding_photographer_master: attrs.pre_wedding_photographer_master || null,
                

                attributes: {
                  ...prev.attributes,
                  ...attrs,
                  email: attrs.contact?.email || prev.attributes?.email,
                },
              }));

              if (actualData.id) {
                localStorage.setItem(
                  "vendorServiceId",
                  actualData.id.toString()
                );
              }
            }
          }
        }
      } catch (error) {
        console.error("Failed to fetch vendor service data:", error);
      }
    }
  }, [vendor?.id, vendor?.vendor_type_id, token]);

  useEffect(() => {
    fetchServiceData();
  }, [fetchServiceData]);

  // Persist service ID to localStorage so Navbar can access it
  useEffect(() => {
    if (formData.id) {
      localStorage.setItem("vendorServiceId", formData.id.toString());
    }
  }, [formData.id]);


  const MASTER_PROFILE_KEYS = [
    "venue_master",
    "caterer_master",
    "photographer_master",
    "makeup_artist_master",
    "jewellery_master",
    "jewellery_rental_master",
    "bridal_outfit_master",
    "rental_outfit_master",
    "cocktail_gown_master",
    "accessories_master",
    "flower_jewellery_master",
    "wedding_planner_master",
    "decorator_master",
    "trousseau_master",
    "gift_master",
    "favor_master",
    "invitation_master",
    "wedding_suit_master",
    "sherwani_master",
    "mehndi_artist_master",
    "florist_master",
    "pandit_master",
    "dj_master",
    "sangeet_choreographer_master",
    "wedding_entertainer_master",
    "pre_wedding_location_master",
    "pre_wedding_photographer_master",
  ];

  const applyMasterProfilesToAttributes = (attrs, data) => {
    const vendorName =
      data.attributes?.businessName ||
      data.attributes?.name ||
      data.attributes?.Name ||
      "";

    const injectBrandName = (masterObj, fieldName) => {
      if (!masterObj) return undefined;
      const newObj = JSON.parse(JSON.stringify(masterObj));
      if (!newObj.identity) newObj.identity = {};
      newObj.identity[fieldName] = vendorName;
      return newObj;
    };

    MASTER_PROFILE_KEYS.forEach((key) => {
      let master = data?.[key] ?? data?.attributes?.[key];
      if (master && typeof master === "object" && !Array.isArray(master) && Object.keys(master).length > 0) {
        // Inject brand/company names for specific categories for backward compatibility/consistency
        if (key === "venue_master") {
          master = injectBrandName(master, "chain_brand_name");
        } else if (key === "caterer_master" || key === "trousseau_master" || key === "gift_master" || key === "favor_master" || key === "invitation_master" || key === "wedding_suit_master" || key === "sherwani_master" || key === "mehndi_artist_master" || key === "florist_master" || key === "pandit_master") {
          master = injectBrandName(master, "brand_name");
        } else if (key === "makeup_artist_master") {
          master = injectBrandName(master, "brand_artist_name");
        } else if (key === "wedding_planner_master") {
          master = injectBrandName(master, "company_name");
        } else if (key === "decorator_master") {
          master = injectBrandName(master, "brand_company_name");
        }
        
        attrs[key] = master;
      }
    });
    return attrs;
  };

  /** Merge vendor account + jewellery identity so API required fields are present on any tab save */
  const enrichSaveData = useCallback(
    (data) => {
      const base = isFormSavePayload(data)
        ? data
        : formDataRef.current || formData;

      const jm = base?.jewellery_master || base?.attributes?.jewellery_master;
      const ji = jm?.identity || {};
      
      const bo = base?.bridal_outfit_master || base?.attributes?.bridal_outfit_master;
      const boi = bo?.identity || {};

      const ro = base?.rental_outfit_master || base?.attributes?.rental_outfit_master;
      const roi = ro?.identity || {};

      const cg = base?.cocktail_gown_master || base?.attributes?.cocktail_gown_master;
      const cgi = cg?.identity || {};

      const am = base?.accessories_master || base?.attributes?.accessories_master;
      const ami = am?.identity || {};
      
      const fjm = base?.flower_jewellery_master || base?.attributes?.flower_jewellery_master;
      const fjmi = fjm?.identity || {};

      const jrm = base?.jewellery_rental_master || base?.attributes?.jewellery_rental_master;
      const jrmi = jrm?.identity || {};

      const jCities = Array.isArray(ji.cities)
        ? ji.cities.filter(Boolean)
        : ji.cities
          ? [ji.cities]
          : [];

      const businessName =
        base?.attributes?.businessName ||
        base?.attributes?.name ||
        base?.attributes?.Name ||
        ji.brand_store_name ||
        jrmi.brand_name ||
        boi.brand_name ||
        roi.brand_name ||
        cgi.brand_name ||
        ami.brand_name ||
        fjmi.brand_name ||
        vendor?.businessName ||
        "";

      const city =
        base?.location?.city ||
        base?.attributes?.city ||
        base?.city ||
        fjmi.city ||
        jrmi.city ||
        jCities[0] ||
        vendor?.city ||
        "";

      const phone =
        base?.contact?.phone || vendor?.phone || base?.attributes?.phone || "";

      const email =
        base?.contact?.email ||
        vendor?.email ||
        base?.attributes?.email ||
        "";

      const slugBase = businessName
        .toLowerCase()
        .trim()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "");

      return {
        ...base,
        vendor_subcategory_id:
          base?.vendor_subcategory_id || vendor?.vendor_subcategory_id || "",
        vendor_subcategory_ids:
          Array.isArray(base?.vendor_subcategory_ids) &&
            base.vendor_subcategory_ids.length
            ? base.vendor_subcategory_ids
            : [
              base?.vendor_subcategory_id || vendor?.vendor_subcategory_id,
            ].filter(Boolean),
        vendor_type_id: base?.vendor_type_id || vendor?.vendor_type_id,
        status:
          normalizeServiceStatus(base?.status) ||
          (access.verificationStatus === "approved" ? "publish" : "hide"),
        contact: {
          ...(base?.contact || {}),
          contactName:
            base?.contact?.contactName ||
            businessName ||
            vendor?.businessName ||
            "",
          phone,
          email,
        },
        location: {
          ...(base?.location || {}),
          city,
          country: base?.location?.country || "India",
        },
        attributes: {
          ...(base?.attributes || {}),
          businessName,
          name: businessName,
          Name: businessName,
          vendor_name: businessName,
          slug: base?.attributes?.slug || slugBase || "",
          city,
          email,
          phone,
        },
      };
    },
    [vendor, access.verificationStatus]
  );

  const getMissingRequiredStorefrontFields = (data) => {
    const missing = [];
    const name =
      data?.attributes?.businessName ||
      data?.attributes?.name ||
      data?.attributes?.Name;
    if (!name || !String(name).trim()) missing.push("Business / store name");
    if (!data?.location?.city && !data?.attributes?.city) {
      missing.push("City");
    }
    if (!data?.vendor_subcategory_id) {
      missing.push("Subcategory (Store Info → Basic Info)");
    }
    const phone =
      data?.contact?.phone || data?.attributes?.phone || vendor?.phone;
    if (!phone || !String(phone).trim()) missing.push("Phone number");
    return missing;
  };

  const resolveServiceId = async () => {
    if (!vendor?.id || !token) return null;

    try {
      const serviceData = await vendorServicesApi.getVendorServiceByVendorId(
        vendor.id,
        token
      );
      const actual = Array.isArray(serviceData)
        ? serviceData[0]
        : serviceData;
      if (actual?.id) {
        localStorage.setItem("vendorServiceId", actual.id.toString());
        return actual.id;
      }
    } catch (error) {
      console.error("Failed to resolve vendor service id:", error);
    }

    return null;
  };

  const handleSave = async (saveData) => {
    // Stop here rather than firing a request the server will refuse with a 403. The
    // vendor gets the reason and the way out instead of a generic failure toast.
    saveOutcomeRef.current = false;
    if (!isTabEditable(active)) {
      const result = await Swal.fire({
        icon: "info",
        title: access.stage === "active" ? "Not in your plan" : "Editing is locked",
        text:
          access.stage === "active"
            ? `${access.tabLabels?.[active] || "This section"} needs a higher plan.`
            : access.message || "Complete your setup to edit your storefront.",
        showCancelButton: true,
        confirmButtonText:
          access.stage === "kyc_required" || access.stage === "kyc_rejected"
            ? "Complete business details"
            : "View plans",
        cancelButtonText: "Close",
        confirmButtonColor: "#c2185b",
      });

      if (result.isConfirmed) {
        if (access.stage === "kyc_required" || access.stage === "kyc_rejected") {
          handleSetActive("business");
        } else {
          window.location.assign("/vendor-dashboard/upgrade/vendor-plan");
        }
      }
      return;
    }

    const isPayload = isFormSavePayload(saveData);
    const raw = isPayload
      ? { ...(formDataRef.current || formData), ...saveData }
      : formDataRef.current || formData;

    const data = enrichSaveData(raw);
    localStorage.setItem("vendorFormData", safeStringifyFormData(data));

    const missingRequired = getMissingRequiredStorefrontFields(data);
    if (missingRequired.length > 0) {
      Swal.fire({
        icon: "warning",
        title: "Required storefront fields missing",
        html: `The server needs these before Facilities can be saved:<br/><br/><b>${missingRequired.join("<br/>")}</b><br/><br/>Add them under <b>Store Info → Basic Info</b> (or Jewellery Section 1: Brand name & City), then save again.`,
        confirmButtonColor: "#C31162",
      });
      return;
    }

    let serviceId = await resolveServiceId();

    try {
      const fd = buildFormData({ ...data, id: serviceId || data.id });

      if (!serviceId) {
        // First save: create vendor-services listing (POST), same as Pricing → Submit All Details
        const created = await vendorServicesApi.createOrUpdateService(fd, token);
        // The create endpoint wraps the new record, so check the wrappers too.
        serviceId =
          created?.id || created?.service?.id || created?.data?.[0]?.id || null;
        if (!serviceId) {
          Swal.fire({
            icon: "warning",
            title: "Could not create listing",
            text: "Please fill Store Info → Basic Info (business name, city) and try again, or use Pricing → Submit All Details once.",
            confirmButtonColor: "#C31162",
          });
          return;
        }
        localStorage.setItem("vendorServiceId", serviceId.toString());
        setFormData((prev) => ({ ...prev, id: serviceId }));
      } else {
        await vendorServicesApi.createOrUpdateService(fd, token, serviceId);
        setFormData((prev) => ({ ...prev, id: serviceId }));
      }

      await fetchServiceData();
      saveOutcomeRef.current = true;
      notifySaved();
    } catch (e) {
      const status = e?.status;
      let message =
        typeof e === "string"
          ? e
          : e?.message || e?.error || "Unknown error";

      if (status === 403) {
        message =
          "You do not have permission to update this listing. Please log out, log in again, and retry. If the issue continues, contact support.";
        localStorage.removeItem("vendorServiceId");
      }

      Swal.fire({
        icon: "error",
        title: "Oops...",
        text: `Failed to update. ${message}`,
        timer: "3000",
        confirmButtonText: "OK",
        confirmButtonColor: "#ed1173",
      });
      return; // Do not show success modal on failure
    }
  };

  // Tabs call onShowSuccess after saving; it now refreshes completion and, outside
  // the save bar, shows a toast (it used to open a modal, even after a failed save).
  const showSuccessModal = notifySaved;

  // This effect is removed since we now load data from API instead of localStorage

  // Persist lightweight drafts (no File blobs) whenever they change
  useEffect(() => {
    const meta = photoDrafts.map(({ preview }) => ({ preview }));
    localStorage.setItem("photoDraftsMeta", JSON.stringify(meta));
  }, [photoDrafts]);

  useEffect(() => {
    // Persist only lightweight preview URLs for videos (avoid storing internal ids/titles)
    const meta = videoDrafts.map(({ preview, url }) => ({
      preview: preview || url,
    }));
    localStorage.setItem("videoDraftsMeta", JSON.stringify(meta));
  }, [videoDrafts]);

  const buildAttributes = (sourceData) => {
    const data = enrichSaveData(
      sourceData || formDataRef.current || formData
    );
    const jm = data.jewellery_master || data.attributes?.jewellery_master;
    const ji = jm?.identity || {};
    const jCities = Array.isArray(ji.cities) ? ji.cities : [];
    
    const bo = data.bridal_outfit_master || data.attributes?.bridal_outfit_master;
    const boi = bo?.identity || {};

    const ro = data.rental_outfit_master || data.attributes?.rental_outfit_master;
    const roi = ro?.identity || {};

    const cg = data.cocktail_gown_master || data.attributes?.cocktail_gown_master;
    const cgi = cg?.identity || {};

    const am = data.accessories_master || data.attributes?.accessories_master;
    const ami = am?.identity || {};

    const fjm = data.flower_jewellery_master || data.attributes?.flower_jewellery_master;
    const fjmi = fjm?.identity || {};

    const attrs = {
      // tnc: formData.tnc,
      name:
        data.attributes?.businessName ||
        data.attributes?.name ||
        data.attributes?.Name ||
        ji.brand_store_name ||
        boi?.brand_name ||
        roi?.brand_name ||
        cgi?.brand_name ||
        ami?.brand_name ||
        fjmi?.brand_name ||
        vendor?.businessName ||
        "",
      vendor_name:
        data.attributes?.vendor_name ||
        data.attributes?.businessName ||
        data.attributes?.name ||
        data.attributes?.Name ||
        ji.brand_store_name ||
        boi?.brand_name ||
        roi?.brand_name ||
        cgi?.brand_name ||
        ami?.brand_name ||
        fjmi?.brand_name ||
        vendor?.businessName ||
        "",
      slug: data.attributes?.slug || "",
      // tags: data.tags || [],
      deals: data.deals || [],
      email: data.contact?.email || "",
      rooms: data.rooms ? Number(data.rooms) : undefined,
      // badges: data.badges || {},
      rating: data.rating ? Number(data.rating) : undefined,
      contact: {
        name: data.contact?.contactName || "",
        phone: data.contact?.phone || "",
        // website: data.contact?.website || "",
        whatsapp: data.contact?.whatsappNumber || "",
        altPhone: data.contact?.altPhone || "",
        email: data.contact?.email || "",
        // contactName: formData.contact?.contactName || "",
      },
      // cta_url: formData.ctaUrl || "",
      // tagline: formData.attributes?.tagline || "",
      // currency: formData.currency || "INR",
      city:
        data.location?.city ||
        data.attributes?.city ||
        fjmi?.city ||
        jCities[0] ||
        vendor?.city ||
        "",
      latitude: data.location?.latitude || "",
      longitude: data.location?.longitude || "",
      address: data.location?.address || "",

      location: {
        state: data.location?.state || "",
        // address: data.location?.addressLine1 || "",
        country: data.location?.country || "India",
        pincode: data.location?.pincode || "",
        // Location → Landmark is edited into location.landmark; without this it was never saved.
        landmark: data.location?.landmark || "",
      },
      // packages: formData.packages || [],
      // subtitle: formData.attributes?.subtitle || "",
      // cta_phone: formData.ctaPhone || "",
      // dj_policy: formData.djPolicy || "",
      // auto_reply: formData.autoReply || "",
      // price_unit: formData.priceUnit || "",
      parking: data.parking || "",
      // deco_policy: data.decoPolicy || "",
      about_us: data.attributes?.about_us || "",
      is_featured: !!data.isFeatured,
      price_range: data.priceRange || { min: "", max: "" },
      PriceRange:
        data.priceRange?.min && data.priceRange?.max
          ? `${data.priceRange.min} - ${data.priceRange.max}`
          : data.PriceRange || "",
      // primary_cta: formData.primaryCTA || "enquire",
      // sort_weight: formData.sortWeight
      //   ? Number(formData.sortWeight)
      //   : undefined,
      // timing_open: formData.timing?.open || "",
      capacity_max: data.capacity?.max
        ? Number(data.capacity?.max)
        : undefined,
      capacity_min: data.capacity?.min
        ? Number(data.capacity?.min)
        : undefined,
      // timing_close: formData.timing?.close || "",

      payment_terms: data.payment_terms || "",

      refund_policy: data.refundPolicy || "",
      reviews_count: data.reviewsCount
        ? Number(data.reviewsCount)
        : undefined,
      alcohol_policy: data.alcoholPolicy || "",
      outside_alcohol: data.outside_alcohol || "",
      // blackout_dates: data.blackoutDates || [],
      indoor_outdoor: data.indoorOutdoor || "",
      starting_price: data.startingPrice
        ? Number(data.startingPrice)
        : undefined,
      pricing_description: data.pricingDescription || undefined,
      pricing_model: data.pricingModel || undefined,
      food_served: data.attributes?.food_served || undefined,
      packages: serialisePackages(data.packages),
      rental_options: serialiseRentals(data.rentalOptions),
      gst_percent: data.gstPercent === "" || data.gstPercent == null ? undefined : Number(data.gstPercent),
      essential_extras: Array.isArray(data.essentialExtras) ? data.essentialExtras : [],
      optional_extras: Array.isArray(data.optionalExtras) ? data.optionalExtras : [],
      exclusions: data.exclusions || undefined,
      guest_pricing: serialiseGuestPricing(data.guestPricing),
      google_rating: {
        rating: String(data.googleRating?.rating ?? "").trim(),
        reviews: String(data.googleRating?.reviews ?? "").trim(),
        url: String(data.googleRating?.url ?? "").trim(),
      },
      discount_offers: serialiseOffers(data.discountOffers),
      pricing_brochure_base64: data.pricingBrochureBase64 || undefined,
      pricing_brochure_name: data.pricingFileName || undefined,
      // Send the stored URL back so a vendor editing their prices keeps the brochure
      // they uploaded earlier. Clearing it with Remove sends null, which the server
      // treats as a deliberate removal rather than "no change".
      pricing_brochure_url: data.pricingBrochureUrl || null,
      available_slots: Array.isArray(data.availableSlots)
        ? data.availableSlots.map((s) => ({
          date: s.date,
          // slots:
          //   s.slots ||
          //   (s.timeFrom && s.timeTo ? [`${s.timeFrom}-${s.timeTo}`] : []),
        }))
        : [],
      catering_policy: data.cateringPolicy || "",
      // hall_types_note: data.hallTypesNote || "",
      // timing_last_entry: data.timing?.lastEntry || "",
      cancellation_policy: data.cancellationPolicy || "",
      // is_feature_available:
      //   (formData.isFeatureAvailable || "No").toString().toLowerCase() ===
      //   "yes",
      // within_24hr_available:
      //   (formData.within24HrAvailable || "No").toString().toLowerCase() ===
      //   "yes",
      // New attributes from Detailed.jsx
      vendor_type: data.vendorTypeName || vendorTypeName || "",
      veg_price: data.veg_price || "",
      non_veg_price: data.non_veg_price || "",
      veg_description:
        data.veg_description ||
        data.attributes?.veg_description ||
        "",
      non_veg_description:
        data.non_veg_description ||
        data.attributes?.non_veg_description ||
        "",
      menu_description:
        data.menu_description ||
        data.attributes?.menu_description ||
        "",
      photo_package_price: data.photo_package_price || "",
      photo_video_package_price: data.photo_video_package_price || "",
      happywedz_since: data.happywedz_since || "",
      travel_info: data.travel_info || "",
      offerings: data.offerings || "",
      delivery_time: data.delivery_time || "",
      decor_policy: data.decorPolicy || "",
      area: data.area || "",
      // Social links
      facebook_link: data.attributes?.facebook_link || "",
      instagram_link: data.attributes?.instagram_link || "",
      twitter_link: data.attributes?.twitter_link || "",
      pinterest_link: data.attributes?.pinterest_link || "",
      website: data.attributes?.website || "",
      // Always include menus if present in attributes
      ...(Array.isArray(data.attributes?.menus)
        ? { menus: data.attributes.menus }
        : {}),

      video: Array.isArray(videoDrafts)
        ? videoDrafts
          .map((v) => v.url || v.preview || "")
          .filter(
            (url) =>
              url &&
              typeof url === "string" &&
              !url.startsWith("blob:") &&
              !url.startsWith("data:")
          )
          .map((url) =>
            url.startsWith("/uploads/") ? IMAGE_BASE_URL + url : url
          )
        : data.attributes?.video || [],
      view360_images: Array.isArray(view360Images)
        ? view360Images
          .map((v) => v.url || v.preview || "")
          .filter(
            (url) =>
              url &&
              typeof url === "string" &&
              !url.startsWith("blob:") &&
              !url.startsWith("data:")
          )
          .map((url) =>
            url.startsWith("/uploads/") ? IMAGE_BASE_URL + url : url
          )
        : [],
      view360_video: Array.isArray(view360Videos)
        ? view360Videos
          .map((v) => v.url || v.preview || "")
          .filter(
            (url) =>
              url &&
              typeof url === "string" &&
              !url.startsWith("blob:") &&
              !url.startsWith("data:")
          )
          .map((url) =>
            url.startsWith("/uploads/") ? IMAGE_BASE_URL + url : url
          )
        : [],
      view360_url: view360Url.trim(),
      // Preferred vendors selection
      preferred_vendors:
        data.attributes?.preferred_vendors ||
        data.preferredVendors ||
        data.preferred_vendor_ids ||
        [],
      start_venue: data.start_venue || "",
      space: data.space || "",
      dJ_policy: data.dJ_policy || "",
      availability_active: data.availabilityActive !== false,
    };

    applyMasterProfilesToAttributes(attrs, data);

    // Remove undefined keys
    Object.keys(attrs).forEach(
      (k) => attrs[k] === undefined && delete attrs[k]
    );
    return attrs;
  };

  const buildMedia = () => {
    const gallery = Array.isArray(photoDrafts)
      ? photoDrafts
        .map((p) => {
          const preview = p.preview || p.url || p.path || "";
          return preview || null;
        })
        .filter(Boolean)
      : Array.isArray(formData.media?.gallery)
        ? formData.media.gallery
          .map((g) => (typeof g === "string" ? g : g.url || g.path || null))
          .filter(Boolean)
        : Array.isArray(formData.gallery)
          ? formData.gallery.filter((g) => typeof g === "string")
          : [];
    const media = {
      gallery,
      coverImage: formData.media?.coverImage || formData.coverImage || "",
    };

    return media;
  };

  // Build a flat media array (strings) suitable for sending as `media: [...]`
  const buildMediaArray = () => {
    const m = buildMedia();
    const normalizeUrl = (u) => {
      if (!u || typeof u !== "string") return null;
      // ignore local blob/object URLs (these are client-side previews and should not be sent)
      if (u.startsWith("blob:") || u.startsWith("data:")) return null;
      // prefix relative uploads
      if (u.startsWith("/uploads/")) return IMAGE_BASE_URL + u;
      return u;
    };

    const gallery = Array.isArray(m.gallery)
      ? m.gallery.map(normalizeUrl).filter(Boolean)
      : [];

    // Only include gallery images in the flat media array. Videos are sent under attributes.video
    return gallery;
  };

  const buildFormData = (sourceData) => {
    const data = enrichSaveData(
      sourceData || formDataRef.current || formData
    );
    const fd = new FormData();
    const vendorId = vendor?.id || data.vendor_id;
    if (vendorId) fd.append("vendor_id", `${vendorId}`);
    // Multi-select: send the whole set as a comma list. The backend takes the
    // first as the primary and mirrors all of them into the join table.
    const subcategoryIds = (
      Array.isArray(data.vendor_subcategory_ids) &&
        data.vendor_subcategory_ids.length
        ? data.vendor_subcategory_ids
        : [data.vendor_subcategory_id || vendor?.vendor_subcategory_id]
    ).filter(Boolean);

    if (subcategoryIds.length) {
      fd.append("vendor_subcategory_id", subcategoryIds.join(","));
    }

    const attrs = buildAttributes(data);
    // Ensure attributes do not accidentally include a media key
    if (attrs && Object.prototype.hasOwnProperty.call(attrs, "media")) {
      delete attrs.media;
    }

    const mediaArray = buildMediaArray();
    // Ensure mediaArray is a plain array of strings (no blob/data URLs or objects)
    const safeMedia = Array.isArray(mediaArray)
      ? mediaArray.filter((u) => typeof u === "string" && u.trim())
      : [];

    const hasImages =
      safeMedia.length > 0 ||
      (Array.isArray(photoDrafts) &&
        photoDrafts.some((p) => p && p.file instanceof File));
    const isVerified = access.verificationStatus === "approved";
    const normalizedStatus =
      isVerified &&
      hasImages &&
      !data.statusExplicit &&
      (!data.id || !hadSavedMediaRef.current)
        ? "publish"
        : normalizeServiceStatus(data.status) ||
          (isVerified ? "publish" : "hide");
    fd.append("status", normalizedStatus);
    if (data.statusExplicit) {
      fd.append("status_explicit", "true");
    }

    fd.append("attributes", JSON.stringify(attrs));

    // Append social links as root fields for backend compatibility
    const socialFields = [
      "facebook_link",
      "instagram_link",
      "twitter_link",
      "pinterest_link",
      "website",
    ];
    socialFields.forEach((field) => {
      if (attrs[field]) {
        fd.append(field, attrs[field]);
      }
    });

    if (attrs.contact?.phone) {
      fd.append("phone", attrs.contact.phone);
    }
    if (attrs.contact?.email) {
      fd.append("email", attrs.contact.email);
    }
    if (attrs.name) {
      fd.append("name", attrs.name);
    }
    if (attrs.city) {
      fd.append("city", attrs.city);
    }

    // Send `media` as a flat array of URL strings as requested by the frontend contract
    fd.append("media", JSON.stringify(safeMedia));

    // The pricing brochure. "brochurePdf" has been an accepted upload field on this
    // route all along; nothing ever sent a file to it.
    if (data.pricingFile instanceof File) {
      fd.append("brochurePdf", data.pricingFile, data.pricingFile.name || "brochure.pdf");
    }

    // Append media files so backend can store actual uploads
    if (Array.isArray(photoDrafts)) {
      photoDrafts.forEach((p, index) => {
        if (p && p.file instanceof File) {
          fd.append("gallery", p.file, p.file.name || `image_${index}`);
        }
      });
    }
    if (Array.isArray(videoDrafts)) {
      videoDrafts.forEach((v, index) => {
        if (v && v.file instanceof File) {
          fd.append("videos", v.file, v.file.name || `video_${index}`);
        }
      });
    }
    if (Array.isArray(view360Images)) {
      view360Images.forEach((img, index) => {
        if (img && img.file instanceof File) {
          fd.append(
            "view360_images",
            img.file,
            img.file.name || `pano_${index}`
          );
        }
      });
    }
    if (Array.isArray(view360Videos)) {
      view360Videos.forEach((vid, index) => {
        if (vid && vid.file instanceof File) {
          fd.append(
            "view360_video",
            vid.file,
            vid.file.name || `pano_video_${index}`
          );
        }
      });
    }

    // Preserve existing 360 assets outside attributes as URL lists
    const existingPanoImages = Array.isArray(view360Images)
      ? view360Images
        .map((i) => i.preview)
        .filter(
          (u) =>
            typeof u === "string" &&
            u.trim() &&
            !u.startsWith("blob:") &&
            !u.startsWith("data:")
        )
      : [];
    const existingPanoVideos = Array.isArray(view360Videos)
      ? view360Videos
        .map((v) => v.preview)
        .filter(
          (u) =>
            typeof u === "string" &&
            u.trim() &&
            !u.startsWith("blob:") &&
            !u.startsWith("data:")
        )
      : [];

    fd.append("view360_images_urls", JSON.stringify(existingPanoImages));
    fd.append("view360_video_urls", JSON.stringify(existingPanoVideos));

    // Menus are now included only inside attributes for backend compatibility
    return fd;
  };

  const handleSubmit = async () => {
    try {
      const fd = buildFormData();
      let created;
      if (formData.id) {
        created = await vendorServicesApi.createOrUpdateService(
          fd,
          token,
          formData.id
        );
      } else {
        created = await vendorServicesApi.createOrUpdateService(fd, token);
        // If POST succeeded and response has id, update formData with new id for future PUTs
        // The create endpoint wraps the record, so check the wrappers too.
        const createdId =
          created?.id || created?.service?.id || created?.data?.[0]?.id;
        if (createdId) {
          setFormData((prev) => ({ ...prev, id: createdId }));
        }
      }
      // On success, persist and show modal
      localStorage.setItem("vendorFormData", JSON.stringify(formData));
      // If API returns media URLs, hydrate previews and clear File blobs
      if (created?.media) {
        // Normalize created.media into an array of URLs
        let normalized = [];
        if (Array.isArray(created.media)) {
          normalized = created.media.filter((x) => typeof x === "string");
        } else if (
          created.media.gallery &&
          Array.isArray(created.media.gallery)
        ) {
          normalized = created.media.gallery.map((g) =>
            typeof g === "string" ? g : g.url || g.path || null
          );
          // also include videos returned under created.media.videos if any
          if (created.media.videos && Array.isArray(created.media.videos)) {
            normalized.push(
              ...created.media.videos.map((v) =>
                typeof v === "string" ? v : v.url || v.path || null
              )
            );
          }
          normalized = normalized.filter(Boolean);
        } else if (created.media && typeof created.media === "object") {
          // fallback: try to extract any string URLs from the object
          const vals = Object.values(created.media).flat();
          normalized = vals.filter((v) => typeof v === "string");
        }

        // Hydrate previews for photos and videos from normalized array (strings)
        if (normalized.length) {
          setPhotoDrafts((prev) =>
            prev.map((p, i) => ({
              ...p,
              preview: normalized[i] || p.preview,
              file: null,
            }))
          );
          setVideoDrafts((prev) =>
            prev.map((v, i) => ({
              ...v,
              preview: normalized[prev.length + i] || v.preview,
              file: null,
            }))
          );
        }
      }
      notifySaved();
    } catch (e) {
      // alert(
      //   `Failed to submit. ${
      //     typeof e === "string" ? e : e?.message || "Unknown error"
      //   }`
      // );
      Swal.fire({
        icon: "error",
        title: "Oops...",
        text: `Failed to submit. ${typeof e === "string" ? e : e?.message || "Unknown error"
          }`,
        timer: "3000",
        confirmButtonText: "OK",
        confirmButtonColor: "#C31162",
      });
    }
  };

  // Only show Menus sidebar for vendorTypeName 'Venues' or 'Caterers' (case-insensitive)
  const isCatererType = useMemo(() => {
    const typeLower = (vendorTypeName || "").toLowerCase();
    return (
      typeLower.includes("cater") ||
      typeLower.includes("food") ||
      typeLower.includes("tiffin") ||
      typeLower.includes("kitchen") ||
      typeLower.includes("meal") ||
      typeLower.includes("cake") ||
      typeLower.includes("bakery")
    );
  }, [vendorTypeName]);

  const isVenueType = useMemo(() => {
    const typeLower = (vendorTypeName || "").toLowerCase();
    return (
      typeLower.includes("venue") ||
      typeLower.includes("marriage garden") ||
      typeLower.includes("banquet") ||
      typeLower.includes("resort") ||
      typeLower.includes("hotel") ||
      typeLower.includes("lawn") ||
      typeLower.includes("palace") ||
      typeLower.includes("fort")
    );
  }, [vendorTypeName]);

  const showMenusTab = isVenueType || isCatererType;
  const normalizedVendorTypeName = (vendorTypeName || "").trim().toLowerCase();

  const contentRef = React.useRef(null);

  // ---------- Save bar (issue 20) ----------
  // The active tab registers its save through useStorefrontSave. What it would save
  // is the shared listing (formData, photo/video/360 drafts), compared with a snapshot
  // taken when the tab opened or last saved. Changes made before the vendor touches
  // anything (data loading, tabs tidying values on mount) move the snapshot instead
  // of counting as edits.
  const [tabSave, setTabSave] = useState(null);
  const [, setSaveTick] = useState(0);
  const saveCtx = useMemo(
    () => ({
      register: (ref) => {
        setTabSave(ref);
        return () => setTabSave((cur) => (cur === ref ? null : cur));
      },
      changed: () => setSaveTick((t) => t + 1),
    }),
    [],
  );
  const [saving, setSaving] = useState(false);
  const [contentKey, setContentKey] = useState(0);
  const editedRef = useRef(false);
  const editable = useMemo(
    () => ({ formData, photoDrafts, videoDrafts, view360Images, view360Videos, view360Url }),
    [formData, photoDrafts, videoDrafts, view360Images, view360Videos, view360Url],
  );
  const editableKey = useMemo(() => snapshotKey(editable), [editable]);
  const baselineRef = useRef({ key: editableKey, data: editable });
  const latestRef = useRef({ key: editableKey, data: editable });
  latestRef.current = { key: editableKey, data: editable };
  useEffect(() => {
    if (!editedRef.current) baselineRef.current = { key: editableKey, data: editable };
  }, [editableKey, editable]);

  const tabReg = tabSave?.current;
  const dirty = Boolean((editedRef.current && editableKey !== baselineRef.current.key) || tabReg?.dirty);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  /** Start counting changes from what is on screen now. */
  const rebaseline = useCallback(() => {
    editedRef.current = false;
    baselineRef.current = latestRef.current;
  }, []);

  /** Any input, pick or button press inside the tab (not the bar) counts as editing. */
  const markEdited = useCallback((e) => {
    if (e.target?.closest?.(".vd-savebar")) return;
    editedRef.current = true;
  }, []);
  const markClickEdited = useCallback(
    (e) => {
      if (e.target?.closest?.("button, input, select, textarea, label, [role='button'], [contenteditable]")) markEdited(e);
    },
    [markEdited],
  );

  /** Put back what was last saved and re-open the tab so its own state re-reads it. */
  const discardChanges = useCallback(() => {
    const saved = baselineRef.current.data;
    if (saved) {
      setFormData(saved.formData);
      setPhotoDrafts(saved.photoDrafts);
      setVideoDrafts(saved.videoDrafts);
      setView360Images(saved.view360Images);
      setView360Videos(saved.view360Videos);
      setView360Url(saved.view360Url);
    }
    editedRef.current = false;
    setContentKey((k) => k + 1);
  }, []);

  const confirmDiscard = useCallback(async () => {
    if (!dirtyRef.current) return true;
    const result = await Swal.fire({
      icon: "warning",
      title: "Discard unsaved changes?",
      text: "You have changes on this tab that aren't saved yet.",
      showCancelButton: true,
      confirmButtonText: "Discard changes",
      cancelButtonText: "Keep editing",
      confirmButtonColor: "#c2185b",
      reverseButtons: true,
    });
    return result.isConfirmed;
  }, []);

  const runSave = useCallback(async () => {
    const reg = tabSave?.current;
    if (!reg?.save || barSavingRef.current) return;
    setSaving(true);
    barSavingRef.current = true;
    saveOutcomeRef.current = null;
    let ok = false;
    try {
      const result = await reg.save();
      // A tab saving through its own API says how it went; the rest go through
      // handleSave, which records it. Nothing recorded = the tab stopped at its checks.
      ok = typeof result === "boolean" ? result : saveOutcomeRef.current === true;
    } catch (err) {
      console.error("Save failed:", err);
    } finally {
      barSavingRef.current = false;
      setSaving(false);
    }
    if (ok) {
      // The reload after saving lands after this; until the vendor edits again it
      // moves the snapshot rather than counting as a change.
      rebaseline();
      if (!reg.ownToast) addToast?.("Your changes are saved.", "success");
      return;
    }
    if (saveOutcomeRef.current === false) return; // handleSave already said why
    // Validation stopped the save: show the first problem.
    requestAnimationFrame(() => {
      const el = firstFieldError(contentRef.current);
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      const field = el.matches("input, select, textarea")
        ? el
        : el.parentElement?.querySelector("input, select, textarea");
      field?.focus({ preventScroll: true });
    });
  }, [tabSave, rebaseline, addToast]);

  // Closing or reloading the page with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  // So does following a link to another dashboard page (sidebar, header, banners).
  useEffect(() => {
    const onClick = (e) => {
      if (!dirtyRef.current || e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target?.closest?.("a[href]");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href") || "";
      if (!href || href.startsWith("#") || href.startsWith("javascript:")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      e.preventDefault();
      e.stopPropagation();
      confirmDiscard().then((leave) => {
        if (!leave) return;
        discardChanges();
        navigate(`${url.pathname}${url.search}${url.hash}`);
      });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [confirmDiscard, discardChanges, navigate]);

  // Helper to set active tab and persist selection
  const handleSetActive = useCallback(
    async (id) => {
      // The listing is one record: unsaved edits left on one tab would otherwise go
      // out with the next tab's save. Leaving asks, and discards on yes.
      if (id !== active && dirtyRef.current) {
        if (!(await confirmDiscard())) return;
        discardChanges();
      }
      editedRef.current = false;
      setActive(id);
      try {
        localStorage.setItem(storageKey, id);
      } catch (_) { }
      // Always scroll to top when any left section is clicked
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: "smooth",
      });
    },
    [storageKey, active, confirmDiscard, discardChanges]
  );

  const menuItems = [
    {
      id: "business",
      label: "Business details",
      icon: <MdOutlineAccountBalance size={20} />,
    },
    {
      id: "vendor-basic",
      label: "Basic Information",
      icon: <IoIosInformationCircleOutline size={20} />,
    },
    { id: "faq", label: "FAQ", icon: <CiCircleQuestion size={20} /> },
    {
      id: "vendor-contact",
      label: "Contact Details",
      icon: <PiPhoneCall size={20} />,
    },
    {
      id: "vendor-location",
      label: "Location & Service Areas",
      icon: <CiLocationOn size={20} />,
    },
    { id: "photos", label: "Photos", icon: <IoCameraOutline size={20} /> },
    ...(isVenueType
      ? [
        {
          id: "vendor-360-view",
          label: (
            <div className="d-flex align-items-center">
              <span>360° View</span>
              <span className="ms-2">
                <NewTag />
              </span>
            </div>
          ),
          icon: <TbView360Number size={20} />,
        },
      ]
      : []),
    { id: "videos", label: "Videos", icon: <IoVideocamOutline size={20} /> },

    {
      id: "preferred-vendors",
      label: "Preferred Vendors",
      icon: <IoCheckmarkCircleOutline size={20} />,
    },
    {
      id: "social",
      label: "Social Network",
      icon: <PiShareNetworkDuotone size={20} />,
    },

    {
      id: "vendor-facilities",
      label: "Facilities & Features",
      icon: <IoCheckmarkCircleOutline size={20} />,
    },
    ...(showMenusTab
      ? [
        {
          id: "vendor-menus",
          label: "Menus",
          icon: <PiForkKnife size={20} />,
        },
      ]
      : []),

    { id: "promotions", label: "Promotions", icon: <CiBullhorn size={20} /> },
    {
      id: "vendor-policies",
      label: "Policies & Terms",
      icon: <HiOutlineDocument size={20} />,
    },
    {
      id: "vendor-availability",
      label: "Availability & Slots",
      icon: <MdOutlineEventAvailable size={20} />,
    },

    // {
    //   id: "social",
    //   label: "Social Media",
    //   icon: <FaShareAlt size={20} />,
    // },

    // {
    //   id: "vendor-marketing",
    //   label: "Marketing & CTA",
    //   icon: <GoGift size={20} />,
    // },
    {
      id: "vendor-pricing",
      label: "Pricing & Packages",
      icon: <MdCurrencyRupee size={20} />,
    },
  ];

  // Issue 18: required tabs first, each with its status from the shared
  // completion config (✓ done, amber dot = needs attention). Everything under
  // "Optional" can be left empty, which the heading says outright, so a section
  // with no mark there reads as "optional", not "forgotten".
  const tabStatus = tabStatuses(storefrontUnknown ? [] : storefrontItems || []);
  const requiredTabIds = [...new Set(STOREFRONT_SECTIONS.filter((s) => s.required).map((s) => s.tab))];
  const requiredTabs = requiredTabIds.map((id) => menuItems.find((m) => m.id === id)).filter(Boolean);
  const optionalTabs = menuItems.filter((m) => !requiredTabIds.includes(m.id));
  const tabGroups = [
    { label: "Required", items: requiredTabs },
    { label: "Optional", items: optionalTabs },
  ];

  // Scroll to top on mount
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, []);

  // Restore stored active tab once menu items are known/updated
  useEffect(() => {
    try {
      let stored = localStorage.getItem(storageKey);
      // A link may name the section to open (e.g. the Google Profile tab's "Address" fix link:
      // ?section=vendor-location). It wins over the remembered one, and becomes the remembered one.
      const linked = new URLSearchParams(window.location.search).get("section");
      if (linked && menuItems.some((m) => m.id === linked)) {
        stored = linked;
        localStorage.setItem(storageKey, stored);
      }
      const legacyMasterTabs = new Set([
        "venue-master",
        "caterer-master",
        "photographer-master",
      ]);
      if (stored && legacyMasterTabs.has(stored)) {
        stored = "vendor-facilities";
        localStorage.setItem(storageKey, stored);
      }
      const ids = new Set(menuItems.map((m) => m.id));
      if (stored && ids.has(stored)) {
        if (active !== stored) setActive(stored);
      } else if (!ids.has(active)) {
        setActive("business");
      }
    } catch (_) {
      if (active !== "business") setActive("business");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey, normalizedVendorTypeName]);

  // A link may also name a field (?field=visibility). Once its section is showing,
  // scroll to that input and focus it. Tabs load their data first, so retry briefly.
  const focusedFieldRef = useRef(null);
  useEffect(() => {
    const field = new URLSearchParams(window.location.search).get("field");
    if (!field || focusedFieldRef.current === field) return undefined;
    let tries = 0;
    const timer = setInterval(() => {
      const el =
        document.getElementById(field) ||
        document.querySelector(`[name="${CSS.escape(field)}"]`);
      if (el) {
        focusedFieldRef.current = field;
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus({ preventScroll: true });
      }
      if (el || ++tries >= 20) clearInterval(timer);
    }, 250);
    return () => clearInterval(timer);
  }, [active]);

  // Photos already saved on the listing, to pick from for a package's decoration.
  const savedGalleryPhotos = useMemo(
    () =>
      [...new Set((photoDrafts || []).map((p) => p?.preview || p?.url || ""))].filter((url) =>
        /^https?:/.test(url)
      ),
    [photoDrafts]
  );

  const renderContent = () => {
    switch (active) {
      case "business":
        return (
          <BusinessDetails
            formData={formData}
            setFormData={setFormData}
            onShowSuccess={showSuccessModal}
            onSaveSuccess={fetchServiceData}
          />
        );
      case "faq":
        return (
          <Faq
            formData={formData}
            setFormData={setFormData}
            onSave={handleSave}
            onShowSuccess={showSuccessModal}
          />
        );
      case "vendor-basic":
        return (
          <VendorBasicInfo
            formData={formData}
            setFormData={setFormData}
            onSave={handleSave}
            onSaveSuccess={fetchServiceData}
            onShowSuccess={showSuccessModal}
            servesFood={isVenueType || isCatererType}
          />
        );
      case "vendor-contact":
        return (
          <VendorContact
            formData={formData}
            setFormData={setFormData}
            onSave={handleSave}
            onShowSuccess={showSuccessModal}
          />
        );
      case "vendor-location":
        return (
          <VendorLocation
            formData={formData}
            setFormData={setFormData}
            onSave={handleSave}
            onShowSuccess={showSuccessModal}
            vendorTypeName={vendorTypeName}
          />
        );
      case "photos":
        return (
          <PhotoGallery
            images={photoDrafts}
            onImagesChange={setPhotoDrafts}
            onShowSuccess={showSuccessModal}
            // onSave={(media) => {
            //   const drafts = (media || []).map((m) => {
            //     if (m instanceof File) {
            //       return {
            //         file: m,
            //         preview: URL.createObjectURL(m),
            //       };
            //     }
            //     if (typeof m === "string") {
            //       let preview = m;
            //       if (preview.startsWith("/uploads/"))
            //         preview = IMAGE_BASE_URL + preview;
            //       return { preview, file: null };
            //     }
            //     return {
            //       preview: m.preview || m.url || "",
            //       file: m.file || null,
            //     };
            //   });
            //   setPhotoDrafts(drafts.filter((d) => d.preview));
            // }}
            onSave={handleSave}
          />
        );
      case "videos":
        return (
          <VideoGallery
            videos={videoDrafts}
            onVideosChange={setVideoDrafts}
            onShowSuccess={showSuccessModal}
            onSave={handleSave}
          />
        );
      case "vendor-360-view":
        return (
          <View360
            images={view360Images}
            setImages={setView360Images}
            videos={view360Videos}
            setVideos={setView360Videos}
            url={view360Url}
            setUrl={setView360Url}
            onSave={handleSave}
            onShowSuccess={showSuccessModal}
          />
        );
      case "promotions":
        return (
          <PromoForm
            formData={formData}
            setFormData={setFormData}
            onSave={handleSave}
            onShowSuccess={showSuccessModal}
          />
        );
      case "vendor-pricing":
        return (
          <VendorPricing
            formData={formData}
            setFormData={setFormData}
            onSave={handleSave}
            onShowSuccess={showSuccessModal}
            onSubmit={handleSubmit}
            vendorTypeName={vendorTypeName}
            isVenue={isVenueType}
            isCaterer={isCatererType}
            galleryPhotos={savedGalleryPhotos}
          />
        );
      case "vendor-facilities": {
        return (
          <VendorFacilities
            formData={formData}
            setFormData={setFormData}
            onSave={handleSave}
            onShowSuccess={showSuccessModal}
            vendorTypeName={vendorTypeName}
            isVenue={isVenueType}
            isCaterer={isCatererType}
          />
        );
      }
      case "vendor-policies":
        return (
          <VendorPolicies
            formData={formData}
            setFormData={setFormData}
            onSave={handleSave}
            onShowSuccess={showSuccessModal}
          />
        );
      case "social":
        return (
          <SocialDetails
            formData={formData}
            setFormData={setFormData}
            onSave={handleSave}
            onShowSuccess={showSuccessModal}
          />
        );
      case "preferred-vendors":
        return (
          <PreferredVendors
            formData={formData}
            setFormData={setFormData}
            onSave={handleSave}
            onShowSuccess={showSuccessModal}
          />
        );
      case "vendor-availability":
        return (
          <VendorAvailability
            formData={formData}
            setFormData={setFormData}
            onSave={handleSave}
            onShowSuccess={showSuccessModal}
          />
        );
      case "vendor-menus":
        return (
          <VendorMenus
            formData={formData}
            setFormData={setFormData}
            onSave={handleSave}
            onShowSuccess={showSuccessModal}
          />
        );
      // case "social":
      //   return (
      //     <SocialDetails
      //       formData={formData}
      //       setFormData={setFormData}
      //       onSave={handleSave}
      //       onShowSuccess={showSuccessModal}
      //     />
      //   );
      // case "vendor-marketing":
      //   return (
      //     <VendorMarketing
      //       formData={formData}
      //       setFormData={setFormData}
      //       onSave={handleSave}
      //       onShowSuccess={showSuccessModal}
      //       onSubmit={handleSubmit}
      //     />
      //   );
      default:
        return (
          <div className="p-3 border rounded bg-white">
            <p>Content for {active}</p>
          </div>
        );
    }
  };

  return (
    <div className="container py-3 store-front-navbar">
      <div className="row g-4">
        <div
          className="storefront-menu-col"
          style={{ alignSelf: "flex-start", position: "sticky", top: "70px", zIndex: 10 }}
        >
          <div className="storefront-sidebar-card" style={{ position: "relative", top: "unset", maxHeight: "calc(100vh - 90px)" }}>
            <Nav className="flex-column custom-sidebar" aria-label="Storefront sections">
              {tabGroups.map((group) => (
                <React.Fragment key={group.label}>
                  <div className="sf-tab-group-label">{group.label}</div>
              {group.items.map((item) => {
                // Locked tabs still open — the vendor can look around, they just
                // cannot edit. The glyph sets that expectation before they click.
                const locked = !isTabEditable(item.id);
                const status = tabStatus[item.id];
                return (
                  <Nav.Link
                    key={item.id}
                    onClick={() => handleSetActive(item.id)}
                    className={`sidebar-nav-item ${
                      active === item.id ? "active" : ""
                    }`}
                    title={locked ? "View only" : undefined}
                    aria-current={active === item.id ? "page" : undefined}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                    {status === "done" && (
                      <span className="sf-tab-mark sf-tab-mark--done" title="Complete">
                        <FiCheck aria-hidden="true" />
                        <span className="visually-hidden">(complete)</span>
                      </span>
                    )}
                    {status === "todo" && (
                      <span className="sf-tab-mark sf-tab-mark--todo" title="Needs attention">
                        <span className="visually-hidden">(needs attention)</span>
                      </span>
                    )}
                    {locked && (
                      <FiLock
                        size={13}
                        className={`${status ? "ms-2" : "ms-auto"} flex-shrink-0`}
                        style={{ opacity: 0.55 }}
                        aria-label="View only"
                      />
                    )}
                  </Nav.Link>
                );
              })}
                </React.Fragment>
              ))}
            </Nav>
          </div>
        </div>

        <div
          className="storefront-content-area"
          ref={contentRef}
          onInputCapture={markEdited}
          onChangeCapture={markEdited}
          onDropCapture={markEdited}
          onClickCapture={markClickEdited}
        >
          <ListingVisibilityBanner />
          <StorefrontSaveProvider value={saveCtx}>
            <LockedTabOverlay
              access={access}
              tabId={active}
              showBanner={active !== "business"}
            >
              <React.Fragment key={`${active}:${contentKey}`}>{renderContent()}</React.Fragment>
            </LockedTabOverlay>
          </StorefrontSaveProvider>
          {tabReg && isTabEditable(active) && (
            <SaveBar
              dirty={dirty}
              canSave={tabReg.canSave ?? dirty}
              saving={saving}
              saveLabel={tabReg.label || "Save changes"}
              onSave={runSave}
              onDiscard={discardChanges}
            />
          )}
        </div>
      </div>

    </div>
  );
};

export default Storefront;
