import type { TowCtasEntry } from "@/types/sections";

/** Links go to the real isuzuute.com.au pages. Icons are the site's buying-tools icons. */
export const towCtas: TowCtasEntry = {
  id: "tow-ctas",
  type: "sectionTowCtas",
  heading: "Ready to hitch up?",
  intro:
    "Spec your D-MAX with a genuine tow bar kit and Electronic Brake Controller, or talk through your rig with your local Isuzu UTE Dealer.",
  items: [
    {
      link: { label: "Build & Quote", href: "https://www.isuzuute.com.au/build-and-quote", external: true },
      icon: { url: "/images/buying-tools-icons_build-quote.svg", alt: "", width: 75, height: 75 },
      description: "Choose your grade, cab and towing accessories and get a drive-away price.",
      theme: "dark",
    },
    {
      link: { label: "Find a Dealer", href: "https://www.isuzuute.com.au/find-a-dealer", external: true },
      icon: { url: "/images/buying-tools-icons_find-a-dealer.svg", alt: "", width: 75, height: 75 },
      description: "Check your numbers with the towing experts at your nearest Isuzu UTE Dealer.",
      theme: "red",
    },
  ],
};
