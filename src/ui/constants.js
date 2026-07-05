// Dimensions internes du jeu (résolution logique, mise à l'échelle par Phaser)
export const W = 680;
export const H = 760;

export const CELL = 70;
export const BOARD = CELL * 8; // 560
export const BOARD_X = (W - BOARD) / 2; // 60
export const BOARD_Y = 132;

// Palette DarioCraft + échiquier
export const CSS = {
  bg: '#0a0a0f',
  accent: '#6C63FF',
  accent2: '#8b85ff',
  text: '#e8e8f0',
  muted: '#8888aa',
  white: '#ffffff',
};

export const COLORS = {
  bg: 0x0a0a0f,
  panel: 0x14141f,
  accent: 0x6c63ff,
  accent2: 0x8b85ff,
  lightSq: 0xd7ac7f, // brun clair (fallback / teinte)
  darkSq: 0x8a5a3c, // brun foncé (fallback / teinte)
  moveDot: 0x6c63ff,
  select: 0xf6c945, // surbrillance case sélectionnée
  lastMove: 0xf6c945,
  check: 0xe14b4b,
};

export const FONTS = {
  title: 'Syne, Arial, sans-serif',
  body: 'DM Sans, Arial, sans-serif',
};

export const PIECE_KEYS = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP'];
