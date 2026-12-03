/**
 * Sends the year-end recap announcement to every phone that has registered for pushes.
 *
 *   cd backend
 *   npx tsx scripts/send-recap-push.ts --year 2026                          # dry run: how many phones would get it
 *   npx tsx scripts/send-recap-push.ts --year 2026 --send                   # sends, waits, checks receipts, prunes
 *   npx tsx scripts/send-recap-push.ts --year 2026 --send --wait 60         # check receipts after 60 s instead of 15 min
 *   npx tsx scripts/send-recap-push.ts --year 2026 --send --only-user <id>  # smoke test: one account's phones only
 *
 * Nothing is sent without --send. Run the real send once: the script has no memory of earlier
 * runs, so a second one notifies every phone again. Turn the `year-wrap` flag on first — a tap opens
 * the app, and the recap is reached from Home's banner, which only shows while the flag is on.
 *
 * After sending it waits (Expo suggests about 15 minutes) and checks delivery receipts. Phones
 * where the app is gone (DeviceNotRegistered, on the ticket or the receipt) have their tokens
 * deleted. Reads DATABASE_URL, and EXPO_ACCESS_TOKEN if push security is on, from backend/.env.
 * Prints counts only, never tokens.
 */
import 'dotenv/config'
import { pushTokenRepository } from '../src/repositories/pushTokenRepository.js'
import { checkPushReceipts, sendPushMessages } from '../src/lib/push/expoPush.js'
import { recapMessage } from '../src/lib/push/recapMessage.js'

const USAGE = 'Usage: npx tsx scripts/send-recap-push.ts --year <YYYY> [--send] [--wait <seconds>] [--only-user <uuid>]'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
// Anything else, like --only-user=<id>, is a typo rather than something to ignore.
const FLAGS = new Set(['--year', '--send', '--wait', '--only-user'])

function parseArgs(argv: string[]) {
  const value = (flag: string) => {
    const i = argv.indexOf(flag)
    return i === -1 ? undefined : argv[i + 1]
  }
  const year = Number(value('--year'))
  const wait = value('--wait') === undefined ? 900 : Number(value('--wait'))
  // --only-user without a valid id must stop here, not fall through to every phone: the smoke
  // test is run with --send, and an unset shell variable would turn it into the real broadcast.
  const onlyUser = value('--only-user')
  const badOnlyUser = argv.includes('--only-user') && !UUID.test(onlyUser ?? '')
  const unknown = argv.filter((arg) => arg.startsWith('--') && !FLAGS.has(arg))
  if (!Number.isInteger(year) || year < 2000 || !Number.isInteger(wait) || wait < 0 || badOnlyUser || unknown.length > 0) {
    console.error(USAGE)
    process.exit(1)
  }
  return { year, wait, send: argv.includes('--send'), onlyUser }
}

async function main() {
  const { year, wait, send, onlyUser } = parseArgs(process.argv.slice(2))
  const tokens = onlyUser ? await pushTokenRepository.listForUser(onlyUser) : await pushTokenRepository.listAll()
  const audience = onlyUser ? `${tokens.length} phone(s) for that user` : `${tokens.length} phone(s)`
  const sample = recapMessage('', year)

  if (!send) {
    console.log(`Dry run: would send "${sample.title}" to ${audience}. Add --send to send it.`)
    return
  }

  console.log(`Sending "${sample.title}" to ${audience}...`)
  const deps = { accessToken: process.env.EXPO_ACCESS_TOKEN || undefined }
  const sent = await sendPushMessages(tokens.map((token) => recapMessage(token, year)), deps)
  await pushTokenRepository.deleteTokens(sent.deadTokens)
  console.log(`Accepted by Expo: ${sent.receipts.size}. Failed: ${sent.failed}. Removed (app gone): ${sent.deadTokens.length}.`)

  let receiptFailures = 0
  if (sent.receipts.size > 0) {
    console.log(`Checking delivery receipts in ${wait} s...`)
    await new Promise((resolve) => setTimeout(resolve, wait * 1000))
    const checked = await checkPushReceipts(sent.receipts, deps)
    await pushTokenRepository.deleteTokens(checked.deadTokens)
    receiptFailures = checked.failed
    console.log(`Receipts — failed: ${checked.failed}. Removed (app gone): ${checked.deadTokens.length}.`)
  }

  if (sent.failed > 0 || receiptFailures > 0) process.exitCode = 1
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err)
    process.exitCode = 1
  })
  // The database client keeps the process alive otherwise.
  .finally(() => process.exit())
