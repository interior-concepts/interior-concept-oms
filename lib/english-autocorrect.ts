export type AutoCorrectResult = {
  original: string
  suggested: string
  hasChanges: boolean
  changes: Array<{ from: string; to: string }>
}

// High-confidence direct typo / misspelling map (lowercase key -> corrected lowercase)
const DIRECT_TYPOS: Record<string, string> = {
  acount: 'account',
  acounts: 'accounts',
  acounting: 'accounting',
  advnce: 'advance',
  advanc: 'advance',
  advanse: 'advance',
  agrement: 'agreement',
  agreemnt: 'agreement',
  alowance: 'allowance',
  allowence: 'allowance',
  amnt: 'amount',
  amout: 'amount',
  ammount: 'amount',
  aprove: 'approve',
  aproved: 'approved',
  architec: 'architect',
  architech: 'architect',
  balnce: 'balance',
  balanc: 'balance',
  biling: 'billing',
  billng: 'billing',
  bord: 'board',
  bords: 'boards',
  cabnet: 'cabinet',
  cabnit: 'cabinet',
  carpanter: 'carpenter',
  carpentar: 'carpenter',
  carpntry: 'carpentry',
  carpentary: 'carpentry',
  cieling: 'ceiling',
  ceilling: 'ceiling',
  cheq: 'cheque',
  cheqe: 'cheque',
  clinet: 'client',
  cleint: 'client',
  conveyence: 'conveyance',
  conveyanc: 'conveyance',
  convayance: 'conveyance',
  deposite: 'deposit',
  deposet: 'deposit',
  desgin: 'design',
  desing: 'design',
  dilever: 'deliver',
  delivary: 'delivery',
  delivry: 'delivery',
  discont: 'discount',
  donaton: 'donation',
  electrcity: 'electricity',
  electricty: 'electricity',
  eletrical: 'electrical',
  electircal: 'electrical',
  electrition: 'electrician',
  electrican: 'electrician',
  employe: 'employee',
  entertainmnt: 'entertainment',
  entertaiment: 'entertainment',
  equipmnt: 'equipment',
  expence: 'expense',
  expences: 'expenses',
  expens: 'expense',
  factry: 'factory',
  factoy: 'factory',
  fiting: 'fitting',
  fittings: 'fittings',
  fitingz: 'fittings',
  fixtur: 'fixture',
  furnitur: 'furniture',
  furnicher: 'furniture',
  glas: 'glass',
  hardwar: 'hardware',
  hardwre: 'hardware',
  instalation: 'installation',
  instlation: 'installation',
  installtion: 'installation',
  interier: 'interior',
  interir: 'interior',
  internt: 'internet',
  invioce: 'invoice',
  invoce: 'invoice',
  kitchan: 'kitchen',
  kichen: 'kitchen',
  laber: 'labor',
  labur: 'labor',
  lighing: 'lighting',
  lightng: 'lighting',
  maintanance: 'maintenance',
  maintainance: 'maintenance',
  maintenence: 'maintenance',
  mangement: 'management',
  markting: 'marketing',
  materail: 'material',
  materails: 'materials',
  materiel: 'material',
  matrial: 'material',
  matrials: 'materials',
  mesurement: 'measurement',
  moble: 'mobile',
  moblile: 'mobile',
  mony: 'money',
  montly: 'monthly',
  offce: 'office',
  ofice: 'office',
  offic: 'office',
  opning: 'opening',
  othr: 'other',
  othrs: 'others',
  paintng: 'painting',
  paintr: 'painter',
  particuler: 'particular',
  pasing: 'pasting',
  pastng: 'pasting',
  paymnt: 'payment',
  paymnet: 'payment',
  paymet: 'payment',
  payed: 'paid',
  plumbng: 'plumbing',
  plumbr: 'plumber',
  plywod: 'plywood',
  plywoodd: 'plywood',
  projct: 'project',
  proejct: 'project',
  promoton: 'promotion',
  purchas: 'purchase',
  purchse: 'purchase',
  purches: 'purchase',
  quotaton: 'quotation',
  qoutation: 'quotation',
  reciept: 'receipt',
  receit: 'receipt',
  recieve: 'receive',
  recieved: 'received',
  receved: 'received',
  recharg: 'recharge',
  refnd: 'refund',
  reimbursment: 'reimbursement',
  rennovate: 'renovate',
  renovationn: 'renovation',
  rnt: 'rent',
  salarie: 'salary',
  salery: 'salary',
  salry: 'salary',
  servce: 'service',
  servic: 'service',
  settlemnt: 'settlement',
  showrom: 'showroom',
  staf: 'staff',
  statment: 'statement',
  suplier: 'supplier',
  suply: 'supply',
  thnks: 'thanks',
  tiless: 'tiles',
  tiels: 'tiles',
  tocken: 'token',
  tokn: 'token',
  tranfer: 'transfer',
  transfr: 'transfer',
  transfered: 'transferred',
  transpot: 'transport',
  transprt: 'transport',
  trnsport: 'transport',
  utilites: 'utilities',
  utilty: 'utility',
  vendar: 'vendor',
  vendr: 'vendor',
  vener: 'veneer',
  veneer: 'veneer',
  vist: 'visit',
  visite: 'visit',
  vouchr: 'voucher',
  vocher: 'voucher',
  walet: 'wallet',
  warter: 'water',
  watr: 'water',
  wokr: 'work',
  workr: 'worker',
  workrs: 'workers',
  writting: 'writing',
  alot: 'a lot',
  seperate: 'separate',
  occured: 'occurred',
  untill: 'until',
  recuring: 'recurring',
  immediatly: 'immediately',
  necesary: 'necessary',
  neccessary: 'necessary',
  definately: 'definitely',
  adress: 'address',
  bussiness: 'business',
  calender: 'calendar',
  commision: 'commission',
  compleated: 'completed',
  complet: 'complete',
  decemberr: 'December',
  januray: 'January',
  feburary: 'February',
  febuary: 'February',
  augst: 'August',
  septmber: 'September',
  octomber: 'October',
  novmber: 'November',
  wednsday: 'Wednesday',
  thrusday: 'Thursday',
  tuesdy: 'Tuesday',
}

// Curated vocabulary for fuzzy (edit-distance) matching of English + Accounts + Interior terms
const DICTIONARY_WORDS = new Set<string>([
  // Pronouns, prepositions, articles, conjunctions, common verbs
  'a', 'an', 'the', 'and', 'or', 'but', 'for', 'from', 'to', 'of', 'in', 'on', 'at', 'by', 'with',
  'as', 'into', 'per', 'via', 'against', 'between', 'after', 'before', 'during', 'under', 'over',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'has', 'have', 'had', 'do', 'does', 'did',
  'will', 'would', 'should', 'can', 'could', 'may', 'might', 'must',
  'pay', 'paid', 'paying', 'receive', 'received', 'receiving', 'transfer', 'transferred',
  'deposit', 'deposited', 'withdraw', 'withdrawn', 'purchase', 'purchased', 'buy', 'bought',
  'deliver', 'delivered', 'delivery', 'install', 'installed', 'installation', 'repair', 'repaired',
  'refund', 'refunded', 'return', 'returned', 'issue', 'issued', 'collect', 'collected',
  'approve', 'approved', 'confirm', 'confirmed', 'complete', 'completed', 'clear', 'cleared',
  'settle', 'settled', 'settlement', 'adjust', 'adjusted', 'adjustment', 'deduct', 'deducted',
  // Accounts & Finance terms
  'account', 'accounts', 'accounting', 'advance', 'advances', 'agreement', 'allowance', 'amount',
  'balance', 'bank', 'bill', 'billing', 'bills', 'bonus', 'budget', 'cash', 'charge', 'charges',
  'cheque', 'client', 'clients', 'collection', 'commission', 'consultancy', 'cost', 'costs',
  'credit', 'debit', 'deduction', 'discount', 'donation', 'due', 'dues', 'entertainment',
  'expense', 'expenses', 'fee', 'fees', 'final', 'finance', 'food', 'fuel', 'fund', 'funds',
  'income', 'inflow', 'interest', 'internet', 'invoice', 'invoices', 'ledger', 'loan',
  'maintenance', 'marketing', 'mobile', 'money', 'month', 'monthly', 'octane', 'office',
  'opening', 'other', 'others', 'outflow', 'overhead', 'overheads', 'partial', 'payment',
  'payments', 'petty', 'phone', 'procurement', 'project', 'projects', 'promotion', 'quotation',
  'receipt', 'receipts', 'recharge', 'reimbursement', 'rent', 'salary', 'salaries', 'service',
  'services', 'slip', 'staff', 'statement', 'stock', 'stocks', 'supplier', 'suppliers', 'tax',
  'token', 'total', 'transaction', 'transactions', 'transport', 'utilities', 'utility', 'vat',
  'vendor', 'vendors', 'visit', 'visits', 'voucher', 'vouchers', 'wallet', 'water', 'electricity',
  // Interior & Construction terms
  'acrylic', 'aluminum', 'architect', 'basin', 'bathroom', 'bed', 'bedroom', 'board', 'boards',
  'brick', 'bricks', 'cabinet', 'cabinets', 'carpenter', 'carpentry', 'ceiling', 'cement',
  'civil', 'closet', 'color', 'concrete', 'conveyance', 'curtain', 'curtains', 'design',
  'dining', 'door', 'doors', 'drawing', 'dressing', 'electric', 'electrical', 'electrician',
  'factory', 'faring', 'fitting', 'fittings', 'fixture', 'fixtures', 'floor', 'flooring',
  'folding', 'furniture', 'glass', 'granite', 'hardware', 'hinge', 'hinges', 'hpl', 'interior',
  'kitchen', 'labor', 'labour', 'laminate', 'light', 'lighting', 'lights', 'liner', 'living',
  'luber', 'marble', 'material', 'materials', 'measurement', 'mirror', 'paint', 'painter',
  'painting', 'panel', 'paneling', 'partition', 'pasting', 'plaster', 'plumber', 'plumbing',
  'plywood', 'polish', 'polishing', 'profile', 'putty', 'renovation', 'room', 'sand', 'screw',
  'screws', 'sheet', 'sheets', 'shoe', 'shower', 'showroom', 'site', 'sofa', 'steel', 'stone',
  'study', 'table', 'tile', 'tiles', 'timber', 'tv', 'unit', 'units', 'vanity', 'varnish',
  'veneer', 'wall', 'wardrobe', 'wire', 'wiring', 'wood', 'wooden', 'work', 'worker', 'workers',
  // Common descriptors
  'first', 'second', 'third', 'initial', 'remaining', 'extra', 'additional', 'urgent', 'daily',
  'weekly', 'annual', 'new', 'old', 'main', 'head', 'branch', 'flat', 'house', 'apartment',
  'floor', 'home', 'shop', 'store', 'today', 'yesterday', 'tomorrow',
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september',
  'october', 'november', 'december',
])

function levenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  if (Math.abs(m - n) > 2) return 99
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    let prev = dp[0]
    dp[0] = i
    for (let j = 1; j <= n; j++) {
      const temp = dp[j]
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1])
      }
      prev = temp
    }
  }
  return dp[n]
}

function matchCase(source: string, target: string): string {
  if (source.toUpperCase() === source && source.length > 1) {
    return target.toUpperCase()
  }
  if (source[0] && source[0] === source[0].toUpperCase()) {
    return target.charAt(0).toUpperCase() + target.slice(1)
  }
  return target
}

function findClosestWord(wordLower: string): string | null {
  if (wordLower.length < 4 || DICTIONARY_WORDS.has(wordLower)) return null

  // Direct typo table first
  if (DIRECT_TYPOS[wordLower]) {
    return DIRECT_TYPOS[wordLower]
  }

  // Fuzzy match within edit distance 1 (or 2 for longer words >= 6 chars)
  const maxDist = wordLower.length >= 6 ? 2 : 1
  let bestWord: string | null = null
  let bestDist = maxDist + 1

  for (const dictWord of DICTIONARY_WORDS) {
    if (Math.abs(dictWord.length - wordLower.length) > maxDist) continue
    // Require same first letter for distance 2 to avoid wild false positives
    if (maxDist === 2 && dictWord[0] !== wordLower[0]) continue
    const d = levenshtein(wordLower, dictWord)
    if (d < bestDist) {
      bestDist = d
      bestWord = dictWord
      if (d === 1 && dictWord[0] === wordLower[0]) break
    }
  }

  return bestWord
}

/**
 * Produces non-destructive English spelling, spacing, and capitalization
 * suggestions for transaction Particulars / Description text.
 */
export function suggestEnglishCorrection(input: string): AutoCorrectResult {
  const original = input
  if (!original || !original.trim()) {
    return { original, suggested: original, hasChanges: false, changes: [] }
  }

  const changes: Array<{ from: string; to: string }> = []

  // Collapse multiple spaces (preserve single spaces)
  let text = original.replace(/[ \t]{2,}/g, ' ').trim()

  // Fix standalone lowercase "i" -> "I"
  text = text.replace(/\bi\b/g, 'I')

  // Word-level spellcheck (preserve punctuation attached to words)
  const tokens = text.split(' ')
  const correctedTokens = tokens.map((token, index) => {
    const match = token.match(/^([^A-Za-z]*)([A-Za-z]+)([^A-Za-z]*)$/)
    if (!match) return token

    const [, prefix, core, suffix] = match
    // Skip all-caps acronyms (e.g. DBBL, HPL, BOQ, VAT, AC) or short words
    if (core.length <= 2 || (core.toUpperCase() === core && core.length <= 5)) {
      return token
    }

    const lower = core.toLowerCase()
    const correction = DIRECT_TYPOS[lower] ?? findClosestWord(lower)

    let nextCore = core
    if (correction && correction !== lower) {
      nextCore = matchCase(core, correction)
      changes.push({ from: core, to: nextCore })
    }

    // Capitalize the very first word of the sentence if it starts lowercase
    if (index === 0 && !prefix && /^[a-z]/.test(nextCore)) {
      nextCore = nextCore.charAt(0).toUpperCase() + nextCore.slice(1)
    }

    return `${prefix}${nextCore}${suffix}`
  })

  const suggested = correctedTokens.join(' ')
  const hasChanges = suggested !== original

  return {
    original,
    suggested,
    hasChanges,
    changes,
  }
}
