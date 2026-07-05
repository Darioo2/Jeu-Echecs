import Phaser from 'phaser';
import { W, H, CSS, COLORS, FONTS, PIECE_KEYS } from '../ui/constants.js';

const BASE = 'game/assets/';

export default class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    this.add.text(W / 2, H / 2 - 34, "Jeu d'Échecs", {
      fontFamily: FONTS.title, fontSize: '46px', fontStyle: '800', color: CSS.accent,
    }).setOrigin(0.5);
    this.add.text(W / 2, H / 2 + 8, 'Chargement…', {
      fontFamily: FONTS.body, fontSize: '15px', color: CSS.muted,
    }).setOrigin(0.5);

    const barW = 380;
    const bx = W / 2 - barW / 2;
    const by = H / 2 + 40;
    const bg = this.add.graphics();
    bg.fillStyle(0xffffff, 0.06);
    bg.fillRoundedRect(bx, by, barW, 10, 5);
    const bar = this.add.graphics();
    this.load.on('progress', (p) => {
      bar.clear();
      bar.fillStyle(COLORS.accent, 1);
      bar.fillRoundedRect(bx, by, Math.max(10, barW * p), 10, 5);
    });

    this.load.path = BASE;
    for (const key of PIECE_KEYS) {
      this.load.image(key, `pieces/${key}.png`);
    }
    this.load.image('sq_light', 'board/light.png');
    this.load.image('sq_dark', 'board/dark.png');
  }

  create() {
    this.scene.start('MenuScene');
  }
}
