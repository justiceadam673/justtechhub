import type { Package, Settings } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  company_name: "Justtechhub",
  email: "",
  phone: "",
  whatsapp: "",
  currency: "NGN",
  bank_details: "",
  agreement_terms: "",
};

/** Starter packages. They carry a visible "Placeholder" label until the owner enters the real ones. */
export const PLACEHOLDER_PACKAGES: Package[] = [
  {
    id: 1,
    name: "Launch",
    tagline: "A website that explains what you do and brings people to you.",
    price_minor: null,
    price_from: true,
    features: "Designed for your business\nWorks on every phone and computer\nEnquiry form\nSet up on your own domain",
    delivery: "",
    published: true,
    is_placeholder: true,
    sort: 1,
  },
  {
    id: 2,
    name: "Operate",
    tagline: "A web app that runs the part of your business that eats your day.",
    price_minor: null,
    price_from: true,
    features: "Everything in Launch\nCustomer and staff accounts\nOnline payments\nA dashboard for you",
    delivery: "",
    published: true,
    is_placeholder: true,
    sort: 2,
  },
  {
    id: 3,
    name: "Invent",
    tagline: "A new product, designed and built from the problem up.",
    price_minor: null,
    price_from: true,
    features: "Problem research with your users\nProduct design\nWeb and mobile software\nLaunch support",
    delivery: "",
    published: true,
    is_placeholder: true,
    sort: 3,
  },
];
