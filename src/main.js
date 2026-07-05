import Phaser from 'phaser';
import { W, H, COLORS } from './ui/constants.js';
import BootScene from './scenes/BootScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { GameScene } from './scenes/GameScene.js';

const config = {
  type: Phaser.AUTO,
  backgroundColor: COLORS.bg,
  parent: 'game',
  scene: [BootScene, MenuScene, GameScene],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: W,
    height: H,
  },
};

const game = new Phaser.Game(config);

// Accès au jeu en développement uniquement (tests / debug)
if (import.meta.env.DEV) window.__game = game;
