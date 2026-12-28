import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const siteName = "Sky Vision Infra & Developers";
const origin = "https://skyvisioninfra.com";

const pages: Record<string, { title: string; description: string }> = {
  "/": {
    title: "Land Sales & Property Development in Uttar Pradesh",
    description:
      "Explore land sales, property development and transparent real estate services from Sky Vision Infra & Developers in Uttar Pradesh, India.",
  },
  "/about": {
    title: "About Us | Sky Vision Infra & Developers",
    description:
      "Learn about Sky Vision Infra & Developers, our approach to land development, clear documentation and transparent real estate participation.",
  },
  "/services": {
    title: "Land, Property & Real Estate Services",
    description:
      "See Sky Vision Infra services for land sales, property development, plot sales and associate programs.",
  },
  "/properties": {
    title: "Properties & Land Opportunities",
    description:
      "Explore land and property opportunities from Sky Vision Infra & Developers. Contact our team for current availability and details.",
  },
  "/projects": {
    title: "Real Estate Projects | Sky Vision Infra",
    description:
      "Discover real estate and land development projects from Sky Vision Infra & Developers in Uttar Pradesh.",
  },
  "/how-it-works": {
    title: "How It Works | Sky Vision Infra",
    description:
      "Understand the Sky Vision Infra property and associate process, including registration, participation and transparent records.",
  },
  "/membership": {
    title: "Associate Membership | Sky Vision Infra",
    description:
      "Learn about Sky Vision Infra associate membership, participation requirements and program terms.",
  },
  "/sponsor": {
    title: "Sponsor & Referral Program | Sky Vision Infra",
    description:
      "Learn how the Sky Vision Infra sponsor and referral program works and how associate referrals are documented.",
  },
  "/commission": {
    title: "Commission Plan & Terms | Sky Vision Infra",
    description:
      "Review Sky Vision Infra commission plan details, eligibility and terms. Commissions are subject to qualifying activity and are not guaranteed income.",
  },
  "/faq": {
    title: "Frequently Asked Questions | Sky Vision Infra",
    description:
      "Answers to common questions about Sky Vision Infra land, property services, membership and associate program.",
  },
  "/contact": {
    title: "Contact Sky Vision Infra | Padrauna, Kushinagar",
    description:
      "Contact Sky Vision Infra & Developers in Padrauna, Kushinagar, Uttar Pradesh for questions about land, plots and membership.",
  },
  "/privacy-policy": {
    title: "Privacy Policy | Sky Vision Infra",
    description: "Read the Sky Vision Infra & Developers privacy policy.",
  },
  "/terms": {
    title: "Terms & Conditions | Sky Vision Infra",
    description: "Read the terms and conditions for the Sky Vision Infra & Developers website and services.",
  },
  "/disclaimer": {
    title: "Disclaimer | Sky Vision Infra",
    description: "Read important disclosures and disclaimers from Sky Vision Infra & Developers.",
  },
};

function setMeta(selector: string, attribute: "name" | "property", key: string, value: string) {
  let element = document.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.content = value;
}

export default function Seo() {
  const { pathname } = useLocation();

  useEffect(() => {
    const page = pages[pathname];
    const robots = page ? "index, follow, max-image-preview:large" : "noindex, nofollow";
    setMeta('meta[name="robots"]', "name", "robots", robots);

    if (!page) {
      document.title = `${siteName} | Account`;
      document.querySelector('link[rel="canonical"]')?.remove();
      document.getElementById("page-structured-data")?.remove();
      return;
    }

    const title = pathname === "/" ? `${siteName} | ${page.title}` : `${page.title} | ${siteName}`;
    const canonicalUrl = `${origin}${pathname === "/" ? "/" : pathname}`;
    document.title = title;
    setMeta('meta[name="description"]', "name", "description", page.description);
    setMeta('meta[property="og:title"]', "property", "og:title", title);
    setMeta('meta[property="og:description"]', "property", "og:description", page.description);
    setMeta('meta[property="og:url"]', "property", "og:url", canonicalUrl);

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    let structuredData = document.getElementById("page-structured-data") as HTMLScriptElement | null;
    if (!structuredData) {
      structuredData = document.createElement("script");
      structuredData.id = "page-structured-data";
      structuredData.type = "application/ld+json";
      document.head.appendChild(structuredData);
    }
    structuredData.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Sky Vision Infra and Developers Pvt Ltd",
      alternateName: siteName,
      url: origin,
      logo: `${origin}/logo-horizontal-solid.png`,
      email: "support@skyvisioninfra.com",
      telephone: ["+919838156555", "+917408787288"],
      address: {
        "@type": "PostalAddress",
        streetAddress: "PD Mall, Padrauna",
        addressLocality: "Kushinagar",
        addressRegion: "Uttar Pradesh",
        addressCountry: "IN",
      },
    });
  }, [pathname]);

  return null;
}
