export interface DemoOrderItem {
  name: string;
  quantity: number;
  price: number;
}

export interface RecentOrder {
  id: string;
  orderNumber: string;
  type: 'DINE_IN' | 'TAKEAWAY' | 'DELIVERY';
  customer: string;
  table?: string;
  waiter: string;
  items: DemoOrderItem[];
  subtotal: number;
  vat: number;
  serviceCharge: number;
  total: number;
  status: 'Paid' | 'Preparing' | 'Pending' | 'Served' | 'Cancelled';
  paymentMethod: string;
  time: string;
}

export const MANAGER_DEMO_TIMEFRAME_DATA = {
  '1d': {
    sales: 48250.0,
    salesChange: '+14.2%',
    orders: 184,
    ordersChange: '+8.5%',
    profit: 16887.5,
    profitMargin: '35.0%',
    aov: 262.23,
    chartPoints: [
      { x: 0, yRev: 140, yExp: 160, label: '10 AM', revenue: 3200, expense: 2100 },
      { x: 100, yRev: 80, yExp: 130, label: '12 PM', revenue: 9800, expense: 5600 },
      { x: 200, yRev: 100, yExp: 140, label: '2 PM', revenue: 7500, expense: 4800 },
      { x: 300, yRev: 125, yExp: 155, label: '4 PM', revenue: 4900, expense: 3200 },
      { x: 400, yRev: 60, yExp: 120, label: '6 PM', revenue: 11400, expense: 6900 },
      { x: 500, yRev: 50, yExp: 115, label: '8 PM', revenue: 12500, expense: 7400 },
      { x: 600, yRev: 130, yExp: 150, label: '10 PM', revenue: 4200, expense: 2700 },
    ],
    revPoly: '0,140 100,80 200,100 300,125 400,60 500,50 600,130 600,200 0,200',
    expPoly: '0,160 100,130 200,140 300,155 400,120 500,115 600,150 600,200 0,200',
    revLine: '0,140 100,80 200,100 300,125 400,60 500,50 600,130',
    expLine: '0,160 100,130 200,140 300,155 400,120 500,115 600,150',
  },
  '7d': {
    sales: 342800.0,
    salesChange: '+12.4%',
    orders: 1284,
    ordersChange: '+8.1%',
    profit: 119980.0,
    profitMargin: '35.0%',
    aov: 266.98,
    chartPoints: [
      { x: 0, yRev: 110, yExp: 145, label: 'Mon', revenue: 42000, expense: 27500 },
      { x: 100, yRev: 100, yExp: 142, label: 'Tue', revenue: 45000, expense: 28500 },
      { x: 200, yRev: 105, yExp: 140, label: 'Wed', revenue: 44000, expense: 29000 },
      { x: 300, yRev: 85, yExp: 135, label: 'Thu', revenue: 49500, expense: 30500 },
      { x: 400, yRev: 65, yExp: 130, label: 'Fri', revenue: 54000, expense: 31800 },
      { x: 500, yRev: 50, yExp: 125, label: 'Sat', revenue: 58500, expense: 33000 },
      { x: 600, yRev: 75, yExp: 132, label: 'Sun', revenue: 49800, expense: 31200 },
    ],
    revPoly: '0,110 100,100 200,105 300,85 400,65 500,50 600,75 600,200 0,200',
    expPoly: '0,145 100,142 200,140 300,135 400,130 500,125 600,132 600,200 0,200',
    revLine: '0,110 100,100 200,105 300,85 400,65 500,50 600,75',
    expLine: '0,145 100,142 200,140 300,135 400,130 500,125 600,132',
  },
  '30d': {
    sales: 1482000.0,
    salesChange: '+15.8%',
    orders: 5420,
    ordersChange: '+11.2%',
    profit: 518700.0,
    profitMargin: '35.0%',
    aov: 273.43,
    chartPoints: [
      { x: 0, yRev: 130, yExp: 155, label: 'Week 1', revenue: 320000, expense: 210000 },
      { x: 200, yRev: 100, yExp: 140, label: 'Week 2', revenue: 365000, expense: 235000 },
      { x: 400, yRev: 75, yExp: 130, label: 'Week 3', revenue: 392000, expense: 248000 },
      { x: 600, yRev: 60, yExp: 120, label: 'Week 4', revenue: 405000, expense: 255000 },
    ],
    revPoly: '0,130 200,100 400,75 600,60 600,200 0,200',
    expPoly: '0,155 200,140 400,130 600,120 600,200 0,200',
    revLine: '0,130 200,100 400,75 600,60',
    expLine: '0,155 200,140 400,130 600,120',
  },
  '90d': {
    sales: 4320500.0,
    salesChange: '+9.4%',
    orders: 16350,
    ordersChange: '+7.3%',
    profit: 1512175.0,
    profitMargin: '35.0%',
    aov: 264.25,
    chartPoints: [
      { x: 0, yRev: 120, yExp: 150, label: 'Month 1', revenue: 1380000, expense: 890000 },
      { x: 300, yRev: 90, yExp: 135, label: 'Month 2', revenue: 1458000, expense: 935000 },
      { x: 600, yRev: 70, yExp: 125, label: 'Month 3', revenue: 1482500, expense: 948000 },
    ],
    revPoly: '0,120 300,90 600,70 600,200 0,200',
    expPoly: '0,150 300,135 600,125 600,200 0,200',
    revLine: '0,120 300,90 600,70',
    expLine: '0,150 300,135 600,125',
  },
};

export const MANAGER_DEMO_RECENT_ORDERS: RecentOrder[] = [
  {
    id: '1',
    orderNumber: 'ORD-10248',
    type: 'DINE_IN',
    customer: 'Abenezer Tadesse',
    table: 'T-04',
    waiter: 'Sara Wolde',
    items: [
      { name: 'Special Doro Wat', quantity: 2, price: 320 },
      { name: 'St. George Premium Beer', quantity: 2, price: 60 },
    ],
    subtotal: 760.0,
    vat: 114.0,
    serviceCharge: 76.0,
    total: 950.0,
    status: 'Paid',
    paymentMethod: 'Telebirr',
    time: '14:24',
  },
  {
    id: '2',
    orderNumber: 'ORD-10247',
    type: 'DINE_IN',
    customer: 'Hana Girma',
    table: 'T-11',
    waiter: 'Yonas Kebede',
    items: [
      { name: 'Special Sizzling Tibs', quantity: 2, price: 350 },
      { name: 'Shiro Tegabino', quantity: 1, price: 200 },
      { name: 'Sprite (Soft Drink)', quantity: 2, price: 45 },
    ],
    subtotal: 990.0,
    vat: 148.5,
    serviceCharge: 99.0,
    total: 1237.5,
    status: 'Preparing',
    paymentMethod: 'CBE Birr',
    time: '14:18',
  },
  {
    id: '3',
    orderNumber: 'ORD-10246',
    type: 'TAKEAWAY',
    customer: 'Walk-in Guest',
    waiter: 'Sara Wolde',
    items: [
      { name: 'Shiro Tegabino', quantity: 1, price: 200 },
      { name: 'Extra Teff Injera', quantity: 3, price: 40 },
    ],
    subtotal: 320.0,
    vat: 48.0,
    serviceCharge: 0.0,
    total: 368.0,
    status: 'Pending',
    paymentMethod: 'Cash',
    time: '14:12',
  },
  {
    id: '4',
    orderNumber: 'ORD-10245',
    type: 'DINE_IN',
    customer: 'Meron Alemu',
    table: 'T-08',
    waiter: 'Kaleb Dawit',
    items: [
      { name: 'Special Kitfo (Ayib & Gomen)', quantity: 1, price: 380 },
      { name: 'Mineral Water (Ambo)', quantity: 2, price: 50 },
    ],
    subtotal: 480.0,
    vat: 72.0,
    serviceCharge: 48.0,
    total: 600.0,
    status: 'Paid',
    paymentMethod: 'Card (POS)',
    time: '13:58',
  },
  {
    id: '5',
    orderNumber: 'ORD-10244',
    type: 'DELIVERY',
    customer: 'Dawit Legesse',
    waiter: 'Yonas Kebede',
    items: [
      { name: 'Special Doro Wat', quantity: 2, price: 320 },
      { name: 'Shekla Tibs', quantity: 2, price: 350 },
      { name: 'Fanta Orange', quantity: 4, price: 45 },
    ],
    subtotal: 1520.0,
    vat: 228.0,
    serviceCharge: 0.0,
    total: 1748.0,
    status: 'Served',
    paymentMethod: 'Telebirr',
    time: '13:45',
  },
  {
    id: '6',
    orderNumber: 'ORD-10243',
    type: 'DINE_IN',
    customer: 'Bethel Mekonnen',
    table: 'T-01',
    waiter: 'Sara Wolde',
    items: [{ name: 'Beyaynetu Fasting Platter', quantity: 2, price: 205 }],
    subtotal: 410.0,
    vat: 61.5,
    serviceCharge: 41.0,
    total: 512.5,
    status: 'Cancelled',
    paymentMethod: 'Unpaid',
    time: '13:30',
  },
];

export const MANAGER_DEMO_LOW_STOCK_ITEMS = [
  { name: 'Berbere Spice Blend', current: 1.2, threshold: 3.0, unit: 'kg', urgency: 'URGENT' },
  { name: 'Teff Flour Grade-1', current: 8.0, threshold: 20.0, unit: 'kg', urgency: 'LOW' },
  { name: 'Sidama Coffee Beans', current: 2.4, threshold: 5.0, unit: 'kg', urgency: 'WARNING' },
  { name: 'Niter Kibbeh (Clarified Butter)', current: 1.5, threshold: 4.0, unit: 'kg', urgency: 'URGENT' },
  { name: 'Cooking Oil (Sunflower)', current: 4.0, threshold: 10.0, unit: 'L', urgency: 'LOW' },
];

export const MANAGER_DEMO_POPULAR_FOODS = [
  { name: 'Special Doro Wat', percentage: 32, orders: 142, revenue: 45440, color: 'bg-emerald-500' },
  { name: 'Shekla Tibs Sizzling', percentage: 24, orders: 116, revenue: 34800, color: 'bg-amber-500' },
  { name: 'Kitfo Special (Ayib/Gomen)', percentage: 18, orders: 88, revenue: 26400, color: 'bg-blue-500' },
  { name: 'Shiro Tegabino Claypot', percentage: 15, orders: 72, revenue: 14400, color: 'bg-yellow-500' },
  { name: 'Beyaynetu Veggie Platter', percentage: 11, orders: 54, revenue: 9720, color: 'bg-purple-500' },
];
