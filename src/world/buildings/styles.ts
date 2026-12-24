// What a wall can look like. Pure data: read by the worker (style numbers) and by the material (style table).
// One cell = one window bay wide, one storey high. `o_` layers are the wall itself, `p_` what sits in its opening, `r_` rooms seen through glass (`x_` = the other half of a shop, `m_` = things in its middle), `f_` roofs and floors.

export const LAYERS = [
  'noise', 'glyphs',
  'o_plain', 'o_trim', 'o_end', 'o_conc', 'o_shA', 'o_shB', 'o_shC', 'o_shBack', 'o_shopFr', 'o_hdbCorr', 'o_hdbWin', 'o_hdbWin2', 'o_balc', 'o_condoWin', 'o_curtA', 'o_curtB', 'o_stone', 'o_brise', 'o_ribbon',
  'o_mall', 'o_mallShop', 'o_civUp', 'o_civGr', 'o_indus', 'o_indusGr', 'o_church', 'o_mosque', 'o_temple', 'o_house', 'o_lobby', 'o_base',
  'p_shut0', 'p_shut1', 'p_shut2', 'p_shut3', 'p_deco0', 'p_deco1', 'p_slide0', 'p_slide1', 'p_slide2', 'p_corr0', 'p_corr1', 'p_corr2', 'p_corr3', 'p_balc0', 'p_balc1', 'p_off0', 'p_off1', 'p_off2', 'p_curt0', 'p_curt1',
  'p_civ', 'p_shopGl0', 'p_shopGl1', 'p_shopGl2', 'p_shopOpen', 'p_shopOpen1', 'p_shopRoll', 'p_shopFold', 'p_shopKopi', 'p_load', 'p_lobby', 'p_stained', 'p_louvre',
  'r_shop0', 'r_shop1', 'r_shop2', 'r_shop3', 'r_shop4', 'r_off0', 'r_off1', 'r_lobby', 'r_home', 'x_shop0', 'x_shop1', 'x_shop2', 'x_shop3', 'x_shop4', 'm_0', 'm_1', 'm_2', 'm_3',
  'f_clay', 'f_flat', 'f_metal', 'f_green', 'f_tiles',
  'a_0', 'a_1', 'a_2', 'a_3',
] as const;
export type Layer = (typeof LAYERS)[number];
export const L = Object.fromEntries(LAYERS.map((n, i) => [n, i])) as Record<Layer, number>;

/** Bits of Style.mode, read in the shader. */
export const M = { OPEN: 2048, COAT: 1, BALU: 2, RAIL: 4, FLIP: 8, SHOP: 16, TUBE: 32, FLAT: 64, SCREEN: 128, GLYPH: 256, FLOORS: 512, NOSIDES: 1024 } as const;

export interface Style {
  rect: [number, number, number, number];  // the opening: x0, y0 (from the floor), x1, y1, as parts of the cell
  depth: number;                           // metres from wall face to what sits in the opening
  outer: Layer; pane?: Layer; panes?: number; room?: Layer; rooms?: number; roomD?: number;
  mode?: number;
  lit?: number;                            // share of windows with a light on at night
  dirt?: number; rough?: number;
}
const S = <T extends Record<string, Style>>(t: T) => t;
const none: [number, number, number, number] = [0, 0, 0, 0];
export const STYLES = S({
  plain: { rect: none, depth: 0, outer: 'o_plain', dirt: 0.7 },
  trim: { rect: none, depth: 0, outer: 'o_trim', dirt: 0.5 },
  end: { rect: none, depth: 0, outer: 'o_end', dirt: 0.75 },
  conc: { rect: none, depth: 0, outer: 'o_conc', dirt: 0.5 },
  shA: { rect: [0.2, 0.13, 0.8, 0.68], depth: 0.2, outer: 'o_shA', pane: 'p_shut0', panes: 4, mode: M.FLIP, lit: 0.45, dirt: 0.5 },
  shB: { rect: [0.17, 0.2, 0.83, 0.76], depth: 0.2, outer: 'o_shB', pane: 'p_shut0', panes: 4, mode: M.FLIP, lit: 0.45, dirt: 0.6 },
  shC: { rect: [0.05, 0.34, 0.95, 0.76], depth: 0.26, outer: 'o_shC', pane: 'p_deco0', panes: 2, room: 'r_home', rooms: 1, roomD: 2.5, lit: 0.5, dirt: 0.6 },
  shBack: { rect: [0.24, 0.36, 0.76, 0.76], depth: 0.12, outer: 'o_shBack', pane: 'p_slide0', panes: 3, lit: 0.3, dirt: 1 },
  shopGlass: { rect: [0.03, 0.02, 0.97, 0.82], depth: 0.1, outer: 'o_shopFr', pane: 'p_shopGl0', panes: 3, room: 'r_shop0', rooms: 5, roomD: 2.8, mode: M.SHOP, lit: 0.9, dirt: 0.2 },
  shopOpen: { rect: [0.03, 0.02, 0.97, 0.82], depth: 0.1, outer: 'o_shopFr', pane: 'p_shopOpen', panes: 2, room: 'r_shop0', rooms: 5, roomD: 3.4, mode: M.SHOP | M.OPEN, lit: 1, dirt: 0.2 },
  shopRoll: { rect: [0.03, 0.02, 0.97, 0.82], depth: 0.12, outer: 'o_shopFr', pane: 'p_shopRoll', panes: 1, dirt: 0.4 },
  shopFold: { rect: [0.03, 0.02, 0.97, 0.82], depth: 0.12, outer: 'o_shopFr', pane: 'p_shopFold', panes: 1, room: 'r_home', rooms: 1, roomD: 3, mode: M.SHOP, lit: 0.6, dirt: 0.3 },
  shopKopi: { rect: [0.03, 0.02, 0.97, 0.82], depth: 0.1, outer: 'o_shopFr', pane: 'p_shopKopi', panes: 1, room: 'r_shop2', rooms: 1, roomD: 4.5, mode: M.SHOP | M.OPEN, lit: 1, dirt: 0.2 },
  hdbCorr: { rect: [0, 0.4, 1, 0.9], depth: 1.45, outer: 'o_hdbCorr', pane: 'p_corr0', panes: 4, mode: M.TUBE | M.NOSIDES, lit: 0.45, dirt: 0.6 },
  hdbWin: { rect: [0.14, 0.36, 0.86, 0.85], depth: 0.14, outer: 'o_hdbWin', pane: 'p_slide0', panes: 3, mode: M.FLIP, lit: 0.5, dirt: 0.7 },
  hdbWin2: { rect: [0.36, 0.4, 0.9, 0.85], depth: 0.14, outer: 'o_hdbWin2', pane: 'p_slide0', panes: 3, mode: M.FLIP, lit: 0.45, dirt: 0.7 },
  balc: { rect: [0.05, 0.08, 0.95, 0.93], depth: 1.3, outer: 'o_balc', pane: 'p_balc0', panes: 2, room: 'r_home', rooms: 1, roomD: 3, mode: M.BALU | M.FLIP, lit: 0.5, dirt: 0.35 },
  balcRail: { rect: [0.05, 0.08, 0.95, 0.93], depth: 1.2, outer: 'o_balc', pane: 'p_balc0', panes: 2, room: 'r_home', rooms: 1, roomD: 3, mode: M.RAIL | M.FLIP, lit: 0.5, dirt: 0.6 },
  condoWin: { rect: [0.1, 0.22, 0.9, 0.86], depth: 0.16, outer: 'o_condoWin', pane: 'p_slide0', panes: 3, mode: M.FLIP, lit: 0.5, dirt: 0.4 },
  curtA: { rect: [0.03, 0.26, 0.97, 0.985], depth: 0.07, outer: 'o_curtA', pane: 'p_curt0', panes: 2, room: 'r_off0', rooms: 2, roomD: 4.5, mode: M.COAT | M.FLOORS, lit: 0.42, dirt: 0.05, rough: 0.35 },
  curtB: { rect: [0.012, 0.03, 0.988, 0.985], depth: 0.03, outer: 'o_curtB', pane: 'p_curt0', panes: 2, room: 'r_off0', rooms: 2, roomD: 4.5, mode: M.COAT | M.FLOORS, lit: 0.42, dirt: 0.03, rough: 0.3 },
  stone: { rect: [0.17, 0.2, 0.83, 0.82], depth: 0.38, outer: 'o_stone', pane: 'p_off0', panes: 3, room: 'r_off0', rooms: 2, roomD: 4, mode: M.FLOORS, lit: 0.4, dirt: 0.3, rough: 0.6 },
  brise: { rect: [0.07, 0.12, 0.93, 0.93], depth: 0.85, outer: 'o_brise', pane: 'p_off0', panes: 3, room: 'r_off0', rooms: 2, roomD: 4, mode: M.FLOORS, lit: 0.35, dirt: 0.9 },
  ribbon: { rect: [0, 0.38, 1, 0.86], depth: 0.18, outer: 'o_ribbon', pane: 'p_off0', panes: 3, room: 'r_off0', rooms: 2, roomD: 4, mode: M.FLOORS | M.NOSIDES, lit: 0.4, dirt: 0.6 },
  mall: { rect: none, depth: 0, outer: 'o_mall', dirt: 0.12, rough: 0.45 },
  mallShop: { rect: [0.015, 0.0, 0.985, 0.8], depth: 0.15, outer: 'o_mallShop', pane: 'p_shopGl0', panes: 3, room: 'r_shop0', rooms: 5, roomD: 4.5, mode: M.SHOP, lit: 1, dirt: 0.1, rough: 0.45 },
  civUp: { rect: [0.29, 0.14, 0.71, 0.62], depth: 0.28, outer: 'o_civUp', pane: 'p_civ', panes: 1, mode: 0, lit: 0.35, dirt: 0.4 },
  civGr: { rect: [0.3, 0.16, 0.7, 0.72], depth: 0.35, outer: 'o_civGr', pane: 'p_civ', panes: 1, lit: 0.4, dirt: 0.6 },
  indus: { rect: [0.05, 0.36, 0.95, 0.84], depth: 0.2, outer: 'o_indus', pane: 'p_louvre', panes: 1, room: 'r_off1', rooms: 1, roomD: 5, mode: M.FLOORS, lit: 0.3, dirt: 1 },
  indusGr: { rect: [0.08, 0.0, 0.92, 0.8], depth: 0.4, outer: 'o_indusGr', pane: 'p_load', panes: 1, lit: 0, dirt: 1 },
  church: { rect: [0.34, 0.16, 0.66, 0.6], depth: 0.25, outer: 'o_church', pane: 'p_stained', panes: 1, lit: 0.8, dirt: 0.5 },
  mosque: { rect: [0.3, 0.08, 0.7, 0.58], depth: 0.3, outer: 'o_mosque', pane: 'p_stained', panes: 1, lit: 0.8, dirt: 0.3 },
  temple: { rect: [0.14, 0.04, 0.86, 0.74], depth: 0.5, outer: 'o_temple', pane: 'p_shopFold', panes: 1, lit: 0.8, mode: M.SHOP, dirt: 0.3 },
  house: { rect: [0.2, 0.26, 0.8, 0.76], depth: 0.16, outer: 'o_house', pane: 'p_slide0', panes: 3, mode: M.FLIP, lit: 0.5, dirt: 0.5 },
  lobby: { rect: [0.03, 0.0, 0.97, 0.88], depth: 0.25, outer: 'o_lobby', pane: 'p_lobby', panes: 1, room: 'r_lobby', rooms: 1, roomD: 6, mode: M.SHOP, lit: 1, dirt: 0.1, rough: 0.35 },
  base: { rect: [0.3, 0.52, 0.7, 0.78], depth: 0.1, outer: 'o_base', pane: 'p_louvre', panes: 1, lit: 0, dirt: 0.5, rough: 0.7 },
  clay: { rect: none, depth: 0, outer: 'f_clay', mode: M.FLAT, dirt: 0.8 },
  flat: { rect: none, depth: 0, outer: 'f_flat', mode: M.FLAT, dirt: 1 },
  metal: { rect: none, depth: 0, outer: 'f_metal', mode: M.FLAT, dirt: 0.5, rough: 0.45 },
  green: { rect: none, depth: 0, outer: 'f_green', mode: M.FLAT, dirt: 0.2 },
  tiles: { rect: none, depth: 0, outer: 'f_tiles', mode: M.FLAT, dirt: 0.3, rough: 0.35 },
  screen: { rect: none, depth: 0, outer: 'a_0', panes: 4, mode: M.SCREEN, rough: 0.3 },
  glyph: { rect: none, depth: 0, outer: 'o_end', mode: M.GLYPH, dirt: 0.75 },
});
export type StyleName = keyof typeof STYLES;
export const STYLE_NAMES = Object.keys(STYLES) as StyleName[];
export const ST = Object.fromEntries(STYLE_NAMES.map((n, i) => [n, i])) as Record<StyleName, number>;

/** Characters in the `glyphs` layer, 4 x 4, left to right, top to bottom. */
export const GLYPHS = '0123456789ABCDEF';

// ---- paint
export const PAINT = {
  shop: [0xf0d99c, 0xe8b7a0, 0xa3cfb0, 0x9cc4d8, 0xf4e6c4, 0xeab36e, 0xc7b2d6, 0xf4efe2, 0x74b3a4, 0xdba544, 0x6197ba, 0xdc8670, 0xcfd9a4, 0xefc4c8, 0xb0d6cf, 0xcf7a52],
  shutter: [0x285844, 0x24746e, 0x633c29, 0x2f6190, 0xeae3d0, 0x742830, 0x36454c, 0x7f9150, 0xaa4a32, 0x1f4a57],
  hdbBase: [0xf0e8d8, 0xf5f1ea, 0xe8dcc6, 0xeee2c8, 0xe2e6e4],
  hdbAccent: [0xe07c44, 0x5a92c6, 0x74ae72, 0xdfa736, 0xc75a56, 0x8f7cbe, 0x3d94a5, 0xd56c8b, 0xad7a4e],
  condo: [0xefe9dc, 0xe2d8c4, 0xd6cfc2, 0xeadcc0, 0xe6cfb2, 0xc8cfd0, 0xd9c2a8],
  condoAccent: [0xa07350, 0x71828a, 0xab6248, 0x5f8684, 0xc49c62, 0x4f6168],
  glass: [0x8fabb0, 0x86a29e, 0x98a7b0, 0x7e97a8, 0x93a896, 0xa9b0ae, 0x71909a, 0xa89a84],
  stone: [0xc8b49a, 0xd8cdb8, 0xb39a82, 0xc0bcb0, 0xa38b78, 0xdfd2ba, 0x9c8f86],
  conc: [0xd0c4aa, 0xdbd0b8, 0xbdb29a, 0xe4d8bc, 0xc9b08c, 0xb9b8ac],
  mall: [0xe8e2d6, 0xcbd0d2, 0xd9c7ae, 0xb2b8bc, 0xefe9dc],
  walkup: [0xf0deb8, 0xe6c49c, 0xc4d8c6, 0xf0e6d0, 0xdcbc94, 0xe4ae90, 0xbfd2dc, 0xecd68e, 0xe9d2cc],
  roofClay: [0xb8613c, 0xa9553a, 0xc26d42, 0x9c5236, 0xb56a48, 0xa65f45],
  roofFlat: [0xb9b5ab, 0xa9a8a3, 0xc4beb0, 0x9fa19e, 0xb3a898, 0x93a093],
  white: [0xf6f4ee, 0xf3efe4, 0xefece6],
} as const;
