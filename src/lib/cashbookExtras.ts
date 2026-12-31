export interface ContraVoucherRecord {
  id: string;
  voucherNo: string;
  date: string;
  direction: 'CASH_TO_BANK' | 'BANK_TO_CASH';
  amount: number;
  bankAccountName: string;
  remarks: string;
  recordedBy: string;
}

export interface CreditBillAssetRecord {
  id: string;
  date: string;
  kind: 'CREDIT_BILL' | 'SCHOOL_ASSET';
  title: string;
  partyOrVendor: string;
  materialType: string;
  amount: number;
  paidAmount: number;
  dueDate?: string;
  status: 'PENDING' | 'PAID' | 'ACTIVE_ASSET';
  remarks: string;
}

export interface SchoolLoanRecord {
  id: string;
  date: string;
  lenderName: string;
  loanType: 'BANK_LOAN' | 'PERSONAL_LOAN' | 'TRUST_ADVANCE' | 'VEHICLE_LOAN';
  principalAmount: number;
  repaidAmount: number;
  interestRate?: string;
  emiMonthly?: number;
  remarks: string;
}

export interface PaymentAccountSetup {
  id: string;
  name: string;
  mode: 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE';
  accountNumber?: string;
  openingBalance: number;
  active: boolean;
}

export interface CashbookExtrasState {
  contraVouchers: ContraVoucherRecord[];
  creditBillsAssets: CreditBillAssetRecord[];
  loans: SchoolLoanRecord[];
  materialTypes: string[];
  customIncomeHeads: string[];
  customExpenseCategories: string[];
  paymentAccounts: PaymentAccountSetup[];
}

export const DEFAULT_MATERIAL_TYPES: string[] = [
  'Furniture & Desks (फर्नीचर व डेस्क)',
  'Computer & Smart Class (कंप्यूटर / स्मार्ट बोर्ड)',
  'Stationery & Printed Registers (स्टेशनरी व रजिस्टर)',
  'School Bus / Vehicle Parts (बस व वाहन पार्ट्स)',
  'Building & Civil Material (निर्माण सामग्री)',
  'Lab & Sports Equipment (लैब व खेल सामग्री)',
  'Books & Uniform Stock (किताबें व यूनिफॉर्म)',
];

export const DEFAULT_PAYMENT_ACCOUNTS: PaymentAccountSetup[] = [
  {
    id: 'acc_cash_main',
    name: 'School Cash Counter (मुख्य नकद पेटी)',
    mode: 'CASH',
    openingBalance: 0,
    active: true,
  },
  {
    id: 'acc_bank_main',
    name: 'School Main Bank A/c (मुख्य बैंक खाता)',
    mode: 'BANK_TRANSFER',
    accountNumber: '',
    openingBalance: 0,
    active: true,
  },
  {
    id: 'acc_upi_main',
    name: 'School UPI / QR (PhonePe / GPay)',
    mode: 'UPI',
    accountNumber: '',
    openingBalance: 0,
    active: true,
  },
];

export const DEFAULT_CASHBOOK_EXTRAS: CashbookExtrasState = {
  contraVouchers: [],
  creditBillsAssets: [],
  loans: [],
  materialTypes: DEFAULT_MATERIAL_TYPES,
  customIncomeHeads: [],
  customExpenseCategories: [],
  paymentAccounts: DEFAULT_PAYMENT_ACCOUNTS,
};

function getStorageKey(schoolKey: string): string {
  const safe = (schoolKey || 'mmps').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `mmps_cashbook_extras_v1_${safe}`;
}

export function loadCashbookExtras(schoolKey: string): CashbookExtrasState {
  try {
    const raw = window.localStorage.getItem(getStorageKey(schoolKey));
    if (!raw) return { ...DEFAULT_CASHBOOK_EXTRAS };
    const parsed = JSON.parse(raw) as Partial<CashbookExtrasState>;
    return {
      contraVouchers: Array.isArray(parsed.contraVouchers) ? parsed.contraVouchers : [],
      creditBillsAssets: Array.isArray(parsed.creditBillsAssets) ? parsed.creditBillsAssets : [],
      loans: Array.isArray(parsed.loans) ? parsed.loans : [],
      materialTypes:
        Array.isArray(parsed.materialTypes) && parsed.materialTypes.length > 0
          ? parsed.materialTypes
          : [...DEFAULT_MATERIAL_TYPES],
      customIncomeHeads: Array.isArray(parsed.customIncomeHeads) ? parsed.customIncomeHeads : [],
      customExpenseCategories: Array.isArray(parsed.customExpenseCategories)
        ? parsed.customExpenseCategories
        : [],
      paymentAccounts:
        Array.isArray(parsed.paymentAccounts) && parsed.paymentAccounts.length > 0
          ? parsed.paymentAccounts
          : [...DEFAULT_PAYMENT_ACCOUNTS],
    };
  } catch {
    return { ...DEFAULT_CASHBOOK_EXTRAS };
  }
}

export function saveCashbookExtras(schoolKey: string, state: CashbookExtrasState): void {
  try {
    window.localStorage.setItem(getStorageKey(schoolKey), JSON.stringify(state));
  } catch {
    // Ignore localStorage quota failures gracefully
  }
}

export function formatShortInr(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2)}Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(1)}K`;
  return `${sign}₹${Math.round(abs)}`;
}

export function formatCurrencyExact(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  const sign = num < 0 ? '-' : '';
  return `${sign}₹${Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function amountToWordsInr(num: number): string {
  const n = Math.floor(Math.abs(num || 0));
  if (n === 0) return 'Zero Rupees Only';
  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (x: number): string => {
    if (x < 20) return ones[x];
    return `${tens[Math.floor(x / 10)]}${x % 10 ? ` ${ones[x % 10]}` : ''}`;
  };

  const threeDigits = (x: number): string => {
    const h = Math.floor(x / 100);
    const rem = x % 100;
    return `${h ? `${ones[h]} Hundred` : ''}${h && rem ? ' ' : ''}${rem ? twoDigits(rem) : ''}`;
  };

  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;

  const parts: string[] = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));

  return `${parts.join(' ')} Rupees Only`;
}
