import { describe, expect, it } from "vitest";
import { STOREFRONT_SECTIONS, evaluateStorefront, plainTextLength, storefrontLink, tabStatuses } from "./storefrontChecklist";

const businessOnly = {
  businessName: "Asha Decor",
  email: "asha@example.com",
  phone: "9876543210",
  city: "Nashik",
  state: "Maharashtra",
  zip: "422005",
  firstName: "Asha",
  lastName: "Patil",
};

const fullService = {
  vendor_subcategory_id: 12,
  media: ["/uploads/a.jpg"],
  faqs: { q1: "Yes" },
  attributes: {
    about_us: "<p>We decorate weddings.</p>",
    contact: { phone: "9876543210" },
    address: "12 College Road",
    city: "Nashik",
    location: { state: "Maharashtra", pincode: "422005" },
    starting_price: "50000",
    cancellation_policy: "50% refund up to 30 days before.",
    video: ["/uploads/v.mp4"],
  },
};

describe("evaluateStorefront", () => {
  it("weights add up to 100", () => {
    expect(STOREFRONT_SECTIONS.reduce((s, x) => s + x.weight, 0)).toBe(100);
  });

  it("is non-zero for a vendor with only Business details filled (the reported 0% bug)", () => {
    const { percent, items } = evaluateStorefront({ vendor: businessOnly, service: null });
    expect(percent).toBe(15);
    expect(items.find((i) => i.id === "business-details").done).toBe(true);
  });

  it("is 0 for an empty account", () => {
    expect(evaluateStorefront({ vendor: {}, service: null }).percent).toBe(0);
    expect(evaluateStorefront().percent).toBe(0);
  });

  it("is 100 when every section is saved", () => {
    const r = evaluateStorefront({ vendor: businessOnly, service: fullService });
    expect(r.percent).toBe(100);
    expect(r.requiredLeft).toBe(0);
  });

  it("counts FAQ answers saved in their own table", () => {
    const faq = (faqAnswers) =>
      evaluateStorefront({ vendor: businessOnly, service: { ...fullService, faqs: null }, faqAnswers }).items.find((i) => i.id === "faq").done;
    expect(faq([])).toBe(false);
    expect(faq([{ faq_question_id: 101, answer: "" }])).toBe(false);
    expect(faq([{ faq_question_id: 101, answer: "Yes" }])).toBe(true);
  });

  it("asks for the map pin to be moved when it is outside the listing's state", () => {
    const location = (pin) =>
      evaluateStorefront({
        vendor: businessOnly,
        service: { ...fullService, attributes: { ...fullService.attributes, ...pin } },
      }).items.find((i) => i.id === "location");
    // The reported case: a Pune venue pinned near the Andhra-Odisha border.
    const wrong = location({ latitude: 17.8414, longitude: 84.3828 });
    expect(wrong.done).toBe(false);
    expect(wrong.todo).toMatch(/outside Maharashtra/);
    expect(location({ latitude: 18.49, longitude: 73.82 }).done).toBe(true);
    expect(location({ latitude: "", longitude: "" }).done).toBe(true);
    expect(location({}).done).toBe(true);
  });

  it("goes up as soon as the saved data changes", () => {
    const before = evaluateStorefront({ vendor: businessOnly, service: { attributes: {} } }).percent;
    const after = evaluateStorefront({
      vendor: businessOnly,
      service: { attributes: { about_us: "We decorate weddings." } },
    }).percent;
    expect(after).toBeGreaterThan(before);
  });

  it("ignores an About us that is only empty HTML", () => {
    const r = evaluateStorefront({ vendor: businessOnly, service: { attributes: { about_us: "<p>&nbsp;</p>" } } });
    expect(r.items.find((i) => i.id === "about").done).toBe(false);
  });

  it("reads photos saved in the legacy { gallery } shape", () => {
    const r = evaluateStorefront({ service: { media: { gallery: ["/uploads/a.jpg"] } } });
    expect(r.items.find((i) => i.id === "photos").done).toBe(true);
  });

  it("does not count a street address that only repeats the city and state", () => {
    const service = {
      attributes: { address: "NASHIK, MAHARASHTRA", city: "Nashik", location: { state: "Maharashtra" } },
    };
    expect(evaluateStorefront({ service }).items.find((i) => i.id === "location").done).toBe(false);
  });

  it("needs a street address for Location, not only city and state", () => {
    const service = { attributes: { city: "Nashik", location: { state: "Maharashtra" } } };
    expect(evaluateStorefront({ service }).items.find((i) => i.id === "location").done).toBe(false);
  });
});

describe("tabStatuses", () => {
  it("marks done, needs-attention and optional tabs", () => {
    const { items } = evaluateStorefront({ vendor: businessOnly, service: null });
    const status = tabStatuses(items);
    expect(status.business).toBe("done");
    expect(status.photos).toBe("todo");
    expect(status["vendor-policies"]).toBe(null);
  });
});

describe("storefrontLink", () => {
  it("opens the section and the field", () => {
    const location = STOREFRONT_SECTIONS.find((s) => s.id === "location");
    expect(storefrontLink(location)).toBe("/vendor-dashboard/vendor-store-front?section=vendor-location&field=address");
  });
});

describe("plainTextLength", () => {
  it("counts what couples read, not the HTML", () => {
    expect(plainTextLength("<p>Hello&nbsp;<b>world</b></p>")).toBe(11);
    expect(plainTextLength("<p><br></p>")).toBe(0);
    expect(plainTextLength(null)).toBe(0);
  });
});
