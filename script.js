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
const mirror = document.querySelector("#mirror");
const secondaryMirror = document.querySelector("#mirror-secondary");
const mirrorAngleLabel = document.querySelector("#mirror-angle");
const receiver = document.querySelector("#receiver");
const incomingBeam = document.querySelector("#beam-incoming");
const reflectedBeam = document.querySelector("#beam-reflected");
const secondReflectionBeam = document.querySelector("#beam-second-reflection");
const rotateLeftButton = document.querySelector("#rotate-left");
const rotateRightButton = document.querySelector("#rotate-right");

const keys = new Set();
const MIRROR_STEP_DEGREES = 5;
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
let mirrorAngle = 0;
let mirrorSolved = false;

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

function getIdealMirrorAngles() {
  const width = playArea.clientWidth;
  const height = playArea.clientHeight;
  const sourceX = width * 0.12;
  const sourceY = height * 0.18;
  const firstMirrorX = width * 0.48;
  const firstMirrorY = height * 0.52;
  const secondMirrorX = width * 0.68;
  const secondMirrorY = height * 0.30;
  const receiverX = width * 0.84;
  const receiverY = height * 0.58;
  const incomingAngle = Math.atan2(firstMirrorY - sourceY, firstMirrorX - sourceX);
  const firstReflectionAngle = Math.atan2(secondMirrorY - firstMirrorY, secondMirrorX - firstMirrorX);
  const secondReflectionAngle = Math.atan2(receiverY - secondMirrorY, receiverX - secondMirrorX);

  return {
    primary: (incomingAngle + firstReflectionAngle) * 90 / Math.PI,
    secondary: (firstReflectionAngle + secondReflectionAngle) * 90 / Math.PI,
  };
}

function getRayBoundaryPoint(start, direction, width, height) {
  const distances = [];

  if (direction.x > 0) {
    distances.push((width - start.x) / direction.x);
  } else if (direction.x < 0) {
    distances.push(-start.x / direction.x);
  }

  if (direction.y > 0) {
    distances.push((height - start.y) / direction.y);
  } else if (direction.y < 0) {
    distances.push(-start.y / direction.y);
  }

  const distance = Math.min(...distances);
  return {
    x: start.x + direction.x * distance,
    y: start.y + direction.y * distance,
  };
}

function getRaySegmentIntersection(start, direction, segmentStart, segmentEnd) {
  const segment = {
    x: segmentEnd.x - segmentStart.x,
    y: segmentEnd.y - segmentStart.y,
  };
  const offset = {
    x: segmentStart.x - start.x,
    y: segmentStart.y - start.y,
  };
  const denominator = direction.x * segment.y - direction.y * segment.x;

  if (Math.abs(denominator) < 0.000001) {
    return null;
  }

  const distance = (offset.x * segment.y - offset.y * segment.x) / denominator;
  const segmentPosition = (offset.x * direction.y - offset.y * direction.x) / denominator;

  if (distance <= 0 || segmentPosition < 0 || segmentPosition > 1) {
    return null;
  }

  return {
    x: start.x + direction.x * distance,
    y: start.y + direction.y * distance,
  };
}

function setBeam(line, start, end) {
  line.setAttribute("x1", start.x);
  line.setAttribute("y1", start.y);
  line.setAttribute("x2", end.x);
  line.setAttribute("y2", end.y);
}

function updateLightPuzzle() {
  const width = playArea.clientWidth;
  const height = playArea.clientHeight;
  const source = { x: width * 0.12, y: height * 0.18 };
  const firstMirror = { x: width * 0.48, y: height * 0.52 };
  const secondMirror = { x: width * 0.68, y: height * 0.30 };
  const receiverCenter = { x: width * 0.84, y: height * 0.58 };
  const angles = getIdealMirrorAngles();
  const incomingAngle = Math.atan2(firstMirror.y - source.y, firstMirror.x - source.x);
  const firstReflectedAngle = 2 * mirrorAngle * Math.PI / 180 - incomingAngle;
  const firstDirection = {
    x: Math.cos(firstReflectedAngle),
    y: Math.sin(firstReflectedAngle),
  };
  const secondaryMirrorAngle = angles.secondary * Math.PI / 180;
  const secondaryHalfLength = 39;
  const secondaryMirrorStart = {
    x: secondMirror.x - Math.cos(secondaryMirrorAngle) * secondaryHalfLength,
    y: secondMirror.y - Math.sin(secondaryMirrorAngle) * secondaryHalfLength,
  };
  const secondaryMirrorEnd = {
    x: secondMirror.x + Math.cos(secondaryMirrorAngle) * secondaryHalfLength,
    y: secondMirror.y + Math.sin(secondaryMirrorAngle) * secondaryHalfLength,
  };
  const secondMirrorHit = getRaySegmentIntersection(
    firstMirror,
    firstDirection,
    secondaryMirrorStart,
    secondaryMirrorEnd,
  );
  const firstBeamEnd = secondMirrorHit
    || getRayBoundaryPoint(firstMirror, firstDirection, width, height);

  setBeam(incomingBeam, source, firstMirror);
  setBeam(reflectedBeam, firstMirror, firstBeamEnd);
  reflectedBeam.style.opacity = secondMirrorHit ? "1" : "0.68";
  secondReflectionBeam.style.opacity = secondMirrorHit ? "1" : "0";
  document.querySelector("#sun-beams").setAttribute("viewBox", `0 0 ${width} ${height}`);
  mirror.style.setProperty("--mirror-angle", `${mirrorAngle}deg`);
  secondaryMirror.style.setProperty("--mirror-angle", `${angles.secondary}deg`);
  mirrorAngleLabel.textContent = `${Math.round(mirrorAngle)}°`;
  secondaryMirror.classList.toggle("is-active", isGameRunning() && secondMirrorHit !== null);

  let receiverIsHit = false;

  if (secondMirrorHit) {
    const secondIncomingAngle = Math.atan2(
      firstDirection.y,
      firstDirection.x,
    );
    const secondReflectedAngle = 2 * secondaryMirrorAngle - secondIncomingAngle;
    const secondDirection = {
      x: Math.cos(secondReflectedAngle),
      y: Math.sin(secondReflectedAngle),
    };
    const receiverOffset = {
      x: receiverCenter.x - secondMirrorHit.x,
      y: receiverCenter.y - secondMirrorHit.y,
    };
    const distanceToReceiver = receiverOffset.x * secondDirection.x
      + receiverOffset.y * secondDirection.y;
    const distanceFromRay = Math.abs(
      receiverOffset.x * secondDirection.y - receiverOffset.y * secondDirection.x,
    );

    receiverIsHit = isGameRunning()
      && distanceToReceiver > 0
      && distanceFromRay <= 24;
    const secondBeamEnd = receiverIsHit
      ? receiverCenter
      : getRayBoundaryPoint(secondMirrorHit, secondDirection, width, height);

    setBeam(secondReflectionBeam, secondMirrorHit, secondBeamEnd);
  } else {
    setBeam(secondReflectionBeam, secondMirror, secondMirror);
  }

  receiver.classList.toggle("is-lit", receiverIsHit);

  if (receiverIsHit && !mirrorSolved) {
    mirrorSolved = true;
    score += 5;
    scoreElement.textContent = score;
    message.textContent = "Beam reflected between both mirrors! Receiver lit: +5 points.";
  }
}

function rotateMirror(direction) {
  if (!isGameRunning()) {
    return;
  }

  mirrorAngle += direction * MIRROR_STEP_DEGREES;
  updateLightPuzzle();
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
  rotateLeftButton.disabled = true;
  rotateRightButton.disabled = true;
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
  rotateLeftButton.disabled = false;
  rotateRightButton.disabled = false;
  keys.clear();
  updatePlayer();
  placeShard();
  mirrorSolved = false;
  mirrorAngle = getIdealMirrorAngles().primary - 30;
  updateLightPuzzle();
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

  if (event.code === "KeyQ" || event.code === "KeyE") {
    event.preventDefault();
    rotateMirror(event.code === "KeyQ" ? -1 : 1);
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
rotateLeftButton.addEventListener("click", () => rotateMirror(-1));
rotateRightButton.addEventListener("click", () => rotateMirror(1));
window.addEventListener("keydown", handleKeyDown);
window.addEventListener("keyup", handleKeyUp);
window.addEventListener("blur", () => keys.clear());
window.addEventListener("resize", () => {
  playerX = Math.max(0, Math.min(playerX, playArea.clientWidth - player.offsetWidth));
  updatePlayer();
  if (isGameRunning()) {
    updateLightPuzzle();
  }
});
