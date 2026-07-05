import Phaser from 'phaser';
import { W, H, CSS, COLORS, FONTS } from '../ui/constants.js';
import { initMusic, toggleMusic, isMusicOn } from '../sounds/SoundManager.js';

const CX = W / 2;

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  create() {
    initMusic();
    this.add.rectangle(0, 0, W, H, COLORS.bg).setOrigin(0);
    this.drawDecoration();
    this.drawTitle();
    this.buildMainPanel();
    this.buildDifficultyPanel();
    this.showMain();
    this.createMusicButton();
  }

  // ── Décor : lueurs violettes + rangée de pièces ─────────────────────────────
  drawDecoration() {
    const g = this.add.graphics();
    g.fillStyle(COLORS.accent, 0.10); g.fillCircle(90, 150, 120);
    g.fillStyle(COLORS.accent, 0.08); g.fillCircle(W - 70, H - 120, 150);
    g.fillStyle(0x4a3fd6, 0.07); g.fillCircle(W - 110, 120, 80);

    // pièces décoratives en bas
    const deco = ['bN', 'wQ', 'bK', 'wR', 'bB', 'wN'];
    const gap = W / (deco.length + 1);
    deco.forEach((k, i) => {
      this.add.image(gap * (i + 1), H - 60, k).setDisplaySize(64, 64).setAlpha(0.13);
    });
  }

  drawTitle() {
    this.add.image(CX - 168, 118, 'wN').setDisplaySize(78, 78);
    this.add.image(CX + 168, 118, 'bN').setDisplaySize(78, 78).setFlipX(true);

    this.add.text(CX, 100, "Jeu d'Échecs", {
      fontFamily: FONTS.title, fontSize: '52px', fontStyle: '800', color: CSS.text,
    }).setOrigin(0.5);
    this.add.text(CX, 150, 'Choisissez un mode de jeu', {
      fontFamily: FONTS.body, fontSize: '18px', color: CSS.muted,
    }).setOrigin(0.5);
  }

  // ── Panneau principal : 3 modes ─────────────────────────────────────────────
  buildMainPanel() {
    this.mainPanel = this.add.container(0, 0);
    this.mainPanel.add(this.makeButton(CX, 250, 360, 66, '🤖   1 Joueur  vs  IA', {
      primary: true, onClick: () => this.showDiff(),
    }));
    this.mainPanel.add(this.makeButton(CX, 336, 360, 66, '👥   2 Joueurs  en Local', {
      onClick: () => this.scene.start('GameScene', { mode: 'local' }),
    }));
    this.mainPanel.add(this.makeLocked(CX, 430, 360, 78, '🌐   2 Joueurs  en Ligne'));
  }

  // ── Panneau difficulté ──────────────────────────────────────────────────────
  buildDifficultyPanel() {
    this.diffPanel = this.add.container(0, 0);
    this.diffPanel.add(this.add.text(CX, 215, 'Choisissez la difficulté', {
      fontFamily: FONTS.title, fontSize: '26px', fontStyle: '700', color: CSS.text,
    }).setOrigin(0.5));
    this.diffPanel.add(this.add.text(CX, 250, "Vous jouez les Blancs", {
      fontFamily: FONTS.body, fontSize: '15px', color: CSS.muted,
    }).setOrigin(0.5));

    const start = (difficulty) => this.scene.start('GameScene', { mode: 'ai', difficulty, playerColor: 'w' });

    this.diffPanel.add(this.makeButton(CX, 316, 340, 60, '🟢   Facile', { tint: 0x2e8b57, onClick: () => start('easy') }));
    this.diffPanel.add(this.makeButton(CX, 388, 340, 60, '🟡   Normal', { tint: 0xc79412, onClick: () => start('medium') }));
    this.diffPanel.add(this.makeButton(CX, 460, 340, 60, '🔴   Difficile', { tint: 0xc0392b, onClick: () => start('hard') }));

    const back = this.add.text(CX, 540, '←  Retour', {
      fontFamily: FONTS.body, fontSize: '17px', color: CSS.muted,
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    back.on('pointerover', () => back.setColor(CSS.text));
    back.on('pointerout', () => back.setColor(CSS.muted));
    back.on('pointerdown', () => this.showMain());
    this.diffPanel.add(back);
  }

  showMain() { this.mainPanel.setVisible(true); this.diffPanel.setVisible(false); }
  showDiff() { this.mainPanel.setVisible(false); this.diffPanel.setVisible(true); }

  createMusicButton() {
    const btn = this.add.text(W - 16, 14, isMusicOn() ? '🎵' : '🔇', { fontSize: '26px' })
      .setOrigin(1, 0).setInteractive({ useHandCursor: true });
    btn.on('pointerdown', () => btn.setText(toggleMusic() ? '🎵' : '🔇'));
    btn.on('pointerover', () => btn.setAlpha(0.7));
    btn.on('pointerout', () => btn.setAlpha(1));
  }

  // ── Helpers de boutons (coins arrondis façon DarioCraft) ────────────────────
  makeButton(x, y, w, h, label, { primary = false, tint = null, onClick } = {}) {
    const c = this.add.container(x, y);
    const g = this.add.graphics();

    const fill = tint !== null ? tint : (primary ? COLORS.accent : 0x20202e);
    const fillHover = tint !== null ? brighten(tint) : (primary ? COLORS.accent2 : 0x2b2b3d);
    const stroke = primary ? 0xffffff : COLORS.accent;

    const draw = (bg) => {
      g.clear();
      g.fillStyle(bg, 1);
      g.fillRoundedRect(-w / 2, -h / 2, w, h, 14);
      g.lineStyle(1.5, stroke, primary ? 0.4 : 0.35);
      g.strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
    };
    draw(fill);

    const txt = this.add.text(0, 0, label, {
      fontFamily: FONTS.body, fontSize: '21px', fontStyle: '600',
      color: '#ffffff',
    }).setOrigin(0.5);

    const zone = this.add.rectangle(0, 0, w, h, 0x000000, 0).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => { draw(fillHover); c.setScale(1.02); });
    zone.on('pointerout', () => { draw(fill); c.setScale(1); });
    zone.on('pointerdown', onClick);

    c.add([g, txt, zone]);
    return c;
  }

  makeLocked(x, y, w, h, label) {
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(0x16161f, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 14);
    g.lineStyle(1.5, 0x3a3a4d, 0.6);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
    const txt = this.add.text(0, -12, label, {
      fontFamily: FONTS.body, fontSize: '21px', fontStyle: '600', color: '#4d4d66',
    }).setOrigin(0.5);
    const sub = this.add.text(0, 16, '🔒  Prochainement disponible', {
      fontFamily: FONTS.body, fontSize: '13px', color: '#3d3d52',
    }).setOrigin(0.5);
    c.add([g, txt, sub]);
    return c;
  }
}

function brighten(color) {
  const r = Math.min(255, ((color >> 16) & 0xff) + 30);
  const g = Math.min(255, ((color >> 8) & 0xff) + 30);
  const b = Math.min(255, (color & 0xff) + 30);
  return (r << 16) | (g << 8) | b;
}
