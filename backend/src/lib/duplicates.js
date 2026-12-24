// Possible duplicates: the same money movement recorded twice in one account,
// e.g. entered by hand and then imported from the bank statement, or the same
// statement imported twice. Same account and amount, a few days apart at most
// (the bank's posting date often differs from the purchase date).
import Transaction from '../models/Transaction.js';

export const DUPLICATE_MAX_DAYS = 3;
const DAY_MS = 86_400_000;

// Case, accents and spacing ignored: "Café  " and "cafe" are the same label
const normalize = (description = '') =>
  description
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
const daysBetween = (a, b) => Math.abs(new Date(a) - new Date(b)) / DAY_MS;

// 'exact' = same day and description (surely the same), 'possible' otherwise
function matchKind(candidate, existing) {
  const sameDay = daysBetween(candidate.date, existing.date) < 1;
  return sameDay && normalize(candidate.description) === normalize(existing.description) ? 'exact' : 'possible';
}

const accountOf = (t) => String(t.account?._id ?? t.account);

// The one rule for "may be the same transaction", shared by the import check and
// the duplicates dialog: pairs of an `a` and a `b` in the same account with the
// same amount, DUPLICATE_MAX_DAYS apart at most. Exact matches come first, then
// the closest dates, and each transaction is in one pair at most: a statement
// with two identical coffees against one saved coffee pairs only one of them.
// Without `bs`, pairs within `as` itself. `ignored(a, b)` leaves a pair out.
function matchPairs(as, bs = null, ignored = () => false) {
  const others = bs ?? as;
  const bucket = (t) => `${accountOf(t)}|${t.amountCents}`;
  const byBucket = new Map();
  others.forEach((t, j) => {
    if (!byBucket.has(bucket(t))) byBucket.set(bucket(t), []);
    byBucket.get(bucket(t)).push(j);
  });

  const pairs = [];
  as.forEach((a, i) => {
    for (const j of byBucket.get(bucket(a)) ?? []) {
      if (!bs && j <= i) continue; // each pair once, never a transaction with itself
      const b = others[j];
      const days = daysBetween(a.date, b.date);
      if (days > DUPLICATE_MAX_DAYS || ignored(a, b)) continue;
      pairs.push({ a, b, kind: matchKind(a, b), days });
    }
  });
  pairs.sort((x, y) => (x.kind === y.kind ? x.days - y.days : x.kind === 'exact' ? -1 : 1));

  // On the objects themselves: rows not saved yet have no id
  const used = new Set();
  return pairs.filter(({ a, b }) => {
    if (used.has(a) || used.has(b)) return false;
    used.add(a);
    used.add(b);
    return true;
  });
}

// For each candidate (not saved yet) the existing transaction of `accountId` it
// may duplicate: [{ index, kind, match }], by index.
export async function checkDuplicates(user, accountId, candidates) {
  // A side the app created is replaced by its real row on import, not duplicated
  const existing = await Transaction.find(
    { user, account: accountId, autoCreated: { $ne: true } },
    'account date description amountCents',
  ).lean();
  const rows = candidates.map((c, index) => ({ ...c, account: accountId, index }));
  return matchPairs(rows, existing)
    .map(({ a, b, kind }) => ({
      index: a.index,
      kind,
      match: { _id: b._id, date: b.date, description: b.description, amountCents: b.amountCents },
    }))
    .sort((x, y) => x.index - y.index);
}

// Pairs of the user's saved transactions that may be the same one. Pairs the
// user marked as "not a duplicate" are skipped.
export async function findDuplicatePairs(user) {
  const all = await Transaction.find(
    { user },
    'account date description amountCents transferAccount transferPeer duplicateIgnored',
  )
    .populate({ path: 'account', select: 'name', match: { user } })
    .populate({ path: 'transferAccount', select: 'name', match: { user } })
    .sort({ date: 1, _id: 1 })
    .lean();

  const ignored = (a, b) => (a.duplicateIgnored ?? []).some((id) => String(id) === String(b._id));
  return matchPairs(all, null, ignored).map(({ a, b, kind, days }) => {
    // Older one first, as before
    const [x, y] = new Date(a.date) <= new Date(b.date) ? [a, b] : [b, a];
    return { a: strip(x), b: strip(y), kind, days: Math.round(days) };
  });
}

const strip = ({ duplicateIgnored, ...t }) => t;

// "Not a duplicate": remembered on both sides so the pair is not suggested again
export async function ignoreDuplicatePair(user, idA, idB) {
  await Transaction.checkOwned(user, idA, idB);
  await Promise.all([
    Transaction.updateOne({ _id: idA, user }, { $addToSet: { duplicateIgnored: idB } }),
    Transaction.updateOne({ _id: idB, user }, { $addToSet: { duplicateIgnored: idA } }),
  ]);
}
