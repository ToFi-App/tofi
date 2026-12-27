import type { ConnectionKind } from '../subscriptions/limits.js'

interface SharedAccount {
  type: string
  mask: string | null
  name: string
}

/**
 * Leaves out accounts that arrive twice because one institution is connected both as a bank and as
 * a brokerage, which would count them twice in net worth. Each stays on the connection that can read
 * it: investments on the brokerage, everything else on the bank. The result is in the order given.
 */
export function dropSharedTwice<A extends SharedAccount>(
  connections: Array<{ kind: ConnectionKind | null; institutionId: string; accounts: A[] }>,
): A[][] {
  return connections.map(({ kind, institutionId, accounts }) => {
    if (kind === null) return accounts
    const others = connections
      .filter((other) => other.institutionId === institutionId && other.kind !== null && other.kind !== kind)
      .flatMap((other) => other.accounts)
    return accounts.filter((account) => {
      const belongsHere = (account.type === 'investment') === (kind === 'brokerage')
      return belongsHere || !others.some((other) => isSameAccount(account, other))
    })
  })
}

function isSameAccount(a: SharedAccount, b: SharedAccount): boolean {
  if (a.type !== b.type) return false
  return a.mask && b.mask ? a.mask === b.mask : a.name === b.name
}
