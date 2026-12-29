const GAME_LENGTH_SECONDS = 60;
const FLOOR_HEIGHT = 28;
const INITIAL_WATER_LEVEL = 2;
const MAX_WATER_LEVEL = 96;
const WATER_RISE_INTERVAL_SECONDS = 10;
const WATER_RISE_DURATION_SECONDS = 0.9;
const WATER_STAGE_COUNT = GAME_LENGTH_SECONDS / WATER_RISE_INTERVAL_SECONDS;
const WATER_STEP_HEIGHT = (MAX_WATER_LEVEL - INITIAL_WATER_LEVEL) / WATER_STAGE_COUNT;
const WATER_RISE_SPEED = WATER_STEP_HEIGHT / WATER_RISE_DURATION_SECONDS;
const PLAYER_ACCELERATION = 1450;
const PLAYER_MAX_SPEED = 240;
const GROUND_FRICTION = 1900;
const AIR_DRAG = 180;
const AIR_CONTROL = 0.62;
const JUMP_SPEED = 610;
const GRAVITY = 1650;
const BUOYANCY = 1.28;
const WATER_HORIZONTAL_DRAG = 2.4;
const WATER_VERTICAL_DRAG = 2.1;
const SWIM_STROKE_SPEED = 270;
const MAX_FALL_SPEED = 620;
const RESIN_FIRST_DROP_SECONDS = 18;
const RESIN_DROP_INTERVAL_SECONDS = 15;
const MAX_RESIN_DROPS = 3;
const RESIN_GRAVITY = 780;
const RESIN_MAX_FALL_SPEED = 420;

const scoreElement = document.querySelector("#score");
const timeElement = document.querySelector("#time");
const playArea = document.querySelector("#play-area");
const player = document.querySelector("#player");
const risingWater = document.querySelector("#rising-water");
const resinField = document.querySelector("#resin-field");
const waterLevelElement = document.querySelector("#water-level");
const lowerControls = document.querySelector("#lower-controls");
const controlWater = document.querySelector("#control-water");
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
const trackLeftButton = document.querySelector("#track-left");
const trackRightButton = document.querySelector("#track-right");
const mirrorPositionSlider = document.querySelector("#mirror-position");

const keys = new Set();
const resinDrops = [];
const collectors = Array.from(document.querySelectorAll(".collector"), (element) => ({
  element,
  x: 0,
  y: 0,
  velocityX: 0,
  velocityY: 0,
}));
const MIRROR_STEP_DEGREES = 5;
const LEVEL_ONE_TARGET_SCORE = 6;
const TRACK_MIN_POSITION = 0.34;
const TRACK_MAX_POSITION = 0.60;
const TRACK_STEP = 0.01;
const TRACK_HOME_POSITION = 0.48;
let score = 0;
let timeLeft = GAME_LENGTH_SECONDS;
let timerId = null;
let animationFrameId = null;
let lastFrameTime = null;
let playerX = 28;
let playerY = 0;
let horizontalVelocity = 0;
let verticalVelocity = 0;
let isGrounded = true;
let elapsedGameSeconds = 0;
let waterLevel = INITIAL_WATER_LEVEL;
let nextResinDropAt = RESIN_FIRST_DROP_SECONDS;
let mirrorAngle = 0;
let mirrorPosition = TRACK_HOME_POSITION;
let mirrorSolved = false;
let collectorContact = false;
let supportingResinDrop = null;

function isGameRunning() {
  return timerId !== null;
}

function updatePlayer() {
  player.style.left = `${playerX}px`;
  player.style.bottom = `${FLOOR_HEIGHT + playerY}px`;
}

function renderWater() {
  risingWater.style.height = `${waterLevel}px`;
  const waterPercent = Math.round(
    (waterLevel - INITIAL_WATER_LEVEL) / (MAX_WATER_LEVEL - INITIAL_WATER_LEVEL) * 100,
  );
  const controlFloodHeight = (waterLevel - INITIAL_WATER_LEVEL)
    / (MAX_WATER_LEVEL - INITIAL_WATER_LEVEL)
    * lowerControls.offsetHeight;
  controlWater.style.height = `${controlFloodHeight}px`;

  if (waterLevelElement.textContent !== `${waterPercent}`) {
    waterLevelElement.textContent = waterPercent;
  }
}

function updateWater(delta) {
  elapsedGameSeconds = Math.min(GAME_LENGTH_SECONDS, elapsedGameSeconds + delta);
  const completedStages = Math.min(
    WATER_STAGE_COUNT,
    Math.floor(elapsedGameSeconds / WATER_RISE_INTERVAL_SECONDS),
  );
  const targetLevel = INITIAL_WATER_LEVEL + completedStages * WATER_STEP_HEIGHT;
  waterLevel = Math.min(targetLevel, waterLevel + WATER_RISE_SPEED * delta);
  renderWater();
}

function getPlayerSubmersion() {
  return Math.max(0, Math.min(1, (waterLevel - playerY) / player.offsetHeight));
}

function updateCollectorPosition(collector) {
  collector.element.style.left = `${collector.x}px`;
  collector.element.style.bottom = `${FLOOR_HEIGHT + collector.y}px`;
}

function getResinSurfaceY() {
  return playArea.clientHeight - FLOOR_HEIGHT - waterLevel;
}

function resetResin() {
  resinField.textContent = "";
  resinDrops.length = 0;
  nextResinDropAt = RESIN_FIRST_DROP_SECONDS;
  supportingResinDrop = null;
}

function spawnResinDrop() {
  const element = document.createElement("span");
  const width = 22;
  const height = 30;
  const drop = {
    element,
    x: Math.random() * Math.max(0, playArea.clientWidth - width),
    y: -height,
    velocityY: 0,
    width,
    height,
    state: "falling",
  };

  element.className = "resin-droplet";
  element.setAttribute("aria-hidden", "true");
  element.style.left = `${drop.x}px`;
  element.style.top = `${drop.y}px`;
  resinField.appendChild(element);
  resinDrops.push(drop);
}

function hardenResinDrop(drop) {
  drop.state = "hardened";
  drop.width = 44;
  drop.height = 17;
  drop.x = Math.max(0, Math.min(drop.x, playArea.clientWidth - drop.width));
  drop.y = getResinSurfaceY() - drop.height;
  drop.element.classList.add("is-hardened");
  drop.element.style.width = `${drop.width}px`;
  drop.element.style.height = `${drop.height}px`;
  drop.element.style.left = `${drop.x}px`;
  drop.element.style.top = `${drop.y}px`;
}

function playerSweptIntoResin(previousPlayerX, previousPlayerY, previousDropY, drop) {
  const playerHeight = player.offsetHeight;
  const playerTopBefore = playArea.clientHeight - FLOOR_HEIGHT - previousPlayerY - playerHeight;
  const playerTopNow = playArea.clientHeight - FLOOR_HEIGHT - playerY - playerHeight;
  const relativeStart = {
    x: previousPlayerX - drop.x,
    y: playerTopBefore - previousDropY,
  };
  const relativeEnd = {
    x: playerX - drop.x,
    y: playerTopNow - drop.y,
  };

  return segmentIntersectsAabb(relativeStart, relativeEnd, {
    min: { x: -player.offsetWidth, y: -playerHeight },
    max: { x: drop.width, y: drop.height },
  });
}

function updateResin(delta, previousPlayerX, previousPlayerY) {
  while (elapsedGameSeconds >= nextResinDropAt && resinDrops.length < MAX_RESIN_DROPS) {
    spawnResinDrop();
    nextResinDropAt += RESIN_DROP_INTERVAL_SECONDS;
  }

  const surfaceY = getResinSurfaceY();

  resinDrops.forEach((drop) => {
    if (drop.state === "hardened") {
      drop.y = surfaceY - drop.height;
      drop.element.style.top = `${drop.y}px`;
      return;
    }

    const previousDropY = drop.y;
    drop.velocityY = Math.min(drop.velocityY + RESIN_GRAVITY * delta, RESIN_MAX_FALL_SPEED);
    drop.y += drop.velocityY * delta;
    drop.element.style.top = `${drop.y}px`;

    if (playerSweptIntoResin(previousPlayerX, previousPlayerY, previousDropY, drop)) {
      const playerCenter = playerX + player.offsetWidth / 2;
      const dropCenter = drop.x + drop.width / 2;
      horizontalVelocity += playerCenter < dropCenter ? -180 : 180;
      verticalVelocity = Math.max(verticalVelocity, 220);
      isGrounded = false;
      supportingResinDrop = null;
      message.textContent = "A resin drop splashes against you, then hardens!";
      hardenResinDrop(drop);
      return;
    }

    if (drop.y + drop.height >= surfaceY) {
      hardenResinDrop(drop);
    }
  });
}

function resolveResinLandings(previousPlayerY) {
  if (isGrounded || verticalVelocity > 0) {
    return;
  }

  for (const drop of resinDrops) {
    if (drop.state !== "hardened") {
      continue;
    }

    const platformHeight = waterLevel + drop.height;
    const overlapsHorizontally = playerX < drop.x + drop.width
      && playerX + player.offsetWidth > drop.x;

    if (overlapsHorizontally && previousPlayerY >= platformHeight && playerY <= platformHeight) {
      playerY = platformHeight;
      verticalVelocity = 0;
      horizontalVelocity *= 0.82;
      isGrounded = true;
      supportingResinDrop = drop;
      return;
    }
  }
}

function resetCollectors() {
  const maxX = Math.max(0, playArea.clientWidth - collectors[0].element.offsetWidth);
  const maxY = Math.max(0, Math.min(96, playArea.clientHeight - FLOOR_HEIGHT - collectors[0].element.offsetHeight));

  collectors.forEach((collector, index) => {
    collector.x = maxX * (index + 1) / (collectors.length + 1);
    collector.y = Math.min(maxY, 18 + index * 30);
    collector.velocityX = index % 2 === 0 ? 48 + index * 8 : -52 - index * 8;
    collector.velocityY = index % 2 === 0 ? 17 : -19;
    collector.element.classList.remove("is-sunlit");
    updateCollectorPosition(collector);
  });
}

function segmentIntersectsAabb(start, end, bounds) {
  let entryTime = 0;
  let exitTime = 1;

  for (const axis of ["x", "y"]) {
    const movement = end[axis] - start[axis];

    if (movement === 0) {
      if (start[axis] < bounds.min[axis] || start[axis] > bounds.max[axis]) {
        return false;
      }

      continue;
    }

    const firstTime = (bounds.min[axis] - start[axis]) / movement;
    const secondTime = (bounds.max[axis] - start[axis]) / movement;
    entryTime = Math.max(entryTime, Math.min(firstTime, secondTime));
    exitTime = Math.min(exitTime, Math.max(firstTime, secondTime));

    if (entryTime > exitTime) {
      return false;
    }
  }

  return true;
}

function playerSweptIntoCollector(previousPlayerX, previousPlayerY, previousCollectorX, previousCollectorY, collector) {
  const playerHeight = player.offsetHeight;
  const playerTopBefore = playArea.clientHeight - FLOOR_HEIGHT - previousPlayerY - playerHeight;
  const playerTopNow = playArea.clientHeight - FLOOR_HEIGHT - playerY - playerHeight;
  const collectorTopBefore = playArea.clientHeight - FLOOR_HEIGHT - previousCollectorY - collector.element.offsetHeight;
  const collectorTopNow = playArea.clientHeight - FLOOR_HEIGHT - collector.y - collector.element.offsetHeight;
  const relativeStart = {
    x: previousPlayerX - previousCollectorX,
    y: playerTopBefore - collectorTopBefore,
  };
  const relativeEnd = {
    x: playerX - collector.x,
    y: playerTopNow - collectorTopNow,
  };

  return segmentIntersectsAabb(relativeStart, relativeEnd, {
    min: { x: -player.offsetWidth, y: -playerHeight },
    max: { x: collector.element.offsetWidth, y: collector.element.offsetHeight },
  });
}

function updateCollectors(delta, previousPlayerX, previousPlayerY) {
  const sunlightIsActive = receiver.classList.contains("is-lit");
  const maxY = Math.max(0, Math.min(96, playArea.clientHeight - FLOOR_HEIGHT - collectors[0].element.offsetHeight));
  let touchingWithoutSunlight = false;

  collectors.forEach((collector) => {
    const previousCollectorX = collector.x;
    const previousCollectorY = collector.y;
    const maxX = Math.max(0, playArea.clientWidth - collector.element.offsetWidth);
    collector.x += collector.velocityX * delta;
    collector.y += collector.velocityY * delta;

    if (collector.x <= 0 || collector.x >= maxX) {
      collector.x = Math.max(0, Math.min(collector.x, maxX));
      collector.velocityX *= -1;
    }

    if (collector.y <= 0 || collector.y >= maxY) {
      collector.y = Math.max(0, Math.min(collector.y, maxY));
      collector.velocityY *= -1;
    }

    collector.element.classList.toggle("is-sunlit", sunlightIsActive);
    updateCollectorPosition(collector);

    const touched = playerSweptIntoCollector(
      previousPlayerX,
      previousPlayerY,
      previousCollectorX,
      previousCollectorY,
      collector,
    );

    if (!touched) {
      return;
    }

    if (!sunlightIsActive) {
      touchingWithoutSunlight = true;
      return;
    }

    score += 1;
    scoreElement.textContent = score;
    message.textContent = `Sunlit collector caught! Score: ${score}.`;
    collector.x = playerX < playArea.clientWidth / 2 ? maxX : 0;
    collector.y = Math.random() * maxY;
    updateCollectorPosition(collector);
  });

  if (touchingWithoutSunlight && !collectorContact) {
    message.textContent = "The collectors are dormant. Align both mirrors to bathe them in sunlight.";
  }

  collectorContact = touchingWithoutSunlight;
  return score >= LEVEL_ONE_TARGET_SCORE;
}

function getIdealMirrorAngles() {
  const width = playArea.clientWidth;
  const height = playArea.clientHeight;
  const sourceX = width * 0.12;
  const sourceY = height * 0.18;
  const firstMirrorX = width * mirrorPosition;
  const firstMirrorY = height * 0.52;
  const secondMirrorX = width * 0.68;
  const secondMirrorY = height * 0.30;
  const receiverX = width * 0.84;
  const receiverY = height * 0.58;
  const incomingAngle = Math.atan2(firstMirrorY - sourceY, firstMirrorX - sourceX);
  const firstReflectionAngle = Math.atan2(secondMirrorY - firstMirrorY, secondMirrorX - firstMirrorX);
  const homeReflectionAngle = Math.atan2(
    secondMirrorY - firstMirrorY,
    secondMirrorX - width * TRACK_HOME_POSITION,
  );
  const secondReflectionAngle = Math.atan2(receiverY - secondMirrorY, receiverX - secondMirrorX);

  return {
    primary: (incomingAngle + firstReflectionAngle) * 90 / Math.PI,
    secondary: (homeReflectionAngle + secondReflectionAngle) * 90 / Math.PI,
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
  const firstMirror = { x: width * mirrorPosition, y: height * 0.52 };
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
  mirror.style.left = `${mirrorPosition * 100}%`;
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
    message.textContent = "Step 1 complete! Touch one glowing collector to finish Level 1.";
  }
}

function rotateMirror(direction) {
  if (!isGameRunning()) {
    return;
  }

  mirrorAngle += direction * MIRROR_STEP_DEGREES;
  updateLightPuzzle();
}

function moveMirrorAlongTrack(direction) {
  if (!isGameRunning()) {
    return;
  }

  mirrorPosition = Math.max(
    TRACK_MIN_POSITION,
    Math.min(TRACK_MAX_POSITION, mirrorPosition + direction * TRACK_STEP),
  );
  mirrorPositionSlider.value = `${Math.round(mirrorPosition * 100)}`;
  updateLightPuzzle();
}

function endGame(levelCompleted = false) {
  window.clearInterval(timerId);
  timerId = null;
  window.cancelAnimationFrame(animationFrameId);
  animationFrameId = null;
  if (!levelCompleted) {
    elapsedGameSeconds = GAME_LENGTH_SECONDS;
    waterLevel = MAX_WATER_LEVEL;
    renderWater();
  }
  resinDrops.forEach((drop) => hardenResinDrop(drop));
  if (!levelCompleted) {
    updateLightPuzzle();
  }
  keys.clear();
  player.classList.remove("is-moving");
  startButton.disabled = false;
  startButton.textContent = "Replay Level 1";
  rotateLeftButton.disabled = true;
  rotateRightButton.disabled = true;
  trackLeftButton.disabled = true;
  trackRightButton.disabled = true;
  mirrorPositionSlider.disabled = true;
  message.textContent = levelCompleted
    ? `Level 1 complete! You collected a sunlit shard. Score: ${score}.`
    : `Time's up. Final score: ${score}. Replay Level 1 to try again.`;
}

function updateGame(timestamp) {
  if (!isGameRunning()) {
    return;
  }

  const delta = lastFrameTime === null ? 0 : Math.min((timestamp - lastFrameTime) / 1000, 0.04);
  lastFrameTime = timestamp;

  const movingLeft = keys.has("ArrowLeft") || keys.has("KeyA");
  const movingRight = keys.has("ArrowRight") || keys.has("KeyD");
  const direction = Number(movingRight) - Number(movingLeft);
  const previousPlayerX = playerX;
  const previousPlayerY = playerY;
  updateWater(delta);

  if (supportingResinDrop) {
    const supportedHeight = waterLevel + supportingResinDrop.height;
    const stillSupported = playerX < supportingResinDrop.x + supportingResinDrop.width
      && playerX + player.offsetWidth > supportingResinDrop.x;

    if (stillSupported) {
      playerY = supportedHeight;
      verticalVelocity = 0;
      isGrounded = true;
    } else {
      supportingResinDrop = null;
      isGrounded = false;
    }
  }

  const submersion = getPlayerSubmersion();

  if (isGrounded && submersion >= 1 / BUOYANCY) {
    isGrounded = false;
  }

  if (direction !== 0) {
    const waterControl = 1 - 0.68 * submersion;
    horizontalVelocity += direction * PLAYER_ACCELERATION * waterControl * delta * (isGrounded ? 1 : AIR_CONTROL);
  } else {
    const friction = (isGrounded ? GROUND_FRICTION : AIR_DRAG) + WATER_HORIZONTAL_DRAG * submersion * PLAYER_MAX_SPEED;
    horizontalVelocity -= Math.sign(horizontalVelocity) * Math.min(
      Math.abs(horizontalVelocity),
      friction * delta,
    );
  }

  horizontalVelocity *= Math.exp(-WATER_HORIZONTAL_DRAG * submersion * delta);
  const maxSpeed = PLAYER_MAX_SPEED * (1 - 0.48 * submersion);
  horizontalVelocity = Math.max(-maxSpeed, Math.min(horizontalVelocity, maxSpeed));
  playerX += horizontalVelocity * delta;

  if (playerX < 0) {
    playerX = 0;
    horizontalVelocity = Math.max(0, horizontalVelocity);
  } else if (playerX > playArea.clientWidth - player.offsetWidth) {
    playerX = playArea.clientWidth - player.offsetWidth;
    horizontalVelocity = Math.min(0, horizontalVelocity);
  }

  if (direction !== 0) {
    player.classList.toggle("is-facing-left", direction < 0);
  } else if (Math.abs(horizontalVelocity) > 1) {
    player.classList.toggle("is-facing-left", horizontalVelocity < 0);
  }

  if (!isGrounded) {
    const buoyantAcceleration = GRAVITY * (BUOYANCY * submersion - 1);
    verticalVelocity += buoyantAcceleration * delta;
    verticalVelocity *= Math.exp(-WATER_VERTICAL_DRAG * submersion * delta);
    verticalVelocity = Math.max(-MAX_FALL_SPEED, Math.min(verticalVelocity, JUMP_SPEED));
    playerY += verticalVelocity * delta;

    if (playerY <= 0) {
      playerY = 0;
      verticalVelocity = 0;
      isGrounded = true;
      horizontalVelocity *= 0.82;
    } else {
      const ceilingY = Math.max(0, playArea.clientHeight - FLOOR_HEIGHT - player.offsetHeight);
      if (playerY >= ceilingY) {
        playerY = ceilingY;
        verticalVelocity = Math.min(0, verticalVelocity);
      }
    }
  }

  const levelCompleted = updateCollectors(delta, previousPlayerX, previousPlayerY);
  updateResin(delta, previousPlayerX, previousPlayerY);
  resolveResinLandings(previousPlayerY);
  player.classList.toggle("is-in-water", getPlayerSubmersion() > 0.12);
  player.classList.toggle("is-moving", Math.abs(horizontalVelocity) > 12 && isGrounded);
  updatePlayer();

  if (levelCompleted) {
    endGame(true);
    return;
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
  horizontalVelocity = 0;
  verticalVelocity = 0;
  isGrounded = true;
  elapsedGameSeconds = 0;
  waterLevel = INITIAL_WATER_LEVEL;
  lastFrameTime = null;
  scoreElement.textContent = score;
  timeElement.textContent = timeLeft;
  updateWater(0);
  message.textContent = "Step 1 of 2: press E or tap ↷ twice to light the receiver.";
  startButton.disabled = true;
  startButton.textContent = "Exploring...";
  rotateLeftButton.disabled = false;
  rotateRightButton.disabled = false;
  trackLeftButton.disabled = false;
  trackRightButton.disabled = false;
  mirrorPositionSlider.disabled = false;
  keys.clear();
  updatePlayer();
  resetCollectors();
  collectorContact = false;
  resetResin();
  supportingResinDrop = null;
  mirrorSolved = false;
  mirrorPosition = TRACK_HOME_POSITION;
  mirrorPositionSlider.value = `${Math.round(mirrorPosition * 100)}`;
  mirrorAngle = getIdealMirrorAngles().primary - MIRROR_STEP_DEGREES * 2;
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

  if (event.target === mirrorPositionSlider && ["ArrowLeft", "ArrowRight"].includes(event.code)) {
    return;
  }

  if (event.code === "KeyQ" || event.code === "KeyE") {
    event.preventDefault();
    rotateMirror(event.code === "KeyQ" ? -1 : 1);
    return;
  }

  if (event.code === "KeyZ" || event.code === "KeyX") {
    event.preventDefault();
    moveMirrorAlongTrack(event.code === "KeyZ" ? -1 : 1);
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

  if (jumpKey && !event.repeat && isGrounded) {
    verticalVelocity = getPlayerSubmersion() > 0.3 ? SWIM_STROKE_SPEED : JUMP_SPEED;
    isGrounded = false;
    supportingResinDrop = null;
  } else if (jumpKey && !event.repeat && getPlayerSubmersion() > 0.3) {
    verticalVelocity = Math.max(verticalVelocity, SWIM_STROKE_SPEED);
    supportingResinDrop = null;
  }
}

function handleKeyUp(event) {
  keys.delete(event.code);
}

startButton.addEventListener("click", startGame);
rotateLeftButton.addEventListener("click", () => rotateMirror(-1));
rotateRightButton.addEventListener("click", () => rotateMirror(1));
trackLeftButton.addEventListener("click", () => moveMirrorAlongTrack(-1));
trackRightButton.addEventListener("click", () => moveMirrorAlongTrack(1));
mirrorPositionSlider.addEventListener("input", () => {
  if (!isGameRunning()) {
    return;
  }

  mirrorPosition = Number(mirrorPositionSlider.value) / 100;
  updateLightPuzzle();
});
window.addEventListener("keydown", handleKeyDown);
window.addEventListener("keyup", handleKeyUp);
window.addEventListener("blur", () => keys.clear());
window.addEventListener("resize", () => {
  playerX = Math.max(0, Math.min(playerX, playArea.clientWidth - player.offsetWidth));
  updatePlayer();
  resetCollectors();
  if (isGameRunning()) {
    updateLightPuzzle();
  }
});

resetCollectors();
