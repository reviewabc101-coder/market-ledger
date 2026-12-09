/* =========================================================
   SITE SETTINGS — edit this file to change the words on the site.
   You never need to touch index.html or the assets folder.
   ========================================================= */
window.SITE = {
  name: "The Market Ledger",
  tagline: "Indian and global markets, every trading day",

  // Shown at the top of the home page. One string per paragraph.
  intro: [
    "A plain-spoken record of what moved Indian and global markets, and why it mattered. Every weekday evening, a short note on the session: the indices, the flows, the currency, the global cues and what to watch next.",
    "On Saturday, a wrap of the five sessions in one place. On Sunday, a longer read on the week that was: the pattern behind the prices, and how the next week is shaping up."
  ],

  author: {
    name: "Author name",
    role: "Markets writer",
    photo: "",            // e.g. "assets/author.jpg" — leave empty to show initials
    bio: [
      "Write three or four lines about yourself here: your years in markets, the work you have done, and why you write this ledger.",
      "A second paragraph can say how you read markets, what you watch most closely, and what a reader should expect from you."
    ],
    links: [
      { label: "LinkedIn", url: "" },
      { label: "X / Twitter", url: "" }
    ]
  },

  // Feedback link and review notifications go here.
  feedbackEmail: "feedback@yourdomain.in",

  reviews: {
    // Free key from https://web3forms.com — reviews then arrive in your inbox for approval.
    // Leave empty and the form opens the reader's email app instead.
    web3formsKey: ""
  },

  sources: [
    { name: "NSE India", url: "https://www.nseindia.com", what: "Nifty indices, F&O data, provisional FII/DII cash flows, India VIX" },
    { name: "BSE India", url: "https://www.bseindia.com", what: "Sensex and BSE indices, corporate announcements" },
    { name: "Reserve Bank of India", url: "https://www.rbi.org.in", what: "Policy rates, liquidity, forex reserves, government bond auctions" },
    { name: "FBIL", url: "https://www.fbil.org.in", what: "USD/INR reference rate and benchmark rates" },
    { name: "NSDL FPI Monitor", url: "https://www.fpi.nsdl.co.in", what: "Foreign portfolio investment flows (final figures)" },
    { name: "AMFI", url: "https://www.amfiindia.com", what: "Mutual fund flows and industry data" },
    { name: "MoSPI", url: "https://www.mospi.gov.in", what: "CPI inflation, IIP, GDP releases" },
    { name: "US Federal Reserve", url: "https://www.federalreserve.gov", what: "US policy decisions and statements" },
    { name: "US Treasury", url: "https://home.treasury.gov", what: "US Treasury yields" },
    { name: "Company filings and exchange disclosures", url: "", what: "Results and corporate actions, as filed" }
  ],

  // Edit to match your actual registration status before going live.
  disclaimer: "This website is for information and education only. Nothing here is investment advice or a recommendation to buy, sell or hold any security. Markets carry risk; please consult a SEBI-registered adviser before investing. Figures are taken from the sources listed and may be revised by them."
};
