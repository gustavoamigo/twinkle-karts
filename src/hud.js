// The user interface: title screen, character picker, race HUD, big touch
// buttons, toasts and the very important medal ceremony.
//
// Everything is DOM (not canvas) so text stays crisp and buttons stay huge —
// tiny fingers need big targets.

import { CHARACTERS } from './config.js';
import { positionName, ordinalMedal } from './util.js';

const hex = (n) => '#' + n.toString(16).padStart(6, '0');

// ---------------------------------------------------------------------------
// Cute SVG portraits, drawn per species.
// ---------------------------------------------------------------------------
function portraitSVG(char) {
  const fur = hex(char.fur);
  const furLight = hex(char.furLight);
  const furDark = hex(char.furDark);
  const nose = hex(char.nose);
  let back = '', front = '';

  if (char.species === 'bunny') {
    back = `
      <g>
        <ellipse cx="34" cy="26" rx="9" ry="24" fill="${fur}" transform="rotate(-12 34 26)"/>
        <ellipse cx="34" cy="26" rx="4.5" ry="17" fill="${furLight}" transform="rotate(-12 34 26)"/>
        <ellipse cx="66" cy="26" rx="9" ry="24" fill="${fur}" transform="rotate(12 66 26)"/>
        <ellipse cx="66" cy="26" rx="4.5" ry="17" fill="${furLight}" transform="rotate(12 66 26)"/>
      </g>`;
  } else if (char.species === 'kitten') {
    back = `
      <g>
        <polygon points="24,44 30,14 48,32" fill="${fur}"/>
        <polygon points="28,40 32,22 42,32" fill="${furLight}"/>
        <polygon points="76,44 70,14 52,32" fill="${fur}"/>
        <polygon points="72,40 68,22 58,32" fill="${furLight}"/>
      </g>`;
  } else if (char.species === 'puppy') {
    back = `
      <g>
        <ellipse cx="22" cy="58" rx="11" ry="20" fill="${furDark}" transform="rotate(10 22 58)"/>
        <ellipse cx="78" cy="58" rx="11" ry="20" fill="${furDark}" transform="rotate(-10 78 58)"/>
      </g>`;
  } else if (char.species === 'unicorn') {
    const mane = ['#ff5d8f', '#ff9a5a', '#ffe156', '#7ce577', '#5ac8fa', '#b28dff'];
    back = `
      <g>
        ${mane.map((c, i) => {
          const a = Math.PI * (0.15 + (i / (mane.length - 1)) * 0.7);
          const x = 50 + Math.cos(a) * 34 * -1;
          const y = 58 - Math.sin(a) * 34;
          return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="${c}"/>`;
        }).join('')}
        <polygon points="24,44 30,16 46,32" fill="${fur}"/>
        <polygon points="76,44 70,16 54,32" fill="${fur}"/>
        <polygon points="50,4 44,34 56,34" fill="#ffd75e" stroke="#e8b93e" stroke-width="1.5"/>
      </g>`;
  }

  const whiskers = char.species === 'kitten' ? `
    <g stroke="#ffffff" stroke-width="1.6" stroke-linecap="round">
      <line x1="16" y1="60" x2="32" y2="62"/><line x1="16" y1="68" x2="32" y2="67"/>
      <line x1="84" y1="60" x2="68" y2="62"/><line x1="84" y1="68" x2="68" y2="67"/>
    </g>` : '';

  front = `
    <circle cx="50" cy="58" r="31" fill="${fur}"/>
    <ellipse cx="50" cy="68" rx="14" ry="10.5" fill="${furLight}"/>
    <ellipse cx="50" cy="63" rx="4.6" ry="3.4" fill="${nose}"/>
    <circle cx="38" cy="52" r="4.4" fill="#33223d"/>
    <circle cx="62" cy="52" r="4.4" fill="#33223d"/>
    <circle cx="39.6" cy="50.4" r="1.6" fill="#ffffff"/>
    <circle cx="63.6" cy="50.4" r="1.6" fill="#ffffff"/>
    <ellipse cx="30" cy="62" rx="5.5" ry="3.4" fill="#ff9eb5" opacity="0.85"/>
    <ellipse cx="70" cy="62" rx="5.5" ry="3.4" fill="#ff9eb5" opacity="0.85"/>
    <path d="M44 70 Q50 75.5 56 70" stroke="#7a4a21" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    ${whiskers}`;

  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${back}${front}</svg>`;
}

// ---------------------------------------------------------------------------
// The HUD itself
// ---------------------------------------------------------------------------
export class HUD {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.ui = document.getElementById('ui');
    this.ui.innerHTML = `
      <div class="screen" id="screen-title">
        <div class="logo-wrap">
          <div class="logo-kicker">✨ get ready to ✨</div>
          <h1 class="logo"><span>Twinkle</span><span>Karts</span></h1>
          <div class="tagline">🌈 The Rainbow Cup 🌈</div>
        </div>
        <button id="btn-play" class="btn-big pulse">Let's Race! 🏁</button>
        <div class="hint-line" id="title-hint">Hold 🌈 to zoom · steer with ◀ ▶ · ✨ makes you boing!</div>
      </div>

      <div class="screen hidden" id="screen-select">
        <h2 class="screen-title">Choose your racer! 💖</h2>
        <div class="cards" id="char-cards"></div>
        <div class="select-buttons">
          <button id="btn-back" class="btn-soft">🔙 Back</button>
          <button id="btn-go" class="btn-big pulse">Go! 🏁</button>
        </div>
      </div>

      <div id="hud-race" class="hidden">
        <div id="pos-badge" class="rank-1">1st</div>
        <div id="lap-pill">Lap 1/3</div>
        <div id="star-pill">⭐ <span id="star-count">0</span></div>
        <div id="top-buttons">
          <button id="btn-horn" class="round-btn" title="Beep beep!">📣</button>
          <button id="btn-mute" class="round-btn" title="Sound on/off">🔊</button>
          <button id="btn-pause" class="round-btn" title="Pause">⏸️</button>
        </div>
        <div id="toast" class="hidden"></div>
        <div id="countdown" class="hidden"></div>
        <div id="wrongway" class="hidden">🔄 Oops! Turn around!</div>
        <div id="touch-controls" class="hidden">
          <div class="tc-group tc-left">
            <button class="tc-btn" data-tc="left" aria-label="steer left">◀</button>
            <button class="tc-btn" data-tc="right" aria-label="steer right">▶</button>
          </div>
          <div class="tc-group tc-right">
            <button class="tc-btn tc-small" data-tc="brake" aria-label="brake">🛑</button>
            <button class="tc-btn tc-small" data-tc="hop" aria-label="boing hop">✨</button>
            <button class="tc-btn tc-gas" data-tc="gas" aria-label="go!">🌈</button>
          </div>
        </div>
      </div>

      <div class="screen hidden" id="screen-results">
        <div class="results-card">
          <h2 id="results-heading">🎉 You finished 1st! 🎉</h2>
          <div id="results-sub" class="results-sub">What speedy driving!</div>
          <div id="results-list"></div>
          <div id="results-stars" class="results-stars">⭐ Sparkle stars collected: 0</div>
          <div class="select-buttons">
            <button id="btn-again" class="btn-big pulse">Race Again 🔁</button>
            <button id="btn-newracer" class="btn-soft">New Racer 👯</button>
          </div>
        </div>
      </div>

      <div class="screen hidden" id="screen-pause">
        <div class="results-card">
          <h2>Paused 🌙</h2>
          <div class="select-buttons col">
            <button id="btn-resume" class="btn-big pulse">Keep Racing! 💨</button>
            <button id="btn-restart" class="btn-soft">Start Over 🔁</button>
            <button id="btn-quit" class="btn-soft">Back to Title 🏠</button>
          </div>
        </div>
      </div>
    `;

    this.el = {
      title: document.getElementById('screen-title'),
      select: document.getElementById('screen-select'),
      race: document.getElementById('hud-race'),
      results: document.getElementById('screen-results'),
      pause: document.getElementById('screen-pause'),
      cards: document.getElementById('char-cards'),
      posBadge: document.getElementById('pos-badge'),
      lapPill: document.getElementById('lap-pill'),
      starCount: document.getElementById('star-count'),
      toast: document.getElementById('toast'),
      countdown: document.getElementById('countdown'),
      wrongway: document.getElementById('wrongway'),
      touch: document.getElementById('touch-controls'),
      muteBtn: document.getElementById('btn-mute'),
      resultsHeading: document.getElementById('results-heading'),
      resultsSub: document.getElementById('results-sub'),
      resultsList: document.getElementById('results-list'),
      resultsStars: document.getElementById('results-stars'),
    };

    this.selected = 0;
    this._toastTimer = null;
    this._buildCards();
    this._wireButtons();
    this._wireTouch();

    const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    if (isTouch) {
      this.el.touch.classList.remove('hidden');
      document.getElementById('title-hint').textContent = 'Hold the 🌈 button to zoom! Tap ✨ to boing!';
    }
  }

  _buildCards() {
    this.el.cards.innerHTML = CHARACTERS.map((c, i) => `
      <button class="card ${i === 0 ? 'selected' : ''}" data-char="${i}" style="--card-color:${hex(c.kart)}">
        <div class="card-portrait">${portraitSVG(c)}</div>
        <div class="card-name">${c.emoji} ${c.name}</div>
        <div class="card-kart">${c.kartName}</div>
        <div class="card-check">✓</div>
      </button>
    `).join('');
    this.el.cards.querySelectorAll('.card').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectChar(parseInt(btn.dataset.char, 10));
        if (this.cb.onCharPreview) this.cb.onCharPreview(this.selected);
      });
    });
  }

  selectChar(i) {
    this.selected = i;
    this.el.cards.querySelectorAll('.card').forEach((btn, k) =>
      btn.classList.toggle('selected', k === i));
  }

  _wireButtons() {
    const on = (id, fn) => document.getElementById(id).addEventListener('click', fn);
    on('btn-play', () => this.cb.onPlay && this.cb.onPlay());
    on('btn-go', () => this.cb.onStart && this.cb.onStart(this.selected));
    on('btn-back', () => this.cb.onBack && this.cb.onBack());
    on('btn-again', () => this.cb.onRaceAgain && this.cb.onRaceAgain());
    on('btn-newracer', () => this.cb.onChangeRacer && this.cb.onChangeRacer());
    on('btn-resume', () => this.cb.onResume && this.cb.onResume());
    on('btn-restart', () => this.cb.onRestart && this.cb.onRestart());
    on('btn-quit', () => this.cb.onQuit && this.cb.onQuit());
    on('btn-pause', () => this.cb.onPauseButton && this.cb.onPauseButton());
    on('btn-mute', () => {
      const m = this.cb.onMute && this.cb.onMute();
      this.setMuted(m);
    });
    on('btn-horn', () => this.cb.onHornButton && this.cb.onHornButton());
  }

  _wireTouch() {
    this.el.touch.querySelectorAll('[data-tc]').forEach((btn) => {
      const name = btn.dataset.tc;
      const press = (e) => { e.preventDefault(); btn.classList.add('pressed'); this.cb.onTouch && this.cb.onTouch(name, true); };
      const release = (e) => { e.preventDefault(); btn.classList.remove('pressed'); this.cb.onTouch && this.cb.onTouch(name, false); };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    // Tapping anywhere on the title screen also starts (little fingers find it).
    this.el.title.addEventListener('pointerdown', () => {
      if (this.cb.onPlay) this.cb.onPlay();
    });
  }

  // --- screens ---------------------------------------------------------------
  hideAllScreens() {
    for (const s of [this.el.title, this.el.select, this.el.race, this.el.results, this.el.pause])
      s.classList.add('hidden');
  }

  showTitle() { this.hideAllScreens(); this.el.title.classList.remove('hidden'); }

  showSelect() {
    this.hideAllScreens();
    this.el.select.classList.remove('hidden');
    this.selectChar(this.selected);
  }

  showRace() { this.hideAllScreens(); this.el.race.classList.remove('hidden'); }

  showPause(on) {
    this.el.pause.classList.toggle('hidden', !on);
  }

  setMuted(m) { this.el.muteBtn.textContent = m ? '🔇' : '🔊'; }

  // --- race HUD ------------------------------------------------------------------
  setRank(rank) {
    this.el.posBadge.textContent = positionName(rank);
    this.el.posBadge.className = 'rank-' + Math.min(rank, 4);
  }

  setLap(lap, total) {
    this.el.lapPill.textContent = `Lap ${Math.min(Math.max(lap, 1), total)}/${total}`;
    this.el.lapPill.classList.remove('pop');
    void this.el.lapPill.offsetWidth;
    this.el.lapPill.classList.add('pop');
  }

  setStars(n) {
    this.el.starCount.textContent = n;
    const pill = document.getElementById('star-pill');
    pill.classList.remove('pop');
    void pill.offsetWidth;
    pill.classList.add('pop');
  }

  toast(text, ms = 1300) {
    const t = this.el.toast;
    t.textContent = text;
    t.classList.remove('hidden', 'toast-anim');
    void t.offsetWidth;
    t.classList.add('toast-anim');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
  }

  showCountdown(text) {
    const c = this.el.countdown;
    c.textContent = text;
    c.classList.remove('hidden', 'count-pop');
    void c.offsetWidth;
    c.classList.add('count-pop');
  }

  hideCountdown() { this.el.countdown.classList.add('hidden'); }

  setWrongWay(on) { this.el.wrongway.classList.toggle('hidden', !on); }

  // --- results ---------------------------------------------------------------------
  showResults({ rank, stars, standings, playerChar, isChampion }) {
    this.el.resultsHeading.textContent = isChampion
      ? '👑 CHAMPION! 👑'
      : `🎉 You finished ${positionName(rank)}! 🎉`;
    this.el.resultsSub.textContent = isChampion
      ? `${playerChar.name} is the rainbow-cup superstar!`
      : rank <= 2
        ? `So close, ${playerChar.name}! Amazing driving!`
        : `You're a superstar, ${playerChar.name}! 💖`;
    this.el.resultsList.innerHTML = standings.map((r, i) => `
      <div class="result-row ${r.isPlayer ? 'you' : ''}">
        <span class="result-medal">${ordinalMedal(i + 1)}</span>
        <span class="result-name">${r.char.emoji} ${r.char.name}${r.isPlayer ? ' (you!)' : ''}</span>
      </div>
    `).join('');
    this.el.resultsStars.textContent = `⭐ Sparkle stars collected: ${stars}`;
    this.hideAllScreens();
    this.el.results.classList.remove('hidden');
  }
}
