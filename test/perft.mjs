// Test de correction du moteur via perft (comptage de nœuds).
// Valeurs de référence connues => si ça correspond, la génération de coups est correcte.
import {
  initialState, allLegalMoves, applyMove, colorOf,
} from '../src/engine/ChessEngine.js';

// ─── Parseur FEN minimal (pour charger des positions de test) ────────────────
function fromFEN(fen) {
  const [placement, turn, castling, ep] = fen.split(' ');
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  const rows = placement.split('/');
  for (let r = 0; r < 8; r++) {
    let c = 0;
    for (const ch of rows[r]) {
      if (/\d/.test(ch)) { c += parseInt(ch, 10); continue; }
      const color = ch === ch.toUpperCase() ? 'w' : 'b';
      board[r][c] = color + ch.toUpperCase();
      c++;
    }
  }
  const castl = {
    wK: castling.includes('K'), wQ: castling.includes('Q'),
    bK: castling.includes('k'), bQ: castling.includes('q'),
  };
  let epSq = null;
  if (ep && ep !== '-') {
    const file = 'abcdefgh'.indexOf(ep[0]);
    const rank = parseInt(ep[1], 10);
    epSq = [8 - rank, file];
  }
  return { board, turn: turn === 'w' ? 'w' : 'b', castling: castl, ep: epSq, half: 0, full: 1 };
}

function perft(state, depth) {
  if (depth === 0) return 1;
  const moves = allLegalMoves(state, state.turn);
  if (depth === 1) return moves.length;
  let n = 0;
  for (const m of moves) n += perft(applyMove(state, m), depth - 1);
  return n;
}

function run(name, state, expected) {
  console.log(`\n== ${name} ==`);
  let ok = true;
  for (let d = 1; d <= expected.length; d++) {
    const t0 = Date.now();
    const got = perft(state, d);
    const exp = expected[d - 1];
    const pass = got === exp;
    ok = ok && pass;
    console.log(`  perft(${d}) = ${got}  attendu ${exp}  ${pass ? 'OK' : 'ECHEC'}  (${Date.now() - t0}ms)`);
  }
  return ok;
}

let all = true;
// Position initiale : valeurs perft universellement connues
all &= run('Position initiale', initialState(), [20, 400, 8902, 197281]);

// "Kiwipete" : position dense (roques, en passant, promotions, clouages)
all &= run('Kiwipete',
  fromFEN('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1'),
  [48, 2039, 97862]);

// Position 3 (en passant, promotions) — perftsuite classique
all &= run('Position 3 (finale)',
  fromFEN('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1'),
  [14, 191, 2812, 43238]);

// Position 5 (bugs de promotion/roque fréquents)
all &= run('Position 5',
  fromFEN('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8'),
  [44, 1486, 62379]);

console.log(`\n${all ? 'TOUS LES TESTS PASSENT ✔' : 'DES TESTS ONT ECHOUE �’'}`);
process.exit(all ? 0 : 1);
