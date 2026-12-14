export interface SlideSpec {
  id: string;
  name: string;
  pill: string;
  headLine1: string;
  headLine2: string;
  bodyLine1: string;
  bodyLine2: string;
  alt: string;
  plateUrl: string;
  beforeUrl: string;
  videoUrl: string;
  preload: 'auto' | 'metadata';
  priceToman: number;
  packLabel: string;
  notes: string[];
  details: { label: string; value: string }[];
  story: string;
  vy: string;
  vs: string;
  colors: {
    stage: string;
    ink: string;
    muted: string;
    pill: string;
    fill: string;
    fillInk: string;
    line: string;
    lineInk: string;
    navInk: string;
  };
}

export interface CafeCategory {
  id: string;
  label: string;
  subtitle: string;
  items: {
    id: string;
    name: string;
    description: string;
    priceToman: number;
    tag?: string;
    slideIdx?: number;
  }[];
}

const RESULT_BASE = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/';

function higgsImage(filename: string, width: number): string {
  const raw = `${RESULT_BASE}${filename}`;
  return `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(raw)}&w=${width}&q=85`;
}

export const SLIDES: SlideSpec[] = [
  {
    id: 'night-brew',
    name: 'نایت برو',
    pill: 'دم‌آوری آرام شبانه',
    headLine1: 'نایت',
    headLine2: 'برو',
    bodyLine1: 'قهوه سرددم گیرا و مخملی، ساخته شده برای ساعت‌های دیرهنگام شب.',
    bodyLine2: 'اسیدیته کمتر. طعمی عمیق‌تر.',
    alt: 'قوطی نایت برو نوکتورن در کنار لیوان آیس کافی با تکه‌های یخ و دانه‌های معلق قهوه',
    plateUrl: higgsImage('hf_20261207_100911_51b2fc42-b0ba-407a-9eeb-28b15bf816d4.png', 2048),
    beforeUrl: higgsImage('hf_20261207_170409_496bb6ca-6c0d-4197-951a-e70c7912f5d8.png', 1920),
    videoUrl: `${RESULT_BASE}hf_20261207_171126_15e61ce1-6cae-42cf-b9b6-e20890026358.mp4`,
    preload: 'auto',
    vy: '0.185%',
    vs: '0.9975',
    priceToman: 185000,
    packLabel: 'قوطی ۳۳۰ میلی‌لیتر',
    notes: ['شکلات تلخ ۷۰٪', 'فندق برشته', 'کارامل تیره'],
    details: [
      { label: 'زمان دم‌آوری', value: '۱۸ ساعت فیلتر سرد' },
      { label: 'خاستگاه دانه', value: 'ترکیب هویلا و سیدامو' },
      { label: 'کافئین', value: '۱۸۵ میلی‌گرم در هر قوطی' },
      { label: 'کالری', value: '۵ کیلوکالری · بدون شکر' },
    ],
    story:
      'دم‌آوری‌شده در طول شب با آب کوهستانی خنک تا شیرینی طبیعی کاکائو استخراج شود و تلخی و اسیدیته اضافی در صافی بماند. خالص، شفاف و مناسب سرو روی یخ.',
    colors: {
      stage: '#04070e',
      ink: '#e2e8ef',
      muted: '#c4ccd7',
      pill: '#cf9e61',
      fill: '#d0a473',
      fillInk: '#15100a',
      line: '#cf9e61',
      lineInk: '#ffffff',
      navInk: '#ffffff',
    },
  },
  {
    id: 'cold-cream',
    name: 'کُلد کریم',
    pill: 'کرم وانیل شیرین',
    headLine1: 'کُلد',
    headLine2: 'کریم',
    bodyLine1: 'خامه ابریشمی وانیل ماداگاسکار درهم‌تنیده با قهوه سرددم آرام.',
    bodyLine2: 'نرم، لطیف و خنک.',
    alt: 'قوطی کُلد کریم نوکتورن در کنار لیوان آیس کافی با جریان خامه، یخ و غلاف وانیل',
    plateUrl: higgsImage('hf_20261207_100950_60a756f6-7fc8-4ccd-9cbd-0de684c1e8c1.png', 2048),
    beforeUrl: higgsImage('hf_20261207_170412_91af67a7-5b84-4fc2-9424-430922c7bcd8.png', 1920),
    videoUrl: `${RESULT_BASE}hf_20261207_171129_335a7aa6-dc67-4871-bf0c-3f650ed4e3ef.mp4`,
    preload: 'metadata',
    vy: '0.185%',
    vs: '0.9975',
    priceToman: 198000,
    packLabel: 'قوطی ۳۳۰ میلی‌لیتر',
    notes: ['وانیل ماداگاسکار', 'خامه شیرین مخملی', 'کاکائو برشته'],
    details: [
      { label: 'زمان دم‌آوری', value: '۱۸ ساعت فیلتر سرد' },
      { label: 'ترکیب طعم', value: 'غلاف وانیل و خامه تازه' },
      { label: 'کافئین', value: '۱۵۵ میلی‌گرم در هر قوطی' },
      { label: 'کالری', value: '۹۰ کیلوکالری · شیرینی ملایم' },
    ],
    story:
      'خامه شیرین مخملی طعم‌دارشده با غلاف کامل وانیل ماداگاسکار که به‌آرامی در کُلد برو تیره و کم‌اسید رگه می‌اندازد و بافتی ابریشمی می‌سازد.',
    colors: {
      stage: '#c3cdd7',
      ink: '#03050e',
      muted: '#3b4352',
      pill: '#8a5d28',
      fill: '#cf9e61',
      fillInk: '#15100a',
      line: '#03050e',
      lineInk: '#03050e',
      navInk: '#03050e',
    },
  },
  {
    id: 'caramel-dusk',
    name: 'کارامل داسک',
    pill: 'کارامل نمکی طلایی',
    headLine1: 'کارامل',
    headLine2: 'داسک',
    bodyLine1: 'کارامل طلایی ذوب‌شده در دل قهوه‌ای تیره، مخملی و خوش‌عطر.',
    bodyLine2: 'غنی، یکدست و دل‌نشین.',
    alt: 'قوطی کارامل داسک نوکتورن در کنار لیوان آیس کافی با سس کارامل، دانه قهوه و مکعب‌های کارامل',
    plateUrl: higgsImage('hf_20261207_100953_8fcb15c8-0bf8-42f4-9af1-5aa97c9dafa4.png', 2048),
    beforeUrl: higgsImage('hf_20261207_170414_3c6580f1-b6de-4bd3-8850-3a37d28d9068.png', 1920),
    videoUrl: `${RESULT_BASE}hf_20261207_171132_e50ba198-be5e-4477-9661-dfc3e41d5d9d.mp4`,
    preload: 'metadata',
    vy: '0.37%',
    vs: '0.9975',
    priceToman: 198000,
    packLabel: 'قوطی ۳۳۰ میلی‌لیتر',
    notes: ['شکر قهوه‌ای کاراملی', 'نمک دریایی', 'اسپرسو دارک رُست'],
    details: [
      { label: 'زمان دم‌آوری', value: '۲۰ ساعت دوبار فیلترشده' },
      { label: 'پایان طعم', value: 'کارامل کهربایی نمکی' },
      { label: 'کافئین', value: '۱۶۵ میلی‌گرم در هر قوطی' },
      { label: 'کالری', value: '۹۵ کیلوکالری · کارامل دست‌ساز' },
    ],
    story:
      'شکر نیشکر کاراملی‌شده با حرارت ملایم و پینچی نمک دریایی که عمق دودی و غنی تیره‌ترین رُست شبانه نوکتورن را به تعادل می‌رساند.',
    colors: {
      stage: '#0a0500',
      ink: '#f3e9de',
      muted: '#d2c4b4',
      pill: '#d9a86c',
      fill: '#d0a473',
      fillInk: '#15100a',
      line: '#cf9e61',
      lineInk: '#ffffff',
      navInk: '#ffffff',
    },
  },
];

export const CAFE_CATEGORIES: CafeCategory[] = [
  {
    id: 'cold-brew',
    label: 'کُلد برو',
    subtitle: 'سری اختصاصی قوطی‌های ۱۸ تا ۲۰ ساعته نوکتورن',
    items: [
      {
        id: 'night-brew',
        name: 'کُلد برو نایت برو',
        description: 'خالص و بدون شکر · نت شکلات تلخ و فندق برشته',
        priceToman: 185000,
        tag: 'پرفروش',
        slideIdx: 0,
      },
      {
        id: 'cold-cream',
        name: 'کُلد برو کُلد کریم',
        description: 'همراه با خامه وانیل ماداگاسکار · بافت مخملی',
        priceToman: 198000,
        tag: 'محبوب کافه',
        slideIdx: 1,
      },
      {
        id: 'caramel-dusk',
        name: 'کُلد برو کارامل داسک',
        description: 'ترکیب کارامل نمکی طلایی و رُست تیره شبانه',
        priceToman: 198000,
        tag: 'ویژه غروب',
        slideIdx: 2,
      },
    ],
  },
  {
    id: 'espresso-bar',
    label: 'اسپرسو بار',
    subtitle: 'عصاره‌گیری تازه با دانه‌های تک‌خاستگاه و دبل‌رُست کافه',
    items: [
      {
        id: 'esp-double',
        name: 'دبل اسپرسو نوکتورن',
        description: 'کرمای غلیظ فندقی با پس‌طعم کاکائو تیره',
        priceToman: 115000,
        tag: 'کلاسیک',
      },
      {
        id: 'esp-cortado',
        name: 'کورتادو مخملی',
        description: 'تساوی دبل اسپرسو و فوم شیر گرم ابریشمی',
        priceToman: 145000,
      },
      {
        id: 'esp-flatwhite',
        name: 'فلت وایت تخصصی',
        description: 'ریسترتو دبل با میکروفوم لطیف و متعادل',
        priceToman: 158000,
      },
    ],
  },
  {
    id: 'iced-drinks',
    label: 'نوشیدنی‌های سرد',
    subtitle: 'سرو روی یخ شفاف دست‌تراش برای ساعات گرم و دیرهنگام',
    items: [
      {
        id: 'iced-spanish',
        name: 'آیس اسپنش لاته',
        description: 'اسپرسو سرد، شیر خنک و شیرعسلی کاراملی‌شده',
        priceToman: 175000,
        tag: 'پرطرفدار',
      },
      {
        id: 'iced-tonic',
        name: 'اسپرسو تونیک مرکبات',
        description: 'کُلد برو غلیظ، تونیک گازدار و پوست پرتقال خونی',
        priceToman: 168000,
      },
      {
        id: 'iced-caramel',
        name: 'آیس کارامل ماکیاتو',
        description: 'شیر سرد، وانیل تازه و کارامل نمکی خانگی',
        priceToman: 182000,
      },
    ],
  },
  {
    id: 'matcha-botanicals',
    label: 'ماچا و دمنوش',
    subtitle: 'چای‌های سرامونیک ژاپنی و دم‌نوش‌های گیاهی سرد و گرم',
    items: [
      {
        id: 'matcha-cloud',
        name: 'آیس ماچا کلود لاته',
        description: 'ماچا درجه یک اوجی ژاپن با فوم خامه وانیلی سرد',
        priceToman: 210000,
        tag: 'جدید',
      },
      {
        id: 'hibiscus-fizz',
        name: 'کُلد اینفیوژن چای ترش و رزماری',
        description: 'دم‌آوری سرد ۱۲ ساعته با عطر ملایم مرکبات',
        priceToman: 148000,
      },
      {
        id: 'cascara-sparkle',
        name: 'کاسکارا اسپارکلینگ',
        description: 'پوسته خشک میوه قهوه با حباب ملایم و عسل طبیعی',
        priceToman: 162000,
      },
    ],
  },
  {
    id: 'bakery-pastries',
    label: 'کیک و شیرینی',
    subtitle: 'پخت روزانه در قنادی کافه برای همراهی با قهوه سرددم',
    items: [
      {
        id: 'pastry-croissant',
        name: 'کروسان کره فرانسوی',
        description: 'لایه لایه، ترد و برشته با کره طبیعی',
        priceToman: 135000,
        tag: 'پخت روز',
      },
      {
        id: 'pastry-tart',
        name: 'تارت گاناش شکلات تلخ',
        description: 'شکلات ۷۰٪ بلژیکی با نمک دریایی و بیسکویت کاکائویی',
        priceToman: 178000,
      },
      {
        id: 'pastry-babka',
        name: 'بابکا دارچین و کارامل',
        description: 'نان بافته‌شده نرم با شربت کارامل کهربایی',
        priceToman: 155000,
      },
    ],
  },
];

export function formatToman(amount: number): string {
  return `${amount.toLocaleString('fa-IR')} تومان`;
}
