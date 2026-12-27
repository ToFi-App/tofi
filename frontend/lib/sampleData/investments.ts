import type { ActivitySecurity, DailyClose, Holding, InvestmentActivity, InvestmentTransaction } from '@/types/domain'
import { SAMPLE_TODAY } from './today'
import { addDays, dayIn, daysFrom, isWeekend } from './dates'
import { BROKERAGE, ROTH } from './ids'
import { MERCHANTS } from './merchants'
import { cents, createRandom } from './random'
import { CONTRIBUTIONS, HISTORY_MONTHS, contributionId } from './spending'

interface Security {
  ticker: string
  name: string
  type: 'etf' | 'equity'
  /** Yesterday's close, which the made-up history leads up to. */
  price: number
  /** Yearly growth and swing, and how closely it follows the market. */
  growth: number
  swing: number
  beta: number
}

/** Made-up funds and companies, so no real price or logo is ever looked up. */
const SECURITIES: Security[] = [
  { ticker: 'TMKX', name: 'Total Market Index ETF', type: 'etf', price: 148.32, growth: 0.11, swing: 0.02, beta: 1 },
  { ticker: 'GLBX', name: 'Global Stock Index ETF', type: 'etf', price: 71.85, growth: 0.07, swing: 0.05, beta: 0.85 },
  { ticker: 'BDIX', name: 'Core Bond Index ETF', type: 'etf', price: 49.6, growth: 0.02, swing: 0.045, beta: 0.05 },
  { ticker: 'NVLT', name: 'Novalith Semiconductors', type: 'equity', price: 212.4, growth: 0.3, swing: 0.27, beta: 1.5 },
  { ticker: 'ORCD', name: 'Orchard Cloud', type: 'equity', price: 93.75, growth: 0.14, swing: 0.22, beta: 1.2 },
  { ticker: 'HLEO', name: 'Helio Energy', type: 'equity', price: 38.2, growth: -0.06, swing: 0.26, beta: 0.9 },
]

const TRADING_DAYS = 252
const MARKET_SWING = 0.14
/** The app asks for five years of prices. */
const PRICE_DAYS = 5 * 365 + 10

/** Shares each account already held when the two-year window opens, with what they had cost. */
const ACCOUNTS = [
  { id: BROKERAGE, cash: 412.18, buys: ['TMKX', 'NVLT', 'ORCD'], start: { TMKX: [42, 96], NVLT: [14, 88], ORCD: [22, 61], HLEO: [35, 47] } },
  { id: ROTH, cash: 86.4, buys: ['TMKX', 'GLBX'], start: { TMKX: [58, 91], GLBX: [64, 57], BDIX: [48, 51] } },
] as const

function createCloses(): Record<string, DailyClose[]> {
  const random = createRandom(150)
  const days = daysFrom(addDays(SAMPLE_TODAY, -PRICE_DAYS), addDays(SAMPLE_TODAY, -1)).filter((day) => !isWeekend(day))
  const market = days.map(() => (MARKET_SWING / Math.sqrt(TRADING_DAYS)) * random.gauss())
  return Object.fromEntries(
    SECURITIES.map((s) => {
      let level = 1
      const levels = market.map((move) => {
        level *= 1 + s.growth / TRADING_DAYS + s.beta * move + (s.swing / Math.sqrt(TRADING_DAYS)) * random.gauss()
        return level
      })
      return [s.ticker, days.map((date, i) => ({ date, close: cents((s.price * levels[i]) / level) }))]
    }),
  )
}

function nextWeekday(day: string): string {
  let next = addDays(day, 1)
  while (isWeekend(next)) next = addDays(next, 1)
  return next
}

/** Two investment accounts whose holdings, cash and activity all add up, over one set of prices. */
export function createInvestments() {
  const closes = createCloses()
  const priceOn = (ticker: string, day: string) => closes[ticker].findLast((c) => c.date <= day)!.close
  const today = Object.fromEntries(
    SECURITIES.map((s, i) => [s.ticker, cents(s.price * (1 + [0.0062, 0.0038, -0.0011, 0.0184, 0.0091, -0.0127][i]))]),
  )

  const holdings: Record<string, Holding[]> = {}
  const activity: Record<string, InvestmentActivity[]> = {}
  const contributions: InvestmentTransaction[] = []
  const balance: Record<string, number> = {}

  for (const account of ACCOUNTS) {
    const rows: InvestmentActivity[] = []
    let cash: number = account.cash
    const held = new Map<string, { shares: number; cost: number }>(
      Object.entries(account.start).map(([ticker, [shares, price]]) => [ticker, { shares, cost: shares * price }]),
    )
    const record = (row: Omit<InvestmentActivity, 'investmentTransactionId'>, id = `demo-activity-${account.id}-${rows.length + 1}`) => {
      // Positive is cash leaving the account, Plaid's sign.
      cash -= row.amount
      rows.push({ investmentTransactionId: id, ...row })
    }

    for (let monthsAgo = HISTORY_MONTHS; monthsAgo >= 0; monthsAgo--) {
      const contribution = CONTRIBUTIONS.find((c) => c.accountId === account.id)!
      const arrives = dayIn(monthsAgo, contribution.day + 1)
      const id = contributionId(account.id, monthsAgo)
      record(
        { date: arrives, securityId: null, type: 'cash', subtype: 'contribution', quantity: 0, amount: -contribution.amount, price: 0, isCashTransfer: true },
        id,
      )
      contributions.push({
        investmentTransactionId: id,
        accountId: account.id,
        date: arrives,
        name: MERCHANTS.contribution.name,
        amount: -contribution.amount,
        subtype: 'contribution',
      })

      // The month's deposit goes into one holding, in turn.
      const ticker = account.buys[monthsAgo % account.buys.length]
      const date = nextWeekday(arrives)
      const price = priceOn(ticker, date)
      const quantity = Math.floor((contribution.amount / price) * 1000) / 1000
      const amount = cents(quantity * price)
      record({ date, securityId: `demo-security-${ticker}`, type: 'buy', subtype: 'buy', quantity, amount, price, isCashTransfer: false })
      const position = held.get(ticker)!
      position.shares += quantity
      position.cost += amount

      // Funds pay out each quarter.
      if (monthsAgo % 3 === 0) {
        const shares = held.get('TMKX')!.shares
        record({
          date: nextWeekday(dayIn(monthsAgo, 14)), securityId: 'demo-security-TMKX', type: 'cash', subtype: 'dividend',
          quantity: 0, amount: -cents(shares * 0.41), price: 0, isCashTransfer: false,
        })
      }
    }

    const positions = [...held].map(([ticker, { shares, cost }]): Holding => {
      const security = SECURITIES.find((s) => s.ticker === ticker)!
      const quantity = Math.round(shares * 1000) / 1000
      return {
        securityId: `demo-security-${ticker}`,
        name: security.name,
        ticker,
        type: security.type,
        quantity,
        institutionValue: cents(quantity * security.price),
        costBasis: cents(cost),
        institutionPrice: security.price,
        closePrice: security.price,
        priceAsOf: addDays(SAMPLE_TODAY, -1),
        optionContract: null,
        isoCurrencyCode: 'USD',
      }
    })
    const cashHeld = cents(cash)
    holdings[account.id] = [
      ...positions.sort((a, b) => b.institutionValue! - a.institutionValue!),
      {
        securityId: 'demo-security-cash', name: 'U.S. Dollar', ticker: 'CUR:USD', type: 'cash', quantity: cashHeld,
        institutionValue: cashHeld, costBasis: cashHeld, institutionPrice: 1, closePrice: 1, priceAsOf: addDays(SAMPLE_TODAY, -1),
        optionContract: null, isoCurrencyCode: 'USD',
      },
    ]
    activity[account.id] = rows
    balance[account.id] = cents(holdings[account.id].reduce((sum, h) => sum + h.institutionValue!, 0))
  }

  const securities: ActivitySecurity[] = SECURITIES.map((s) => ({
    securityId: `demo-security-${s.ticker}`,
    ticker: s.ticker,
    type: s.type,
    isOption: false,
  }))

  return { closes, today, holdings, activity, securities, contributions, balance }
}
