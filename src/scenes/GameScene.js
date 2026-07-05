import Phaser from 'phaser';
import { W, H, CELL, BOARD, BOARD_X, BOARD_Y, CSS, COLORS, FONTS } from '../ui/constants.js';
import {
  WHITE, BLACK, opponent, colorOf,
  initialState, legalMovesFrom, applyMove, isInCheck,
  getGameStatus, findKing,
} from '../engine/ChessEngine.js';
import { chooseMove } from '../ai/ChessAI.js';
import {
  playMove, playCapture, playCastle, playSelect, playCheck,
  playPromote, playWin, playLose, playDraw, toggleMusic, isMusicOn,
} from '../sounds/SoundManager.js';

const CX = W / 2;
const DIFF_LABEL = { easy: 'Facile', medium: 'Normal', hard: 'Difficile' };
const DIFF_COLOR = { easy: '#2ecc71', medium: '#e0a91b', hard: '#e74c3c' };

export class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  create(data) {
    this.mode = data?.mode || 'local';
    this.difficulty = data?.difficulty || 'medium';
    this.playerColor = data?.playerColor || WHITE;

    this.state = initialState();
    this.selected = null;
    this.legalForSelected = [];
    this.lastMove = null;
    this.moved = false;
    this.busy = false;
    this.gameOver = false;
    this.modalOpen = false;

    this.flipped = this.mode === 'local' ? false : this.playerColor === BLACK;

    // Couches d'affichage
    this.add.rectangle(0, 0, W, H, COLORS.bg).setOrigin(0);
    this.boardLayer = this.add.container(0, 0).setDepth(0);
    this.hl = this.add.graphics().setDepth(1);
    this.labelLayer = this.add.container(0, 0).setDepth(1);
    this.pieceLayer = this.add.container(0, 0).setDepth(2);

    this.drawBoard();
    this.buildTopBar();
    this.buildStatus();
    this.buildBottomBar();
    this.buildSprites();
    this.drawLabels();
    this.drawHighlights();
    this.updateStatus();

    this.input.on('pointerdown', (p) => this.onPointer(p));

    // Si l'IA commence (joueur = noirs)
    if (this.mode === 'ai' && this.state.turn !== this.playerColor) {
      this.busy = true;
      this.time.delayedCall(500, () => this.aiMove());
    }
  }

  // ── Conversions plateau ↔ écran ─────────────────────────────────────────────
  cellTopLeft(r, c) {
    const vr = this.flipped ? 7 - r : r;
    const vc = this.flipped ? 7 - c : c;
    return { x: BOARD_X + vc * CELL, y: BOARD_Y + vr * CELL };
  }
  cellCenter(r, c) {
    const t = this.cellTopLeft(r, c);
    return { x: t.x + CELL / 2, y: t.y + CELL / 2 };
  }
  screenToCell(x, y) {
    if (x < BOARD_X || x > BOARD_X + BOARD || y < BOARD_Y || y > BOARD_Y + BOARD) return null;
    let vc = Math.floor((x - BOARD_X) / CELL);
    let vr = Math.floor((y - BOARD_Y) / CELL);
    const r = this.flipped ? 7 - vr : vr;
    const c = this.flipped ? 7 - vc : vc;
    return [r, c];
  }

  // ── Décor du plateau ────────────────────────────────────────────────────────
  drawBoard() {
    // cadre
    const frame = this.add.graphics();
    frame.fillStyle(0x1a1420, 1);
    frame.fillRoundedRect(BOARD_X - 14, BOARD_Y - 14, BOARD + 28, BOARD + 28, 12);
    frame.lineStyle(2, COLORS.accent, 0.35);
    frame.strokeRoundedRect(BOARD_X - 14, BOARD_Y - 14, BOARD + 28, BOARD + 28, 12);
    this.boardLayer.add(frame);

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const light = (r + c) % 2 === 0;
        const x = BOARD_X + c * CELL + CELL / 2;
        const y = BOARD_Y + r * CELL + CELL / 2;
        const img = this.add.image(x, y, light ? 'sq_light' : 'sq_dark').setDisplaySize(CELL, CELL);
        this.boardLayer.add(img);
      }
    }
  }

  drawLabels() {
    this.labelLayer.removeAll(true);
    const files = 'abcdefgh';
    for (let i = 0; i < 8; i++) {
      const c = this.flipped ? 7 - i : i;
      this.labelLayer.add(this.add.text(BOARD_X + i * CELL + CELL - 6, BOARD_Y + BOARD - 4, files[c], {
        fontFamily: FONTS.body, fontSize: '12px', color: 'rgba(255,255,255,0.5)',
      }).setOrigin(1, 1));
      const r = this.flipped ? 7 - i : i;
      this.labelLayer.add(this.add.text(BOARD_X + 5, BOARD_Y + i * CELL + 4, String(8 - r), {
        fontFamily: FONTS.body, fontSize: '12px', color: 'rgba(255,255,255,0.5)',
      }).setOrigin(0, 0));
    }
  }

  // ── Pièces ──────────────────────────────────────────────────────────────────
  buildSprites() {
    if (this.sprites) {
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (this.sprites[r][c]) this.sprites[r][c].destroy();
    }
    this.sprites = Array.from({ length: 8 }, () => Array(8).fill(null));
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = this.state.board[r][c];
        if (!p) continue;
        const { x, y } = this.cellCenter(r, c);
        const spr = this.add.image(x, y, p).setDisplaySize(CELL * 0.9, CELL * 0.9);
        this.pieceLayer.add(spr);
        this.sprites[r][c] = spr;
      }
    }
  }

  // ── Barre supérieure ────────────────────────────────────────────────────────
  buildTopBar() {
    // Bouton Menu
    const menu = this.add.text(18, 14, '‹  Menu', {
      fontFamily: FONTS.body, fontSize: '17px', color: CSS.muted,
    }).setInteractive({ useHandCursor: true }).setDepth(5);
    menu.on('pointerover', () => menu.setColor(CSS.text));
    menu.on('pointerout', () => menu.setColor(CSS.muted));
    menu.on('pointerdown', () => this.requestMenu());

    // Badge mode / difficulté
    let badge, color;
    if (this.mode === 'ai') { badge = `IA · ${DIFF_LABEL[this.difficulty]}`; color = DIFF_COLOR[this.difficulty]; }
    else { badge = '2 Joueurs · Local'; color = CSS.accent2; }
    this.add.text(CX, 22, badge, {
      fontFamily: FONTS.body, fontSize: '16px', fontStyle: '600', color,
    }).setOrigin(0.5).setDepth(5);

    // Bouton musique
    const music = this.add.text(W - 16, 12, isMusicOn() ? '🎵' : '🔇', { fontSize: '24px' })
      .setOrigin(1, 0).setInteractive({ useHandCursor: true }).setDepth(5);
    music.on('pointerdown', () => music.setText(toggleMusic() ? '🎵' : '🔇'));
    music.on('pointerover', () => music.setAlpha(0.7));
    music.on('pointerout', () => music.setAlpha(1));
  }

  buildStatus() {
    this.dot = this.add.graphics().setDepth(5);
    this.statusText = this.add.text(CX, 82, '', {
      fontFamily: FONTS.title, fontSize: '24px', fontStyle: '700', color: CSS.text,
    }).setOrigin(0.5).setDepth(5);
  }

  updateStatus() {
    if (this.gameOver) return;
    const turn = this.state.turn;
    const check = isInCheck(this.state, turn);
    let label, textColor, dotColor;

    if (this.mode === 'ai') {
      if (turn === this.playerColor) { label = 'À vous de jouer'; }
      else { label = "L'IA réfléchit…"; }
    } else {
      label = turn === WHITE ? 'Trait aux Blancs' : 'Trait aux Noirs';
    }
    textColor = turn === WHITE ? '#f2f2f7' : '#c9c4dc';
    dotColor = turn === WHITE ? 0xf2f2f7 : 0x2a2733;

    if (check) { label += '   —   Échec !'; textColor = '#ff6b6b'; }

    this.statusText.setText(label).setColor(textColor);
    const dx = CX - this.statusText.width / 2 - 20;
    this.dot.clear();
    this.dot.fillStyle(dotColor, 1);
    this.dot.fillCircle(dx, 82, 9);
    this.dot.lineStyle(1.5, 0x000000, 0.3);
    this.dot.strokeCircle(dx, 82, 9);
  }

  buildBottomBar() {
    const y = BOARD_Y + BOARD + 32;
    this.bottomBar = this.add.container(0, 0).setDepth(5);
    const btn = this.makeSmallButton(CX, y, 200, 46, '🏳  Abandonner', 0x2a1f24, 0x3b2a30, 0xe74c3c, () => this.requestResign());
    this.bottomBar.add(btn);
  }

  // ── Entrée utilisateur ──────────────────────────────────────────────────────
  onPointer(p) {
    if (this.busy || this.gameOver || this.modalOpen) return;
    const cell = this.screenToCell(p.worldX, p.worldY);
    if (!cell) return;
    const [r, c] = cell;
    const piece = this.state.board[r][c];
    const turn = this.state.turn;

    if (this.selected) {
      const [sr, sc] = this.selected;
      if (sr === r && sc === c) { this.clearSelection(); return; }

      // Coup légal vers cette case ?
      const targets = this.legalForSelected.filter((m) => m.to[0] === r && m.to[1] === c);
      if (targets.length > 0) {
        if (targets.length > 1 && targets[0].promo) {
          this.askPromotion(colorOf(targets[0].piece), (choice) => {
            this.doMove(targets.find((m) => m.promo === choice));
          });
        } else {
          this.doMove(targets[0]);
        }
        return;
      }

      // Sinon : re-sélection d'une autre pièce à soi, ou coup interdit
      if (piece && colorOf(piece) === turn) {
        this.select(r, c);
      } else {
        this.clearSelection();
        if (piece || true) this.toast('Coup interdit');
      }
      return;
    }

    // Aucune sélection : sélectionner une pièce du joueur au trait
    if (piece && colorOf(piece) === turn) {
      this.select(r, c);
    }
  }

  select(r, c) {
    this.selected = [r, c];
    this.legalForSelected = legalMovesFrom(this.state, r, c);
    playSelect();
    this.drawHighlights();
    if (this.legalForSelected.length === 0 && isInCheck(this.state, this.state.turn)) {
      this.toast('Cette pièce ne peut pas parer l\'échec');
    }
  }

  clearSelection() {
    this.selected = null;
    this.legalForSelected = [];
    this.drawHighlights();
  }

  // ── Exécution d'un coup ─────────────────────────────────────────────────────
  doMove(move) {
    this.busy = true;
    const [fr, fc] = move.from;
    const [tr, tc] = move.to;
    this.clearSelectionSilent();

    // pièce prise → fondu
    if (move.capture) {
      const capR = move.ep ? (colorOf(move.piece) === WHITE ? tr + 1 : tr - 1) : tr;
      const capC = tc;
      const capSpr = this.sprites[capR][capC];
      if (capSpr) {
        this.sprites[capR][capC] = null;
        this.tweens.add({ targets: capSpr, alpha: 0, scale: capSpr.scale * 0.6, duration: 140, onComplete: () => capSpr.destroy() });
      }
    }

    // son
    if (move.castle) playCastle();
    else if (move.promo) playPromote();
    else if (move.capture) playCapture();
    else playMove();

    const spr = this.sprites[fr][fc];
    this.pieceLayer.bringToTop(spr);
    const dest = this.cellCenter(tr, tc);

    this.state = applyMove(this.state, move);
    this.lastMove = { from: [fr, fc], to: [tr, tc] };
    this.moved = true;

    this.tweens.add({
      targets: spr,
      x: dest.x, y: dest.y,
      duration: 200,
      ease: 'Cubic.easeInOut',
      onComplete: () => {
        this.buildSprites(); // resynchronise (promotion, roque, prise)
        this.afterMove();
      },
    });
  }

  clearSelectionSilent() {
    this.selected = null;
    this.legalForSelected = [];
    this.drawHighlights();
  }

  afterMove() {
    const status = getGameStatus(this.state);
    if (status.over) { this.drawHighlights(); this.endGame(status); return; }

    const proceed = () => {
      this.drawHighlights();
      this.updateStatus();
      if (status.result === 'check') playCheck();
      if (this.mode === 'ai' && this.state.turn !== this.playerColor) {
        this.time.delayedCall(420, () => this.aiMove());
      } else {
        this.busy = false;
      }
    };

    if (this.mode === 'local') this.flipTransition(proceed);
    else proceed();
  }

  aiMove() {
    if (this.gameOver) return;
    // léger délai déjà passé ; calcul (peut figer brièvement en difficile)
    const move = chooseMove(this.state, this.difficulty);
    if (!move) { this.busy = false; return; }
    this.doMove(move);
  }

  flipTransition(cb) {
    const desired = this.state.turn === BLACK;
    if (desired === this.flipped) { cb(); return; }
    this.tweens.add({
      targets: this.pieceLayer, alpha: 0, duration: 160, ease: 'Quad.easeIn',
      onComplete: () => {
        this.flipped = desired;
        this.buildSprites();
        this.drawLabels();
        this.pieceLayer.alpha = 0;
        this.drawHighlights();
        this.tweens.add({ targets: this.pieceLayer, alpha: 1, duration: 180, ease: 'Quad.easeOut', onComplete: cb });
      },
    });
  }

  // ── Surbrillances ───────────────────────────────────────────────────────────
  drawHighlights() {
    const g = this.hl;
    g.clear();

    // dernier coup
    if (this.lastMove) {
      for (const [r, c] of [this.lastMove.from, this.lastMove.to]) {
        const t = this.cellTopLeft(r, c);
        g.fillStyle(COLORS.lastMove, 0.28);
        g.fillRect(t.x, t.y, CELL, CELL);
      }
    }

    // roi en échec
    const turn = this.state.turn;
    if (!this.gameOver && isInCheck(this.state, turn)) {
      const k = findKing(this.state.board, turn);
      if (k) {
        const t = this.cellTopLeft(k[0], k[1]);
        g.fillStyle(COLORS.check, 0.38);
        g.fillRect(t.x, t.y, CELL, CELL);
        g.lineStyle(3, COLORS.check, 0.9);
        g.strokeRect(t.x + 1.5, t.y + 1.5, CELL - 3, CELL - 3);
      }
    }

    // case sélectionnée
    if (this.selected) {
      const t = this.cellTopLeft(this.selected[0], this.selected[1]);
      g.lineStyle(3, COLORS.select, 0.95);
      g.strokeRect(t.x + 1.5, t.y + 1.5, CELL - 3, CELL - 3);
    }

    // coups possibles
    for (const m of this.legalForSelected) {
      const ctr = this.cellCenter(m.to[0], m.to[1]);
      if (m.capture) {
        g.lineStyle(4, COLORS.moveDot, 0.85);
        g.strokeCircle(ctr.x, ctr.y, CELL * 0.42);
      } else {
        g.fillStyle(COLORS.moveDot, 0.85);
        g.fillCircle(ctr.x, ctr.y, CELL * 0.16);
      }
    }
  }

  // ── Fin de partie ───────────────────────────────────────────────────────────
  endGame(status, resignWinner = null) {
    this.gameOver = true;
    this.busy = true;
    this.clearSelectionSilent();
    this.dot.clear();
    this.bottomBar.setVisible(false);

    let title, subtitle, colorHex;
    const winner = resignWinner || status.winner;

    if (status.result === 'checkmate' || resignWinner) {
      const humanWon = this.mode === 'ai' && winner === this.playerColor;
      const humanLost = this.mode === 'ai' && winner !== this.playerColor;
      const winnerName = winner === WHITE ? 'Blancs' : 'Noirs';
      title = resignWinner ? 'Abandon' : 'Échec et mat !';
      subtitle = `Victoire des ${winnerName}`;
      colorHex = '#f6c945';
      if (humanWon) { playWin(); }
      else if (humanLost) { playLose(); }
      else { playWin(); }
    } else {
      // nulle
      const reasons = { stalemate: 'Pat', insufficient: 'Matériel insuffisant', fifty: 'Règle des 50 coups' };
      title = 'Match nul';
      subtitle = reasons[status.result] || 'Partie nulle';
      colorHex = '#8b85ff';
      playDraw();
    }

    this.statusText.setText('');
    this.showEndPanel(title, subtitle, colorHex);
  }

  showEndPanel(title, subtitle, colorHex) {
    const panel = this.add.container(0, 0).setDepth(25);
    const dim = this.add.rectangle(0, 0, W, H, 0x05050a, 0.72).setOrigin(0).setInteractive();
    panel.add(dim);

    const pw = 380, ph = 240, px = CX, py = H / 2;
    const g = this.add.graphics();
    g.fillStyle(0x14141f, 1);
    g.fillRoundedRect(px - pw / 2, py - ph / 2, pw, ph, 18);
    g.lineStyle(2, COLORS.accent, 0.4);
    g.strokeRoundedRect(px - pw / 2, py - ph / 2, pw, ph, 18);
    panel.add(g);

    panel.add(this.add.text(px, py - 62, title, {
      fontFamily: FONTS.title, fontSize: '34px', fontStyle: '800', color: colorHex,
    }).setOrigin(0.5));
    panel.add(this.add.text(px, py - 20, subtitle, {
      fontFamily: FONTS.body, fontSize: '18px', color: CSS.muted,
    }).setOrigin(0.5));

    panel.add(this.makeSmallButton(px - 92, py + 52, 160, 50, '↺  Rejouer', COLORS.accent, COLORS.accent2, 0xffffff, () => {
      this.scene.restart({ mode: this.mode, difficulty: this.difficulty, playerColor: this.playerColor });
    }, true));
    panel.add(this.makeSmallButton(px + 92, py + 52, 160, 50, 'Menu', 0x24242f, 0x30303f, 0xffffff, () => {
      this.scene.start('MenuScene');
    }));
  }

  // ── Demandes avec confirmation ──────────────────────────────────────────────
  requestMenu() {
    if (this.gameOver || !this.moved) { this.scene.start('MenuScene'); return; }
    this.showConfirm('Quitter la partie ?', 'La partie en cours sera perdue.', () => this.scene.start('MenuScene'));
  }

  requestResign() {
    if (this.busy || this.gameOver) return;
    const who = this.state.turn;
    const label = this.mode === 'ai' ? 'Abandonner la partie contre l\'IA ?'
      : `Les ${who === WHITE ? 'Blancs' : 'Noirs'} abandonnent ?`;
    this.showConfirm('Abandonner ?', label, () => {
      this.endGame({ result: 'resign', winner: opponent(who) }, opponent(who));
    });
  }

  showConfirm(title, message, onYes) {
    this.modalOpen = true;
    const panel = this.add.container(0, 0).setDepth(30);
    const dim = this.add.rectangle(0, 0, W, H, 0x05050a, 0.7).setOrigin(0).setInteractive();
    panel.add(dim);

    const pw = 400, ph = 210, px = CX, py = H / 2;
    const g = this.add.graphics();
    g.fillStyle(0x14141f, 1);
    g.fillRoundedRect(px - pw / 2, py - ph / 2, pw, ph, 18);
    g.lineStyle(2, COLORS.accent, 0.4);
    g.strokeRoundedRect(px - pw / 2, py - ph / 2, pw, ph, 18);
    panel.add(g);

    panel.add(this.add.text(px, py - 58, title, {
      fontFamily: FONTS.title, fontSize: '26px', fontStyle: '700', color: CSS.text,
    }).setOrigin(0.5));
    panel.add(this.add.text(px, py - 16, message, {
      fontFamily: FONTS.body, fontSize: '16px', color: CSS.muted, align: 'center', wordWrap: { width: pw - 50 },
    }).setOrigin(0.5));

    const close = () => { this.modalOpen = false; panel.destroy(); };
    panel.add(this.makeSmallButton(px - 92, py + 50, 160, 48, 'Oui', 0xc0392b, 0xd8503f, 0xffffff, () => { close(); onYes(); }));
    panel.add(this.makeSmallButton(px + 92, py + 50, 160, 48, 'Annuler', 0x24242f, 0x30303f, 0xffffff, close, true));
  }

  askPromotion(color, onChoose) {
    this.modalOpen = true;
    const panel = this.add.container(0, 0).setDepth(30);
    const dim = this.add.rectangle(0, 0, W, H, 0x05050a, 0.7).setOrigin(0).setInteractive();
    panel.add(dim);

    const pw = 360, ph = 190, px = CX, py = H / 2;
    const g = this.add.graphics();
    g.fillStyle(0x14141f, 1);
    g.fillRoundedRect(px - pw / 2, py - ph / 2, pw, ph, 18);
    g.lineStyle(2, COLORS.accent, 0.4);
    g.strokeRoundedRect(px - pw / 2, py - ph / 2, pw, ph, 18);
    panel.add(g);
    panel.add(this.add.text(px, py - 58, 'Promotion', {
      fontFamily: FONTS.title, fontSize: '24px', fontStyle: '700', color: CSS.text,
    }).setOrigin(0.5));

    const choices = ['Q', 'R', 'B', 'N'];
    const gap = 80;
    choices.forEach((ch, i) => {
      const x = px - gap * 1.5 + i * gap;
      const y = py + 18;
      const cell = this.add.graphics();
      cell.fillStyle(0x20202e, 1); cell.fillRoundedRect(x - 32, y - 32, 64, 64, 10);
      cell.lineStyle(1.5, COLORS.accent, 0.4); cell.strokeRoundedRect(x - 32, y - 32, 64, 64, 10);
      panel.add(cell);
      const spr = this.add.image(x, y, color + ch).setDisplaySize(52, 52);
      panel.add(spr);
      const zone = this.add.rectangle(x, y, 64, 64, 0x000000, 0).setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => spr.setScale(spr.scale * 1.12));
      zone.on('pointerout', () => spr.setDisplaySize(52, 52));
      zone.on('pointerdown', () => { this.modalOpen = false; panel.destroy(); onChoose(ch); });
      panel.add(zone);
    });
  }

  // ── petit toast éphémère ────────────────────────────────────────────────────
  toast(text) {
    if (this._toast) this._toast.destroy();
    const t = this.add.text(CX, BOARD_Y + BOARD + 32, text, {
      fontFamily: FONTS.body, fontSize: '16px', fontStyle: '600', color: '#ffffff',
      backgroundColor: '#c0392b', padding: { x: 14, y: 7 },
    }).setOrigin(0.5).setDepth(15);
    this._toast = t;
    this.tweens.add({ targets: t, alpha: 0, delay: 900, duration: 400, onComplete: () => t.destroy() });
  }

  // ── Bouton générique (coins arrondis) ───────────────────────────────────────
  makeSmallButton(x, y, w, h, label, fill, fillHover, textColor, onClick, primary = false) {
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    const draw = (bg) => {
      g.clear();
      g.fillStyle(bg, 1);
      g.fillRoundedRect(-w / 2, -h / 2, w, h, 12);
      g.lineStyle(1.5, primary ? 0xffffff : COLORS.accent, primary ? 0.35 : 0.3);
      g.strokeRoundedRect(-w / 2, -h / 2, w, h, 12);
    };
    draw(fill);
    const txt = this.add.text(0, 0, label, {
      fontFamily: FONTS.body, fontSize: '18px', fontStyle: '600',
      color: '#' + textColor.toString(16).padStart(6, '0'),
    }).setOrigin(0.5);
    const zone = this.add.rectangle(0, 0, w, h, 0x000000, 0).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => { draw(fillHover); c.setScale(1.03); });
    zone.on('pointerout', () => { draw(fill); c.setScale(1); });
    zone.on('pointerdown', onClick);
    c.add([g, txt, zone]);
    return c;
  }
}
