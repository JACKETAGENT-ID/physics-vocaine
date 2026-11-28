// ui.js — the toolbar, score panel and banners around the canvas.
// One job: give the player visible controls (build tools, presets, cannon
// readouts, challenge state) as plain DOM, so the toolbar itself shows in
// every screenshot and works with mouse and keyboard alike.

import { SCORE } from './config.js';

const TOOL_BUTTONS = [
  { tool: 'crate', label: '🧱 Crate', hint: '1' },
  { tool: 'beam', label: '🪵 Beam', hint: '2' },
  { tool: 'block', label: '🔩 Steel Block', hint: '3' },
  { tool: 'barrel', label: '💥 Barrel', hint: '4' },
  { tool: 'grab', label: '✋ Grab', hint: '5' },
  { tool: 'erase', label: '🧽 Erase', hint: '6' },
];

const TOOL_BLURBS = {
  crate: 'Click the yard to stack a crate.',
  beam: 'Click the yard to lay a beam across.',
  block: 'Click the yard to drop a steel block.',
  barrel: 'Click the yard to place a live barrel. It explodes when hit hard.',
  grab: 'Drag any piece — or the wrecking ball — to move it.',
  erase: 'Click a piece to remove it.',
};

export function buildUi(game) {
  const toolbar = document.getElementById('toolbar');
  const scoreBox = document.getElementById('scorebox');
  const banner = document.getElementById('banner');
  const hint = document.getElementById('hint');

  // Tool buttons: one per build piece, plus grab and erase.
  for (const { tool, label, hint: key } of TOOL_BUTTONS) {
    const button = document.createElement('button');
    button.className = 'tool-btn';
    button.dataset.tool = tool;
    button.innerHTML = `${label} <span class="key">${key}</span>`;
    button.addEventListener('click', () => {
      game.sfx.ensure();
      game.setTool(tool);
      game.sfx.click();
    });
    toolbar.appendChild(button);
  }

  const divider = document.createElement('span');
  divider.className = 'divider';
  toolbar.appendChild(divider);

  // Preset structures: one click builds a target worth knocking down.
  const presets = [
    ['Tower', 'tower'],
    ['Pyramid', 'pyramid'],
    ['Wall', 'wall'],
    ['Bridge', 'bridge'],
  ];
  for (const [label, preset] of presets) {
    const button = document.createElement('button');
    button.className = 'preset-btn';
    button.textContent = `🏗️ ${label}`;
    button.addEventListener('click', () => {
      game.sfx.ensure();
      game.buildPreset(preset);
      game.sfx.click();
    });
    toolbar.appendChild(button);
  }

  const clearBtn = document.createElement('button');
  clearBtn.className = 'preset-btn danger';
  clearBtn.textContent = '🧹 Clear';
  clearBtn.addEventListener('click', () => {
    game.sfx.ensure();
    game.clearYard();
    game.sfx.click();
  });
  toolbar.appendChild(clearBtn);

  // Action buttons: challenge, sound, pause, reset.
  const actions = [
    ['🎯 Challenge (C)', () => game.startChallenge()],
    ['🔊 Sound (M)', () => game.toggleSound()],
    ['⏸️ Pause (P)', () => game.togglePause()],
    ['↺ Reset (R)', () => game.resetYard()],
  ];
  for (const [label, action] of actions) {
    const button = document.createElement('button');
    button.className = 'action-btn';
    button.textContent = label;
    button.addEventListener('click', () => {
      game.sfx.ensure();
      action();
      game.sfx.click();
    });
    toolbar.appendChild(button);
  }

  function refreshScore() {
    const angleDeg = Math.round((game.cannon.angle * 180) / Math.PI);
    const powerPct = Math.round(((game.cannon.power - 500) / (1500 - 500)) * 100);
    const modeLine = game.mode === 'challenge'
      ? `<span class="mode challenge">CHALLENGE — shots left: ${game.shotsLeft} · target ${SCORE.challengeTarget}</span>`
      : '<span class="mode">SANDBOX — free play</span>';
    scoreBox.innerHTML = `
      <div class="score-row"><span class="score-label">SCORE</span><span class="score-value">${game.score}</span></div>
      <div class="score-row"><span>Rubble</span><span>${game.rubble}</span></div>
      <div class="score-row"><span>Cannon</span><span>${angleDeg}° · ${powerPct}%</span></div>
      <div class="score-row"><span>Pieces</span><span>${game.pieceCount}</span></div>
      ${modeLine}`;
  }

  function refreshTool() {
    for (const button of toolbar.querySelectorAll('.tool-btn')) {
      button.classList.toggle('active', button.dataset.tool === game.tool);
    }
    hint.textContent = TOOL_BLURBS[game.tool] ?? '';
  }

  function showBanner(text, kind = '') {
    banner.textContent = text;
    banner.className = `banner show ${kind}`;
    window.clearTimeout(showBanner.timer);
    showBanner.timer = window.setTimeout(() => {
      banner.className = 'banner';
    }, 3200);
  }

  function setSoundLabel(on) {
    for (const button of toolbar.querySelectorAll('.action-btn')) {
      if (button.textContent.includes('Sound')) {
        button.textContent = on ? '🔊 Sound (M)' : '🔇 Sound (M)';
      }
    }
  }

  function hideBanner() {
    window.clearTimeout(showBanner.timer);
    banner.textContent = '';
    banner.className = 'banner';
  }

  game.ui = { refreshScore, refreshTool, showBanner, hideBanner, setSoundLabel };
  refreshScore();
  refreshTool();
  return game.ui;
}
