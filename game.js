(() => {
  'use strict';

  const canvas = document.querySelector('#game-canvas');
  const context = canvas?.getContext('2d');
  const startButton = document.querySelector('#start-button');
  const pauseButton = document.querySelector('#pause-button');
  const restartButton = document.querySelector('#restart-button');
  const status = document.querySelector('#game-status');
  const scoreElement = document.querySelector('#score');
  const livesElement = document.querySelector('#lives');
  const highScoreElement = document.querySelector('#high-score');
  const directionButtons = document.querySelectorAll('[data-direction]');

  if (!canvas || !context || !startButton || !pauseButton || !restartButton) return;

  const columns = 32;
  const rows = 20;
  const cellSize = canvas.width / columns;
  const moveInterval = 125;
  const initialLives = 10;
  const enemyCount = 4;
  const enemySpawnDelay = 2000;
  const enemyActiveDuration = 6000;
  const explosionDuration = 1000;
  const respawnDelay = 2000;
  const directions = {
    up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
    left: { x: -1, y: 0 }, right: { x: 1, y: 0 }
  };
  const keyDirections = {
    ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down',
    ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right'
  };

  let snake = [];
  let food = { x: 6, y: 6 };
  let direction = directions.right;
  let queuedDirection = directions.right;
  let score = 0;
  let lives = initialLives;
  let highScore = readHighScore();
  let enemies = [];
  let explosions = [];
  let enemyPhase = 'waiting';
  let enemyPhaseElapsed = 0;
  let hazardCooldown = 0;
  let state = 'ready';
  let frameId = null;
  let elapsed = 0;
  let lastTime = 0;

  function readHighScore() {
    try { return Number.parseInt(localStorage.getItem('retroSnakeHighScore') || '0', 10) || 0; } catch { return 0; }
  }

  function setStatus(message) { status.textContent = message; }

  function updateHud() {
    scoreElement.textContent = String(score);
    livesElement.textContent = String(Math.max(0, lives));
    highScoreElement.textContent = String(highScore);
  }

  function resetSnake() {
    const centerX = Math.floor(columns / 2);
    const centerY = Math.floor(rows / 2);
    snake = [
      { x: centerX, y: centerY },
      { x: centerX - 1, y: centerY },
      { x: centerX - 2, y: centerY }
    ];
    direction = directions.right;
    queuedDirection = directions.right;
  }

  function randomFood() {
    const openCells = [];
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < columns; x += 1) {
        if (!snake.some((part) => part.x === x && part.y === y)) openCells.push({ x, y });
      }
    }
    food = openCells[Math.floor(Math.random() * openCells.length)] || { x: 2, y: 2 };
  }

  function randomOpenCell() {
    const occupied = [...snake, ...enemies, food];
    const openCells = [];
    for (let y = 1; y < rows - 1; y += 1) {
      for (let x = 1; x < columns - 1; x += 1) {
        if (!occupied.some((cell) => cell.x === x && cell.y === y)) openCells.push({ x, y });
      }
    }
    return openCells[Math.floor(Math.random() * openCells.length)] || { x: 2, y: 2 };
  }

  function spawnEnemies() {
    enemies = Array.from({ length: enemyCount }, () => randomOpenCell());
    explosions = [];
    enemyPhase = 'active';
    enemyPhaseElapsed = 0;
  }

  function explodeEnemies() {
    explosions = enemies.map((enemy) => ({ ...enemy }));
    score += enemies.length;
    highScore = Math.max(highScore, score);
    try { localStorage.setItem('retroSnakeHighScore', String(highScore)); } catch { /* 저장 불가 환경에서도 게임은 계속 */ }
    enemies = [];
    enemyPhase = 'exploding';
    enemyPhaseElapsed = 0;
    updateHud();
  }

  function updateEnemyState(delta) {
    enemyPhaseElapsed += delta;
    if (enemyPhase === 'waiting' && enemyPhaseElapsed >= enemySpawnDelay) spawnEnemies();
    else if (enemyPhase === 'active' && enemyPhaseElapsed >= enemyActiveDuration) explodeEnemies();
    else if (enemyPhase === 'exploding' && enemyPhaseElapsed >= explosionDuration) {
      explosions = [];
      enemyPhase = 'respawn';
      enemyPhaseElapsed = 0;
    } else if (enemyPhase === 'respawn' && enemyPhaseElapsed >= respawnDelay) spawnEnemies();
  }

  function moveEnemies() {
    if (enemyPhase !== 'active') return;
    enemies = enemies.map((enemy) => {
      const options = [
        { x: enemy.x + 1, y: enemy.y }, { x: enemy.x - 1, y: enemy.y },
        { x: enemy.x, y: enemy.y + 1 }, { x: enemy.x, y: enemy.y - 1 }, enemy
      ].filter((next) => next.x > 0 && next.x < columns - 1 && next.y > 0 && next.y < rows - 1);
      return options[Math.floor(Math.random() * options.length)];
    });
  }

  function drawCell(cell, color, insetRatio = .2) {
    const inset = cellSize * insetRatio;
    context.fillStyle = color;
    context.beginPath();
    if (typeof context.roundRect === 'function') {
      context.roundRect(cell.x * cellSize + inset, cell.y * cellSize + inset, cellSize - inset * 2, cellSize - inset * 2, cellSize * .2);
      context.fill();
    } else {
      context.fillRect(cell.x * cellSize + inset, cell.y * cellSize + inset, cellSize - inset * 2, cellSize - inset * 2);
    }
  }

  function draw() {
    context.fillStyle = '#090b10';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = 'rgba(158, 228, 147, .06)';
    context.lineWidth = 1;
    for (let x = 0; x <= columns; x += 1) {
      context.beginPath(); context.moveTo(x * cellSize, 0); context.lineTo(x * cellSize, canvas.height); context.stroke();
    }
    for (let y = 0; y <= rows; y += 1) {
      context.beginPath(); context.moveTo(0, y * cellSize); context.lineTo(canvas.width, y * cellSize); context.stroke();
    }
    drawCell(food, '#ffd166', .24);
    enemies.forEach((enemy) => {
      drawCell(enemy, '#ff7a90', .12);
      context.fillStyle = '#29131d';
      context.fillRect(enemy.x * cellSize + cellSize * .32, enemy.y * cellSize + cellSize * .3, cellSize * .12, cellSize * .12);
      context.fillRect(enemy.x * cellSize + cellSize * .56, enemy.y * cellSize + cellSize * .3, cellSize * .12, cellSize * .12);
    });
    if (enemyPhase === 'exploding') {
      const alpha = Math.max(0, 1 - enemyPhaseElapsed / explosionDuration);
      explosions.forEach((explosion) => {
        context.fillStyle = `rgba(255, 209, 102, ${alpha})`;
        context.beginPath();
        context.arc((explosion.x + .5) * cellSize, (explosion.y + .5) * cellSize, cellSize * (.35 + (1 - alpha) * .55), 0, Math.PI * 2);
        context.fill();
      });
    }
    snake.forEach((part, index) => drawCell(part, index === 0 ? '#9ee493' : '#62bd78', .16));
    if (state === 'ready' || state === 'gameover') {
      context.fillStyle = 'rgba(9, 11, 16, .58)';
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  function setDirection(name) {
    const next = directions[name];
    if (!next || next.x + queuedDirection.x === 0 && next.y + queuedDirection.y === 0) return;
    queuedDirection = next;
  }

  function finishGame(message = '게임 오버') {
    state = 'gameover';
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    setStatus(`${message}. 시작 버튼으로 다시 시작하세요.`);
    startButton.textContent = '시작';
    pauseButton.textContent = '일시정지';
    draw();
  }

  function moveSnake() {
    direction = queuedDirection;
    const head = snake[0];
    const next = { x: head.x + direction.x, y: head.y + direction.y };
    const hitWall = next.x < 0 || next.x >= columns || next.y < 0 || next.y >= rows;
    const hitSelf = snake.some((part) => part.x === next.x && part.y === next.y);
    if (hitWall || hitSelf) { finishGame('벽 또는 몸에 부딪혔습니다'); return; }
    snake.unshift(next);
    if (next.x === food.x && next.y === food.y) {
      score += 1;
      highScore = Math.max(highScore, score);
      try { localStorage.setItem('retroSnakeHighScore', String(highScore)); } catch { /* 저장 불가 환경에서도 게임은 계속 */ }
      randomFood();
      updateHud();
    } else snake.pop();
  }

  function checkHazards() {
    if (hazardCooldown > 0 || state !== 'running') return;
    const head = snake[0];
    const enemyHit = enemies.some((enemy) => enemy.x === head.x && enemy.y === head.y);
    const explosionHit = explosions.some((explosion) => explosion.x === head.x && explosion.y === head.y);
    if (!enemyHit && !explosionHit) return;
    const damage = enemyHit && explosionHit ? 1 : .5;
    lives = Math.max(0, lives - damage);
    hazardCooldown = 600;
    updateHud();
    if (lives <= 0) finishGame();
    else {
      resetSnake();
      setStatus(`위험에 닿았습니다. 목숨 ${lives} 남음.`);
    }
  }

  function resetGame() {
    score = 0;
    lives = initialLives;
    elapsed = 0;
    enemyPhase = 'waiting';
    enemyPhaseElapsed = 0;
    enemies = [];
    explosions = [];
    hazardCooldown = 0;
    resetSnake();
    randomFood();
    updateHud();
    draw();
  }

  function gameLoop(timestamp) {
    if (state !== 'running') return;
    const delta = Math.min(timestamp - lastTime, 100);
    lastTime = timestamp;
    elapsed += delta;
    hazardCooldown = Math.max(0, hazardCooldown - delta);
    updateEnemyState(delta);
    if (elapsed >= moveInterval) { elapsed = 0; moveEnemies(); moveSnake(); }
    checkHazards();
    draw();
    frameId = requestAnimationFrame(gameLoop);
  }

  function startGame() {
    if (state === 'ready' || state === 'gameover') resetGame();
    state = 'running';
    startButton.textContent = '진행 중';
    setStatus('지렁이를 움직여 음식을 먹어보세요.');
    lastTime = performance.now();
    if (frameId === null) frameId = requestAnimationFrame(gameLoop);
  }

  function togglePause() {
    if (state === 'ready' || state === 'gameover') return;
    if (state === 'paused') {
      state = 'running';
      setStatus('게임을 계속합니다.');
      lastTime = performance.now();
      frameId = requestAnimationFrame(gameLoop);
      pauseButton.textContent = '일시정지';
    } else {
      state = 'paused';
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = null;
      setStatus('일시정지되었습니다.');
      pauseButton.textContent = '계속하기';
    }
  }

  function restartGame() {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
    state = 'ready';
    resetGame();
    startGame();
  }

  document.addEventListener('keydown', (event) => {
    const name = keyDirections[event.key];
    if (!name) return;
    event.preventDefault();
    setDirection(name);
  });
  directionButtons.forEach((button) => button.addEventListener('click', () => setDirection(button.dataset.direction)));
  startButton.addEventListener('click', startGame);
  pauseButton.addEventListener('click', togglePause);
  restartButton.addEventListener('click', restartGame);
  resetGame();
})();
