const GAME_LENGTH_SECONDS = 30;
const FLOOR_HEIGHT = 28;
const PLAYER_SPEED = 230;
const JUMP_SPEED = 610;
const GRAVITY = 1500;

const scoreElement = document.querySelector("#score");
const timeElement = document.querySelector("#time");
const playArea = document.querySelector("#play-area");
const player = document.querySelector("#player");
const target = document.querySelector("#target");
const message = document.querySelector("#message");
const startButton = document.querySelector("#start-button");

const keys = new Set();
let score = 0;
let timeLeft = GAME_LENGTH_SECONDS;
let timerId = null;
let animationFrameId = null;
let lastFrameTime = 0;
let playerX = 28;
let playerY = 0;
let verticalVelocity = 0;
let shardX = 0;
let shardY = 0;

function isGameRunning() {
  return timerId !== null;
}

function placeShard() {
  const maxX = Math.max(0, playArea.clientWidth - target.offsetWidth);
  const maxY = Math.max(0, playArea.clientHeight - FLOOR_HEIGHT - target.offsetHeight);
  shardX = Math.random() * maxX;
  shardY = Math.random() * Math.min(76, maxY);
  target.style.left = `${shardX}px`;
  target.style.bottom = `${FLOOR_HEIGHT + shardY}px`;
}

function updatePlayer() {
  player.style.left = `${playerX}px`;
  player.style.bottom = `${FLOOR_HEIGHT + playerY}px`;
}

function overlapsShard() {
  const playerBottom = FLOOR_HEIGHT + playerY;
  const targetBottom = FLOOR_HEIGHT + shardY;
  const horizontalOverlap = playerX < shardX + target.offsetWidth
    && playerX + player.offsetWidth > shardX;
  const verticalOverlap = playerBottom < targetBottom + target.offsetHeight
    && playerBottom + player.offsetHeight > targetBottom;

  return horizontalOverlap && verticalOverlap;
}

function endGame() {
  window.clearInterval(timerId);
  timerId = null;
  window.cancelAnimationFrame(animationFrameId);
  animationFrameId = null;
  keys.clear();
  player.classList.remove("is-moving");
  startButton.disabled = false;
  startButton.textContent = "Explore again";
  message.textContent = `The light fades. You found ${score} ${score === 1 ? "shard" : "shards"}.`;
}

function updateGame(timestamp) {
  if (!isGameRunning()) {
    return;
  }

  const delta = lastFrameTime === 0 ? 0 : Math.min((timestamp - lastFrameTime) / 1000, 0.04);
  lastFrameTime = timestamp;

  const movingLeft = keys.has("ArrowLeft") || keys.has("KeyA");
  const movingRight = keys.has("ArrowRight") || keys.has("KeyD");
  const direction = Number(movingRight) - Number(movingLeft);

  if (direction !== 0) {
    playerX += direction * PLAYER_SPEED * delta;
    playerX = Math.max(0, Math.min(playerX, playArea.clientWidth - player.offsetWidth));
    player.classList.toggle("is-facing-left", direction < 0);
  }

  player.classList.toggle("is-moving", direction !== 0 && playerY === 0);

  if (playerY > 0 || verticalVelocity > 0) {
    playerY += verticalVelocity * delta;
    verticalVelocity -= GRAVITY * delta;

    if (playerY <= 0) {
      playerY = 0;
      verticalVelocity = 0;
    }
  }

  updatePlayer();

  if (overlapsShard()) {
    score += 1;
    scoreElement.textContent = score;
    message.textContent = `Amber shard collected! ${score} ${score === 1 ? "shard" : "shards"} found.`;
    placeShard();
  }

  animationFrameId = window.requestAnimationFrame(updateGame);
}

function startGame() {
  window.clearInterval(timerId);
  window.cancelAnimationFrame(animationFrameId);
  score = 0;
  timeLeft = GAME_LENGTH_SECONDS;
  playerX = 28;
  playerY = 0;
  verticalVelocity = 0;
  lastFrameTime = 0;
  scoreElement.textContent = score;
  timeElement.textContent = timeLeft;
  message.textContent = "The amber is yours. Find it!";
  startButton.disabled = true;
  startButton.textContent = "Exploring...";
  keys.clear();
  updatePlayer();
  placeShard();
  playArea.focus();

  timerId = window.setInterval(() => {
    timeLeft -= 1;
    timeElement.textContent = timeLeft;

    if (timeLeft <= 0) {
      endGame();
    }
  }, 1000);

  animationFrameId = window.requestAnimationFrame(updateGame);
}

function handleKeyDown(event) {
  if (!isGameRunning()) {
    return;
  }

  const movementKey = ["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(event.code);
  const jumpKey = ["ArrowUp", "KeyW", "Space"].includes(event.code);

  if (!movementKey && !jumpKey) {
    return;
  }

  event.preventDefault();

  if (movementKey) {
    keys.add(event.code);
  }

  if (jumpKey && !event.repeat && playerY === 0) {
    verticalVelocity = JUMP_SPEED;
  }
}

function handleKeyUp(event) {
  keys.delete(event.code);
}

startButton.addEventListener("click", startGame);
window.addEventListener("keydown", handleKeyDown);
window.addEventListener("keyup", handleKeyUp);
window.addEventListener("blur", () => keys.clear());
window.addEventListener("resize", () => {
  playerX = Math.max(0, Math.min(playerX, playArea.clientWidth - player.offsetWidth));
  updatePlayer();
});
