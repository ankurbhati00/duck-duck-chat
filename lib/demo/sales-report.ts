/**
 * The demo's sample report: a fictional quick-commerce company's sales and
 * revenue for the Indian financial year 2024-25 (April 2024 to March 2025).
 *
 * This file is the single source for both the PDF that guests can open
 * (scripts/make-sales-report.mts draws it into public/samples/) and the
 * text the app indexes for answers. Every total, share and growth rate is
 * computed here from the base figures, so the numbers always agree.
 *
 * No imports, and only type syntax Node can strip, so the script can run it directly.
 */

export const COMPANY = "QuickHaat"
export const REPORT_TITLE = `${COMPANY} Sales and Revenue Report FY 2024-25`
export const REPORT_SUBTITLE = "Sales and Revenue Report FY 2024-25"
export const REPORT_PERIOD = "Financial year April 2024 to March 2025. Amounts in Indian rupees (INR); 1 crore = 10 million."
export const REPORT_FILE_NAME = "quickhaat-fy2024-25-sales-revenue-report.pdf"
export const REPORT_URL = `/samples/${REPORT_FILE_NAME}`
export const FICTION_NOTE = "QuickHaat is a fictional company. All figures are made up for the duck-duck-chat demo."

// --- Base figures -------------------------------------------------------------

type Category = {
  name: string
  /** GMV (gross merchandise value) per quarter of FY25, INR crore. */
  gmv: [number, number, number, number]
  gmv2024: number
  /** Share of GMV QuickHaat keeps as commission, percent. */
  takeRate: number
}

const CATEGORIES: Category[] = [
  { name: "Snacks and beverages", gmv: [510, 590, 640, 690], gmv2024: 1_610, takeRate: 21.5 },
  { name: "Staples and packaged food", gmv: [450, 480, 520, 560], gmv2024: 1_540, takeRate: 12.5 },
  { name: "Fruits and vegetables", gmv: [420, 465, 520, 575], gmv2024: 1_420, takeRate: 18.5 },
  { name: "Dairy and breakfast", gmv: [380, 410, 450, 490], gmv2024: 1_290, takeRate: 14.0 },
  { name: "Personal care and household", gmv: [300, 340, 380, 420], gmv2024: 980, takeRate: 24.0 },
  { name: "Electronics and gifting", gmv: [90, 120, 190, 230], gmv2024: 260, takeRate: 9.5 },
]

type City = {
  name: string
  /** Orders in FY25 and FY24, millions. */
  orders: number
  orders2024: number
  /** Dark stores open at the end of FY25. */
  darkStores: number
  /** Average minutes from order to doorstep. */
  deliveryMinutes: number
  /** Order values relative to the company average. */
  basketIndex: number
}

const CITIES: City[] = [
  { name: "Delhi NCR", orders: 47.8, orders2024: 36.0, darkStores: 136, deliveryMinutes: 10.9, basketIndex: 1.02 },
  { name: "Mumbai", orders: 42.5, orders2024: 33.1, darkStores: 118, deliveryMinutes: 9.8, basketIndex: 1.08 },
  { name: "Bengaluru", orders: 38.6, orders2024: 29.4, darkStores: 104, deliveryMinutes: 10.2, basketIndex: 1.05 },
  { name: "Hyderabad", orders: 16.9, orders2024: 10.8, darkStores: 46, deliveryMinutes: 10.5, basketIndex: 0.96 },
  { name: "Pune", orders: 14.2, orders2024: 9.1, darkStores: 38, deliveryMinutes: 9.4, basketIndex: 0.94 },
  { name: "Other cities", orders: 19.3, orders2024: 13.6, darkStores: 70, deliveryMinutes: 12.1, basketIndex: 0.86 },
]

/** Per quarter of FY25 (Q1 is April to June 2024). */
const QUARTERLY = {
  /** Orders, millions. Must add up to the cities' orders. */
  orders: [38.2, 42.6, 47.1, 51.4],
  /** Advertising income from brands, INR crore. */
  adRevenue: [38, 46, 58, 66],
  /** Delivery, handling and platform fees paid by customers, INR crore. */
  feeRevenue: [52, 58, 66, 72],
  /** Average monthly transacting users, millions. */
  monthlyUsers: [5.1, 5.8, 6.6, 7.4],
  /** Average delivery time, minutes. */
  deliveryMinutes: [11.8, 11.2, 10.6, 10.1],
  /** Contribution margin per order, INR. */
  contributionPerOrder: [-6, 2, 9, 14],
  /** EBITDA, INR crore. */
  ebitda: [-185, -150, -112, -78],
  /** Marketing spend, INR crore. */
  marketing: [140, 150, 165, 170],
  /** Share of customers who ordered again within 30 days, percent. */
  repeatRate: [61, 63, 65, 67],
}

const ORDERS_2024 = 132.0
const DARK_STORES_2024 = 340
const APP_RATING = 4.6
const QUARTERS = ["Q1 (Apr-Jun 2024)", "Q2 (Jul-Sep 2024)", "Q3 (Oct-Dec 2024)", "Q4 (Jan-Mar 2025)"]
const SHORT_QUARTERS = ["Q1", "Q2", "Q3", "Q4"]
const MONTHS = ["April 2024", "May 2024", "June 2024", "July 2024", "August 2024", "September 2024", "October 2024", "November 2024", "December 2024", "January 2025", "February 2025", "March 2025"]
/** Share of each quarter's orders placed in its first, second and third month. */
const MONTH_SPLIT = [0.32, 0.33, 0.35]

const OUTLOOK = {
  gmv: 15_000,
  darkStores: 800,
  breakEven: "Q3 FY 2025-26",
  cities: "Ahmedabad, Chennai and Kolkata",
}

// --- Derived figures ----------------------------------------------------------

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
const growth = (now: number, before: number) => ((now - before) / before) * 100

const categories = CATEGORIES.map((c) => {
  const gmv = sum(c.gmv)
  return { ...c, total: gmv, commission: (gmv * c.takeRate) / 100, growth: growth(gmv, c.gmv2024) }
})
const totalGmv = sum(categories.map((c) => c.total))
const totalGmv2024 = sum(CATEGORIES.map((c) => c.gmv2024))
const totalCommission = sum(categories.map((c) => c.commission))
const totalAds = sum(QUARTERLY.adRevenue)
const totalFees = sum(QUARTERLY.feeRevenue)
const netRevenue = totalCommission + totalAds + totalFees
const totalOrders = sum(QUARTERLY.orders)
/** Average order value, INR: GMV in crore times 10 million, divided by orders in millions times a million. */
const aov = (gmvCrore: number, ordersMillion: number) => (gmvCrore * 1e7) / (ordersMillion * 1e6)
const averageOrderValue = aov(totalGmv, totalOrders)
const averageOrderValue2024 = aov(totalGmv2024, ORDERS_2024)
const totalEbitda = sum(QUARTERLY.ebitda)
const totalDarkStores = sum(CITIES.map((c) => c.darkStores))

const quarters = SHORT_QUARTERS.map((label, q) => {
  const gmv = sum(CATEGORIES.map((c) => c.gmv[q]))
  const commission = sum(CATEGORIES.map((c) => (c.gmv[q] * c.takeRate) / 100))
  const revenue = commission + QUARTERLY.adRevenue[q] + QUARTERLY.feeRevenue[q]
  return {
    label,
    long: QUARTERS[q],
    gmv,
    orders: QUARTERLY.orders[q],
    aov: aov(gmv, QUARTERLY.orders[q]),
    commission,
    ads: QUARTERLY.adRevenue[q],
    fees: QUARTERLY.feeRevenue[q],
    revenue,
    users: QUARTERLY.monthlyUsers[q],
    delivery: QUARTERLY.deliveryMinutes[q],
    contribution: QUARTERLY.contributionPerOrder[q],
    ebitda: QUARTERLY.ebitda[q],
    marketing: QUARTERLY.marketing[q],
    repeat: QUARTERLY.repeatRate[q],
  }
})

const months = quarters.flatMap((quarter, q) => {
  const first = Math.round(quarter.orders * MONTH_SPLIT[0] * 10) / 10
  const second = Math.round(quarter.orders * MONTH_SPLIT[1] * 10) / 10
  const third = Math.round((quarter.orders - first - second) * 10) / 10
  return [first, second, third].map((orders, i) => ({ name: MONTHS[q * 3 + i], orders }))
})

const cityWeights = CITIES.map((c) => c.orders * c.basketIndex)
const cities = CITIES.map((c, i) => ({
  ...c,
  share: (c.orders / totalOrders) * 100,
  growth: growth(c.orders, c.orders2024),
  gmv: (totalGmv * cityWeights[i]) / sum(cityWeights),
}))

const byGmv = [...categories].sort((a, b) => b.total - a.total)
const topCategory = byGmv[0]
const fastestCategory = [...categories].sort((a, b) => b.growth - a.growth)[0]
const highestTake = [...categories].sort((a, b) => b.takeRate - a.takeRate)[0]
const topCity = [...cities].sort((a, b) => b.orders - a.orders)[0]
const fastestCity = [...cities].sort((a, b) => b.growth - a.growth)[0]
const mostStores = [...cities].sort((a, b) => b.darkStores - a.darkStores)[0]
const fastestDelivery = [...cities].sort((a, b) => a.deliveryMinutes - b.deliveryMinutes)[0]
const bestMonth = [...months].sort((a, b) => b.orders - a.orders)[0]

const close = (a: number, b: number) => Math.abs(a - b) < 0.05
if (!close(sum(CITIES.map((c) => c.orders)), totalOrders) || !close(sum(CITIES.map((c) => c.orders2024)), ORDERS_2024)) {
  throw new Error("City orders must add up to the quarterly totals.")
}

// --- Formatting ---------------------------------------------------------------

/** Indian digit grouping, e.g. 10,220 or 1,24,500. */
const num = (n: number, digits = 0) => n.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits })
const crore = (n: number, digits = 0) => `INR ${num(n, digits)} crore`
const signedCrore = (n: number) => (n < 0 ? `-INR ${num(-n)} crore` : crore(n))
const rupees = (n: number) => (n < 0 ? `-INR ${num(-n)}` : `INR ${num(n)}`)
const million = (n: number) => `${num(n, 1)} million`
const pct = (n: number) => `${n.toFixed(1)}%`
const signedPct = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`
const minutes = (n: number) => `${n.toFixed(1)} min`

// --- The report, page by page -------------------------------------------------

export type Align = "left" | "right"

export type Block =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  /** A small note under a table, such as its units. Shown in the PDF only. */
  | { type: "note"; text: string }
  /** A table, and the same rows as sentences for the search index (a table row on its own loses its column names). */
  | { type: "table"; columns: string[]; align: Align[]; rows: string[][]; sentences: string[] }
  /** A horizontal bar chart. Drawn in the PDF only; the numbers are in a table on the same page. */
  | { type: "bars"; bars: { label: string; value: number; display: string }[] }

export type ReportPage = { title: string; blocks: Block[] }

export const REPORT_PAGES: ReportPage[] = [
  {
    title: "Executive summary",
    blocks: [
      {
        type: "paragraph",
        text: `${COMPANY} delivers groceries and daily essentials in about ten minutes from dark stores in Indian cities. In FY 2024-25 it handled ${million(totalOrders)} orders, up ${pct(growth(totalOrders, ORDERS_2024))} from ${million(ORDERS_2024)}, and its gross merchandise value (GMV) grew ${pct(growth(totalGmv, totalGmv2024))} to ${crore(totalGmv)}.`,
      },
      {
        type: "paragraph",
        text: `Net revenue was ${crore(netRevenue, 1)}: ${crore(totalCommission, 1)} of commission on sales, ${crore(totalAds)} of advertising from brands and ${crore(totalFees)} of delivery and platform fees. The average order value was ${rupees(averageOrderValue)}, up from ${rupees(averageOrderValue2024)}. EBITDA was ${signedCrore(totalEbitda)} for the year, and the loss narrowed every quarter, from ${signedCrore(quarters[0].ebitda)} in Q1 to ${signedCrore(quarters[3].ebitda)} in Q4.`,
      },
      {
        type: "paragraph",
        text: `${topCategory.name} was the largest category with ${crore(topCategory.total)} of GMV, and ${fastestCategory.name.toLowerCase()} grew fastest, up ${pct(fastestCategory.growth)}. ${topCity.name} placed the most orders (${million(topCity.orders)}), ${fastestCity.name} grew fastest (${signedPct(fastestCity.growth)}), and the network grew from ${DARK_STORES_2024} to ${totalDarkStores} dark stores. Average delivery time fell from ${minutes(quarters[0].delivery)} in Q1 to ${minutes(quarters[3].delivery)} in Q4.`,
      },
      { type: "heading", text: "Key figures" },
      {
        type: "table",
        columns: ["Metric", "FY 2024-25", "FY 2023-24", "Change"],
        align: ["left", "right", "right", "right"],
        rows: [
          ["Orders", million(totalOrders), million(ORDERS_2024), signedPct(growth(totalOrders, ORDERS_2024))],
          ["GMV", crore(totalGmv), crore(totalGmv2024), signedPct(growth(totalGmv, totalGmv2024))],
          ["Net revenue", crore(netRevenue, 1), "", ""],
          ["Average order value", rupees(averageOrderValue), rupees(averageOrderValue2024), signedPct(growth(averageOrderValue, averageOrderValue2024))],
          ["EBITDA", signedCrore(totalEbitda), "", ""],
          ["Dark stores (year end)", num(totalDarkStores), num(DARK_STORES_2024), signedPct(growth(totalDarkStores, DARK_STORES_2024))],
          ["Monthly transacting users (Q4)", million(quarters[3].users), "", ""],
        ],
        sentences: [
          `Key figures for FY 2024-25: ${million(totalOrders)} orders (${million(ORDERS_2024)} in FY 2023-24, ${signedPct(growth(totalOrders, ORDERS_2024))}); GMV ${crore(totalGmv)} (${crore(totalGmv2024)} in FY 2023-24, ${signedPct(growth(totalGmv, totalGmv2024))}); net revenue ${crore(netRevenue, 1)}; average order value ${rupees(averageOrderValue)} (${rupees(averageOrderValue2024)} in FY 2023-24); EBITDA ${signedCrore(totalEbitda)}; ${totalDarkStores} dark stores at year end (${DARK_STORES_2024} a year earlier); ${million(quarters[3].users)} monthly transacting users in Q4.`,
        ],
      },
    ],
  },
  {
    title: "Sales by category",
    blocks: [
      {
        type: "paragraph",
        text: `Every category grew. ${topCategory.name} brought in the most GMV and ${fastestCategory.name.toLowerCase()} grew fastest as more customers ordered gadgets and gifts during the festive season. ${highestTake.name} earns the highest commission rate, ${pct(highestTake.takeRate)} of GMV.`,
      },
      { type: "heading", text: "GMV, growth and take rate by category" },
      {
        type: "table",
        columns: ["Category", "GMV FY25", "GMV FY24", "Change", "Share", "Take rate", "Commission"],
        align: ["left", "right", "right", "right", "right", "right", "right"],
        rows: [
          ...byGmv.map((c) => [c.name, num(c.total), num(c.gmv2024), signedPct(c.growth), pct((c.total / totalGmv) * 100), pct(c.takeRate), num(c.commission, 1)]),
          ["Total", num(totalGmv), num(totalGmv2024), signedPct(growth(totalGmv, totalGmv2024)), "100.0%", pct((totalCommission / totalGmv) * 100), num(totalCommission, 1)],
        ],
        sentences: [
          ...byGmv.map(
            (c, i) =>
              `${c.name} (number ${i + 1} by GMV): GMV ${crore(c.total)} in FY 2024-25, grew ${pct(c.growth)} from ${crore(c.gmv2024)} in FY 2023-24; ${pct((c.total / totalGmv) * 100)} of all GMV; take rate (commission kept by QuickHaat) ${pct(c.takeRate)}; commission revenue ${crore(c.commission, 1)}.`
          ),
          `All categories together: GMV ${crore(totalGmv)} in FY 2024-25 and ${crore(totalGmv2024)} in FY 2023-24, commission revenue ${crore(totalCommission, 1)}.`,
        ],
      },
      { type: "note", text: "GMV and commission in INR crore." },
      { type: "heading", text: "GMV by category, FY 2024-25 (INR crore)" },
      { type: "bars", bars: byGmv.map((c) => ({ label: c.name, value: c.total, display: num(c.total) })) },
    ],
  },
  {
    title: "Quarterly and monthly performance",
    blocks: [
      {
        type: "paragraph",
        text: `Orders grew every quarter, from ${million(quarters[0].orders)} in Q1 to ${million(quarters[3].orders)} in Q4, and quarterly GMV rose from ${crore(quarters[0].gmv)} to ${crore(quarters[3].gmv)}. Monthly transacting users grew from ${million(quarters[0].users)} to ${million(quarters[3].users)}. ${bestMonth.name} was the busiest month with ${million(bestMonth.orders)} orders.`,
      },
      { type: "heading", text: "Results by quarter" },
      {
        type: "table",
        columns: ["Quarter", "Orders (M)", "GMV (cr)", "Avg. order", "Net revenue (cr)", "Users (M)", "Delivery"],
        align: ["left", "right", "right", "right", "right", "right", "right"],
        rows: quarters.map((q) => [q.long, num(q.orders, 1), num(q.gmv), rupees(q.aov), num(q.revenue, 1), num(q.users, 1), minutes(q.delivery)]),
        sentences: quarters.map(
          (q) =>
            `${q.long}: ${million(q.orders)} orders, GMV ${crore(q.gmv)}, average order value ${rupees(q.aov)}, net revenue ${crore(q.revenue, 1)}, ${million(q.users)} monthly transacting users, average delivery time ${minutes(q.delivery)}.`
        ),
      },
      { type: "heading", text: "GMV by category and quarter (INR crore)" },
      {
        type: "table",
        columns: ["Category", "Q1", "Q2", "Q3", "Q4"],
        align: ["left", "right", "right", "right", "right"],
        rows: byGmv.map((c) => [c.name, ...c.gmv.map((v) => num(v))]),
        sentences: byGmv.map((c) => `${c.name} GMV by quarter in FY 2024-25: Q1 ${crore(c.gmv[0])}, Q2 ${crore(c.gmv[1])}, Q3 ${crore(c.gmv[2])}, Q4 ${crore(c.gmv[3])}.`),
      },
      { type: "heading", text: "Orders by month (millions)" },
      {
        type: "table",
        columns: ["Month", "Orders", "Month", "Orders"],
        align: ["left", "right", "left", "right"],
        rows: months.slice(0, 6).map((m, i) => [m.name, num(m.orders, 1), months[i + 6].name, num(months[i + 6].orders, 1)]),
        sentences: months.map((m) => `Orders placed in ${m.name}: ${million(m.orders)}.`),
      },
    ],
  },
  {
    title: "Sales by city",
    blocks: [
      {
        type: "paragraph",
        text: `${topCity.name} is the largest market with ${pct(topCity.share)} of orders${mostStores === topCity ? ` and the most dark stores (${mostStores.darkStores})` : `, and ${mostStores.name} has the most dark stores (${mostStores.darkStores})`}. ${fastestCity.name} grew fastest at ${signedPct(fastestCity.growth)}. ${fastestDelivery.name} has the quickest deliveries, ${minutes(fastestDelivery.deliveryMinutes)} on average. GMV per city reflects basket sizes, which are largest in Mumbai.`,
      },
      { type: "heading", text: "Orders, GMV and dark stores by city" },
      {
        type: "table",
        columns: ["City", "Orders FY25", "Orders FY24", "Change", "Share", "GMV (cr)", "Dark stores", "Delivery"],
        align: ["left", "right", "right", "right", "right", "right", "right", "right"],
        rows: [
          ...cities.map((c) => [c.name, num(c.orders, 1), num(c.orders2024, 1), signedPct(c.growth), pct(c.share), num(c.gmv), num(c.darkStores), minutes(c.deliveryMinutes)]),
          ["Total", num(totalOrders, 1), num(ORDERS_2024, 1), signedPct(growth(totalOrders, ORDERS_2024)), "100.0%", num(totalGmv), num(totalDarkStores), ""],
        ],
        sentences: cities.map(
          (c) =>
            `${c.name}: ${million(c.orders)} orders in FY 2024-25, grew ${pct(c.growth)} from ${million(c.orders2024)} in FY 2023-24; ${pct(c.share)} of all orders; GMV ${crore(c.gmv)}; ${c.darkStores} dark stores; average delivery time ${minutes(c.deliveryMinutes)}.`
        ),
      },
      { type: "note", text: "Orders in millions; GMV in INR crore." },
      { type: "heading", text: "Orders by city, FY 2024-25 (millions)" },
      { type: "bars", bars: cities.map((c) => ({ label: c.name, value: c.orders, display: num(c.orders, 1) })) },
    ],
  },
  {
    title: "Revenue and profitability",
    blocks: [
      {
        type: "paragraph",
        text: `Net revenue grew from ${crore(quarters[0].revenue, 1)} in Q1 to ${crore(quarters[3].revenue, 1)} in Q4. Advertising grew fastest of the three revenue streams, from ${crore(quarters[0].ads)} to ${crore(quarters[3].ads)} a quarter. Contribution margin per order turned positive in Q2 and reached ${rupees(quarters[3].contribution)} in Q4, and marketing spend totalled ${crore(sum(QUARTERLY.marketing))} for the year.`,
      },
      { type: "heading", text: "Revenue, EBITDA and marketing by quarter" },
      {
        type: "table",
        columns: ["Quarter", "Commission", "Advertising", "Fees", "Net revenue", "EBITDA", "Marketing"],
        align: ["left", "right", "right", "right", "right", "right", "right"],
        rows: [
          ...quarters.map((q) => [q.long, num(q.commission, 1), num(q.ads), num(q.fees), num(q.revenue, 1), num(q.ebitda), num(q.marketing)]),
          ["Total", num(totalCommission, 1), num(totalAds), num(totalFees), num(netRevenue, 1), num(totalEbitda), num(sum(QUARTERLY.marketing))],
        ],
        sentences: [
          ...quarters.map(
            (q) =>
              `${q.long} revenue: commission ${crore(q.commission, 1)}, advertising ${crore(q.ads)}, delivery and platform fees ${crore(q.fees)}, net revenue ${crore(q.revenue, 1)}, EBITDA ${signedCrore(q.ebitda)}, marketing spend ${crore(q.marketing)}.`
          ),
          `FY 2024-25 totals: commission ${crore(totalCommission, 1)}, advertising ${crore(totalAds)}, fees ${crore(totalFees)}, net revenue ${crore(netRevenue, 1)}, EBITDA ${signedCrore(totalEbitda)}, marketing spend ${crore(sum(QUARTERLY.marketing))}.`,
        ],
      },
      { type: "note", text: "Amounts in INR crore." },
      { type: "heading", text: "Unit economics" },
      {
        type: "table",
        columns: ["Quarter", "Avg. order value", "Contribution per order", "Delivery time"],
        align: ["left", "right", "right", "right"],
        rows: quarters.map((q) => [q.long, rupees(q.aov), rupees(q.contribution), minutes(q.delivery)]),
        sentences: quarters.map(
          (q) => `${q.long} unit economics: average order value ${rupees(q.aov)}, contribution margin per order ${rupees(q.contribution)}, average delivery time ${minutes(q.delivery)}.`
        ),
      },
    ],
  },
  {
    title: "Customers and outlook",
    blocks: [
      { type: "heading", text: "Customers" },
      {
        type: "table",
        columns: ["Quarter", "Monthly users (M)", "Repeat within 30 days"],
        align: ["left", "right", "right"],
        rows: quarters.map((q) => [q.long, num(q.users, 1), `${q.repeat}%`]),
        sentences: quarters.map((q) => `${q.long} customers: ${million(q.users)} monthly transacting users, ${q.repeat}% of customers ordered again within 30 days.`),
      },
      {
        type: "paragraph",
        text: `Customers rate the app ${APP_RATING} out of 5. The share who order again within 30 days rose from ${quarters[0].repeat}% in Q1 to ${quarters[3].repeat}% in Q4, which makes a typical customer worth more each quarter.`,
      },
      { type: "heading", text: "FY 2025-26 outlook" },
      {
        type: "paragraph",
        text: `${COMPANY} targets ${crore(OUTLOOK.gmv)} of GMV in FY 2025-26, ${pct(growth(OUTLOOK.gmv, totalGmv))} more than this year, from ${OUTLOOK.darkStores} dark stores. It plans to open in ${OUTLOOK.cities}, and expects EBITDA to break even in ${OUTLOOK.breakEven}.`,
      },
    ],
  },
]

/**
 * The passages to index, each labelled with its page and section: the
 * prose of a page together, and each table on its own, so a question about
 * a table finds all of its rows at once instead of half of them.
 */
export function reportPassages() {
  const passages: { page: number; content: string }[] = []
  REPORT_PAGES.forEach((page, index) => {
    const label = `${REPORT_TITLE}, page ${index + 1}: ${page.title}`
    const prose: string[] = []
    let heading = ""
    for (const block of page.blocks) {
      if (block.type === "heading") heading = block.text
      if (block.type === "paragraph") prose.push(heading ? `${heading}. ${block.text}` : block.text)
      if (block.type === "table") {
        passages.push({ page: index + 1, content: `${label}${heading ? `, ${heading}` : ""}\n${block.sentences.join("\n")}` })
      }
    }
    if (prose.length) passages.unshift({ page: index + 1, content: `${label}\n${prose.join("\n\n")}` })
  })
  return passages.sort((a, b) => a.page - b.page)
}

/** One page as plain text, for the preview: headings, paragraphs, and tables written out as sentences. */
export function reportPageText(page: ReportPage) {
  const parts = [`${REPORT_TITLE}: ${page.title}`]
  for (const block of page.blocks) {
    if (block.type === "heading" || block.type === "paragraph") parts.push(block.text)
    if (block.type === "table") parts.push(block.sentences.join("\n"))
  }
  return parts.join("\n\n")
}
