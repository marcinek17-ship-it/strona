(() => {
  'use strict';
  const SIZE = 8;
  const BEST_KEY = 'gierki-kolorowe-bloki-best-v1';
  const TUTORIAL_KEY = 'gierki-kolorowe-bloki-tutorial-v1';
  const TUTORIAL_ROW = 3;
  const TUTORIAL_COL = 3;
  const COLORS = ['#52c9f3','#ffbd5b','#a882fa','#68dcaa','#fa7d91','#6e9eff'];
  const SHAPES = [
    [[0,0]],[[0,0],[1,0]],[[0,0],[1,0],[2,0]],[[0,0],[1,0],[2,0],[3,0]],
    [[0,0],[0,1]],[[0,0],[0,1],[0,2]],[[0,0],[0,1],[0,2],[0,3]],
    [[0,0],[1,0],[0,1],[1,1]],[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]],
    [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1],[0,2],[1,2],[2,2]],
    [[0,0],[0,1],[1,1]],[[0,0],[1,0],[1,1]],[[1,0],[0,1],[1,1]],[[0,0],[1,0],[0,1]],
    [[0,0],[0,1],[0,2],[1,2]],[[0,0],[1,0],[2,0],[1,1]],[[1,0],[0,1],[1,1],[2,1],[1,2]],
    [[0,0],[1,0],[2,0],[2,1],[2,2]],[[0,0],[0,1],[0,2],[1,0],[1,1],[1,2]]
  ];
  const boardEl = document.getElementById('board');
  const trayEl = document.getElementById('tray');
  const ghostEl = document.getElementById('drag-ghost');
  const overlay = document.getElementById('overlay');
  const cells = [];
  let board = Array(SIZE * SIZE).fill(null);
  let pieces = [];
  let selected = -1;
  let preview = null;
  let score = 0;
  let best = 0;
  let gameOver = false;
  let drag = null;
  let clearing = false;
  let clearTimer = null;
  let tutorialActive = false;

  try { best = Math.max(0, Number(localStorage.getItem(BEST_KEY)) || 0); } catch (_) {}
  document.getElementById('best').textContent = best;
  for (let i = 0; i < SIZE * SIZE; i++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.setAttribute('role','gridcell');
    cell.dataset.index = i;
    boardEl.appendChild(cell);
    cells.push(cell);
  }

  function randomPiece() {
    const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    return {shape, color:COLORS[Math.floor(Math.random() * COLORS.length)]};
  }
  function dimensions(piece) {
    return [Math.max(...piece.shape.map(([x]) => x)) + 1, Math.max(...piece.shape.map(([,y]) => y)) + 1];
  }
  function makePieceGrid(piece) {
    const [cols, rows] = dimensions(piece);
    const grid = document.createElement('div');
    grid.className = 'piece-grid';
    grid.style.setProperty('--cols',cols);
    grid.style.setProperty('--rows',rows);
    const occupied = new Set(piece.shape.map(([x,y]) => `${x},${y}`));
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const block = document.createElement('div');
      block.className = `mini-cell ${occupied.has(`${x},${y}`) ? 'filled' : 'empty'}`;
      block.style.setProperty('--block-color',piece.color);
      grid.appendChild(block);
    }
    return grid;
  }
  function canPlace(piece, col, row) {
    return piece.shape.every(([x,y]) => col+x >= 0 && col+x < SIZE && row+y >= 0 && row+y < SIZE && !board[(row+y)*SIZE+col+x]);
  }
  function canPlaceHere(piece, col, row) {
    return canPlace(piece, col, row) && (!tutorialActive || (col === TUTORIAL_COL && row === TUTORIAL_ROW));
  }
  function completedLines(piece, col, row) {
    const placed = new Set(piece.shape.map(([x,y]) => (row+y)*SIZE+col+x));
    const rows = [], cols = [];
    for (let i = 0; i < SIZE; i++) {
      if (Array.from({length:SIZE},(_,c) => i*SIZE+c).every(index => board[index] || placed.has(index))) rows.push(i);
      if (Array.from({length:SIZE},(_,r) => r*SIZE+i).every(index => board[index] || placed.has(index))) cols.push(i);
    }
    return {rows,cols};
  }
  function lineCells({rows,cols}) {
    const indices = new Set();
    rows.forEach(row => { for (let col = 0; col < SIZE; col++) indices.add(row*SIZE+col); });
    cols.forEach(col => { for (let row = 0; row < SIZE; row++) indices.add(row*SIZE+col); });
    return indices;
  }
  function hasMove() {
    return pieces.some(piece => piece && Array.from({length:SIZE},(_,row) => row).some(row =>
      Array.from({length:SIZE},(_,col) => col).some(col => canPlace(piece,col,row))));
  }
  function renderBoard() {
    cells.forEach((cell,index) => {
      cell.className = board[index] ? 'cell filled' : 'cell';
      cell.style.setProperty('--block-color',board[index] || 'transparent');
    });
    if (tutorialActive && !clearing) cells[TUTORIAL_ROW*SIZE+TUTORIAL_COL].classList.add('tutorial-target');
    if (preview && pieces[selected]) {
      const piece = pieces[selected];
      const valid = canPlaceHere(piece,preview.col,preview.row);
      if (!valid) return;
      piece.shape.forEach(([x,y]) => {
        const col = preview.col+x, row = preview.row+y;
        if (col < 0 || col >= SIZE || row < 0 || row >= SIZE) return;
        const cell = cells[row*SIZE+col];
        cell.classList.add('preview');
        cell.style.setProperty('--block-color',piece.color);
      });
      lineCells(completedLines(piece,preview.col,preview.row)).forEach(index => {
        cells[index].classList.add('line-preview');
        cells[index].style.setProperty('--block-color',piece.color);
      });
    }
  }
  function renderTray() {
    trayEl.replaceChildren();
    pieces.forEach((piece,index) => {
      const slot = document.createElement('button');
      slot.type = 'button';
      slot.className = `piece-slot${piece ? '' : ' used'}${selected === index ? ' selected' : ''}`;
      if (tutorialActive && index === 0 && piece) slot.classList.add('tutorial-piece');
      slot.setAttribute('aria-label',piece ? `Klocek ${index+1}, ${piece.shape.length} pól` : `Klocek ${index+1} użyty`);
      slot.disabled = !piece;
      if (piece) slot.appendChild(makePieceGrid(piece));
      slot.addEventListener('pointerdown',event => startPointer(event,index));
      slot.addEventListener('click',() => {
        if (!drag && pieces[index] && !gameOver && !clearing) select(index);
      });
      trayEl.appendChild(slot);
    });
    document.getElementById('tray-counter').textContent = `${pieces.filter(Boolean).length} / 3`;
  }
  function select(index) {
    selected = index;
    preview = null;
    renderTray();
    renderBoard();
    setMessage(tutorialActive ? 'Przenieś klocek na pulsujące pole.' : 'Umieść klocek na planszy.');
  }
  function setMessage(message) { document.getElementById('message').textContent = message; }
  function updateScore(points) {
    score += points;
    document.getElementById('score').textContent = score;
    if (!tutorialActive && score > best) {
      best = score;
      document.getElementById('best').textContent = best;
      try { localStorage.setItem(BEST_KEY,String(best)); } catch (_) {}
    }
  }
  function place(col,row) {
    if (selected < 0 || !pieces[selected] || gameOver || clearing) return false;
    const piece = pieces[selected];
    if (!canPlaceHere(piece,col,row)) { setMessage(tutorialActive ? 'Cel jest w środku przecinających się linii.' : 'Tu klocek się nie zmieści.'); return false; }
    const completed = completedLines(piece,col,row);
    piece.shape.forEach(([x,y]) => { board[(row+y)*SIZE+col+x] = piece.color; });
    const indices = lineCells(completed);
    const lines = completed.rows.length + completed.cols.length;
    updateScore(piece.shape.length + (lines ? 10*lines*lines : 0));
    pieces[selected] = null;
    selected = -1;
    preview = null;
    renderTray();
    setMessage(lines ? `Wyczyszczono ${lines} ${lines === 1 ? 'linię' : 'linie'}! +${10*lines*lines}` : `+${piece.shape.length} punktów`);
    function finishTurn() {
      if (tutorialActive) {
        newGame();
        return;
      }
      if (pieces.every(remaining => !remaining)) pieces = [randomPiece(),randomPiece(),randomPiece()];
      renderBoard();
      renderTray();
      if (!hasMove()) endGame();
    }
    if (lines) {
      clearing = true;
      indices.forEach(index => { board[index] = piece.color; });
      renderBoard();
      indices.forEach(index => cells[index].classList.add('clearing'));
      clearTimer = setTimeout(() => {
        indices.forEach(index => { board[index] = null; });
        clearing = false;
        clearTimer = null;
        finishTurn();
      }, 520);
    } else finishTurn();
    return true;
  }
  function cellAt(clientX,clientY) {
    const first = cells[0].getBoundingClientRect();
    const last = cells[SIZE*SIZE-1].getBoundingClientRect();
    const col = Math.floor((clientX-first.left) / ((last.right-first.left)/SIZE));
    const row = Math.floor((clientY-first.top) / ((last.bottom-first.top)/SIZE));
    if (col < 0 || col >= SIZE || row < 0 || row >= SIZE) return null;
    return {col,row};
  }
  boardEl.addEventListener('pointermove',event => {
    if (drag || selected < 0 || clearing) return;
    preview = cellAt(event.clientX,event.clientY);
    renderBoard();
  });
  boardEl.addEventListener('pointerleave',() => { if (!drag && !clearing) { preview = null; renderBoard(); } });
  boardEl.addEventListener('click',event => {
    if (drag) return;
    const target = cellAt(event.clientX,event.clientY);
    if (target) place(target.col,target.row);
  });
  function startPointer(event,index) {
    if (!pieces[index] || gameOver || clearing || event.button !== 0) return;
    drag = {index, startX:event.clientX, startY:event.clientY, moved:false, pointerId:event.pointerId};
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function updateDrag(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const piece = pieces[drag.index];
    if (!piece) return;
    if (!drag.moved && Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY) < 8) return;
    if (!drag.moved) {
      drag.moved = true;
      selected = drag.index;
      const [cols,rows] = dimensions(piece);
      const rect = cells[0].getBoundingClientRect();
      const gap = parseFloat(getComputedStyle(boardEl).gap) || 0;
      ghostEl.style.setProperty('--cols',cols);
      ghostEl.style.setProperty('--rows',rows);
      ghostEl.style.setProperty('--cell-size',`${rect.width}px`);
      ghostEl.style.setProperty('--gap',`${gap}px`);
      ghostEl.replaceChildren(...makePieceGrid(piece).children);
      ghostEl.hidden = false;
    }
    const [cols,rows] = dimensions(piece);
    const step = cells[0].getBoundingClientRect().width + (parseFloat(getComputedStyle(boardEl).gap) || 0);
    const lift = event.pointerType === 'touch' ? 65 : 0;
    const x = event.clientX - cols*step/2;
    const y = event.clientY - rows*step/2 - lift;
    ghostEl.style.left = `${x}px`;
    ghostEl.style.top = `${y}px`;
    preview = cellAt(event.clientX,event.clientY-lift);
    if (preview) { preview.col -= Math.floor(cols/2); preview.row -= Math.floor(rows/2); }
    renderBoard();
  }
  document.addEventListener('pointermove',updateDrag);
  document.addEventListener('pointerup',event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const wasMoved = drag.moved;
    const target = preview;
    const index = drag.index;
    drag = null;
    ghostEl.hidden = true;
    if (wasMoved) {
      if (target) place(target.col,target.row);
      else { preview = null; renderBoard(); renderTray(); }
    } else select(index);
  });
  document.addEventListener('pointercancel',() => { drag = null; ghostEl.hidden = true; preview = null; renderBoard(); });

  function showDialog(title,text,primary,primaryAction,secondary,secondaryAction) {
    document.getElementById('dialog-title').textContent = title;
    document.getElementById('dialog-text').textContent = text;
    const main = document.getElementById('primary-button');
    main.textContent = primary;
    main.onclick = primaryAction;
    const other = document.getElementById('secondary-button');
    other.hidden = !secondary;
    other.textContent = secondary || '';
    other.onclick = secondaryAction || null;
    overlay.hidden = false;
    main.focus();
  }
  function hideDialog() { overlay.hidden = true; document.getElementById('menu-button').focus(); }
  function endGame() {
    gameOver = true;
    document.getElementById('dialog-score').hidden = false;
    document.getElementById('dialog-score').textContent = `${score} punktów · rekord ${best}`;
    showDialog('Koniec gry','Żaden z dostępnych klocków nie mieści się na planszy.','Zagraj ponownie',newGame);
  }
  function newGame() {
    if (clearTimer !== null) clearTimeout(clearTimer);
    clearTimer = null;
    clearing = false;
    if (tutorialActive) {
      try { localStorage.setItem(TUTORIAL_KEY,'1'); } catch (_) {}
    }
    tutorialActive = false;
    board = Array(SIZE*SIZE).fill(null);
    pieces = [randomPiece(),randomPiece(),randomPiece()];
    selected = -1;
    preview = null;
    score = 0;
    gameOver = false;
    document.getElementById('score').textContent = '0';
    document.getElementById('dialog-score').hidden = true;
    overlay.hidden = true;
    renderBoard();
    renderTray();
    setMessage('Wybierz klocek i umieść go na planszy.');
  }
  function startTutorial() {
    tutorialActive = true;
    board = Array(SIZE*SIZE).fill(null);
    for (let col = 0; col < SIZE; col++) if (col !== TUTORIAL_COL) board[TUTORIAL_ROW*SIZE+col] = col % 2 ? COLORS[2] : COLORS[0];
    for (let row = 0; row < SIZE; row++) if (row !== TUTORIAL_ROW) board[row*SIZE+TUTORIAL_COL] = row % 2 ? COLORS[3] : COLORS[1];
    pieces = [{shape:[[0,0]],color:COLORS[4]},null,null];
    selected = -1;
    preview = null;
    score = 0;
    document.getElementById('score').textContent = '0';
    renderBoard();
    renderTray();
    setMessage('Przeciągnij klocek lub wybierz go i dotknij pulsującego pola.');
  }
  document.getElementById('menu-button').addEventListener('click',() => {
    document.getElementById('dialog-score').hidden = true;
    showDialog('Menu','Wypełnij cały rząd lub kolumnę, aby usunąć bloki. Każde trzy użyte klocki są zastępowane nowymi.','Wróć do gry',hideDialog,'Nowa gra',() => {
      showDialog('Nowa gra?','Obecny wynik i plansza zostaną wyzerowane. Rekord pozostanie zapisany.','Rozpocznij',newGame,'Anuluj',hideDialog);
    });
  });
  let tutorialSeen = false;
  try { tutorialSeen = localStorage.getItem(TUTORIAL_KEY) === '1'; } catch (_) {}
  if (tutorialSeen) newGame();
  else startTutorial();
})();
