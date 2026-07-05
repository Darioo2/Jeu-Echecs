// ─────────────────────────────────────────────────────────────────────────────
//  IA d'échecs — minimax avec élagage alpha-bêta
//   easy   : profondeur 1, jeu volontairement imparfait (aléatoire)
//   medium : profondeur 2
//   hard   : profondeur 3, avec ordonnancement des coups
// ─────────────────────────────────────────────────────────────────────────────

import {
  WHITE, BLACK, opponent, colorOf, typeOf,
  applyMove, allLegalMoves, isInCheck,
} from '../engine/ChessEngine.js';

const PIECE_VALUE = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };

// Tables position → bonus (du point de vue des blancs, row 0 = rangée 8)
const PST = {
  P: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5, 5, 10, 25, 25, 10, 5, 5],
    [0, 0, 0, 20, 20, 0, 0, 0],
    [5, -5, -10, 0, 0, -10, -5, 5],
    [5, 10, 10, -20, -20, 10, 10, 5],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
  N: [
    [-50, -40, -30, -30, -30, -30, -40, -50],
    [-40, -20, 0, 0, 0, 0, -20, -40],
    [-30, 0, 10, 15, 15, 10, 0, -30],
    [-30, 5, 15, 20, 20, 15, 5, -30],
    [-30, 0, 15, 20, 20, 15, 0, -30],
    [-30, 5, 10, 15, 15, 10, 5, -30],
    [-40, -20, 0, 5, 5, 0, -20, -40],
    [-50, -40, -30, -30, -30, -30, -40, -50],
  ],
  B: [
    [-20, -10, -10, -10, -10, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 10, 10, 5, 0, -10],
    [-10, 5, 5, 10, 10, 5, 5, -10],
    [-10, 0, 10, 10, 10, 10, 0, -10],
    [-10, 10, 10, 10, 10, 10, 10, -10],
    [-10, 5, 0, 0, 0, 0, 5, -10],
    [-20, -10, -10, -10, -10, -10, -10, -20],
  ],
  R: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [5, 10, 10, 10, 10, 10, 10, 5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [0, 0, 0, 5, 5, 0, 0, 0],
  ],
  Q: [
    [-20, -10, -10, -5, -5, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 5, 5, 5, 0, -10],
    [-5, 0, 5, 5, 5, 5, 0, -5],
    [0, 0, 5, 5, 5, 5, 0, -5],
    [-10, 5, 5, 5, 5, 5, 0, -10],
    [-10, 0, 5, 0, 0, 0, 0, -10],
    [-20, -10, -10, -5, -5, -10, -10, -20],
  ],
  K: [
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-20, -30, -30, -40, -40, -30, -30, -20],
    [-10, -20, -20, -20, -20, -20, -20, -10],
    [20, 20, 0, 0, 0, 0, 20, 20],
    [20, 30, 10, 0, 0, 10, 30, 20],
  ],
};

// Évaluation statique du point de vue des BLANCS (positif = avantage blanc)
function evaluate(state) {
  const b = state.board;
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (!p) continue;
      const t = typeOf(p);
      const val = PIECE_VALUE[t];
      if (colorOf(p) === WHITE) {
        score += val + PST[t][r][c];
      } else {
        // pour les noirs, on retourne la table verticalement
        score -= val + PST[t][7 - r][c];
      }
    }
  }
  return score;
}

// Ordonnancement : les prises d'abord (accélère l'élagage)
function orderMoves(moves) {
  return moves.sort((a, b) => {
    const av = a.capture ? PIECE_VALUE[typeOf(a.capture)] - PIECE_VALUE[typeOf(a.piece)] / 10 : -1;
    const bv = b.capture ? PIECE_VALUE[typeOf(b.capture)] - PIECE_VALUE[typeOf(b.piece)] / 10 : -1;
    return bv - av;
  });
}

// minimax alpha-bêta ; renvoie un score du point de vue des blancs
function search(state, depth, alpha, beta) {
  if (depth === 0) return evaluate(state);

  const moves = allLegalMoves(state, state.turn);
  if (moves.length === 0) {
    // mat ou pat
    if (isInCheck(state, state.turn)) {
      // le camp au trait est maté : très mauvais pour lui
      return state.turn === WHITE ? -100000 - depth : 100000 + depth;
    }
    return 0; // pat
  }

  orderMoves(moves);

  if (state.turn === WHITE) {
    let best = -Infinity;
    for (const m of moves) {
      const val = search(applyMove(state, m), depth - 1, alpha, beta);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      const val = search(applyMove(state, m), depth - 1, alpha, beta);
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

const DEPTH = { easy: 1, medium: 2, hard: 3 };

// Choisit le meilleur coup pour state.turn selon la difficulté.
export function chooseMove(state, difficulty = 'medium') {
  const color = state.turn;
  const moves = allLegalMoves(state, color);
  if (moves.length === 0) return null;

  // Facile : souvent un coup aléatoire (mais évite de donner une pièce bêtement
  // quand une prise gratuite est possible), pour rester battable.
  if (difficulty === 'easy') {
    if (Math.random() < 0.45) {
      return moves[Math.floor(Math.random() * moves.length)];
    }
  }

  const depth = DEPTH[difficulty] || 2;
  orderMoves(moves);

  let bestMove = moves[0];
  let bestScore = color === WHITE ? -Infinity : Infinity;

  for (const m of moves) {
    const score = search(applyMove(state, m), depth - 1, -Infinity, Infinity);
    if (color === WHITE) {
      if (score > bestScore) { bestScore = score; bestMove = m; }
    } else {
      if (score < bestScore) { bestScore = score; bestMove = m; }
    }
  }

  return bestMove;
}
