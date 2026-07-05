import { initialState, applyMove, allLegalMoves, getGameStatus, isInCheck } from '../src/engine/ChessEngine.js';
import { chooseMove } from '../src/ai/ChessAI.js';

function fromFEN(fen) {
  const [placement, turn, castling, ep] = fen.split(' ');
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  placement.split('/').forEach((row, r) => {
    let c = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) { c += +ch; continue; }
      board[r][c++] = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase();
    }
  });
  return {
    board, turn,
    castling: { wK: castling.includes('K'), wQ: castling.includes('Q'), bK: castling.includes('k'), bQ: castling.includes('q') },
    ep: ep && ep !== '-' ? [8 - +ep[1], 'abcdefgh'.indexOf(ep[0])] : null, half: 0, full: 1,
  };
}

let pass = true;
const check = (name, cond) => { console.log(`  ${cond ? 'OK  ' : 'ECHEC'} ${name}`); pass = pass && cond; };

console.log('== Détection de fin de partie ==');
// Mat du berger (Blancs matent) : Dame h5xf7 mat
const scholar = fromFEN('r1bqkbnr/pppp1Qpp/2n5/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4');
let st = getGameStatus(scholar);
check('mat du berger => checkmate, gagnant w', st.result === 'checkmate' && st.winner === 'w');

// Pat classique : Roi noir en a8, Dame blanche c7? On utilise une position de pat connue.
const stalemate = fromFEN('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
st = getGameStatus(stalemate);
check('pat => stalemate, pas de gagnant', st.result === 'stalemate' && st.winner === null);

// Roi contre Roi => matériel insuffisant
const kvk = fromFEN('8/8/4k3/8/8/4K3/8/8 w - - 0 1');
st = getGameStatus(kvk);
check('roi c. roi => insufficient', st.result === 'insufficient');

// Échec parable (le roi peut fuir en d1/d2/f1) : PAS un mat
const inCheck = fromFEN('4k3/8/8/8/7q/8/4P3/4K3 w - - 0 1');
check('échec détecté sur les Blancs', isInCheck(inCheck, 'w') === true);
st = getGameStatus(inCheck);
check('position d\'échec non terminée mais result=check', st.over === false && st.result === 'check');

console.log('== IA : légalité + non-suicide ==');
// L'IA (tous niveaux) doit toujours renvoyer un coup légal
for (const diff of ['easy', 'medium', 'hard']) {
  let s = initialState();
  let legalEverywhere = true;
  for (let i = 0; i < 12; i++) {
    const legal = allLegalMoves(s, s.turn);
    if (legal.length === 0) break;
    const mv = chooseMove(s, diff);
    const isLegal = legal.some((m) =>
      m.from[0] === mv.from[0] && m.from[1] === mv.from[1] &&
      m.to[0] === mv.to[0] && m.to[1] === mv.to[1] && (m.promo || null) === (mv.promo || null));
    if (!isLegal) { legalEverywhere = false; break; }
    s = applyMove(s, mv);
  }
  check(`IA ${diff} : 12 coups tous légaux`, legalEverywhere);
}

// L'IA "hard" ne doit pas se laisser mater bêtement : depuis le mat du berger imminent,
// après 1.e4 e5 2.Bc4 Nc6 3.Qh5, l'IA noire doit défendre f7 (pas jouer n'importe quoi).
const beforeMate = fromFEN('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 4 3');
const defense = chooseMove(beforeMate, 'hard');
const afterDef = applyMove(beforeMate, defense);
const stillLosing = getGameStatus(afterDef);
check('IA hard ne se fait pas mater immédiatement', !(allLegalMoves(afterDef, 'w').some((m) => {
  const s2 = applyMove(afterDef, m);
  return getGameStatus(s2).result === 'checkmate';
})));

console.log(`\n${pass ? 'TOUS LES TESTS LOGIQUES PASSENT ✔' : 'ECHEC'}`);
process.exit(pass ? 0 : 1);
