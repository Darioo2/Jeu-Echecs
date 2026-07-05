// ─────────────────────────────────────────────────────────────────────────────
//  Moteur d'échecs — règles complètes, indépendant de l'affichage
//
//  Représentation :
//   - une pièce = chaîne 2 caractères : couleur ('w'|'b') + type ('P','N','B','R','Q','K')
//   - le plateau = tableau 8×8 : board[row][col], row 0 = rangée 8 (noirs), row 7 = rangée 1 (blancs)
//   - une case vide = null
//   - un coup (move) = { from:[r,c], to:[r,c], piece, capture, promo, castle, ep }
// ─────────────────────────────────────────────────────────────────────────────

export const WHITE = 'w';
export const BLACK = 'b';

export function opponent(color) {
  return color === WHITE ? BLACK : WHITE;
}

export function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

// ─── État initial ────────────────────────────────────────────────────────────

export function initialState() {
  const back = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));

  for (let c = 0; c < 8; c++) {
    board[0][c] = 'b' + back[c]; // rangée 8 (noirs)
    board[1][c] = 'bP';
    board[6][c] = 'wP';
    board[7][c] = 'w' + back[c]; // rangée 1 (blancs)
  }

  return {
    board,
    turn: WHITE,
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    ep: null, // case cible de prise en passant [r,c] ou null
    half: 0, // demi-coups depuis dernière prise/poussée de pion
    full: 1,
  };
}

export function cloneState(s) {
  return {
    board: s.board.map((row) => row.slice()),
    turn: s.turn,
    castling: { ...s.castling },
    ep: s.ep ? [s.ep[0], s.ep[1]] : null,
    half: s.half,
    full: s.full,
  };
}

// ─── Helpers pièces ──────────────────────────────────────────────────────────

export function colorOf(piece) {
  return piece ? piece[0] : null;
}
export function typeOf(piece) {
  return piece ? piece[1] : null;
}

// ─── Détection d'attaque d'une case ──────────────────────────────────────────
//  La case (tr,tc) est-elle attaquée par une pièce de couleur `by` ?

const KNIGHT_OFFSETS = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1],
];
const KING_OFFSETS = [
  [-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1],
];
const ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

export function isSquareAttacked(board, tr, tc, by) {
  // Pions
  if (by === WHITE) {
    // un pion blanc en (tr+1, tc±1) attaque (tr,tc)
    if (inBounds(tr + 1, tc - 1) && board[tr + 1][tc - 1] === 'wP') return true;
    if (inBounds(tr + 1, tc + 1) && board[tr + 1][tc + 1] === 'wP') return true;
  } else {
    if (inBounds(tr - 1, tc - 1) && board[tr - 1][tc - 1] === 'bP') return true;
    if (inBounds(tr - 1, tc + 1) && board[tr - 1][tc + 1] === 'bP') return true;
  }

  // Cavaliers
  for (const [dr, dc] of KNIGHT_OFFSETS) {
    const r = tr + dr, c = tc + dc;
    if (inBounds(r, c) && board[r][c] === by + 'N') return true;
  }

  // Roi adverse
  for (const [dr, dc] of KING_OFFSETS) {
    const r = tr + dr, c = tc + dc;
    if (inBounds(r, c) && board[r][c] === by + 'K') return true;
  }

  // Tour / Dame (orthogonal)
  for (const [dr, dc] of ROOK_DIRS) {
    let r = tr + dr, c = tc + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p === by + 'R' || p === by + 'Q') return true;
        break;
      }
      r += dr; c += dc;
    }
  }

  // Fou / Dame (diagonal)
  for (const [dr, dc] of BISHOP_DIRS) {
    let r = tr + dr, c = tc + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p === by + 'B' || p === by + 'Q') return true;
        break;
      }
      r += dr; c += dc;
    }
  }

  return false;
}

export function findKing(board, color) {
  const target = color + 'K';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === target) return [r, c];
    }
  }
  return null;
}

export function isInCheck(state, color) {
  const k = findKing(state.board, color);
  if (!k) return false;
  return isSquareAttacked(state.board, k[0], k[1], opponent(color));
}

// ─── Génération des coups pseudo-légaux d'une pièce ──────────────────────────
//  (n'inclut pas la vérification que le roi reste hors échec)

function addMove(list, from, to, piece, capture, extra = {}) {
  list.push({ from, to, piece, capture: capture || null, promo: null, castle: null, ep: false, ...extra });
}

function pseudoMovesFor(state, r, c) {
  const board = state.board;
  const piece = board[r][c];
  if (!piece) return [];
  const color = colorOf(piece);
  const type = typeOf(piece);
  const moves = [];

  const isEnemy = (rr, cc) => inBounds(rr, cc) && board[rr][cc] && colorOf(board[rr][cc]) !== color;
  const isEmpty = (rr, cc) => inBounds(rr, cc) && !board[rr][cc];

  if (type === 'P') {
    const dir = color === WHITE ? -1 : 1; // les blancs montent (r diminue)
    const startRow = color === WHITE ? 6 : 1;
    const promoRow = color === WHITE ? 0 : 7;

    // poussée simple
    if (isEmpty(r + dir, c)) {
      pushPawn(moves, [r, c], [r + dir, c], piece, null, promoRow);
      // poussée double
      if (r === startRow && isEmpty(r + 2 * dir, c)) {
        addMove(moves, [r, c], [r + 2 * dir, c], piece, null);
      }
    }
    // prises diagonales
    for (const dc of [-1, 1]) {
      const rr = r + dir, cc = c + dc;
      if (isEnemy(rr, cc)) {
        pushPawn(moves, [r, c], [rr, cc], piece, board[rr][cc], promoRow);
      }
      // prise en passant
      if (state.ep && state.ep[0] === rr && state.ep[1] === cc) {
        addMove(moves, [r, c], [rr, cc], piece, opponent(color) + 'P', { ep: true });
      }
    }
    return moves;
  }

  if (type === 'N') {
    for (const [dr, dc] of KNIGHT_OFFSETS) {
      const rr = r + dr, cc = c + dc;
      if (isEmpty(rr, cc)) addMove(moves, [r, c], [rr, cc], piece, null);
      else if (isEnemy(rr, cc)) addMove(moves, [r, c], [rr, cc], piece, board[rr][cc]);
    }
    return moves;
  }

  if (type === 'K') {
    for (const [dr, dc] of KING_OFFSETS) {
      const rr = r + dr, cc = c + dc;
      if (isEmpty(rr, cc)) addMove(moves, [r, c], [rr, cc], piece, null);
      else if (isEnemy(rr, cc)) addMove(moves, [r, c], [rr, cc], piece, board[rr][cc]);
    }
    addCastlingMoves(state, r, c, color, moves);
    return moves;
  }

  // Pièces glissantes
  let dirs = [];
  if (type === 'R') dirs = ROOK_DIRS;
  else if (type === 'B') dirs = BISHOP_DIRS;
  else if (type === 'Q') dirs = [...ROOK_DIRS, ...BISHOP_DIRS];

  for (const [dr, dc] of dirs) {
    let rr = r + dr, cc = c + dc;
    while (inBounds(rr, cc)) {
      if (!board[rr][cc]) {
        addMove(moves, [r, c], [rr, cc], piece, null);
      } else {
        if (colorOf(board[rr][cc]) !== color) addMove(moves, [r, c], [rr, cc], piece, board[rr][cc]);
        break;
      }
      rr += dr; cc += dc;
    }
  }
  return moves;
}

function pushPawn(moves, from, to, piece, capture, promoRow) {
  if (to[0] === promoRow) {
    for (const promo of ['Q', 'R', 'B', 'N']) {
      addMove(moves, from, to, piece, capture, { promo });
    }
  } else {
    addMove(moves, from, to, piece, capture);
  }
}

function addCastlingMoves(state, r, c, color, moves) {
  const board = state.board;
  const enemy = opponent(color);
  const row = color === WHITE ? 7 : 0;
  if (r !== row || c !== 4) return; // le roi doit être sur sa case d'origine

  // le roi ne doit pas être en échec pour roquer
  if (isSquareAttacked(board, row, 4, enemy)) return;

  const rightsK = color === WHITE ? state.castling.wK : state.castling.bK;
  const rightsQ = color === WHITE ? state.castling.wQ : state.castling.bQ;

  // Petit roque (côté roi) : cases f,g vides et non attaquées
  if (rightsK && !board[row][5] && !board[row][6] &&
      board[row][7] === color + 'R' &&
      !isSquareAttacked(board, row, 5, enemy) &&
      !isSquareAttacked(board, row, 6, enemy)) {
    addMove(moves, [row, 4], [row, 6], color + 'K', null, { castle: 'K' });
  }

  // Grand roque (côté dame) : cases b,c,d vides ; c,d non attaquées
  if (rightsQ && !board[row][1] && !board[row][2] && !board[row][3] &&
      board[row][0] === color + 'R' &&
      !isSquareAttacked(board, row, 3, enemy) &&
      !isSquareAttacked(board, row, 2, enemy)) {
    addMove(moves, [row, 4], [row, 2], color + 'K', null, { castle: 'Q' });
  }
}

// ─── Application d'un coup (retourne un NOUVEL état) ──────────────────────────

export function applyMove(state, move) {
  const s = cloneState(state);
  const b = s.board;
  const [fr, fc] = move.from;
  const [tr, tc] = move.to;
  const color = colorOf(move.piece);

  // Retrait éventuel du pion pris en passant
  if (move.ep) {
    const capRow = color === WHITE ? tr + 1 : tr - 1;
    b[capRow][tc] = null;
  }

  // Déplacement
  b[fr][fc] = null;
  b[tr][tc] = move.promo ? color + move.promo : move.piece;

  // Roque : déplacer la tour
  if (move.castle === 'K') {
    b[tr][5] = b[tr][7];
    b[tr][7] = null;
  } else if (move.castle === 'Q') {
    b[tr][3] = b[tr][0];
    b[tr][0] = null;
  }

  // Mise à jour des droits de roque
  if (move.piece === 'wK') { s.castling.wK = false; s.castling.wQ = false; }
  if (move.piece === 'bK') { s.castling.bK = false; s.castling.bQ = false; }
  if (fr === 7 && fc === 0) s.castling.wQ = false;
  if (fr === 7 && fc === 7) s.castling.wK = false;
  if (fr === 0 && fc === 0) s.castling.bQ = false;
  if (fr === 0 && fc === 7) s.castling.bK = false;
  // tour prise sur sa case d'origine
  if (tr === 7 && tc === 0) s.castling.wQ = false;
  if (tr === 7 && tc === 7) s.castling.wK = false;
  if (tr === 0 && tc === 0) s.castling.bQ = false;
  if (tr === 0 && tc === 7) s.castling.bK = false;

  // Cible d'en passant pour le prochain coup
  if (typeOf(move.piece) === 'P' && Math.abs(tr - fr) === 2) {
    s.ep = [(tr + fr) / 2, fc];
  } else {
    s.ep = null;
  }

  // Horloges
  if (typeOf(move.piece) === 'P' || move.capture) s.half = 0;
  else s.half += 1;
  if (color === BLACK) s.full += 1;

  s.turn = opponent(color);
  return s;
}

// ─── Coups légaux ────────────────────────────────────────────────────────────
//  (pseudo-légaux filtrés pour ne pas laisser son roi en échec)

export function legalMovesFrom(state, r, c) {
  const piece = state.board[r][c];
  if (!piece || colorOf(piece) !== state.turn) return [];
  const color = colorOf(piece);
  return pseudoMovesFor(state, r, c).filter((m) => {
    const next = applyMove(state, m);
    return !isInCheck(next, color);
  });
}

export function allLegalMoves(state, color = state.turn) {
  const moves = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (p && colorOf(p) === color) {
        const pm = pseudoMovesFor(state, r, c);
        for (const m of pm) {
          const next = applyMove(state, m);
          if (!isInCheck(next, color)) moves.push(m);
        }
      }
    }
  }
  return moves;
}

// ─── Fin de partie ───────────────────────────────────────────────────────────

export function insufficientMaterial(board) {
  const pieces = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && typeOf(p) !== 'K') pieces.push({ p, r, c });
    }
  }
  if (pieces.length === 0) return true; // roi contre roi
  if (pieces.length === 1) {
    const t = typeOf(pieces[0].p);
    if (t === 'N' || t === 'B') return true; // roi + pièce mineure
  }
  if (pieces.length === 2 && pieces.every((x) => typeOf(x.p) === 'B')) {
    // roi + fou contre roi + fou, fous de même couleur de case
    const col = (x) => (x.r + x.c) % 2;
    if (col(pieces[0]) === col(pieces[1])) return true;
  }
  return false;
}

//  Retourne : { over, result, winner }
//   result : 'checkmate' | 'stalemate' | 'insufficient' | 'fifty' | null
export function getGameStatus(state) {
  const moves = allLegalMoves(state, state.turn);
  const check = isInCheck(state, state.turn);

  if (moves.length === 0) {
    if (check) {
      return { over: true, result: 'checkmate', winner: opponent(state.turn) };
    }
    return { over: true, result: 'stalemate', winner: null };
  }
  if (insufficientMaterial(state.board)) {
    return { over: true, result: 'insufficient', winner: null };
  }
  if (state.half >= 100) {
    return { over: true, result: 'fifty', winner: null };
  }
  return { over: false, result: check ? 'check' : null, winner: null };
}

// ─── Utilitaire : notation algébrique d'une case (pour debug/labels) ─────────

export function squareName(r, c) {
  return 'abcdefgh'[c] + (8 - r);
}
