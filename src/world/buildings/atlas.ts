// Where things sit in the detail texture: 6 square pages. Pure data, shared by the worker (uv) and the painter.
export interface Region { l: number; x: number; y: number; w: number; h: number }   // page, then 0..1024 px, y down
export const PAGES = 6;
type Sign = [main: string, sub: string, bg: string, fg: string, look: 'box' | 'wood' | 'neon' | 'band' | 'paint', icon?: string];
/** 48 shop fascias, 512 x 128 each, three pages. All invented. */
export const SIGNS: Sign[] = [
  ['Ah Seng Kopitiam', '阿成咖啡店  EST. 1962', '#b3261e', '#ffe27a', 'box', '☕'], ['Maju Provision Shop', '进步杂货  KEDAI RUNCIT', '#f4f0e2', '#1d4f91', 'band'], ['Lim Tyre & Battery', '林氏轮胎电池  24 HR', '#f2c21a', '#16181c', 'box'], ['Durian 99', '榴莲 · MAO SHAN WANG', '#2f6b2c', '#ffe94d', 'box'],
  ['Bubble Bear', '泡泡熊奶茶  FRESH MILK TEA', '#f6cfd6', '#7a3b2e', 'box'], ['Raja Money Changer', 'பண மாற்று  BEST RATE', '#0f3f7a', '#ffd84a', 'box', '$'], ['HUAT AH! 4D', '发啊! 大彩  QUICK PICK', '#c8201e', '#ffffff', 'band'], ['Sunny Maid Agency', '阳光女佣  2ND FLOOR', '#ffffff', '#d2452d', 'band'],
  ['Kool Man Aircon', 'SERVICING · 冷气维修 · CHEMICAL WASH', '#1f7fc0', '#ffffff', 'box', '❄'], ['陈振发药行', 'TAN CHIN HUAT MEDICAL HALL', '#4a2414', '#e2b64a', 'wood'], ['Nasi Padang Mak Timah', 'MASAKAN KAMPUNG · SEDAP!', '#1f6b45', '#fff3c4', 'box'], ['Banana Leaf Corner', 'வாழை இலை உணவகம்', '#2c7a35', '#ffdf4a', 'band'],
  ['Kedai Kain Aminah', 'BATIK · SONGKET · SARUNG', '#5b2a6b', '#f4d58a', 'box'], ['Goh Hardware & Paint', '吴五金  LOCKS · KEYS CUT', '#f5f1e6', '#b3261e', 'paint'], ['Happy Cut $12', '快剪 · NO APPOINTMENT', '#16181c', '#ff5a4a', 'neon'], ['金凤珠宝', 'GOLDEN PHOENIX JEWELLERY', '#7c1420', '#f2cf6a', 'box'],
  ['Lucky Star KTV', '幸运星  OPEN TILL LATE', '#170f2a', '#ff4fb0', 'neon'], ['Uncle Bob Chicken Rice', '海南鸡饭', '#ffffff', '#c8201e', 'band'], ['德记烧腊', 'TECK KEE ROAST MEAT', '#b3261e', '#ffffff', 'box'], ['Saravana Textiles', 'சரவணா புடவைகள்  SAREES', '#a3195b', '#ffe27a', 'box'],
  ['Priya Beauty', 'பிரியா அழகு நிலையம்  THREADING', '#e9559a', '#ffffff', 'box'], ['Ananda Flower Shop', 'பூமாலை  GARLANDS', '#f08a1d', '#ffffff', 'band'], ['老街肉骨茶', 'OLD STREET BAK KUT TEH', '#3a1c12', '#f2dfb0', 'wood'], ['Kim Bee Bakery', '金美面包  FRESH DAILY', '#f7e6c0', '#8a4a1e', 'paint'],
  ['Sing Soon Watch Co.', '新顺钟表', '#203a34', '#e8d9a8', 'wood'], ['Phone Doctor', '手机维修  SCREEN IN 20 MIN', '#ffffff', '#1576c2', 'band'], ['Mohan & Sons Tailors', 'SUITS IN 24 HOURS', '#1c2233', '#e9e1cc', 'box'], ['永发香烛', 'WING FATT JOSS PAPER', '#d43a22', '#ffd23f', 'paint'],
  ['Meow Meow House', 'CAT CAFE', '#f3e3d3', '#4a3a55', 'box'], ['Slow Drip', 'COFFEE ROASTERS', '#ece7dc', '#22262a', 'box'], ['Bunk & Breakfast', 'BACKPACKERS HOSTEL', '#2b3a3f', '#f0b84a', 'box'], ['Chua & Partners', 'ADVOCATES · SOLICITORS', '#dfe3e2', '#24303c', 'box'],
  ['足浴 Foot Reflexology', '60 MIN $38', '#6a1f3a', '#ffd9a0', 'neon'], ['Good Sight Optical', '好视力眼镜', '#ffffff', '#1f8a6a', 'band'], ['Pasar Mini Mart', '24 JAM · 24小时 · 24 மணி', '#0f7a4a', '#ffffff', 'box'], ['Selera Kampung', 'RESTORAN · ROTI PRATA', '#f2b21a', '#5a1a10', 'box'],
  ['Briyani King', 'பிரியாணி ராஜா  DUM BRIYANI', '#8a1a1a', '#ffd24a', 'box'], ['成发海鲜', 'SENG HUAT SEAFOOD · ZI CHAR', '#c22a1e', '#fff1c2', 'neon'], ['Laundry Mama', 'WASH · DRY · FOLD', '#7fd0e0', '#153a52', 'box'], ['张记画框', 'TEONG KEE FRAMES', '#efe6d0', '#3a2a1c', 'paint'],
  ['Ng Dental Surgery', '黄牙科  LEVEL 2', '#ffffff', '#2a6fb0', 'band'], ['Print Print Copy', '影印 · THESIS BINDING', '#ffd400', '#1a1a1a', 'box'], ['Little Genius Tuition', '小天才补习  PSLE · O · A', '#2f55c0', '#ffee5a', 'box'], ['Pets Kampung', 'FISH · HAMSTER · GROOMING', '#bfe08a', '#24502a', 'box'],
  ['Nonya Rosie Kueh', '娘惹糕  ONDEH-ONDEH', '#1f9a94', '#fff4d0', 'box'], ['Wah Lai Bicycle', '华来脚车  SERVICE', '#f4efe2', '#0f5f3a', 'paint'], ['Satay Boy', 'ARANG · 沙爹 · 10 STICKS', '#d2541e', '#fff0c0', 'box'], ['Siti Hijab House', 'TUDUNG · BAJU KURUNG', '#efd9e2', '#6b2a5a', 'box'],
];
/** Which signs suit which kind of shop. */
export const SUITS: Record<string, number[]> = {
  shopKopi: [0, 10, 17, 18, 22, 35, 37, 46, 0, 23], shopOpen: [1, 3, 13, 27, 34, 45, 24, 2, 23, 6], shopGlass: [4, 7, 8, 14, 25, 26, 28, 29, 31, 33, 38, 40, 41, 42, 43, 44, 16, 32, 15], shopFold: [9, 22, 24, 27, 39, 30, 31, 29], shopRoll: [2, 8, 13, 45, 6, 38, 16],
  indian: [5, 11, 19, 20, 21, 36, 34, 25, 19, 11, 15], malay: [10, 12, 35, 46, 47, 26, 29, 12, 28], chinese: [9, 15, 18, 22, 27, 37, 39, 24, 0, 32],
};
export const fascia = (i: number): Region => ({ l: Math.floor(i / 16), x: (i % 2) * 512, y: Math.floor((i % 16) / 2) * 128, w: 512, h: 128 });
/** 8 tall signs and 16 square ones share page 3 */
export const TALL: [string, string, string, string][] = [['茶', 'TEA HOUSE', '#5a2418', '#f2cf7a'], ['药', 'MEDICAL', '#0f5f3a', '#ffffff'], ['宿', 'HOTEL', '#c8201e', '#ffffff'], ['歌', 'KTV 2F', '#1a1030', '#ff5ab8'], ['足', 'FOOT SPA', '#7a1f4a', '#ffe0a0'], ['酒', 'BAR', '#101418', '#5ae0ff'], ['பூ', 'FLOWERS', '#f08a1d', '#ffffff'], ['当', 'PAWN', '#b3261e', '#ffe27a']];
export const SQUARE: [string, string, string, string][] = [['4D', 'HUAT', '#c8201e', '#fff'], ['TEH', 'O KOSONG', '#d2741e', '#fff'], ['KOPI', '咖啡', '#5a2a1a', '#ffe0a0'], ['CUT', '$12', '#fff', '#c8201e'], ['当', 'PAWN', '#b3261e', '#ffd84a'], ['茶', 'TEA', '#2c5a3a', '#f4e8c0'], ['HALAL', 'FOOD', '#1f7a45', '#fff'], ['FIX', 'PHONE', '#1576c2', '#fff'], ['FX', 'CASH', '#0f3f7a', '#ffd84a'], ['ROOM', 'FROM $45', '#f0b84a', '#22262a'], ['SPA', '2ND FLR', '#7a1f4a', '#ffe0c0'], ['饭', 'RICE', '#fff', '#b3261e'], ['24H', 'OPEN', '#0f7a4a', '#fff'], ['KEYS', 'CUT', '#f2c21a', '#16181c'], ['BEER', '$8', '#101418', '#ffc93a'], ['榴莲', 'SEDAP', '#2f6b2c', '#ffe94d']];
export const tall = (i: number): Region => ({ l: 3, x: i * 128, y: 0, w: 128, h: 512 });
export const square = (i: number): Region => ({ l: 3, x: (i % 8) * 128, y: 512 + (i >> 3) * 128, w: 128, h: 128 });
export const AWNINGS = 4;
export const awning = (i: number): Region => ({ l: 3, x: i * 256, y: 768, w: 256, h: 128 });
/** page 4: small things, 128 px each */
export const PROPS = ['white', 'plantA', 'plantB', 'plantC', 'palm', 'shirt', 'tee', 'towel', 'sarong', 'pants', 'dress', 'sheet', 'louvre', 'aircon', 'fan', 'fruitA', 'fruitB', 'veg', 'sacks', 'cartons', 'tins', 'toys', 'posterA', 'posterB', 'posterC', 'menu', 'doorSteel', 'doorWood', 'letterbox', 'notice', 'lantern', 'wheel', 'mesh', 'vent', 'meter', 'cloth', 'altar', 'vending', 'stain', 'rust', 'flag', 'books', 'flowers', 'crate', 'board'] as const;
export type Prop = (typeof PROPS)[number];
const at = Object.fromEntries(PROPS.map((n, i) => [n, i])) as Record<Prop, number>;
export const prop = (n: Prop): Region => ({ l: 4, x: (at[n] % 8) * 128, y: (at[n] >> 3) * 128, w: 128, h: 128 });
/** page 5: letters for building names. Widths are thousandths of the letter height. */
export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&'.,-/()@+é";
const WIDE = [722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 722, 238, 278, 278, 333, 278, 333, 333, 975, 584, 556];
/** Pictures with a plain back: boards and posters, not leaves, cloth or lanterns. */
const BOARDS: Region[] = (['posterA', 'posterB', 'posterC', 'menu', 'notice', 'board', 'doorSteel', 'doorWood'] as Prop[]).map(prop);
export const plainBack = (r: Region): boolean => r.l < 3 || r.l === 5 || (r.l === 3 && r.y < 768) || BOARDS.some((b) => b.x === r.x && b.y === r.y && r.l === 4);
export const letter = (c: string): { r: Region; w: number } | null => { const i = LETTERS.indexOf(c); return i < 0 ? null : { r: { l: 5, x: (i % 10) * 102, y: Math.floor(i / 10) * 102, w: 102, h: 102 }, w: WIDE[i] / 1000 }; };
