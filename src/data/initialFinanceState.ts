import {
  BankAccount,
  CategoryBudgetMap,
  CreditCardAccount,
  FinanceState,
  MonthlySpendPoint,
  ParsedTransaction,
  SpendCategory,
  StatementImportRecord,
} from '../types/finance';

export const BUDGETABLE_CATEGORIES: SpendCategory[] = [
  'Food & Dining',
  'Groceries',
  'Transport & Fuel',
  'Bills & Utilities',
  'Shopping',
  'Investments & SIP',
  'Entertainment',
  'Health & Wellness',
  'Transfers',
];

export const DEFAULT_CATEGORY_BUDGETS: CategoryBudgetMap = {
  'Food & Dining': 6000,
  Groceries: 12000,
  'Transport & Fuel': 10000,
  'Bills & Utilities': 8000,
  Shopping: 10000,
  'Investments & SIP': 35000,
};

const BANK_ACCENT_COLORS: Record<string, string> = {
  'HDFC Bank': '#0F4C81',
  SBI: '#1D4ED8',
  'ICICI Bank': '#B45309',
  'Kotak Mahindra': '#BE123C',
  'Axis Bank': '#9F1239',
  'IDFC First Bank': '#881337',
  'IndusInd Bank': '#7C2D12',
  'Yes Bank': '#0369A1',
  'Canara Bank': '#0284C7',
};

function getBankAccent(bankName: string): string {
  return BANK_ACCENT_COLORS[bankName] || '#059669';
}

export function createEmptyFinanceState(
  hasCompletedOnboarding = true,
): FinanceState {
  return {
    bankAccounts: [],
    creditCards: [],
    transactions: [],
    statementHistory: [],
    categoryBudgets: {},
    isSampleData: false,
    hasCompletedOnboarding,
    lastSyncedIso: new Date().toISOString(),
  };
}

export function createSampleFinanceState(): FinanceState {
  const nowIso = new Date().toISOString();

  const sampleBankAccounts: BankAccount[] = [
    {
      id: 'bank_hdfc_4821',
      bankName: 'HDFC Bank',
      shortCode: 'HDFC',
      accountLabel: 'Savings Account',
      accountMask: 'XX4821',
      accountType: 'savings',
      balance: 482910.4,
      upiHandle: 'okhdfcbank',
      lastUpdatedIso: '2026-11-30T09:42:00.000Z',
      lastSource: 'sms',
      accentHex: '#0F4C81',
    },
    {
      id: 'bank_sbi_2107',
      bankName: 'SBI',
      shortCode: 'SBI',
      accountLabel: 'Salary Account',
      accountMask: 'XX2107',
      accountType: 'salary',
      balance: 342890.0,
      upiHandle: 'oksbi',
      lastUpdatedIso: '2026-11-28T13:15:00.000Z',
      lastSource: 'sms',
      accentHex: '#1D4ED8',
    },
    {
      id: 'bank_icici_9014',
      bankName: 'ICICI Bank',
      shortCode: 'ICICI',
      accountLabel: 'Wealth Savings',
      accountMask: 'XX9014',
      accountType: 'savings',
      balance: 264150.75,
      upiHandle: 'okicici',
      lastUpdatedIso: '2026-11-27T18:20:00.000Z',
      lastSource: 'pdf_statement',
      accentHex: '#B45309',
    },
    {
      id: 'bank_kotak_6632',
      bankName: 'Kotak Mahindra',
      shortCode: 'KOTAK',
      accountLabel: '811 Account',
      accountMask: 'XX6632',
      accountType: 'savings',
      balance: 146210.5,
      upiHandle: 'kotak',
      lastUpdatedIso: '2026-11-29T16:05:00.000Z',
      lastSource: 'whatsapp',
      accentHex: '#BE123C',
    },
  ];

  const sampleCreditCards: CreditCardAccount[] = [
    {
      id: 'cc_hdfc_8821',
      issuer: 'HDFC Bank',
      cardName: 'Regalia Gold',
      cardMask: 'XX8821',
      currentOutstanding: 28450.0,
      creditLimit: 450000,
      minimumDue: 1425,
      dueDateIso: '2026-12-08T00:00:00.000Z',
      statementCycle: '18 Nov – 17 Dec',
      lastUpdatedIso: '2026-11-29T14:10:00.000Z',
      lastSource: 'sms',
    },
    {
      id: 'cc_icici_4009',
      issuer: 'ICICI Bank',
      cardName: 'Amazon Pay Visa',
      cardMask: 'XX4009',
      currentOutstanding: 14820.5,
      creditLimit: 250000,
      minimumDue: 745,
      dueDateIso: '2026-12-12T00:00:00.000Z',
      statementCycle: '22 Nov – 21 Dec',
      lastUpdatedIso: '2026-11-28T19:45:00.000Z',
      lastSource: 'sms',
    },
    {
      id: 'cc_axis_3192',
      issuer: 'Axis Bank',
      cardName: 'Ace Credit Card',
      cardMask: 'XX3192',
      currentOutstanding: 18420.0,
      creditLimit: 180000,
      minimumDue: 921,
      dueDateIso: '2026-12-14T00:00:00.000Z',
      statementCycle: '25 Nov – 24 Dec',
      lastUpdatedIso: '2026-11-26T10:00:00.000Z',
      lastSource: 'pdf_statement',
    },
  ];

  const sampleTransactions: ParsedTransaction[] = [
    {
      id: 'txn_nov_01',
      timestampIso: '2026-11-30T09:42:00.000Z',
      bankName: 'HDFC Bank',
      accountMask: 'XX4821',
      accountType: 'bank',
      direction: 'debit',
      amount: 648,
      availableBalance: 482910.4,
      merchant: 'Swiggy Instamart',
      category: 'Food & Dining',
      rail: 'UPI',
      source: 'sms',
      utrOrRef: '433419820112',
      upiVpa: 'swiggy@axisbank',
      rawSnippet:
        'Rs.648.00 debited from HDFC Bank A/c XX4821 to VPA swiggy@axisbank on 30-11-26.',
      matchedRuleId: 'HDFC_UPI_DEBIT',
      confidence: 0.99,
    },
    {
      id: 'txn_nov_02',
      timestampIso: '2026-11-29T16:05:00.000Z',
      bankName: 'Kotak Mahindra',
      accountMask: 'XX6632',
      accountType: 'bank',
      direction: 'debit',
      amount: 1285,
      availableBalance: 146210.5,
      merchant: 'Zepto Marketplace',
      category: 'Groceries',
      rail: 'UPI',
      source: 'whatsapp',
      utrOrRef: '433381920441',
      rawSnippet: 'INR 1,285.00 debited from Kotak Bank A/c ending XX6632 at ZEPTO.',
      matchedRuleId: 'WHATSAPP_BANK_ALERT',
      confidence: 0.97,
    },
    {
      id: 'txn_nov_03',
      timestampIso: '2026-11-29T14:10:00.000Z',
      bankName: 'HDFC Bank',
      accountMask: 'XX8821',
      accountType: 'credit_card',
      direction: 'debit',
      amount: 6490,
      availableCreditLimit: 421550,
      merchant: 'IndiGo Airlines',
      category: 'Transport & Fuel',
      rail: 'CARD',
      source: 'sms',
      rawSnippet: 'INR 6,490.00 spent on HDFC Bank Credit Card XX8821 at INDIGO.',
      matchedRuleId: 'ICICI_CARD_SPEND',
      confidence: 0.98,
    },
    {
      id: 'txn_nov_04',
      timestampIso: '2026-11-28T19:45:00.000Z',
      bankName: 'ICICI Bank',
      accountMask: 'XX4009',
      accountType: 'credit_card',
      direction: 'debit',
      amount: 3499,
      availableCreditLimit: 235179.5,
      merchant: 'Amazon Pay India',
      category: 'Shopping',
      rail: 'CARD',
      source: 'sms',
      rawSnippet: 'INR 3,499.00 spent using ICICI Bank Card XX4009 at AMAZON PAY.',
      matchedRuleId: 'ICICI_CARD_SPEND',
      confidence: 0.98,
    },
    {
      id: 'txn_nov_05',
      timestampIso: '2026-11-28T13:15:00.000Z',
      bankName: 'SBI',
      accountMask: 'XX2107',
      accountType: 'bank',
      direction: 'credit',
      amount: 185000,
      availableBalance: 342890,
      merchant: 'ACME Tech India Salary',
      category: 'Salary & Income',
      rail: 'NEFT',
      source: 'sms',
      utrOrRef: '633210948120',
      rawSnippet: 'SBI A/c XXXXXX2107 credited by Rs.1,85,000.00 NEFT SALARY.',
      matchedRuleId: 'SBI_DEBIT_CREDIT',
      confidence: 0.99,
    },
    {
      id: 'txn_nov_06',
      timestampIso: '2026-11-26T11:20:00.000Z',
      bankName: 'HDFC Bank',
      accountMask: 'XX4821',
      accountType: 'bank',
      direction: 'debit',
      amount: 420,
      merchant: 'Blue Tokai Coffee',
      category: 'Food & Dining',
      rail: 'UPI',
      source: 'gpay',
      utrOrRef: '433091820411',
      rawSnippet: 'You paid ₹420.00 to Blue Tokai Coffee via HDFC Bank XX4821.',
      matchedRuleId: 'GPAY_WHATSAPP_UPI',
      confidence: 0.96,
    },
    {
      id: 'txn_nov_07',
      timestampIso: '2026-11-20T08:05:00.000Z',
      bankName: 'ICICI Bank',
      accountMask: 'XX9014',
      accountType: 'bank',
      direction: 'debit',
      amount: 35000,
      availableBalance: 264150.75,
      merchant: 'Zerodha Coin SIP',
      category: 'Investments & SIP',
      rail: 'AUTOPAY',
      source: 'pdf_statement',
      rawSnippet: '20/11/2026 AUTOPAY/ZERODHA COIN SIP DR 35,000.00',
      matchedRuleId: 'PDF_STATEMENT_ROW',
      confidence: 0.97,
    },
    {
      id: 'txn_nov_08',
      timestampIso: '2026-11-15T10:30:00.000Z',
      bankName: 'Axis Bank',
      accountMask: 'XX3192',
      accountType: 'credit_card',
      direction: 'debit',
      amount: 5420,
      merchant: 'BESCOM & Airtel Black Bills',
      category: 'Bills & Utilities',
      rail: 'CARD',
      source: 'pdf_statement',
      rawSnippet: '15/11/2026 GPAY BILLPAY BESCOM AIRTEL 5,420.00',
      matchedRuleId: 'PDF_STATEMENT_ROW',
      confidence: 0.96,
    },
    {
      id: 'txn_nov_09',
      timestampIso: '2026-11-11T18:40:00.000Z',
      bankName: 'HDFC Bank',
      accountMask: 'XX8821',
      accountType: 'credit_card',
      direction: 'debit',
      amount: 8950,
      merchant: 'Blinkit & BigBasket',
      category: 'Groceries',
      rail: 'CARD',
      source: 'sms',
      rawSnippet: 'INR 8,950.00 spent on HDFC Bank Card XX8821 at BIGBASKET.',
      matchedRuleId: 'ICICI_CARD_SPEND',
      confidence: 0.96,
    },
    {
      id: 'txn_nov_10',
      timestampIso: '2026-11-06T12:15:00.000Z',
      bankName: 'Kotak Mahindra',
      accountMask: 'XX6632',
      accountType: 'bank',
      direction: 'debit',
      amount: 4650,
      merchant: 'IndianOil & Uber Rides',
      category: 'Transport & Fuel',
      rail: 'UPI',
      source: 'gpay',
      rawSnippet: 'You paid ₹4,650.00 to IndianOil Fuel via Kotak Bank XX6632',
      matchedRuleId: 'GPAY_WHATSAPP_UPI',
      confidence: 0.95,
    },
    {
      id: 'txn_oct_01',
      timestampIso: '2026-10-29T10:00:00.000Z',
      bankName: 'SBI',
      accountMask: 'XX2107',
      accountType: 'bank',
      direction: 'credit',
      amount: 185000,
      merchant: 'ACME Tech India Salary',
      category: 'Salary & Income',
      rail: 'NEFT',
      source: 'sms',
      rawSnippet: 'A/c XX2107 credited by Rs.1,85,000.00 NEFT SALARY',
      matchedRuleId: 'SBI_DEBIT_CREDIT',
      confidence: 0.99,
    },
    {
      id: 'txn_oct_02',
      timestampIso: '2026-10-22T15:30:00.000Z',
      bankName: 'HDFC Bank',
      accountMask: 'XX8821',
      accountType: 'credit_card',
      direction: 'debit',
      amount: 24800,
      merchant: 'Apple India & Myntra',
      category: 'Shopping',
      rail: 'CARD',
      source: 'pdf_statement',
      rawSnippet: '22/10/2026 APPLE INDIA & MYNTRA 24,800.00',
      matchedRuleId: 'PDF_STATEMENT_ROW',
      confidence: 0.96,
    },
    {
      id: 'txn_oct_03',
      timestampIso: '2026-10-18T09:00:00.000Z',
      bankName: 'ICICI Bank',
      accountMask: 'XX9014',
      accountType: 'bank',
      direction: 'debit',
      amount: 35000,
      merchant: 'Zerodha Coin SIP',
      category: 'Investments & SIP',
      rail: 'AUTOPAY',
      source: 'pdf_statement',
      rawSnippet: '18/10/2026 AUTOPAY ZERODHA COIN 35,000.00',
      matchedRuleId: 'PDF_STATEMENT_ROW',
      confidence: 0.97,
    },
    {
      id: 'txn_oct_04',
      timestampIso: '2026-10-12T20:10:00.000Z',
      bankName: 'HDFC Bank',
      accountMask: 'XX4821',
      accountType: 'bank',
      direction: 'debit',
      amount: 14200,
      merchant: 'Zomato & Dining Out',
      category: 'Food & Dining',
      rail: 'UPI',
      source: 'gpay',
      rawSnippet: 'You paid ₹14,200.00 to Zomato via HDFC Bank',
      matchedRuleId: 'GPAY_WHATSAPP_UPI',
      confidence: 0.95,
    },
    {
      id: 'txn_sep_01',
      timestampIso: '2026-09-29T10:00:00.000Z',
      bankName: 'SBI',
      accountMask: 'XX2107',
      accountType: 'bank',
      direction: 'credit',
      amount: 178500,
      merchant: 'ACME Tech India Salary',
      category: 'Salary & Income',
      rail: 'NEFT',
      source: 'pdf_statement',
      rawSnippet: '29/09/2026 NEFT CR SALARY 1,78,500.00',
      matchedRuleId: 'PDF_STATEMENT_ROW',
      confidence: 0.98,
    },
    {
      id: 'txn_sep_02',
      timestampIso: '2026-09-19T14:00:00.000Z',
      bankName: 'HDFC Bank',
      accountMask: 'XX4821',
      accountType: 'bank',
      direction: 'debit',
      amount: 35000,
      merchant: 'Zerodha Coin SIP',
      category: 'Investments & SIP',
      rail: 'AUTOPAY',
      source: 'pdf_statement',
      rawSnippet: '19/09/2026 ZERODHA COIN SIP 35,000.00',
      matchedRuleId: 'PDF_STATEMENT_ROW',
      confidence: 0.97,
    },
    {
      id: 'txn_sep_03',
      timestampIso: '2026-09-14T19:00:00.000Z',
      bankName: 'ICICI Bank',
      accountMask: 'XX4009',
      accountType: 'credit_card',
      direction: 'debit',
      amount: 21400,
      merchant: 'BigBasket & Essentials',
      category: 'Groceries',
      rail: 'CARD',
      source: 'pdf_statement',
      rawSnippet: '14/09/2026 BIGBASKET 21,400.00',
      matchedRuleId: 'PDF_STATEMENT_ROW',
      confidence: 0.95,
    },
    {
      id: 'txn_aug_01',
      timestampIso: '2026-08-29T10:00:00.000Z',
      bankName: 'SBI',
      accountMask: 'XX2107',
      accountType: 'bank',
      direction: 'credit',
      amount: 178500,
      merchant: 'ACME Tech India Salary',
      category: 'Salary & Income',
      rail: 'NEFT',
      source: 'pdf_statement',
      rawSnippet: '29/08/2026 NEFT CR SALARY 1,78,500.00',
      matchedRuleId: 'PDF_STATEMENT_ROW',
      confidence: 0.98,
    },
    {
      id: 'txn_aug_02',
      timestampIso: '2026-08-18T11:00:00.000Z',
      bankName: 'ICICI Bank',
      accountMask: 'XX9014',
      accountType: 'bank',
      direction: 'debit',
      amount: 32000,
      merchant: 'Zerodha Coin SIP',
      category: 'Investments & SIP',
      rail: 'AUTOPAY',
      source: 'pdf_statement',
      rawSnippet: '18/08/2026 ZERODHA COIN SIP 32,000.00',
      matchedRuleId: 'PDF_STATEMENT_ROW',
      confidence: 0.97,
    },
    {
      id: 'txn_aug_03',
      timestampIso: '2026-08-12T16:40:00.000Z',
      bankName: 'HDFC Bank',
      accountMask: 'XX8821',
      accountType: 'credit_card',
      direction: 'debit',
      amount: 27900,
      merchant: 'MakeMyTrip & IndiGo',
      category: 'Transport & Fuel',
      rail: 'CARD',
      source: 'pdf_statement',
      rawSnippet: '12/08/2026 MAKEMYTRIP 27,900.00',
      matchedRuleId: 'PDF_STATEMENT_ROW',
      confidence: 0.96,
    },
  ];

  const sampleHistory: StatementImportRecord[] = [
    {
      id: 'stmt_seed_1',
      fileName: 'ICICI_Wealth_Oct2026.pdf',
      bankName: 'ICICI Bank',
      accountMask: 'XX9014',
      wasPasswordProtected: true,
      unlockedWithHint: 'Name + DOB',
      pageCount: 4,
      transactionsImported: 18,
      closingBalance: 264150.75,
      importedAtIso: '2026-11-27T18:20:00.000Z',
    },
  ];

  return {
    bankAccounts: sampleBankAccounts,
    creditCards: sampleCreditCards,
    transactions: sampleTransactions,
    statementHistory: sampleHistory,
    categoryBudgets: {...DEFAULT_CATEGORY_BUDGETS},
    isSampleData: true,
    hasCompletedOnboarding: true,
    lastSyncedIso: nowIso,
  };
}

export function mergeParsedTransactions(
  current: FinanceState,
  incoming: ParsedTransaction[],
  statementRecord?: StatementImportRecord,
): FinanceState {
  const bankAccounts = current.bankAccounts.map((acc) => ({...acc}));
  const creditCards = current.creditCards.map((cc) => ({...cc}));

  const existingFingerprints = new Set(
    current.transactions.map(
      (t) =>
        t.utrOrRef ||
        `${t.timestampIso.slice(0, 10)}|${t.accountMask}|${t.direction}|${t.amount}|${t.merchant.toLowerCase().slice(0, 18)}`,
    ),
  );

  // Process chronologically (oldest -> newest) so latest availableBalance wins
  const chronological = [...incoming].sort(
    (a, b) =>
      new Date(a.timestampIso).getTime() - new Date(b.timestampIso).getTime(),
  );

  const accepted: ParsedTransaction[] = [];

  for (const txn of chronological) {
    const fp =
      txn.utrOrRef ||
      `${txn.timestampIso.slice(0, 10)}|${txn.accountMask}|${txn.direction}|${txn.amount}|${txn.merchant.toLowerCase().slice(0, 18)}`;

    if (existingFingerprints.has(fp)) {
      continue;
    }
    existingFingerprints.add(fp);
    accepted.push(txn);

    if (txn.accountType === 'credit_card') {
      const card = creditCards.find(
        (c) =>
          c.cardMask === txn.accountMask ||
          (txn.accountMask === 'XX0000' &&
            c.issuer.toLowerCase() === txn.bankName.toLowerCase()),
      );
      if (card) {
        if (txn.direction === 'bill_due') {
          card.currentOutstanding = txn.amount;
        } else if (txn.direction === 'debit') {
          card.currentOutstanding = Number(
            (card.currentOutstanding + txn.amount).toFixed(2),
          );
        } else if (txn.direction === 'credit') {
          card.currentOutstanding = Math.max(
            0,
            Number((card.currentOutstanding - txn.amount).toFixed(2)),
          );
        }
        if (txn.availableCreditLimit !== undefined) {
          card.creditLimit = Math.max(
            card.creditLimit,
            Number(
              (card.currentOutstanding + txn.availableCreditLimit).toFixed(2),
            ),
          );
        }
        if (
          new Date(txn.timestampIso).getTime() >=
          new Date(card.lastUpdatedIso).getTime()
        ) {
          card.lastUpdatedIso = txn.timestampIso;
          card.lastSource = txn.source;
        }
      } else {
        const initialOutstanding =
          txn.direction === 'credit' ? 0 : txn.amount;
        creditCards.push({
          id: `cc_${txn.bankName.toLowerCase().replace(/\s+/g, '_')}_${txn.accountMask}`,
          issuer: txn.bankName,
          cardName: 'Credit Card',
          cardMask: txn.accountMask,
          currentOutstanding: initialOutstanding,
          creditLimit: txn.availableCreditLimit
            ? initialOutstanding + txn.availableCreditLimit
            : Math.max(100000, Math.round(initialOutstanding * 4)),
          minimumDue: Math.round(initialOutstanding * 0.05),
          dueDateIso: new Date(
            Date.now() + 14 * 24 * 60 * 60 * 1000,
          ).toISOString(),
          statementCycle: 'Current Cycle',
          lastUpdatedIso: txn.timestampIso,
          lastSource: txn.source,
        });
      }
    } else {
      const account = bankAccounts.find(
        (b) =>
          b.accountMask === txn.accountMask ||
          (txn.accountMask === 'XX0000' &&
            b.bankName.toLowerCase() === txn.bankName.toLowerCase()),
      );
      if (account) {
        const isNewer =
          new Date(txn.timestampIso).getTime() >=
          new Date(account.lastUpdatedIso).getTime();
        if (txn.availableBalance !== undefined && isNewer) {
          account.balance = txn.availableBalance;
          account.lastUpdatedIso = txn.timestampIso;
          account.lastSource = txn.source;
        } else if (txn.availableBalance === undefined && isNewer) {
          if (txn.direction === 'debit') {
            account.balance = Math.max(
              0,
              Number((account.balance - txn.amount).toFixed(2)),
            );
          } else if (txn.direction === 'credit') {
            account.balance = Number((account.balance + txn.amount).toFixed(2));
          }
          account.lastUpdatedIso = txn.timestampIso;
          account.lastSource = txn.source;
        }
      } else {
        bankAccounts.push({
          id: `bank_${txn.bankName.toLowerCase().replace(/\s+/g, '_')}_${txn.accountMask}`,
          bankName: txn.bankName,
          shortCode: txn.bankName.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase() || 'BANK',
          accountLabel: 'Bank Account',
          accountMask: txn.accountMask,
          accountType: 'savings',
          balance:
            txn.availableBalance ?? (txn.direction === 'credit' ? txn.amount : 0),
          lastUpdatedIso: txn.timestampIso,
          lastSource: txn.source,
          accentHex: getBankAccent(txn.bankName),
        });
      }
    }
  }

  // Reconcile official statement closing balance if provided
  if (statementRecord?.closingBalance !== undefined) {
    const matchedBank = bankAccounts.find(
      (b) =>
        b.accountMask === statementRecord.accountMask ||
        b.bankName.toLowerCase() === statementRecord.bankName.toLowerCase(),
    );
    if (matchedBank) {
      matchedBank.balance = statementRecord.closingBalance;
      matchedBank.lastSource = 'pdf_statement';
      matchedBank.lastUpdatedIso = statementRecord.importedAtIso;
    } else if (statementRecord.bankName) {
      bankAccounts.push({
        id: `bank_${statementRecord.bankName.toLowerCase().replace(/\s+/g, '_')}_${statementRecord.accountMask}`,
        bankName: statementRecord.bankName,
        shortCode: statementRecord.bankName.slice(0, 4).toUpperCase(),
        accountLabel: 'Bank Account',
        accountMask: statementRecord.accountMask,
        accountType: 'savings',
        balance: statementRecord.closingBalance,
        lastUpdatedIso: statementRecord.importedAtIso,
        lastSource: 'pdf_statement',
        accentHex: getBankAccent(statementRecord.bankName),
      });
    }
  }

  const transactions = [...accepted, ...current.transactions].sort(
    (a, b) =>
      new Date(b.timestampIso).getTime() - new Date(a.timestampIso).getTime(),
  );

  const statementHistory = statementRecord
    ? [statementRecord, ...current.statementHistory]
    : current.statementHistory;

  return {
    ...current,
    bankAccounts,
    creditCards,
    transactions,
    statementHistory,
    hasCompletedOnboarding: true,
    lastSyncedIso: new Date().toISOString(),
  };
}

export function buildMonthlySpendingSeries(
  transactions: ParsedTransaction[],
): MonthlySpendPoint[] {
  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];

  // Anchor to the latest transaction month if any exist, otherwise current month
  let anchorDate = new Date();
  if (transactions.length > 0) {
    const maxTs = Math.max(
      ...transactions
        .map((t) => new Date(t.timestampIso).getTime())
        .filter((ts) => Number.isFinite(ts)),
    );
    if (Number.isFinite(maxTs)) {
      anchorDate = new Date(maxTs);
    }
  }

  const monthDefs: Array<{monthKey: string; label: string; year: number}> = [];
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(
      anchorDate.getFullYear(),
      anchorDate.getMonth() - offset,
      1,
    );
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthDefs.push({
      monthKey: key,
      label: monthNames[d.getMonth()],
      year: d.getFullYear(),
    });
  }

  const map = new Map<string, MonthlySpendPoint>();
  for (const m of monthDefs) {
    map.set(m.monthKey, {
      monthKey: m.monthKey,
      label: m.label,
      year: m.year,
      spending: 0,
      income: 0,
      upiVolume: 0,
      cardSpend: 0,
    });
  }

  for (const txn of transactions) {
    const d = new Date(txn.timestampIso);
    if (Number.isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const bucket = map.get(key);
    if (!bucket) continue;

    if (txn.direction === 'debit') {
      bucket.spending += txn.amount;
      if (txn.rail === 'UPI') bucket.upiVolume += txn.amount;
      if (txn.accountType === 'credit_card' || txn.rail === 'CARD') {
        bucket.cardSpend += txn.amount;
      }
    } else if (txn.direction === 'credit') {
      bucket.income += txn.amount;
    }
  }

  return monthDefs.map((m) => map.get(m.monthKey)!);
}
