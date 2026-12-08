"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const languageScreen = document.getElementById("languageScreen");
const languageToggle = document.getElementById("languageToggle");
const menuScreen = document.getElementById("menuScreen");
const boardSizeScreen = document.getElementById("boardSizeScreen");
const difficultyScreen = document.getElementById("difficultyScreen");
const gameScreen = document.getElementById("gameScreen");
const statusText = document.getElementById("statusText");
const xName = document.getElementById("xName");
const oName = document.getElementById("oName");
const scoreX = document.getElementById("scoreX");
const scoreO = document.getElementById("scoreO");
const scoreDraw = document.getElementById("scoreDraw");
const scoreXCard = document.getElementById("scoreXCard");
const scoreOCard = document.getElementById("scoreOCard");
const soundButton = document.getElementById("soundButton");
const winRule = document.getElementById("winRule");

const translations = {
  pl: {
    pageTitle: "Kółko i krzyżyk",
    gameTitle: "Kółko i krzyżyk",
    playComputer: "TRENING",
    trainingDetail: "GRA PRZECIWKO BOTOWI",
    twoPlayers: "GRA LOKALNA",
    localDetail: "NA TYM SAMYM URZĄDZENIU",
    onlineMode: "MULTIPLAYER",
    onlineDetail: "GRA ONLINE",
    comingSoon: "Wkrótce",
    chooseBoard: "Wybierz planszę",
    chooseDifficulty: "Wybierz poziom",
    easy: "Łatwy",
    medium: "Średni",
    hard: "Trudny",
    you: "TY",
    computer: "KOMPUTER",
    player1: "GRACZ 1",
    player2: "GRACZ 2",
    crosses: "KRZYŻYK",
    circles: "KÓŁKO",
    draws: "REMISY",
    newRound: "Nowa runda",
    resetScore: "Wyzeruj wynik",
    yourTurn: "Twój ruch",
    computerThinking: "Komputer myśli…",
    player1Turn: "Ruch gracza 1",
    player2Turn: "Ruch gracza 2",
    draw: "Remis!",
    youWin: "Wygrywasz!",
    computerWins: "Komputer wygrywa",
    player1Wins: "Wygrywa gracz 1!",
    player2Wins: "Wygrywa gracz 2!",
    backMenu: "Wróć do menu",
    backBoard: "Wróć do wyboru planszy",
    soundOn: "Włącz dźwięk",
    soundOff: "Wyłącz dźwięk",
    scoreboard: "Wynik meczu",
    languageSwitch: "Switch to English",
    placeInRow: count => `Ułóż ${count} w rzędzie`,
    boardAria: (size, count) => `Plansza ${size} na ${size}. Aby wygrać, ułóż ${count} ${count === 5 ? "znaków" : "znaki"} w linii.`
  },
  en: {
    pageTitle: "Tic-Tac-Toe",
    gameTitle: "Tic-Tac-Toe",
    playComputer: "TRAINING",
    trainingDetail: "PLAY AGAINST BOT",
    twoPlayers: "PLAY LOCAL",
    localDetail: "ON THE SAME DEVICE",
    onlineMode: "MULTIPLAYER",
    onlineDetail: "PLAY ONLINE",
    comingSoon: "Coming soon",
    chooseBoard: "Choose a board",
    chooseDifficulty: "Choose difficulty",
    easy: "Easy",
    medium: "Medium",
    hard: "Hard",
    you: "YOU",
    computer: "COMPUTER",
    player1: "PLAYER 1",
    player2: "PLAYER 2",
    crosses: "CROSS",
    circles: "CIRCLE",
    draws: "DRAWS",
    newRound: "New round",
    resetScore: "Reset score",
    yourTurn: "Your turn",
    computerThinking: "Computer is thinking…",
    player1Turn: "Player 1's turn",
    player2Turn: "Player 2's turn",
    draw: "Draw!",
    youWin: "You win!",
    computerWins: "Computer wins",
    player1Wins: "Player 1 wins!",
    player2Wins: "Player 2 wins!",
    backMenu: "Back to menu",
    backBoard: "Back to board selection",
    soundOn: "Turn sound on",
    soundOff: "Turn sound off",
    scoreboard: "Match score",
    languageSwitch: "Przełącz na polski",
    placeInRow: count => `Place ${count} in a row`,
    boardAria: (size, count) => `${size} by ${size} board. Place ${count} marks in a row to win.`
  }
};

let mode = "ai";
let language = "pl";
let roundMessageKey = "";
let pendingMode = "ai";
let difficulty = "medium";
let boardSize = 3;
let winLength = 3;
let winLines = createWinLines(boardSize, winLength);
let board = Array(9).fill(null);
let turn = "X";
let locked = false;
let roundOver = false;
let winningLine = null;
let hoveredCell = -1;
let keyboardCell = 4;
let placedAt = Array(9).fill(0);
let particles = [];
let animationFrame = 0;
let roundId = 0;
let muted = localStorage.getItem("ttt-muted") === "1";
let scores = { X: 0, O: 0, draw: 0 };
let audioContext = null;

function tr(key) {
  return translations[language][key];
}

function updateModeText() {
  xName.textContent = mode === "ai" ? tr("you") : tr("player1");
  oName.textContent = mode === "ai" ? tr("computer") : tr("player2");
  canvas.setAttribute("aria-label", tr("boardAria")(boardSize, winLength));
  winRule.textContent = tr("placeInRow")(winLength);
}

function applyLanguage() {
  document.documentElement.lang = language;
  document.title = tr("pageTitle");
  document.getElementById("gameTitle").textContent = tr("gameTitle");
  document.getElementById("playComputerLabel").textContent = tr("playComputer");
  document.getElementById("trainingDetail").textContent = tr("trainingDetail");
  document.getElementById("twoPlayersLabel").textContent = tr("twoPlayers");
  document.getElementById("localDetail").textContent = tr("localDetail");
  document.getElementById("onlineLabel").textContent = tr("onlineMode");
  document.getElementById("onlineDetail").textContent = tr("onlineDetail");
  document.getElementById("comingSoonBadge").textContent = tr("comingSoon");
  document.getElementById("boardSizeTitle").textContent = tr("chooseBoard");
  document.getElementById("difficultyTitle").textContent = tr("chooseDifficulty");
  document.getElementById("easyLabel").textContent = tr("easy");
  document.getElementById("mediumLabel").textContent = tr("medium");
  document.getElementById("hardLabel").textContent = tr("hard");
  document.getElementById("xMarkLabel").textContent = tr("crosses");
  document.getElementById("drawsLabel").textContent = tr("draws");
  document.getElementById("oMarkLabel").textContent = tr("circles");
  document.getElementById("restartButton").textContent = tr("newRound");
  document.getElementById("resetScoreButton").textContent = tr("resetScore");
  document.getElementById("boardSizeBackButton").setAttribute("aria-label", tr("backMenu"));
  document.getElementById("difficultyBackButton").setAttribute("aria-label", tr("backBoard"));
  document.getElementById("menuButton").setAttribute("aria-label", tr("backMenu"));
  document.querySelector(".scoreboard").setAttribute("aria-label", tr("scoreboard"));
  languageToggle.textContent = language === "pl" ? "EN" : "PL";
  languageToggle.setAttribute("aria-label", tr("languageSwitch"));
  updateModeText();
  updateTurnUI(roundMessageKey);
  updateSoundButton();
}

function selectLanguage(selectedLanguage, firstSelection = false) {
  language = selectedLanguage;
  localStorage.setItem("ttt-language", language);
  applyLanguage();
  languageToggle.classList.remove("hidden");
  if (firstSelection) {
    languageScreen.classList.add("hidden");
    menuScreen.classList.remove("hidden");
  }
}

function createAmbientBackground() {
  const layer = document.getElementById("ambientBackground");
  const symbols = [
    ["x", 5, 9, 42, -12, 20, 25], ["o", 17, 21, 28, 8, 14, 20],
    ["o", 31, 7, 46, 14, 18, 28], ["x", 47, 17, 24, -16, 13, 19],
    ["x", 66, 6, 38, 10, 21, 26], ["o", 86, 13, 34, -8, 16, 23],
    ["x", 94, 31, 48, 18, 20, 31], ["o", 8, 42, 54, -14, 23, 27],
    ["x", 23, 57, 30, 12, 14, 22], ["o", 78, 48, 44, -10, 19, 29],
    ["x", 91, 66, 28, 16, 15, 21], ["o", 4, 78, 36, -18, 20, 25],
    ["x", 18, 91, 50, 9, 24, 32], ["o", 38, 81, 26, -13, 16, 20],
    ["x", 57, 94, 34, 17, 18, 24], ["o", 73, 76, 52, -9, 22, 30],
    ["x", 87, 91, 40, 13, 20, 26], ["o", 58, 35, 22, -12, 14, 19]
  ];

  symbols.forEach(([type, x, y, size, rotation, drift, duration], index) => {
    const symbol = document.createElement("span");
    symbol.className = `ambient-symbol ${type}`;
    symbol.textContent = type === "x" ? "×" : "○";
    symbol.style.setProperty("--x", `${x}%`);
    symbol.style.setProperty("--y", `${y}%`);
    symbol.style.setProperty("--size", `${size}px`);
    symbol.style.setProperty("--rotation", `${rotation}deg`);
    symbol.style.setProperty("--drift-x", `${drift}px`);
    symbol.style.setProperty("--drift-x-neg", `${Math.round(drift * -.55)}px`);
    symbol.style.setProperty("--drift-y", `${Math.round(drift * .7)}px`);
    symbol.style.setProperty("--drift-y-neg", `${Math.round(drift * -.7)}px`);
    symbol.style.setProperty("--duration", `${duration}s`);
    symbol.style.setProperty("--delay", `${-index * 1.7}s`);
    symbol.style.setProperty("--opacity", `${.035 + (index % 4) * .012}`);
    layer.appendChild(symbol);
  });
}

function scoreKey() {
  return mode === "ai" ? `ttt-score-ai-${boardSize}-${difficulty}` : `ttt-score-pvp-${boardSize}`;
}

function loadScores() {
  try {
    scores = JSON.parse(localStorage.getItem(scoreKey())) || { X: 0, O: 0, draw: 0 };
  } catch {
    scores = { X: 0, O: 0, draw: 0 };
  }
  updateScoreboard();
}

function saveScores() {
  localStorage.setItem(scoreKey(), JSON.stringify(scores));
}

function updateScoreboard() {
  scoreX.textContent = scores.X;
  scoreO.textContent = scores.O;
  scoreDraw.textContent = scores.draw;
}

function startGame(selectedMode, selectedDifficulty = difficulty, selectedBoardSize = boardSize) {
  mode = selectedMode;
  difficulty = selectedDifficulty;
  boardSize = selectedBoardSize;
  winLength = Math.floor(boardSize / 2) + 2;
  winLines = createWinLines(boardSize, winLength);
  updateModeText();
  menuScreen.classList.add("hidden");
  boardSizeScreen.classList.add("hidden");
  difficultyScreen.classList.add("hidden");
  gameScreen.classList.remove("hidden");
  loadScores();
  newRound();
  requestAnimationFrame(() => canvas.focus({ preventScroll: true }));
}

function newRound() {
  roundId++;
  roundMessageKey = "";
  board = Array(boardSize * boardSize).fill(null);
  placedAt = Array(board.length).fill(0);
  turn = "X";
  locked = false;
  roundOver = false;
  winningLine = null;
  hoveredCell = -1;
  keyboardCell = Math.floor(board.length / 2);
  particles = [];
  updateTurnUI();
  startRendering();
}

function updateTurnUI(messageKey = "") {
  scoreXCard.classList.toggle("active", !roundOver && turn === "X");
  scoreOCard.classList.toggle("active", !roundOver && turn === "O");
  if (messageKey) {
    roundMessageKey = messageKey;
    statusText.textContent = tr(messageKey);
  } else if (mode === "ai") {
    statusText.textContent = turn === "X" ? tr("yourTurn") : tr("computerThinking");
  } else {
    statusText.textContent = turn === "X" ? tr("player1Turn") : tr("player2Turn");
  }
}

function playMove(index) {
  if (locked || roundOver || board[index]) return;
  if (mode === "ai" && turn === "O") return;
  placeMark(index, turn);
}

function placeMark(index, mark) {
  board[index] = mark;
  placedAt[index] = performance.now();
  startRendering();
  tone(mark === "X" ? 410 : 560, .07, "sine", .045);

  const result = getResult(board);
  if (result) {
    finishRound(result);
    return;
  }

  turn = turn === "X" ? "O" : "X";
  updateTurnUI();

  if (mode === "ai" && turn === "O") {
    locked = true;
    const scheduledRound = roundId;
    setTimeout(() => {
      if (roundOver || scheduledRound !== roundId || gameScreen.classList.contains("hidden")) return;
      const move = chooseAiMove();
      locked = false;
      placeMark(move, "O");
    }, difficulty === "easy" ? 300 : difficulty === "hard" ? 520 : 420);
  }
}

function createWinLines(size, length) {
  const lines = [];
  const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      for (const [rowStep, colStep] of directions) {
        const endRow = row + rowStep * (length - 1);
        const endCol = col + colStep * (length - 1);
        if (endRow < 0 || endRow >= size || endCol < 0 || endCol >= size) continue;
        const line = [];
        for (let step = 0; step < length; step++) {
          line.push((row + rowStep * step) * size + col + colStep * step);
        }
        lines.push(line);
      }
    }
  }
  return lines;
}

function getResult(state) {
  for (const line of winLines) {
    const mark = state[line[0]];
    if (mark && line.every(index => state[index] === mark)) {
      return { winner: mark, line };
    }
  }
  return state.every(Boolean) ? { winner: null, line: null } : null;
}

function finishRound(result) {
  roundOver = true;
  locked = true;
  winningLine = result.line;
  scoreXCard.classList.remove("active");
  scoreOCard.classList.remove("active");

  if (!result.winner) {
    scores.draw++;
    updateTurnUI("draw");
    tone(260, .1, "triangle", .05);
    setTimeout(() => tone(330, .13, "triangle", .04), 90);
  } else {
    scores[result.winner]++;
    const messageKey = mode === "ai"
      ? (result.winner === "X" ? "youWin" : "computerWins")
      : (result.winner === "X" ? "player1Wins" : "player2Wins");
    updateTurnUI(messageKey);
    createCelebration(result.winner);
    [520, 660, 820].forEach((frequency, index) => {
      setTimeout(() => tone(frequency, .12, "sine", .045), index * 90);
    });
  }
  updateScoreboard();
  saveScores();
}

function chooseAiMove() {
  const empty = getEmptyCells(board);

  if (difficulty === "easy" && Math.random() < .78) {
    return randomFrom(empty);
  }

  if (boardSize >= 5) {
    const winningMove = findImmediateMove("O");
    if (winningMove >= 0) return winningMove;

    const blockingMove = findImmediateMove("X");
    if (difficulty !== "easy" && blockingMove >= 0) return blockingMove;

    if (difficulty === "medium") {
      return Math.random() < .3 ? randomFrom(orderedMoves(empty)) : chooseHeuristicMove(empty);
    }

    if (difficulty === "hard") {
      const depth = empty.length > 18 ? 2 : empty.length > 10 ? 3 : 4;
      return chooseSearchMove(empty, depth);
    }

    return chooseHeuristicMove(empty);
  }

  if (difficulty === "medium" && Math.random() < .32) {
    return randomFrom(orderedMoves(empty).slice(0, Math.min(5, empty.length)));
  }

  let bestScore = -Infinity;
  let bestMoves = [];
  for (const index of empty) {
    board[index] = "O";
    const value = minimax(board, false, 0);
    board[index] = null;
    if (value > bestScore) {
      bestScore = value;
      bestMoves = [index];
    } else if (value === bestScore) {
      bestMoves.push(index);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

function minimax(state, maximizing, depth) {
  const result = getResult(state);
  if (result) {
    if (result.winner === "O") return 10 - depth;
    if (result.winner === "X") return depth - 10;
    return 0;
  }

  if (maximizing) {
    let best = -Infinity;
    for (let i = 0; i < state.length; i++) {
      if (!state[i]) {
        state[i] = "O";
        best = Math.max(best, minimax(state, false, depth + 1));
        state[i] = null;
      }
    }
    return best;
  }

  let best = Infinity;
  for (let i = 0; i < state.length; i++) {
    if (!state[i]) {
      state[i] = "X";
      best = Math.min(best, minimax(state, true, depth + 1));
      state[i] = null;
    }
  }
  return best;
}

function getEmptyCells(state) {
  return state.map((value, index) => value ? -1 : index).filter(index => index >= 0);
}

function randomFrom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function findImmediateMove(mark) {
  for (const index of getEmptyCells(board)) {
    board[index] = mark;
    const wins = getResult(board)?.winner === mark;
    board[index] = null;
    if (wins) return index;
  }
  return -1;
}

function orderedMoves(moves) {
  const center = (boardSize - 1) / 2;
  return [...moves].sort((a, b) => {
    const aRow = Math.floor(a / boardSize);
    const aCol = a % boardSize;
    const bRow = Math.floor(b / boardSize);
    const bCol = b % boardSize;
    const aDistance = Math.abs(aRow - center) + Math.abs(aCol - center);
    const bDistance = Math.abs(bRow - center) + Math.abs(bCol - center);
    return aDistance - bDistance;
  });
}

function chooseHeuristicMove(empty) {
  let bestScore = -Infinity;
  let bestMoves = [];
  for (const index of orderedMoves(empty)) {
    board[index] = "O";
    const score = evaluateBoard(board) + movePositionBonus(index);
    board[index] = null;
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [index];
    } else if (score === bestScore) {
      bestMoves.push(index);
    }
  }
  return randomFrom(bestMoves);
}

function chooseSearchMove(empty, depth) {
  let bestScore = -Infinity;
  let bestMoves = [];
  for (const index of orderedMoves(empty)) {
    board[index] = "O";
    const score = searchFive(board, depth - 1, false, -Infinity, Infinity);
    board[index] = null;
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [index];
    } else if (score === bestScore) {
      bestMoves.push(index);
    }
  }
  return randomFrom(bestMoves);
}

function searchFive(state, depth, maximizing, alpha, beta) {
  const result = getResult(state);
  if (result?.winner === "O") return 100000 + depth;
  if (result?.winner === "X") return -100000 - depth;
  if (result || depth === 0) return evaluateBoard(state);

  const moves = orderedMoves(getEmptyCells(state));
  if (maximizing) {
    let best = -Infinity;
    for (const index of moves) {
      state[index] = "O";
      best = Math.max(best, searchFive(state, depth - 1, false, alpha, beta));
      state[index] = null;
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const index of moves) {
    state[index] = "X";
    best = Math.min(best, searchFive(state, depth - 1, true, alpha, beta));
    state[index] = null;
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

function evaluateBoard(state) {
  const weights = winLength === 5
    ? [0, 2, 12, 75, 650, 100000]
    : [0, 2, 14, 110, 100000];
  let score = 0;
  for (const line of winLines) {
    let crosses = 0;
    let circles = 0;
    for (const index of line) {
      if (state[index] === "X") crosses++;
      if (state[index] === "O") circles++;
    }
    if (crosses && circles) continue;
    if (circles) score += weights[circles];
    if (crosses) score -= weights[crosses] * 1.12;
  }
  return score;
}

function movePositionBonus(index) {
  const center = (boardSize - 1) / 2;
  const row = Math.floor(index / boardSize);
  const col = index % boardSize;
  return boardSize - (Math.abs(row - center) + Math.abs(col - center));
}

function cellFromPointer(event) {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  if (x < 0 || x >= 1 || y < 0 || y >= 1) return -1;
  return Math.floor(y * boardSize) * boardSize + Math.floor(x * boardSize);
}

canvas.addEventListener("pointerdown", event => {
  event.preventDefault();
  const index = cellFromPointer(event);
  if (index >= 0) {
    keyboardCell = index;
    playMove(index);
  }
});

canvas.addEventListener("pointermove", event => {
  hoveredCell = event.pointerType === "mouse" ? cellFromPointer(event) : -1;
  startRendering();
});

canvas.addEventListener("pointerleave", () => {
  hoveredCell = -1;
  startRendering();
});

canvas.addEventListener("keydown", event => {
  const row = Math.floor(keyboardCell / boardSize);
  const col = keyboardCell % boardSize;
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", " "].includes(event.key)) {
    event.preventDefault();
  }
  if (event.key === "ArrowLeft") keyboardCell = row * boardSize + (col + boardSize - 1) % boardSize;
  if (event.key === "ArrowRight") keyboardCell = row * boardSize + (col + 1) % boardSize;
  if (event.key === "ArrowUp") keyboardCell = ((row + boardSize - 1) % boardSize) * boardSize + col;
  if (event.key === "ArrowDown") keyboardCell = ((row + 1) % boardSize) * boardSize + col;
  if (event.key === "Enter" || event.key === " ") playMove(keyboardCell);
  startRendering();
});

function draw(time = performance.now()) {
  const size = canvas.width;
  const cell = size / boardSize;
  const gridInset = boardSize === 3 ? 42 : boardSize === 5 ? 25 : 17;
  const cellInset = boardSize === 3 ? 18 : boardSize === 5 ? 9 : 6;
  ctx.clearRect(0, 0, size, size);

  const background = ctx.createLinearGradient(0, 0, size, size);
  background.addColorStop(0, "#fffdf5");
  background.addColorStop(1, "#f7e9ce");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, size, size);

  const highlight = hoveredCell >= 0 ? hoveredCell : (document.activeElement === canvas ? keyboardCell : -1);
  if (highlight >= 0 && !board[highlight] && !roundOver) {
    const col = highlight % boardSize;
    const row = Math.floor(highlight / boardSize);
    ctx.fillStyle = turn === "X" ? "rgba(35,94,200,.12)" : "rgba(224,100,53,.12)";
    roundedRect(ctx, col * cell + cellInset, row * cell + cellInset, cell - cellInset * 2, cell - cellInset * 2, boardSize === 3 ? 28 : boardSize === 5 ? 16 : 11);
    ctx.fill();
  }

  ctx.strokeStyle = "rgba(92,78,55,.28)";
  ctx.lineWidth = boardSize === 3 ? 5 : boardSize === 5 ? 3 : 2;
  ctx.lineCap = "round";
  for (let i = 1; i < boardSize; i++) {
    ctx.beginPath();
    ctx.moveTo(i * cell, gridInset);
    ctx.lineTo(i * cell, size - gridInset);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gridInset, i * cell);
    ctx.lineTo(size - gridInset, i * cell);
    ctx.stroke();
  }

  board.forEach((mark, index) => {
    if (!mark) return;
    const col = index % boardSize;
    const row = Math.floor(index / boardSize);
    const cx = col * cell + cell / 2;
    const cy = row * cell + cell / 2;
    const progress = Math.min(1, (time - placedAt[index]) / 240);
    drawMark(mark, cx, cy, cell * (boardSize === 3 ? .26 : .25), easeOutBack(progress));
  });

  if (winningLine) drawWinLine(winningLine, time);
  updateParticles();
  drawParticles();

  if (needsAnimation(time)) {
    animationFrame = requestAnimationFrame(draw);
  } else {
    animationFrame = 0;
  }
}

function startRendering() {
  if (!animationFrame) animationFrame = requestAnimationFrame(draw);
}

function needsAnimation(time) {
  return particles.length > 0 || placedAt.some(value => value && time - value < 260) || Boolean(winningLine);
}

function drawMark(mark, x, y, radius, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineCap = "round";
  ctx.lineWidth = boardSize === 3 ? 25 : boardSize === 5 ? 15 : 10;
  ctx.shadowBlur = boardSize === 3 ? 32 : boardSize === 5 ? 22 : 16;

  if (mark === "X") {
    ctx.strokeStyle = "#235ec8";
    ctx.shadowColor = "rgba(35,94,200,.24)";
    ctx.beginPath();
    ctx.moveTo(-radius, -radius);
    ctx.lineTo(radius, radius);
    ctx.moveTo(radius, -radius);
    ctx.lineTo(-radius, radius);
    ctx.stroke();
  } else {
    ctx.strokeStyle = "#e06435";
    ctx.shadowColor = "rgba(224,100,53,.24)";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.15, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWinLine(line, time) {
  const cell = canvas.width / boardSize;
  const start = line[0];
  const end = line[line.length - 1];
  const sx = (start % boardSize) * cell + cell / 2;
  const sy = Math.floor(start / boardSize) * cell + cell / 2;
  const ex = (end % boardSize) * cell + cell / 2;
  const ey = Math.floor(end / boardSize) * cell + cell / 2;
  const pulse = .82 + Math.sin(time / 160) * .08;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = "#d19a34";
  ctx.shadowColor = board[start] === "X" ? "#235ec8" : "#e06435";
  ctx.shadowBlur = 25;
  ctx.lineWidth = boardSize === 3 ? 14 : boardSize === 5 ? 9 : 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.restore();
}

function createCelebration(mark) {
  const color = mark === "X" ? "#235ec8" : "#e06435";
  for (let i = 0; i < 46; i++) {
    particles.push({
      x: canvas.width / 2,
      y: canvas.height * .45,
      vx: (Math.random() - .5) * 15,
      vy: -Math.random() * 11 - 2,
      gravity: .24 + Math.random() * .12,
      life: 55 + Math.random() * 30,
      size: 5 + Math.random() * 9,
      color: Math.random() > .25 ? color : "#ffffff",
      rotation: Math.random() * Math.PI
    });
  }
  startRendering();
}

function updateParticles() {
  particles.forEach(particle => {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vy += particle.gravity;
    particle.rotation += .12;
    particle.life--;
  });
  particles = particles.filter(particle => particle.life > 0 && particle.y < canvas.height + 30);
}

function drawParticles() {
  particles.forEach(particle => {
    ctx.save();
    ctx.translate(particle.x, particle.y);
    ctx.rotate(particle.rotation);
    ctx.globalAlpha = Math.min(1, particle.life / 22);
    ctx.fillStyle = particle.color;
    ctx.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size * .55);
    ctx.restore();
  });
}

function roundedRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function easeOutBack(value) {
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(value - 1, 3) + c * Math.pow(value - 1, 2);
}

function tone(frequency, duration, type, volume) {
  if (muted) return;
  try {
    audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch { /* Dźwięk jest dodatkiem; gra działa również bez Web Audio. */ }
}

function updateSoundButton() {
  soundButton.textContent = muted ? "♩" : "♪";
  soundButton.setAttribute("aria-label", muted ? tr("soundOn") : tr("soundOff"));
}

function openBoardSizeSelection(selectedMode) {
  pendingMode = selectedMode;
  menuScreen.classList.add("hidden");
  boardSizeScreen.classList.remove("hidden");
}

document.getElementById("openAiButton").addEventListener("click", () => {
  openBoardSizeSelection("ai");
});

document.getElementById("openPvpButton").addEventListener("click", () => {
  openBoardSizeSelection("pvp");
});

document.getElementById("boardSizeBackButton").addEventListener("click", () => {
  boardSizeScreen.classList.add("hidden");
  menuScreen.classList.remove("hidden");
});

document.querySelectorAll("[data-board-size]").forEach(button => {
  button.addEventListener("click", () => {
    boardSize = Number(button.dataset.boardSize);
    boardSizeScreen.classList.add("hidden");
    if (pendingMode === "ai") {
      difficultyScreen.classList.remove("hidden");
    } else {
      startGame("pvp", difficulty, boardSize);
    }
  });
});

document.getElementById("difficultyBackButton").addEventListener("click", () => {
  difficultyScreen.classList.add("hidden");
  boardSizeScreen.classList.remove("hidden");
});

document.querySelectorAll("[data-difficulty]").forEach(button => {
  button.addEventListener("click", () => startGame("ai", button.dataset.difficulty, boardSize));
});

document.getElementById("restartButton").addEventListener("click", newRound);
document.getElementById("resetScoreButton").addEventListener("click", () => {
  scores = { X: 0, O: 0, draw: 0 };
  saveScores();
  updateScoreboard();
  newRound();
});

document.getElementById("menuButton").addEventListener("click", () => {
  roundId++;
  locked = true;
  gameScreen.classList.add("hidden");
  boardSizeScreen.classList.add("hidden");
  difficultyScreen.classList.add("hidden");
  menuScreen.classList.remove("hidden");
});

soundButton.addEventListener("click", () => {
  muted = !muted;
  localStorage.setItem("ttt-muted", muted ? "1" : "0");
  updateSoundButton();
  if (!muted) tone(620, .08, "sine", .04);
});

document.querySelectorAll("[data-language]").forEach(button => {
  button.addEventListener("click", () => selectLanguage(button.dataset.language, true));
});

languageToggle.addEventListener("click", () => {
  selectLanguage(language === "pl" ? "en" : "pl");
});

window.addEventListener("resize", startRendering);

const savedLanguage = localStorage.getItem("ttt-language");
createAmbientBackground();
if (savedLanguage === "pl" || savedLanguage === "en") {
  language = savedLanguage;
  languageScreen.classList.add("hidden");
  menuScreen.classList.remove("hidden");
  languageToggle.classList.remove("hidden");
} else {
  language = "pl";
  languageScreen.classList.remove("hidden");
  menuScreen.classList.add("hidden");
  languageToggle.classList.add("hidden");
}
applyLanguage();
