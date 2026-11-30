import type { NavigationEntry } from "@/types/sections";

/**
 * Global header navigation (isuzuute.com.au `.iua-nav`). Copy is VERBATIM from the reference.
 * Specs: docs/research/components/home/site-header*.spec.md
 */
const SITE = "https://www.isuzuute.com.au";

export const navigation: NavigationEntry = {
  id: "navigation",
  type: "navigation",
  logo: { url: "/images/isuzu-logo-nav.png", alt: "", width: 320, height: 60, mimeType: "image/png" },
  logoLink: { label: "Isuzu UTE home", href: "/" },
  utilityLink: { label: "Find a Dealer", href: "/find-a-dealer" },
  menuLabel: "Menu",
  backLabel: "BACK",
  items: [
    {
      id: "nav-item-d-max",
      type: "navItem",
      label: "D-MAX",
      href: `${SITE}/d-max/overview`,
      panelLayout: "vehicle",
      groups: [
        {
          id: "nav-group-d-max",
          type: "navGroup",
          heading: "D-MAX",
          links: [
            { label: "Overview", href: `${SITE}/d-max/overview` },
            { label: "Range", href: `${SITE}/d-max/range` },
            { label: "Accessories", href: `${SITE}/d-max/accessories` },
            { label: "Customise", href: `${SITE}/d-max/customise` },
          ],
        },
      ],
      panelImage: {
        url: "/images/d-max-4x4-x-terrain-crew-cab-sunstone-orange-metallic.png",
        alt: "D-MAX 4x4 X-Terrain Crew Cab Ute Sunstone Orange Metallic",
        width: 597,
        height: 358,
        mimeType: "image/png",
      },
      panelImageSize: "large",
      panelLinks: [
        { id: "nav-tool-d-max-enquire", type: "toolLink", label: "Enquire Now", href: "/enquire", icon: "enquire" },
        { id: "nav-tool-d-max-quote", type: "toolLink", label: "Get Quote", href: "/build-and-quote#/D-MAX", icon: "quote" },
        {
          id: "nav-tool-d-max-compare",
          type: "toolLink",
          label: "Compare Models",
          href: "/d-max/compare-models",
          icon: "compareModels",
        },
        {
          id: "nav-tool-d-max-brochure",
          type: "toolLink",
          label: "Brochure",
          href: "/request-a-brochure?carType=DMAX",
          icon: "brochure",
        },
      ],
    },
    {
      id: "nav-item-mu-x",
      type: "navItem",
      label: "MU-X",
      href: `${SITE}/mu-x/overview`,
      panelLayout: "vehicle",
      groups: [
        {
          id: "nav-group-mu-x",
          type: "navGroup",
          heading: "MU-X",
          links: [
            { label: "Overview", href: `${SITE}/mu-x/overview` },
            { label: "Range", href: `${SITE}/mu-x/range` },
            { label: "Accessories", href: `${SITE}/mu-x/accessories` },
            { label: "Customise", href: `${SITE}/mu-x/customise` },
          ],
        },
      ],
      panelImage: {
        url: "/images/mu-x-x-terrain-slate-grey-metallic.png",
        alt: "",
        width: 597,
        height: 358,
        mimeType: "image/png",
      },
      panelImageSize: "regular",
      panelLinks: [
        { id: "nav-tool-mu-x-enquire", type: "toolLink", label: "Enquire Now", href: "/enquire", icon: "enquire" },
        { id: "nav-tool-mu-x-quote", type: "toolLink", label: "Get Quote", href: "/build-and-quote#MU-X", icon: "quote" },
        {
          id: "nav-tool-mu-x-compare",
          type: "toolLink",
          label: "Compare Models",
          href: "/mu-x/compare-models",
          icon: "compareModels",
        },
        {
          id: "nav-tool-mu-x-brochure",
          type: "toolLink",
          label: "Brochure",
          href: "/request-a-brochure?carType=MUX",
          icon: "brochure",
        },
      ],
    },
    {
      id: "nav-item-offers",
      type: "navItem",
      label: "Offers",
      href: `${SITE}/offers/current-offers`,
    },
    {
      id: "nav-item-service-plus",
      type: "navItem",
      label: "Service Plus",
      href: `${SITE}/service-plus/overview`,
      panelLayout: "list",
      groups: [
        {
          id: "nav-group-service-plus",
          type: "navGroup",
          heading: "Service Plus",
          icon: "service",
          links: [
            { label: "Overview", href: `${SITE}/service-plus/overview` },
            { label: "Servicing", href: `${SITE}/service-plus/servicing` },
            { label: "Warranty", href: `${SITE}/service-plus/warranty` },
            { label: "Roadside Assistance", href: `${SITE}/service-plus/roadside-assistance` },
            { label: "Genuine Parts & Service", href: `${SITE}/service-plus/genuine-parts-and-service` },
            { label: "Driving Report", href: `${SITE}/service-plus/driving-report` },
          ],
        },
      ],
    },
    {
      id: "nav-item-i-venture-club",
      type: "navItem",
      label: "I-Venture Club",
      href: `${SITE}/events`,
      panelLayout: "list",
      groups: [
        {
          id: "nav-group-i-venture-club",
          type: "navGroup",
          heading: "Exclusive Owner Events",
          icon: "club",
          links: [
            { label: "I-Venture Club", href: `${SITE}/events/i-venture-club` },
            { label: "Upcoming Events", href: `${SITE}/events/upcoming-events` },
            { label: "Gallery", href: `${SITE}/events/ivc-gallery` },
            { label: "I-Venture Club FAQs", href: `${SITE}/events/i-venture-club-faqs` },
            { label: "4x4 & Towing Tips", href: `${SITE}/events/4x4-tips` },
          ],
        },
      ],
    },
    {
      id: "nav-item-owners",
      type: "navItem",
      label: "Owners",
      href: `${SITE}/owners/get-the-most-out-of-your-isuzu`,
      panelLayout: "list",
      groups: [
        {
          id: "nav-group-owners",
          type: "navGroup",
          heading: "Owner Info",
          icon: "owners",
          links: [
            { label: "Get the Most Out of Your Isuzu", href: `${SITE}/owners/get-the-most-out-of-your-isuzu` },
            { label: "D-MAX Payload Calculator", href: `${SITE}/owners/payload-calculator` },
            { label: "Update Your Details", href: `${SITE}/owners/update-your-details` },
            { label: "Owner Enquiries", href: `${SITE}/owners/owner-enquiries` },
            { label: "Owner's Manuals", href: `${SITE}/owners/owners-manuals` },
            { label: "Customer Service Charter", href: `${SITE}/owners/customer-service-charter` },
            { label: "FAQ", href: `${SITE}/owners/faq` },
          ],
        },
      ],
    },
    {
      id: "nav-item-discover",
      type: "navItem",
      label: "Discover",
      href: `${SITE}/discover/experience-isuzu`,
      panelLayout: "threeColumn",
      groups: [
        {
          id: "nav-group-discover-experience",
          type: "navGroup",
          heading: "Experience",
          icon: "offroad",
          links: [
            { label: "Experience Isuzu", href: `${SITE}/discover/experience-isuzu` },
            { label: "My Isuzu Story", href: `${SITE}/discover/my-isuzu-story` },
            { label: "Featured Stories", href: `${SITE}/discover/featured-stories` },
            { label: "Partners", href: `${SITE}/discover/partners` },
          ],
        },
        {
          id: "nav-group-discover-news",
          type: "navGroup",
          heading: "News",
          icon: "news",
          links: [
            { label: "Latest News", href: `${SITE}/discover/news` },
            { label: "Awards", href: `${SITE}/discover/awards` },
          ],
        },
        {
          id: "nav-group-discover-about",
          type: "navGroup",
          heading: "About Us",
          icon: "about",
          links: [
            { label: "About Isuzu UTE", href: `${SITE}/discover/about-isuzu-ute` },
            { label: "History Timeline", href: `${SITE}/discover/history-timeline` },
            { label: "Careers", href: `${SITE}/discover/isuzu-ute-careers` },
            { label: "Contact Us", href: `${SITE}/discover/contact-us` },
          ],
        },
      ],
    },
    {
      id: "nav-item-fleet",
      type: "navItem",
      label: "Fleet",
      href: `${SITE}/fleet`,
    },
    {
      id: "nav-item-buying-tools",
      type: "navItem",
      label: "Buying Tools",
      href: `${SITE}/build-and-quote`,
      highlight: true,
      panelLayout: "buyingTools",
      panelLinks: [
        { id: "nav-tool-brochure", type: "toolLink", label: "Brochure", href: "/request-a-brochure", icon: "brochure" },
        { id: "nav-tool-build-quote", type: "toolLink", label: "Build & Quote", href: "/build-and-quote", icon: "buildQuote" },
        { id: "nav-tool-test-drive", type: "toolLink", label: "Test Drive", href: "/request-a-test-drive", icon: "testDrive" },
        { id: "nav-tool-find-dealer", type: "toolLink", label: "Find A Dealer", href: "/find-a-dealer", icon: "findDealer" },
        { id: "nav-tool-finance", type: "toolLink", label: "Finance", href: "/finance", icon: "finance" },
        { id: "nav-tool-insurance", type: "toolLink", label: "Insurance", href: "/insurance", icon: "insurance" },
      ],
    },
  ],
};
