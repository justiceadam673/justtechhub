/** Newspapers that publish their headlines for others to read, and the country or region each writes about. */
export const FEEDS = {
  vanguard: { name: "Vanguard", about: "NG", url: "https://www.vanguardngr.com/feed/" },
  "premium-times": { name: "Premium Times", about: "NG", url: "https://www.premiumtimesng.com/feed" },
  "daily-trust": { name: "Daily Trust", about: "NG", url: "https://dailytrust.com/feed/" },
  businessday: { name: "BusinessDay", about: "NG", url: "https://businessday.ng/feed/" },
  myjoyonline: { name: "MyJoyOnline", about: "GH", url: "https://www.myjoyonline.com/feed/" },
  groundup: { name: "GroundUp", about: "ZA", url: "https://groundup.org.za/sitenews/rss/" },
  "conversation-africa": { name: "The Conversation Africa", about: "africa", url: "https://theconversation.com/africa/articles.atom" },
  "un-africa": { name: "UN News, Africa", about: "africa", url: "https://news.un.org/feed/subscribe/en/news/region/africa/feed/rss.xml" },
  "conversation-uk": { name: "The Conversation UK", about: "GB", url: "https://theconversation.com/uk/articles.atom" },
  "un-news": { name: "UN News", about: "world", url: "https://news.un.org/feed/subscribe/en/news/all/rss.xml" },
  "global-voices": { name: "Global Voices", about: "world", url: "https://globalvoices.org/feed/" },
  conversation: { name: "The Conversation", about: "world", url: "https://theconversation.com/global/articles.atom" },
} as const satisfies Record<string, { name: string; about: string; url: string }>;

export type FeedId = keyof typeof FEEDS;
export const FEED_IDS = Object.keys(FEEDS) as FeedId[];
