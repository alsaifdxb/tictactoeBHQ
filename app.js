/* Quantum Tic‑Tac‑Toe — 3D Glow Edition
   - 3D-styled board, Shift Power twist, AI difficulties, themes, sounds, confetti */

(function() {
  'use strict';

  /** DOM refs */
  const app = document.getElementById('app');
  const boardEl = document.getElementById('board');
  const boardOuterEl = document.getElementById('board-outer');
  const shiftOverlayEl = document.getElementById('shift-overlay');
  const confettiCanvas = document.getElementById('confetti');
  const modeSelect = document.getElementById('mode');
  const difficultyWrap = document.getElementById('difficulty-wrap');
  const difficultySelect = document.getElementById('difficulty');
  const themeSelect = document.getElementById('theme');
  const soundBtn = document.getElementById('toggle-sound');
  const newGameBtn = document.getElementById('new-game');
  const shiftBtn = document.getElementById('shift-btn');
  const shiftNote = document.getElementById('shift-note');
  const turnIndicator = document.getElementById('turn-indicator');
  const modal = document.getElementById('modal');
  const modalTitle = document.getElementById('modal-title');
  const modalSub = document.getElementById('modal-sub');
  const playAgainBtn = document.getElementById('play-again');
  const keepPlayingBtn = document.getElementById('keep-playing');
  const scoreXEl = document.getElementById('score-x');
  const scoreOEl = document.getElementById('score-o');
  const scoreDEl = document.getElementById('score-d');

  /** State */
  const initialState = () => ({
    board: Array(9).fill(null),
    currentPlayer: 'X',
    isGameOver: false,
    winner: null,
    moveCount: 0,
    shiftsRemaining: { X: 1, O: 1 },
    shiftMode: false,
    vsAI: true,
    aiDifficulty: 'standard',
    humanPlays: 'X', // which side the human plays when vsAI
    scores: { X: 0, O: 0, D: 0 },
    soundOn: true,
    theme: 'neon'
  });

  let state = initialState();
  let cells = [];

  /** Utilities */
  const idxToRC = (idx) => ({ r: Math.floor(idx / 3), c: idx % 3 });
  const rcToIdx = (r, c) => r * 3 + c;

  const emptyIdxs = (board) => board.map((v, i) => v ? null : i).filter((v) => v !== null);

  const lines = [
    [0,1,2],[3,4,5],[6,7,8], // rows
    [0,3,6],[1,4,7],[2,5,8], // cols
    [0,4,8],[2,4,6]          // diags
  ];

  function getWinner(board) {
    for (const line of lines) {
      const [a,b,c] = line;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return { winner: board[a], line };
      }
    }
    if (board.every(Boolean)) return { winner: 'D', line: [] };
    return null;
  }

  function applyShift(board, type, index, dir) {
    // type: 'row'|'col', dir: -1 or +1 (left/up = -1, right/down = +1)
    const b = board.slice();
    if (type === 'row') {
      const r = index;
      const row = [b[rcToIdx(r,0)], b[rcToIdx(r,1)], b[rcToIdx(r,2)]];
      if (dir === -1) { // left
        const first = row.shift(); row.push(first);
      } else { // right
        const last = row.pop(); row.unshift(last);
      }
      b[rcToIdx(r,0)] = row[0];
      b[rcToIdx(r,1)] = row[1];
      b[rcToIdx(r,2)] = row[2];
    } else {
      const c = index;
      const col = [b[rcToIdx(0,c)], b[rcToIdx(1,c)], b[rcToIdx(2,c)]];
      if (dir === -1) { // up
        const first = col.shift(); col.push(first);
      } else { // down
        const last = col.pop(); col.unshift(last);
      }
      b[rcToIdx(0,c)] = col[0];
      b[rcToIdx(1,c)] = col[1];
      b[rcToIdx(2,c)] = col[2];
    }
    return b;
  }

  /** Sounds (WebAudio generated; no assets required) */
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  function playTone(freq = 440, durationMs = 120, type = 'sine', gain = 0.08) {
    if (!state.soundOn) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    osc.connect(g).connect(audioCtx.destination);
    osc.start(now);
    g.gain.setTargetAtTime(0, now + durationMs / 1000, 0.03);
    osc.stop(now + durationMs / 1000 + 0.08);
  }
  function clickSound() { playTone(620, 110, 'triangle', 0.06); }
  function shiftSound() { playTone(220, 140, 'sawtooth', 0.05); playTone(440, 160, 'sine', 0.03); }
  function winSound() { playTone(523, 160, 'sine', 0.08); setTimeout(() => playTone(659, 160, 'sine', 0.08), 160); setTimeout(() => playTone(784, 220, 'sine', 0.08), 320); }

  /** Confetti */
  const confetti = (() => {
    const ctx = confettiCanvas.getContext('2d');
    let particles = [];
    let raf = null;
    function resize() {
      confettiCanvas.width = confettiCanvas.offsetWidth;
      confettiCanvas.height = confettiCanvas.offsetHeight;
    }
    window.addEventListener('resize', resize);
    resize();
    function spawnBurst(x, y, n = 120) {
      for (let i = 0; i < n; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 3 + Math.random() * 3.5;
        particles.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2,
          size: 2 + Math.random() * 3.5,
          color: `hsl(${Math.floor(Math.random() * 360)}, 90%, 60%)`,
          life: 60 + Math.random() * 40
        });
      }
      if (!raf) loop();
    }
    function loop() {
      raf = requestAnimationFrame(loop);
      ctx.clearRect(0,0,confettiCanvas.width, confettiCanvas.height);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx; p.y += p.vy; p.vy += 0.06; p.life -= 1;
        ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size);
        if (p.life <= 0 || p.y > confettiCanvas.height + 20) particles.splice(i, 1);
      }
      if (particles.length === 0) { cancelAnimationFrame(raf); raf = null; }
    }
    return { burstAtCenter: () => {
      const rect = confettiCanvas.getBoundingClientRect();
      spawnBurst(rect.width * 0.5, rect.height * 0.25, 160);
    } };
  })();

  /** Build board UI */
  function buildBoard() {
    boardEl.innerHTML = '';
    cells = [];
    for (let i = 0; i < 9; i++) {
      const cell = document.createElement('button');
      cell.className = 'cell';
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-label', `Cell ${i+1}`);
      cell.dataset.idx = String(i);
      cell.addEventListener('click', onCellClick);
      cells.push(cell);
      boardEl.appendChild(cell);
    }
  }

  /** Shift overlay arrows */
  function buildShiftOverlay() {
    shiftOverlayEl.innerHTML = '';
    const m = 14; // margin from edges
    const cellW = () => boardEl.clientWidth / 3;
    const cellH = () => boardEl.clientHeight / 3;
    const mkBtn = (x, y, label, onClick) => {
      const b = document.createElement('button');
      b.className = 'arrow';
      b.style.left = `${x}px`;
      b.style.top = `${y}px`;
      const s = document.createElement('span'); s.textContent = label; b.appendChild(s);
      b.addEventListener('click', onClick);
      return b;
    };

    const rect = boardEl.getBoundingClientRect();
    const w = rect.width, h = rect.height;
    const cw = w / 3, ch = h / 3;

    // Rows: left/right for each row
    for (let r = 0; r < 3; r++) {
      const y = ch * r + ch/2 - 22;
      const leftBtn = mkBtn(-m, y, '◀', () => doShift('row', r, -1));
      const rightBtn = mkBtn(w - 44 + m, y, '▶', () => doShift('row', r, +1));
      shiftOverlayEl.appendChild(leftBtn);
      shiftOverlayEl.appendChild(rightBtn);
    }
    // Cols: up/down for each col
    for (let c = 0; c < 3; c++) {
      const x = cw * c + cw/2 - 22;
      const upBtn = mkBtn(x, -m, '▲', () => doShift('col', c, -1));
      const downBtn = mkBtn(x, h - 44 + m, '▼', () => doShift('col', c, +1));
      shiftOverlayEl.appendChild(upBtn);
      shiftOverlayEl.appendChild(downBtn);
    }
  }

  function enableShiftOverlay(enabled) {
    shiftOverlayEl.style.pointerEvents = enabled ? 'auto' : 'none';
    shiftOverlayEl.style.opacity = enabled ? '1' : '0';
    shiftOverlayEl.setAttribute('aria-hidden', enabled ? 'false' : 'true');
  }

  /** Game flow */
  function newGame(resetScores = false) {
    state.board = Array(9).fill(null);
    state.currentPlayer = 'X';
    state.moveCount = 0;
    state.winner = null;
    state.isGameOver = false;
    state.shiftMode = false;
    state.shiftsRemaining = { X: 1, O: 1 };
    if (resetScores) state.scores = { X: 0, O: 0, D: 0 };
    buildBoard();
    buildShiftOverlay();
    render();
  }

  function render() {
    // cells
    for (let i = 0; i < 9; i++) {
      const v = state.board[i];
      const c = cells[i];
      c.classList.remove('x', 'o', 'place', 'win');
      if (v === 'X') c.classList.add('x');
      if (v === 'O') c.classList.add('o');
    }
    // turn + shift UI
    turnIndicator.textContent = state.isGameOver ? (state.winner === 'D' ? 'Draw' : `Winner: ${state.winner}`) : `Turn: ${state.currentPlayer}`;
    shiftBtn.disabled = state.isGameOver || state.shiftMode || state.shiftsRemaining[state.currentPlayer] <= 0;
    shiftBtn.textContent = `Shift Power: ${state.shiftsRemaining[state.currentPlayer] > 0 ? 'Ready' : 'Empty'}`;
    // mode/difficulty
    difficultyWrap.style.display = state.vsAI ? 'flex' : 'none';
    // theme
    app.setAttribute('data-theme', state.theme);
    // overlay
    enableShiftOverlay(state.shiftMode);
    // scores
    scoreXEl.textContent = String(state.scores.X);
    scoreOEl.textContent = String(state.scores.O);
    scoreDEl.textContent = String(state.scores.D);
  }

  function onCellClick(e) {
    const idx = Number(e.currentTarget.dataset.idx);
    if (state.isGameOver || state.shiftMode) return;
    if (state.board[idx]) return;
    placePiece(idx, state.currentPlayer);
    afterHumanMove();
  }

  function placePiece(idx, player) {
    state.board[idx] = player;
    state.moveCount++;
    cells[idx].classList.add('place');
    clickSound();
    const result = getWinner(state.board);
    if (result) finishIfNeeded(result);
    if (!state.isGameOver) swapTurn();
  }

  function swapTurn() {
    state.currentPlayer = state.currentPlayer === 'X' ? 'O' : 'X';
    render();
  }

  function finishIfNeeded(result) {
    if (!result) return;
    state.isGameOver = true;
    state.winner = result.winner;
    if (result.winner === 'D') {
      state.scores.D++;
      showModal('Draw', 'Nobody outsmarted the grid.');
    } else {
      // highlight line
      result.line.forEach(i => cells[i].classList.add('win'));
      state.scores[result.winner]++;
      showModal(`${result.winner} wins!`, 'A brilliant alignment.');
      winSound();
      setTimeout(() => confetti.burstAtCenter(), 60);
    }
    render();
  }

  function afterHumanMove() {
    if (state.isGameOver) return;
    if (state.vsAI && state.currentPlayer !== state.humanPlays) {
      setTimeout(aiTurn, 280);
    }
  }

  function aiTurn() {
    if (state.isGameOver) return;

    // Try winning shift if available
    if (state.shiftsRemaining[state.currentPlayer] > 0) {
      const shift = findImmediateWinningShift(state.board, state.currentPlayer);
      if (shift) {
        doShift(shift.type, shift.index, shift.dir);
        return;
      }
    }

    const move = chooseAIMove(state.board, state.currentPlayer, state.aiDifficulty);
    if (move != null) {
      placePiece(move, state.currentPlayer);
      render();
    }
  }

  function doShift(type, index, dir) {
    if (state.isGameOver) return;
    if (!state.shiftMode && state.currentPlayer === state.humanPlays && state.vsAI && state.shiftsRemaining[state.currentPlayer] <= 0) return;
    // ensure current player has shifts
    if (state.shiftsRemaining[state.currentPlayer] <= 0) return;
    state.board = animateShift(type, index, dir, state.board);
    state.shiftsRemaining[state.currentPlayer]--;
    state.shiftMode = false;
    shiftSound();
    const result = getWinner(state.board);
    if (result) {
      finishIfNeeded(result);
    } else {
      swapTurn();
      if (state.vsAI && state.currentPlayer !== state.humanPlays) setTimeout(aiTurn, 320);
    }
    render();
  }

  function animateShift(type, index, dir, board) {
    // Quick visual shift animation by temporarily translating affected cells
    const affected = [];
    if (type === 'row') {
      for (let c = 0; c < 3; c++) affected.push(rcToIdx(index, c));
    } else {
      for (let r = 0; r < 3; r++) affected.push(rcToIdx(r, index));
    }
    const delta = dir * (type === 'row' ? 1 : 0);
    const deltaY = dir * (type === 'col' ? 1 : 0);
    affected.forEach(i => {
      const el = cells[i];
      el.style.transition = 'transform 200ms ease';
      el.style.transform = `translate(${delta * 24}px, ${-deltaY * 24}px)`;
      setTimeout(() => { el.style.transform = ''; el.style.transition = ''; }, 210);
    });
    const next = applyShift(board, type, index, dir);
    return next;
  }

  function findImmediateWinningShift(board, player) {
    // Try all shifts; return first that wins immediately.
    for (let r = 0; r < 3; r++) {
      for (const d of [-1, +1]) {
        const b = applyShift(board, 'row', r, d);
        const res = getWinner(b);
        if (res && res.winner === player) return { type: 'row', index: r, dir: d };
      }
    }
    for (let c = 0; c < 3; c++) {
      for (const d of [-1, +1]) {
        const b = applyShift(board, 'col', c, d);
        const res = getWinner(b);
        if (res && res.winner === player) return { type: 'col', index: c, dir: d };
      }
    }
    return null;
  }

  /** AI */
  function chooseAIMove(board, player, difficulty) {
    const moves = emptyIdxs(board);
    if (moves.length === 0) return null;
    if (difficulty === 'easy') return moves[Math.floor(Math.random() * moves.length)];
    if (difficulty === 'standard') return chooseBestMove(board, player, 3); // depth-limited
    return chooseBestMove(board, player, 9); // master
  }

  function chooseBestMove(board, player, maxDepth) {
    const opponent = player === 'X' ? 'O' : 'X';
    let bestScore = -Infinity; let bestMove = null;
    for (const idx of emptyIdxs(board)) {
      const b = board.slice(); b[idx] = player;
      const score = minimax(b, false, player, opponent, 0, maxDepth);
      if (score > bestScore) { bestScore = score; bestMove = idx; }
    }
    return bestMove;
  }

  function minimax(board, isMax, me, opp, depth, maxDepth) {
    const res = getWinner(board);
    if (res) {
      if (res.winner === me) return 10 - depth;
      if (res.winner === opp) return depth - 10;
      return 0;
    }
    if (depth >= maxDepth) return 0;
    const moves = emptyIdxs(board);
    if (moves.length === 0) return 0;
    if (isMax) {
      let best = -Infinity;
      for (const idx of moves) {
        const b = board.slice(); b[idx] = me;
        best = Math.max(best, minimax(b, false, me, opp, depth + 1, maxDepth));
      }
      return best;
    } else {
      let best = Infinity;
      for (const idx of moves) {
        const b = board.slice(); b[idx] = opp;
        best = Math.min(best, minimax(b, true, me, opp, depth + 1, maxDepth));
      }
      return best;
    }
  }

  /** Modal */
  function showModal(title, sub) {
    modalTitle.textContent = title;
    modalSub.textContent = sub;
    modal.hidden = false;
  }
  function hideModal() { modal.hidden = true; }

  /** Settings persistence */
  function savePrefs() {
    try {
      localStorage.setItem('qt3.prefs', JSON.stringify({
        mode: state.vsAI ? 'pve' : 'pvp',
        difficulty: state.aiDifficulty,
        theme: state.theme,
        sound: state.soundOn
      }));
    } catch {}
  }
  function loadPrefs() {
    try {
      const raw = localStorage.getItem('qt3.prefs');
      if (!raw) return;
      const p = JSON.parse(raw);
      state.vsAI = p.mode !== 'pvp';
      state.aiDifficulty = p.difficulty || 'standard';
      state.theme = p.theme || 'neon';
      state.soundOn = p.sound !== false;
    } catch {}
  }

  /** Event wiring */
  function onResize() { buildShiftOverlay(); }

  function wire() {
    modeSelect.addEventListener('change', () => {
      state.vsAI = modeSelect.value !== 'pvp';
      if (!state.vsAI) state.humanPlays = 'X';
      savePrefs();
      render();
    });
    difficultySelect.addEventListener('change', () => {
      state.aiDifficulty = difficultySelect.value;
      savePrefs();
    });
    themeSelect.addEventListener('change', () => {
      state.theme = themeSelect.value;
      savePrefs();
      render();
    });
    soundBtn.addEventListener('click', () => {
      state.soundOn = !state.soundOn;
      soundBtn.setAttribute('aria-pressed', String(state.soundOn));
      soundBtn.textContent = `Sound: ${state.soundOn ? 'On' : 'Off'}`;
      savePrefs();
    });
    newGameBtn.addEventListener('click', () => newGame(false));
    shiftBtn.addEventListener('click', () => {
      if (state.shiftsRemaining[state.currentPlayer] <= 0 || state.isGameOver) return;
      state.shiftMode = !state.shiftMode;
      render();
    });
    playAgainBtn.addEventListener('click', () => { hideModal(); newGame(false); });
    keepPlayingBtn.addEventListener('click', () => { hideModal(); });
    window.addEventListener('resize', onResize);
  }

  /** Init */
  function init() {
    loadPrefs();
    // reflect UI
    modeSelect.value = state.vsAI ? 'pve' : 'pvp';
    difficultySelect.value = state.aiDifficulty;
    themeSelect.value = state.theme;
    soundBtn.textContent = `Sound: ${state.soundOn ? 'On' : 'Off'}`;
    soundBtn.setAttribute('aria-pressed', String(state.soundOn));
    // build
    buildBoard();
    buildShiftOverlay();
    wire();
    newGame(true);
  }

  // Expose doShift only for overlay button wiring built earlier
  window.doShift = doShift;

  init();
})();

