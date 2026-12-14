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
  vy: string;
  vs: string;
  price: number;
  packLabel: string;
  notes: string[];
  details: { label: string; value: string }[];
  story: string;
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

const RESULT_BASE = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/';

function higgsImage(filename: string, width: number): string {
  const raw = `${RESULT_BASE}${filename}`;
  return `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(raw)}&w=${width}&q=85`;
}

export const SLIDES: SlideSpec[] = [
  {
    id: 'night-brew',
    name: 'Night Brew',
    pill: 'SLOW STEEPED',
    headLine1: 'Night',
    headLine2: 'Brew',
    bodyLine1: 'Bold, smooth cold brew coffee, crafted for late hours.',
    bodyLine2: 'Less acidity. More flavour.',
    alt: 'Nocturne Night Brew can beside an iced coffee glass with floating ice and coffee beans',
    plateUrl: higgsImage('hf_20261207_100911_51b2fc42-b0ba-407a-9eeb-28b15bf816d4.png', 2048),
    beforeUrl: higgsImage('hf_20261207_170409_496bb6ca-6c0d-4197-951a-e70c7912f5d8.png', 1920),
    videoUrl: `${RESULT_BASE}hf_20261207_171126_15e61ce1-6cae-42cf-b9b6-e20890026358.mp4`,
    preload: 'auto',
    vy: '0.185%',
    vs: '0.9975',
    price: 4.5,
    packLabel: '330ml Tall Can',
    notes: ['70% Dark Chocolate', 'Toasted Hazelnut', 'Clean Molasses'],
    details: [
      { label: 'Steep', value: '18 Hours Cold Filtered' },
      { label: 'Origin', value: 'Huila & Sidamo Blend' },
      { label: 'Caffeine', value: '185 mg per can' },
      { label: 'Calories', value: '5 kcal · Unsweetened' },
    ],
    story:
      'Steeped overnight in chilled mountain water to draw out deep cocoa sweetness while leaving bitter acids behind. Poured black over clear ice.',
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
    name: 'Cold Cream',
    pill: 'SWEET CREAM',
    headLine1: 'Cold',
    headLine2: 'Cream',
    bodyLine1: 'Silky vanilla cream swirled into our slow cold brew.',
    bodyLine2: 'Soft, sweet and chilled.',
    alt: 'Nocturne Cold Cream can beside an iced coffee with a sweet cream swirl, ice and vanilla pods',
    plateUrl: higgsImage('hf_20261207_100950_60a756f6-7fc8-4ccd-9cbd-0de684c1e8c1.png', 2048),
    beforeUrl: higgsImage('hf_20261207_170412_91af67a7-5b84-4fc2-9424-430922c7bcd8.png', 1920),
    videoUrl: `${RESULT_BASE}hf_20261207_171129_335a7aa6-dc67-4871-bf0c-3f650ed4e3ef.mp4`,
    preload: 'metadata',
    vy: '0.185%',
    vs: '0.9975',
    price: 4.9,
    packLabel: '330ml Tall Can',
    notes: ['Madagascar Vanilla', 'Velvet Sweet Cream', 'Roasted Cacao'],
    details: [
      { label: 'Steep', value: '18 Hours Cold Filtered' },
      { label: 'Infusion', value: 'Whole Vanilla Bean & Cream' },
      { label: 'Caffeine', value: '155 mg per can' },
      { label: 'Calories', value: '90 kcal · Lightly Sweetened' },
    ],
    story:
      'Velvety sweet cream steeped with whole Madagascar vanilla pods folds effortlessly through crisp, low-acid dark roast cold brew.',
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
    name: 'Caramel Dusk',
    pill: 'SALTED CARAMEL',
    headLine1: 'Caramel',
    headLine2: 'Dusk',
    bodyLine1: 'Golden caramel folded into dark, velvety cold brew.',
    bodyLine2: 'Rich, smooth and mellow.',
    alt: 'Nocturne Caramel Dusk can beside an iced coffee with caramel drizzle, beans and caramel pieces',
    plateUrl: higgsImage('hf_20261207_100953_8fcb15c8-0bf8-42f4-9af1-5aa97c9dafa4.png', 2048),
    beforeUrl: higgsImage('hf_20261207_170414_3c6580f1-b6de-4bd3-8850-3a37d28d9068.png', 1920),
    videoUrl: `${RESULT_BASE}hf_20261207_171132_e50ba198-be5e-4477-9661-dfc3e41d5d9d.mp4`,
    preload: 'metadata',
    vy: '0.37%',
    vs: '0.9975',
    price: 4.9,
    packLabel: '330ml Tall Can',
    notes: ['Burnt Brown Sugar', 'Sea Salt Flake', 'Dark Espresso Roast'],
    details: [
      { label: 'Steep', value: '20 Hours Double Filtered' },
      { label: 'Finish', value: 'Salted Amber Caramel' },
      { label: 'Caffeine', value: '165 mg per can' },
      { label: 'Calories', value: '95 kcal · Small-Batch Caramel' },
    ],
    story:
      'Slow-caramelised cane sugar and a pinch of Atlantic sea salt temper the bold, smoky depth of our darkest nocturnal roast.',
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
