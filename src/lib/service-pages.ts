/** What each service's own page says, in the words people type when they look for it. Prices come from the price list, never from here. */
export interface ServicePage {
  /** For the search result and the browser tab. */
  title: string;
  description: string;
  heading: string;
  lede: string;
  /** Plain text in the same form as a guide. */
  body: string;
  /** Packages and prices to show, as codes from the price list. */
  prices: string[];
  questions: [question: string, answer: string][];
}

export const SERVICE_PAGES: Record<string, ServicePage> = {
  websites: {
    title: "Website design and development in Nigeria",
    description: "Business websites designed and built in Nigeria, with prices in naira. See what each package includes, what it costs and how long it takes.",
    heading: "Website design and development in Nigeria",
    lede: "A website that says what you do, shows your work and brings the enquiry to you.",
    body: `## Who it is for
People look you up before they call. If they find nothing, or a page that doesn’t say what you sell, where you are and how to reach you, they call someone else. A website fixes that.

It suits a business that is opening, one that lives only on Instagram or WhatsApp, and one whose old site can’t be changed without calling somebody.

## How we build it
We start with what your customers ask before they buy, and each page answers one of those questions. We design for a small phone first, because that is where most people will open it. Then we test it on slow data.

The Landing Page and Business packages include basic setup for Google, so that it can read and list your pages. You can add it to the others.

## What we need from you
Your prices, your photos and a few sentences about each thing you sell. If you don’t have them, we can write the words and take the pictures at a fixed price.`,
    prices: ["P1", "P2", "P3", "P4"],
    questions: [
      ["How long does a website take?", "A landing page takes 1 to 2 weeks and a business website 3 to 5. The time starts when your first payment and everything we need from you have arrived."],
      ["Can I change the website myself?", "Yes, on the Starter and Business packages. You sign in, change the words or pictures and save. We can also train your staff."],
      ["Do I pay for the web address and hosting?", "Yes, and you pay those companies directly. Both are in your name from the start. The pricing page shows what they usually cost."],
      ["Will my website be on Google?", "With basic setup, Google can read and list it. Nobody can promise a position, because Google decides that. Useful pages and other sites linking to yours are what move it up."],
    ],
  },
  "online-shops": {
    title: "E-commerce website development in Nigeria",
    description: "Online stores built for Nigerian businesses, with a basket, checkout and card or transfer payment. See the price in naira and what is included.",
    heading: "Online stores that take the order for you",
    lede: "E-commerce website development for businesses in Nigeria that are tired of selling by chat.",
    body: `## Who it is for
You post a product, forty people ask “how much?”, and you answer each one by hand. Some pay, some disappear, and one order gets forgotten. A store shows the price, takes the money and writes the order down.

## How we build it
Every product gets its own page, with its price, its pictures and what is left in stock. That page can be shared on WhatsApp and found on Google.

The customer adds to a basket and pays through a company such as Paystack or Flutterwave. You see the order in a list, and move it from paid to packed to delivered.

You add products, change prices and mark things sold out yourself. You don’t need us for that.

## Decide these before you start
- How you deliver, and what it costs in each area
- What happens when a customer wants to return something
- Who packs the orders, and who answers when one is late`,
    prices: ["P5", "F21", "F20", "F22", "I1"],
    questions: [
      ["How do customers pay?", "By card, bank transfer or whatever else the payment company you choose supports. The money goes to your own account with that company, and it never passes through us."],
      ["How many products can I sell?", "The store package includes up to 50 products added for you. You can add more yourself, or pay us to add them in groups of 50."],
      ["Can I keep selling on Instagram and WhatsApp?", "Yes. Share the link to a product there. The questions stay in the chat and the order goes into the list."],
      ["How long does an online store take?", "5 to 8 weeks, starting when your first payment and your product details have arrived."],
    ],
  },
  "web-apps": {
    title: "Web app development company in Nigeria",
    description: "Custom web apps for businesses and founders in Nigeria: bookings, marketplaces, portals and accounts. They open from a link on any phone.",
    heading: "Web app development for people who come back",
    lede: "Bookings, marketplaces, portals and accounts, built in Nigeria and opened from a link.",
    body: `## Who it is for
A website is read. An app is used. If customers need to sign in, book, pay, send messages or check on something, you need an app.

It also suits a founder with an idea to test. Build the one part people would miss if it were gone, put it in front of them, then decide what comes next.

## Why a web app
A web app opens from a link, on Android, on iPhone and on a computer. Nobody has to find it in an app store or free up space for it, and every person has the newest version the moment you publish it.

A store app is the better choice when you need something only it can do well, such as heavy use without internet. If that is your case, we will tell you.

## How we build it
We begin with a paid discovery workshop, where we write down who uses the app, what each person does in it and what can go wrong. You leave with a plan and a final price. Then we design the screens, you try them, and we build.`,
    prices: ["P6", "F1", "F3", "F9", "I8"],
    questions: [
      ["How much does it cost to build an app in Nigeria?", "Ours start at the price on this page. The final price depends on how many kinds of people use the app and what each one does, so we set it after the discovery workshop and before you commit to the build."],
      ["How long does it take?", "10 weeks or more. A small first version is quicker than everything at once, and it teaches you more."],
      ["Who owns the code?", "You do, once the last payment has arrived. Tools and licences made by others stay with the companies that made them."],
      ["Do you build with AI?", "We can add AI where it does a real job, such as answering customers from your own information or reading documents. It is priced separately, on the pricing page."],
    ],
  },
  "business-systems": {
    title: "Business software development in Nigeria",
    description: "Custom software for sales, stock, records and staff, built around how a Nigerian business really works. See starting prices in naira.",
    heading: "Business software built around how you work",
    lede: "Sales, stock, records and staff in one system, made by software developers in Nigeria.",
    body: `## Who it is for
You close for the day and can’t say what was sold, what is left or who still owes. The answers are in three notebooks, two phones and somebody’s memory. A system puts them on one screen.

It is for shops with more than one branch, schools, property and service companies, and anyone whose spreadsheet has become frightening.

## How we build it
We watch the work first. The person at the counter knows where it goes wrong, and if the system slows them down they will stop using it.

Then we build the smallest part that ends the most expensive problem, such as recording each sale. Reports come after that, because a report is only as good as what was typed in.

Each person signs in and sees only their part. A cashier records sales, a manager sees the branch and you see everything.

## Buy or build?
If a ready-made product already does what you need, buy it. It will cost less. Build when you are paying for several tools that don’t speak to each other, or when your way of working is the reason customers choose you.`,
    prices: ["P6", "F19", "F18", "F10", "I5"],
    questions: [
      ["Can you move our old records in?", "Usually, if they are in Excel or can be exported. We look at a sample first and tell you what it would take."],
      ["Does it work on a phone?", "Yes. It opens in the browser on phones and computers, so you don’t need special machines."],
      ["Can we start small?", "Yes, and we recommend it. Start with one branch or one job, use it for a month, then add the next part."],
      ["Who looks after it?", "Faults are fixed free for 30 days after launch. After that you can choose a monthly care plan or look after it yourself."],
    ],
  },
  automation: {
    title: "Business automation and AI tools in Nigeria",
    description: "Small tools that end repeated work: letters, invoices, reports and customer replies. Automation and AI for businesses in Nigeria.",
    heading: "Automation and AI for the work you repeat",
    lede: "If someone does the same thing by hand every week, a small tool can probably do it.",
    body: `## Who it is for
Copying names from Excel into letters. Typing the same invoice with a different customer. Joining five branch reports every Monday. Answering “where are you located?” for the thirtieth time today.

None of it is hard. It only takes hours, and tired people make mistakes in it.

## How we build it
We ask you to do the task once while we watch. Often a plain set of rules is enough, and it is cheaper and easier to trust than AI. We use AI when the work needs reading or writing, such as answering a customer or pulling figures from a document.

You keep using the files you know. The tool takes your Excel sheet or your Word template, and gives the result back in the same form.

## Is it worth it?
Count the hours the task takes in a month and what those hours cost you. If the tool would not pay for itself within a year, leave it alone.`,
    prices: ["A1", "A2", "A5", "A6"],
    questions: [
      ["Do I need AI?", "Often you don’t. If the task follows the same steps every time, ordinary software does it more cheaply and never guesses."],
      ["Will an AI chatbot give customers wrong answers?", "It can. We limit it to your own information and have it hand over to a person when it isn’t sure. You should still read what it says in the first weeks."],
      ["What will it cost to run?", "AI tools charge for use, and you pay them directly. The pricing page shows the usual range for a month."],
      ["Can I see an example?", "Yes. Our Letter Generator fills one Word template with every name on an Excel list. It is in the portfolio, and you can open it now."],
    ],
  },
};
