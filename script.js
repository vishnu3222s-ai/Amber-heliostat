const GAME_LENGTH_SECONDS = 30;

const scoreElement = document.querySelector("#score");
const timeElement = document.querySelector("#time");
const playArea = document.querySelector("#play-area");
const target = document.querySelector("#target");
const message = document.querySelector("#message");
const startButton = document.querySelector("#start-button");

let score = 0;
let timeLeft = GAME_LENGTH_SECONDS;
let timerId = null;

function moveTarget() {
  const maxX = Math.max(0, playArea.clientWidth - target.offsetWidth);
  const maxY = Math.max(0, playArea.clientHeight - target.offsetHeight);
  const x = Math.random() * maxX;
  const y = Math.random() * maxY;

  target.style.left = `${x + target.offsetWidth / 2}px`;
  target.style.top = `${y + target.offsetHeight / 2}px`;
}

function endGame() {
  window.clearInterval(timerId);
  timerId = null;
  target.disabled = true;
  startButton.disabled = false;
  startButton.textContent = "Play again";
  message.textContent = `The light fades. You found ${score} ${score === 1 ? "shard" : "shards"}.`;
}

function startGame() {
  window.clearInterval(timerId);
  score = 0;
  timeLeft = GAME_LENGTH_SECONDS;
  scoreElement.textContent = score;
  timeElement.textContent = timeLeft;
  message.textContent = "The amber is yours. Find it!";
  target.disabled = false;
  startButton.disabled = true;
  moveTarget();

  timerId = window.setInterval(() => {
    timeLeft -= 1;
    timeElement.textContent = timeLeft;

    if (timeLeft <= 0) {
      endGame();
    }
  }, 1000);
}

target.addEventListener("click", () => {
  if (target.disabled) {
    return;
  }

  score += 1;
  scoreElement.textContent = score;
  moveTarget();
});

startButton.addEventListener("click", startGame);
