export type AccountType = 'bank' | 'credit_card' | 'upi_rail';

export type IngestionSource =
  | 'sms'
  | 'whatsapp'
  | 'gpay'
  | 'pdf_statement'
  | 'manual';

export type TransactionDirection = 'debit' | 'credit' | 'bill_due';

export type PaymentRail =
  | 'UPI'
  | 'IMPS'
  | 'NEFT'
  | 'RTGS'
  | 'CARD'
  | 'AUTOPAY'
  | 'ATM'
  | 'NETBANKING';

export type SpendCategory =
  | 'Food & Dining'
  | 'Groceries'
  | 'Transport & Fuel'
  | 'Bills & Utilities'
  | 'Shopping'
  | 'Investments & SIP'
  | 'Salary & Income'
  | 'Transfers'
  | 'Entertainment'
  | 'Health & Wellness'
  | 'Uncategorized';

export interface BankAccount {
  id: string;
  bankName: string;
  shortCode: string;
  accountLabel: string;
  accountMask: string; // e.g., XX4821
  accountType: 'savings' | 'salary' | 'current';
  balance: number;
  upiHandle?: string;
  lastUpdatedIso: string;
  lastSource: IngestionSource;
  accentHex: string;
}

export interface CreditCardAccount {
  id: string;
  issuer: string;
  cardName: string;
  cardMask: string; // e.g., XX8821
  currentOutstanding: number;
  creditLimit: number;
  minimumDue: number;
  dueDateIso: string;
  statementCycle: string;
  rewardPoints?: number;
  lastUpdatedIso: string;
  lastSource: IngestionSource;
}

export interface ParsedTransaction {
  id: string;
  timestampIso: string;
  bankName: string;
  accountMask: string;
  accountType: AccountType;
  direction: TransactionDirection;
  amount: number;
  availableBalance?: number;
  availableCreditLimit?: number;
  merchant: string;
  category: SpendCategory;
  rail: PaymentRail;
  source: IngestionSource;
  utrOrRef?: string;
  upiVpa?: string;
  rawSnippet: string;
  matchedRuleId: string;
  confidence: number; // 0 to 1
}

export interface RegexRuleSpec {
  id: string;
  name: string;
  bankScope: string;
  channel: IngestionSource | 'all';
  patternSource: string;
  description: string;
  sampleMatch: string;
}

export interface RegexExtractionResult {
  success: boolean;
  transaction?: ParsedTransaction;
  matchedRule?: RegexRuleSpec;
  extractedGroups: Record<string, string | undefined>;
  parseDurationMs: number;
  error?: string;
}

export interface MonthlySpendPoint {
  monthKey: string; // YYYY-MM
  label: string; // e.g. Jun, Jul
  year: number;
  spending: number;
  income: number;
  upiVolume: number;
  cardSpend: number;
}

export interface StatementImportRecord {
  id: string;
  fileName: string;
  bankName: string;
  accountMask: string;
  wasPasswordProtected: boolean;
  unlockedWithHint?: string;
  pageCount: number;
  transactionsImported: number;
  closingBalance?: number;
  importedAtIso: string;
}

export type CategoryBudgetMap = Partial<Record<SpendCategory, number>>;

export interface FinanceState {
  bankAccounts: BankAccount[];
  creditCards: CreditCardAccount[];
  transactions: ParsedTransaction[];
  statementHistory: StatementImportRecord[];
  categoryBudgets?: CategoryBudgetMap;
  isSampleData?: boolean;
  hasCompletedOnboarding?: boolean;
  lastSyncedIso: string;
}

export interface EncryptedVaultEnvelope {
  version: number;
  cipher: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  payloadBytes: number;
  updatedAtIso: string;
  hasCustomPassphrase: boolean;
}
