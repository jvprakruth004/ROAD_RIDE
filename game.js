const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const speedValue = document.getElementById('speedValue');
const scoreValue = document.getElementById('scoreValue');
const violationsValue = document.getElementById('violationsValue');
const instructionText = document.getElementById('instructionText');
const licenseStatus = document.getElementById('licenseStatus');
const restartBtn = document.getElementById('restartBtn');
const touchControls = document.getElementById('touchControls');
const scenarioSelect = document.getElementById('scenarioSelect');
const completeBtn = document.getElementById('completeBtn');
const minorFaultsValue = document.getElementById('minorFaultsValue');
const majorFaultsValue = document.getElementById('majorFaultsValue');
const finalGradeValue = document.getElementById('finalGradeValue');
const reportSummary = document.getElementById('reportSummary');

const road = {
  baseX: 235,
  width: 490,
  laneCount: 2,
  maxCurve: 88,
};

const route = {
  segmentLength: 900,
  pattern: ['left', 'straight', 'right', 'left', 'right', 'straight'],
};

const world = {
  time: 0,
  scrollY: 0,
  score: 0,
  violations: 0,
  speedLimit: 45,
  scenario: 'traffic',
  finished: false,
  messageTimer: 0,
  roadCurve: 0,
  roadCurveAhead: 0,
  segmentIndex: 0,
  turnBias: 0,
  turnBiasStart: 0,
  turnBiasTarget: 0,
  turnBlend: 0,
  nextTurn: 'straight',
  nextTurnDistance: route.segmentLength,
  turnDecisionDone: false,
  approachLeft: 0,
  approachRight: 0,
  dayPhase: 0,
};

const player = {
  x: canvas.width / 2,
  y: canvas.height - 95,
  width: 32,
  height: 56,
  speed: 0,
  maxForward: 65,
  maxReverse: -18,
  accel: 36,
  brakePower: 52,
  friction: 18,
  steerRate: 190,
};

const controls = {
  left: false,
  right: false,
  accel: false,
  brake: false,
  indicatorLeft: false,
  indicatorRight: false,
};

const intersection = {
  y: -220,
  stopLineY: -120,
  crossingZone: {
    start: -120,
    end: -55,
  },
  state: 'green',
  timer: 0,
  cycle: {
    green: 8.5,
    yellow: 2.4,
    red: 6.6,
  },
  stopSign: {
    y: -150,
    radius: 18,
  },
  crossedOnRed: false,
  redStopSatisfied: false,
};

const pedestrian = {
  active: false,
  x: road.baseX,
  yWorld: (intersection.crossingZone.start + intersection.crossingZone.end) * 0.5,
  speed: 44,
  direction: 1,
  cooldown: 4,
};

const scenery = {
  billboardText: ['DRIVE SMART', 'SAFE ZONE', 'LICENCE READY', 'SCHOOL AREA'],
  rainDrops: [],
};

const training = {
  parallel: {
    bay: {
      yWorld: -210,
      sideOffset: 0.34,
      width: 70,
      height: 118,
    },
    parkedTime: 0,
    completed: false,
    coneHits: new Set(),
  },
  hill: {
    holdTime: 0,
    launchReady: false,
    launchScroll: 0,
    rollbackMinorIssued: false,
    rollbackMajorIssued: false,
    completed: false,
  },
  reverse: {
    sideOffset: 0.26,
    width: 120,
    yStart: -70,
    yEnd: 190,
    started: false,
    anchorScroll: 0,
    progress: 0,
    completed: false,
  },
};

const examiner = {
  minor: 0,
  major: 0,
  faults: [],
  lastByCode: {},
};

const npcCars = [
  { lane: 0, laneBias: -0.14, x: road.baseX, y: -220, width: 30, height: 54, speed: 36, color: '#4278b5' },
  { lane: 1, laneBias: 0.1, x: road.baseX, y: -520, width: 30, height: 54, speed: 41, color: '#b57a42' },
  { lane: 0, laneBias: 0.08, x: road.baseX, y: -850, width: 30, height: 54, speed: 34, color: '#3f9f75' },
  { lane: 1, laneBias: -0.12, x: road.baseX, y: -1160, width: 30, height: 54, speed: 38, color: '#8b5fae' },
];

function turnForSegment(index) {
  return route.pattern[Math.abs(index) % route.pattern.length];
}

function turnToBias(turn) {
  if (turn === 'left') return -70;
  if (turn === 'right') return 70;
  return 0;
}

function curveAtDistance(distance) {
  const primary = Math.sin(distance * 0.0046) * road.maxCurve;
  const secondary = Math.sin(distance * 0.0087 + 1.2) * road.maxCurve * 0.38;
  return primary + secondary;
}

function roadLeftAtScreenY(screenY) {
  const t = Math.max(0, Math.min(1, 1 - screenY / canvas.height));
  const curve = world.roadCurve + (world.roadCurveAhead - world.roadCurve) * t;
  return road.baseX + curve;
}

function roadCenterAtScreenY(screenY) {
  return roadLeftAtScreenY(screenY) + road.width * 0.5;
}

function laneWidth() {
  return road.width / road.laneCount;
}

function laneCenterAtScreenY(laneIndex, screenY, laneBias = 0) {
  const base = roadLeftAtScreenY(screenY) + laneWidth() * (laneIndex + 0.5);
  return base + laneBias * laneWidth() * 0.2;
}

function laneBounds() {
  const roadLeft = roadLeftAtScreenY(player.y);
  return {
    left: roadLeft + 8,
    right: roadLeft + road.width - 8,
  };
}

function worldToScreenY(worldY) {
  return worldY + world.scrollY;
}

function setInstruction(message, duration = 2.4) {
  instructionText.textContent = message;
  world.messageTimer = duration;
}

function currentGrade() {
  if (examiner.major > 0 || examiner.minor > 8) return 'FAIL';
  if (examiner.minor > 4) return 'BORDERLINE PASS';
  return 'PASS';
}

function syncExaminerUi() {
  minorFaultsValue.textContent = examiner.minor;
  majorFaultsValue.textContent = examiner.major;
  finalGradeValue.textContent = currentGrade();
  finalGradeValue.style.color = currentGrade() === 'FAIL' ? '#bf2f39' : '#1d7d4a';

  if (examiner.faults.length === 0) {
    reportSummary.textContent = 'No faults recorded yet.';
    return;
  }

  const latest = examiner.faults[examiner.faults.length - 1];
  reportSummary.textContent = `Latest: ${latest.severity.toUpperCase()} - ${latest.reason}`;
}

function recordFault(code, reason, severity = 'minor', points = 1, cooldownSeconds = 1.5) {
  const lastTime = examiner.lastByCode[code] || -999;
  if (world.time - lastTime < cooldownSeconds) {
    return;
  }

  examiner.lastByCode[code] = world.time;
  examiner.faults.push({ time: world.time, code, reason, severity });

  if (severity === 'major') {
    examiner.major += 1;
    world.violations += Math.max(2, points);
  } else {
    examiner.minor += 1;
    world.violations += points;
  }

  setInstruction(`Fault (${severity.toUpperCase()}): ${reason}`, 3);
  syncExaminerUi();
}

function finalizeExam(reason) {
  world.finished = true;
  const grade = currentGrade();
  finalGradeValue.textContent = grade;
  licenseStatus.textContent = grade === 'FAIL' ? 'FAILING' : 'PASSING';
  licenseStatus.style.color = grade === 'FAIL' ? '#bf2f39' : '#1d7d4a';
  reportSummary.textContent = `${reason} Result: ${grade}. Minor: ${examiner.minor}, Major: ${examiner.major}.`;
  setInstruction('Session graded. Press Restart for another attempt.', 0);
}

function resetExaminer() {
  examiner.minor = 0;
  examiner.major = 0;
  examiner.faults = [];
  examiner.lastByCode = {};
  syncExaminerUi();
}

function applyScenarioSettings() {
  if (world.scenario === 'traffic') {
    world.speedLimit = 45;
  } else if (world.scenario === 'parallel') {
    world.speedLimit = 20;
  } else if (world.scenario === 'hill') {
    world.speedLimit = 30;
  } else if (world.scenario === 'reverse') {
    world.speedLimit = 15;
  }
}

function resetTrainingState() {
  training.parallel.parkedTime = 0;
  training.parallel.completed = false;
  training.parallel.coneHits = new Set();

  training.hill.holdTime = 0;
  training.hill.launchReady = false;
  training.hill.launchScroll = 0;
  training.hill.rollbackMinorIssued = false;
  training.hill.rollbackMajorIssued = false;
  training.hill.completed = false;

  training.reverse.started = false;
  training.reverse.anchorScroll = 0;
  training.reverse.progress = 0;
  training.reverse.completed = false;

  pedestrian.active = false;
  pedestrian.cooldown = 4;
}

function resetRain() {
  scenery.rainDrops = [];
  for (let i = 0; i < 120; i += 1) {
    scenery.rainDrops.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      len: 8 + Math.random() * 10,
      speed: 260 + Math.random() * 230,
    });
  }
}

function switchScenario(mode) {
  world.scenario = mode;
  applyScenarioSettings();
  resetSession(true);

  if (mode === 'traffic') {
    setInstruction('Traffic mode: use indicators at junctions and follow route turns.', 3);
  } else if (mode === 'parallel') {
    setInstruction('Parallel parking mode: park inside the marked bay for 2 seconds.', 3);
  } else if (mode === 'hill') {
    setInstruction('Hill start mode: stop at line, then move off without rollback.', 3);
  } else if (mode === 'reverse') {
    setInstruction('Reverse mode: reverse through the corridor without leaving it.', 3);
  }
}

function updateSignal(dt) {
  if (world.scenario !== 'traffic') return;

  intersection.timer += dt;

  if (intersection.state === 'green' && intersection.timer >= intersection.cycle.green) {
    intersection.state = 'yellow';
    intersection.timer = 0;
    setInstruction('Signal changed to YELLOW. Prepare to stop safely.');
  } else if (intersection.state === 'yellow' && intersection.timer >= intersection.cycle.yellow) {
    intersection.state = 'red';
    intersection.timer = 0;
    intersection.crossedOnRed = false;
    intersection.redStopSatisfied = false;
    setInstruction('Signal is RED. Stop before line and yield to pedestrians.');
  } else if (intersection.state === 'red' && intersection.timer >= intersection.cycle.red) {
    intersection.state = 'green';
    intersection.timer = 0;
    intersection.crossedOnRed = false;
    intersection.redStopSatisfied = false;
    setInstruction('Signal is GREEN. Continue with lane discipline.');
  }
}

function updatePlayer(dt) {
  if (controls.accel) player.speed += player.accel * dt;

  if (controls.brake) {
    if (player.speed > 0) player.speed -= player.brakePower * dt;
    else player.speed -= player.accel * 0.45 * dt;
  }

  if (!controls.accel && !controls.brake) {
    if (player.speed > 0) player.speed = Math.max(0, player.speed - player.friction * dt);
    else if (player.speed < 0) player.speed = Math.min(0, player.speed + player.friction * dt);
  }

  if (world.scenario === 'hill') {
    const stopLineY = worldToScreenY(intersection.stopLineY);
    if (stopLineY > canvas.height - 170 && stopLineY < canvas.height - 60 && !controls.accel) {
      player.speed -= 10 * dt;
    }
  }

  player.speed = Math.max(player.maxReverse, Math.min(player.maxForward, player.speed));

  const steerMultiplier = Math.min(1.1, 0.38 + Math.abs(player.speed) / 40);
  if (controls.left) player.x -= player.steerRate * steerMultiplier * dt;
  if (controls.right) player.x += player.steerRate * steerMultiplier * dt;

  if (world.scenario === 'traffic') {
    const curvePull = (world.roadCurveAhead - world.roadCurve) * (Math.max(0, player.speed) / 65);
    player.x += curvePull * dt * 0.9;
  }

  const bounds = laneBounds();
  if (player.x - player.width / 2 < bounds.left) {
    player.x = bounds.left + player.width / 2;
    recordFault('left_edge', 'Left road edge crossed', 'minor', 1, 1.2);
  }
  if (player.x + player.width / 2 > bounds.right) {
    player.x = bounds.right - player.width / 2;
    recordFault('right_edge', 'Right road edge crossed', 'minor', 1, 1.2);
  }
}

function updateTurnRoute(dt, prevScroll) {
  if (world.scenario !== 'traffic') return;

  const prevSegment = Math.floor(prevScroll / route.segmentLength);
  const currentSegment = Math.floor(world.scrollY / route.segmentLength);
  const distanceToBoundary = (currentSegment + 1) * route.segmentLength - world.scrollY;

  if (currentSegment > prevSegment) {
    const executedTurn = turnForSegment(currentSegment);
    if (executedTurn === 'left' || executedTurn === 'right') {
      const indicatorOk =
        (executedTurn === 'left' && controls.indicatorLeft) ||
        (executedTurn === 'right' && controls.indicatorRight);

      if (!indicatorOk) {
        recordFault('turn_indicator_missing', `Missing ${executedTurn} indicator at junction`, 'major', 3, 4);
      }

      const steerCommit = executedTurn === 'left' ? world.approachLeft : world.approachRight;
      if (steerCommit < 0.28) {
        recordFault('turn_steer_missing', `Weak steering commitment for ${executedTurn} turn`, 'major', 2, 4);
      }

      const speedKmH = Math.max(0, Math.round(player.speed * 1.6));
      if (speedKmH > 42) {
        recordFault('turn_speed', `Turn taken too fast (${speedKmH} km/h)`, 'minor', 1, 4);
      }
    }

    world.approachLeft = 0;
    world.approachRight = 0;
    world.turnDecisionDone = true;
    world.segmentIndex = currentSegment;
    world.turnBiasStart = world.turnBias;
    world.turnBiasTarget = turnToBias(turnForSegment(currentSegment));
    world.turnBlend = 0;
  }

  world.nextTurnDistance = Math.max(0, distanceToBoundary);
  world.nextTurn = turnForSegment(currentSegment + 1);

  world.turnBlend = Math.min(1, world.turnBlend + dt * 0.45);
  const blend = world.turnBlend;
  world.turnBias = world.turnBiasStart + (world.turnBiasTarget - world.turnBiasStart) * blend;

  if (distanceToBoundary < 220 && distanceToBoundary > 10) {
    if (controls.left) world.approachLeft += dt;
    if (controls.right) world.approachRight += dt;
  }
}

function updateWorld(dt) {
  world.time += dt;
  world.dayPhase += dt * 0.06;
  const prevScroll = world.scrollY;
  world.scrollY += player.speed * 2.8 * dt;
  world.score += Math.max(0, player.speed) * dt * 2;

  updateTurnRoute(dt, prevScroll);

  const curveDistanceNow = world.scrollY * 1.2;
  const terrain = world.scenario === 'traffic' ? curveAtDistance(curveDistanceNow) : 0;
  const terrainAhead = world.scenario === 'traffic' ? curveAtDistance(curveDistanceNow + 520) : 0;
  world.roadCurve = terrain + world.turnBias;
  world.roadCurveAhead = terrainAhead + world.turnBias;

  if (world.messageTimer > 0) {
    world.messageTimer -= dt;
    if (world.messageTimer <= 0) {
      setInstruction('Use indicators (Q/E), follow turns, and obey all traffic rules.', 0);
    }
  }
}

function updateRain(dt) {
  for (const drop of scenery.rainDrops) {
    drop.y += drop.speed * dt;
    drop.x -= drop.speed * 0.12 * dt;
    if (drop.y > canvas.height + 12 || drop.x < -16) {
      drop.y = -10 - Math.random() * 40;
      drop.x = Math.random() * (canvas.width + 40);
    }
  }
}

function updateNpc(dt) {
  if (world.scenario !== 'traffic') return;

  for (const car of npcCars) {
    car.y += (player.speed - car.speed) * dt;
    car.x = laneCenterAtScreenY(car.lane, car.y, car.laneBias);

    if (car.y > canvas.height + 120) {
      car.y = -140 - Math.random() * 500;
      car.lane = Math.random() > 0.5 ? 1 : 0;
      car.laneBias = Math.random() * 0.24 - 0.12;
      car.speed = 30 + Math.random() * 20;
      car.x = laneCenterAtScreenY(car.lane, car.y, car.laneBias);
    }
  }
}

function updatePedestrian(dt) {
  if (world.scenario !== 'traffic') return;

  const pedY = worldToScreenY(pedestrian.yWorld);
  const leftRoadEdge = roadLeftAtScreenY(pedY);
  const rightRoadEdge = leftRoadEdge + road.width;

  if (pedestrian.active) {
    pedestrian.x += pedestrian.direction * pedestrian.speed * dt;

    if (pedestrian.x < leftRoadEdge - 25 || pedestrian.x > rightRoadEdge + 25) {
      pedestrian.active = false;
      pedestrian.cooldown = 3 + Math.random() * 4;
    }
  } else {
    pedestrian.cooldown -= dt;
    if (pedestrian.cooldown <= 0 && intersection.state === 'red') {
      pedestrian.active = true;
      pedestrian.direction = Math.random() > 0.5 ? 1 : -1;
      pedestrian.x = pedestrian.direction === 1 ? leftRoadEdge - 18 : rightRoadEdge + 18;
      pedestrian.yWorld = (intersection.crossingZone.start + intersection.crossingZone.end) * 0.5;
    }
  }
}

function checkSpeedLimit() {
  const speedKmH = Math.max(0, Math.round(player.speed * 1.6));
  if (speedKmH > world.speedLimit + 4) {
    recordFault('speeding', `Speeding (${speedKmH} > ${world.speedLimit})`, 'minor', 1, 2.4);
    player.speed *= 0.9;
  }
}

function checkTrafficSignalRules() {
  if (world.scenario !== 'traffic') return;

  const stopLineScreenY = worldToScreenY(intersection.stopLineY);
  const playerFront = player.y - player.height / 2;

  if (
    stopLineScreenY > canvas.height - 140 &&
    stopLineScreenY < canvas.height - 30 &&
    intersection.state === 'red'
  ) {
    if (player.speed < 2) {
      intersection.redStopSatisfied = true;
    }

    if (!intersection.crossedOnRed && player.speed > 8 && playerFront <= stopLineScreenY) {
      intersection.crossedOnRed = true;
      recordFault('red_light', 'Crossed stop line on RED signal', 'major', 3, 4.5);
    }
  }
}

function checkPedestrianRightOfWay() {
  if (world.scenario !== 'traffic' || !pedestrian.active) return;

  const crossStart = worldToScreenY(intersection.crossingZone.start);
  const crossEnd = worldToScreenY(intersection.crossingZone.end);
  const playerFront = player.y - player.height / 2;
  const playerRear = player.y + player.height / 2;
  const pedY = worldToScreenY(pedestrian.yWorld);
  const overlapCrosswalk = playerFront <= crossEnd && playerRear >= crossStart;

  if (
    overlapCrosswalk &&
    player.speed > 5 &&
    pedestrian.x > roadLeftAtScreenY(pedY) &&
    pedestrian.x < roadLeftAtScreenY(pedY) + road.width
  ) {
    recordFault('ped_yield', 'Failed to yield at pedestrian crossing', 'major', 3, 3.2);
  }

  const pedNearCar = Math.abs(pedestrian.x - player.x) < 24 && Math.abs(pedY - player.y) < 35;
  if (pedNearCar && Math.abs(player.speed) > 2.5) {
    recordFault('ped_collision', 'Collision risk with pedestrian', 'major', 4, 5.5);
    player.speed = Math.min(player.speed, 3);
  }
}

function checkNpcCollision() {
  if (world.scenario !== 'traffic') return;

  for (const car of npcCars) {
    const dx = Math.abs(player.x - car.x);
    const dy = Math.abs(player.y - car.y);
    if (dx < (player.width + car.width) * 0.45 && dy < (player.height + car.height) * 0.5) {
      recordFault('car_collision', 'Collision with another vehicle', 'major', 3, 3.6);
      player.speed = 0;
      break;
    }
  }
}

function checkParallelScenario(dt) {
  if (world.scenario !== 'parallel' || training.parallel.completed) return;

  const bay = training.parallel.bay;
  const bayY = worldToScreenY(bay.yWorld);
  const bayX = roadCenterAtScreenY(bayY) + road.width * bay.sideOffset;
  const insideX = Math.abs(player.x - bayX) < bay.width * 0.42;
  const insideY = Math.abs(player.y - bayY) < bay.height * 0.42;

  if (insideX && insideY && Math.abs(player.speed) < 1.5) {
    training.parallel.parkedTime += dt;
  } else {
    training.parallel.parkedTime = Math.max(0, training.parallel.parkedTime - dt * 0.5);
  }

  const conePoints = [
    { x: bayX - bay.width / 2, y: bayY - bay.height / 2 },
    { x: bayX + bay.width / 2, y: bayY - bay.height / 2 },
    { x: bayX - bay.width / 2, y: bayY + bay.height / 2 },
    { x: bayX + bay.width / 2, y: bayY + bay.height / 2 },
  ];

  conePoints.forEach((cone, i) => {
    const dx = Math.abs(player.x - cone.x);
    const dy = Math.abs(player.y - cone.y);
    if (dx < 16 && dy < 18 && !training.parallel.coneHits.has(i)) {
      training.parallel.coneHits.add(i);
      recordFault(`cone_${i}`, 'Hit parking marker cone', 'major', 2, 0.8);
    }
  });

  if (training.parallel.parkedTime >= 2) {
    training.parallel.completed = true;
    finalizeExam('Parallel parking objective completed.');
  }
}

function checkHillScenario(dt) {
  if (world.scenario !== 'hill' || training.hill.completed) return;

  const stopLineY = worldToScreenY(intersection.stopLineY);
  const inStopWindow = stopLineY > canvas.height - 145 && stopLineY < canvas.height - 50;

  if (!training.hill.launchReady) {
    if (inStopWindow && Math.abs(player.speed) < 1.1) {
      training.hill.holdTime += dt;
    } else {
      training.hill.holdTime = Math.max(0, training.hill.holdTime - dt * 1.5);
    }

    if (training.hill.holdTime >= 1.2) {
      training.hill.launchReady = true;
      training.hill.launchScroll = world.scrollY;
      setInstruction('Good stop. Move off now without rollback.', 3);
    }
  } else {
    const rollback = Math.max(0, training.hill.launchScroll - world.scrollY);

    if (rollback > 18 && !training.hill.rollbackMinorIssued) {
      training.hill.rollbackMinorIssued = true;
      recordFault('hill_rollback_minor', 'Rollback on hill start', 'minor', 1, 3);
    }

    if (rollback > 45 && !training.hill.rollbackMajorIssued) {
      training.hill.rollbackMajorIssued = true;
      recordFault('hill_rollback_major', 'Excessive rollback on hill start', 'major', 2, 4.5);
    }

    if (world.scrollY > training.hill.launchScroll + 170 && player.speed > 8) {
      training.hill.completed = true;
      finalizeExam('Hill start objective completed.');
    }
  }
}

function checkReverseScenario() {
  if (world.scenario !== 'reverse' || training.reverse.completed) return;

  const centerX = roadCenterAtScreenY(player.y) + road.width * training.reverse.sideOffset;
  const withinLane = Math.abs(player.x - centerX) < training.reverse.width * 0.5;

  if (!training.reverse.started && player.speed < -3 && withinLane) {
    training.reverse.started = true;
    training.reverse.anchorScroll = world.scrollY;
    setInstruction('Reverse started. Stay within the lane markers.', 3);
  }

  if (!training.reverse.started) return;

  training.reverse.progress = Math.max(0, training.reverse.anchorScroll - world.scrollY);

  if (player.speed > 1) {
    recordFault('reverse_forward', 'Moved forward during reverse test', 'minor', 1, 2.2);
  }

  if (!withinLane) {
    recordFault('reverse_lane_exit', 'Left reverse corridor', 'major', 2, 2.2);
  }

  if (training.reverse.progress >= 210) {
    training.reverse.completed = true;
    finalizeExam('Reverse track objective completed.');
  }
}

function checkScenarioRules(dt) {
  checkParallelScenario(dt);
  checkHillScenario(dt);
  checkReverseScenario();
}

function drawBackground() {
  const daylight = (Math.sin(world.dayPhase) + 1) * 0.5;
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, daylight > 0.45 ? '#83cdf7' : '#1a2f52');
  sky.addColorStop(0.45, daylight > 0.45 ? '#bde9ff' : '#35507d');
  sky.addColorStop(1, '#4f9255');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = `rgba(255, 249, 198, ${0.08 + daylight * 0.2})`;
  ctx.beginPath();
  ctx.arc(110, 90, 48, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(63, 107, 88, 0.52)';
  const mountainShift = (world.scrollY * 0.06) % 320;
  for (let i = -1; i < 5; i += 1) {
    const x = i * 320 - mountainShift;
    ctx.beginPath();
    ctx.moveTo(x, 240);
    ctx.lineTo(x + 130, 90);
    ctx.lineTo(x + 280, 240);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#3f8346';
  ctx.fillRect(0, 240, canvas.width, canvas.height - 240);
}

function drawTree(x, y, scale = 1) {
  ctx.fillStyle = '#6f4f2f';
  ctx.fillRect(x - 4 * scale, y + 6 * scale, 8 * scale, 22 * scale);

  ctx.fillStyle = '#1f6d38';
  ctx.beginPath();
  ctx.arc(x, y, 15 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - 10 * scale, y + 8 * scale, 12 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 11 * scale, y + 8 * scale, 12 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawBillboard(x, y, text) {
  ctx.fillStyle = '#5a5347';
  ctx.fillRect(x + 26, y + 42, 8, 38);
  ctx.fillStyle = '#ece6bf';
  ctx.fillRect(x, y, 70, 42);

  ctx.fillStyle = '#204869';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, x + 35, y + 23);
}

function drawStreetLight(x, y, lit) {
  ctx.fillStyle = '#5b615f';
  ctx.fillRect(x, y, 4, 34);
  ctx.fillStyle = '#e0dca7';
  ctx.fillRect(x - 3, y - 4, 10, 4);

  if (lit) {
    const glow = ctx.createRadialGradient(x + 2, y, 2, x + 2, y, 34);
    glow.addColorStop(0, 'rgba(255, 239, 164, 0.28)');
    glow.addColorStop(1, 'rgba(255, 239, 164, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x + 2, y, 34, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShop(x, y, hueShift = 0) {
  const colors = ['#9f5742', '#4f7aa2', '#8a9348', '#874b93'];
  ctx.fillStyle = colors[hueShift % colors.length];
  ctx.fillRect(x, y, 54, 38);
  ctx.fillStyle = '#f2dfb0';
  ctx.fillRect(x + 4, y + 4, 46, 12);
  ctx.fillStyle = '#26435f';
  ctx.fillRect(x + 10, y + 20, 14, 14);
  ctx.fillRect(x + 30, y + 20, 14, 14);
}

function drawRoadsideAttractions() {
  const shift = (world.scrollY * 0.7) % 220;
  const lit = Math.sin(world.dayPhase) < -0.1;

  for (let i = -1; i < 6; i += 1) {
    const y = i * 220 + shift;
    const leftRoad = roadLeftAtScreenY(y);
    const rightRoad = leftRoad + road.width;

    drawTree(leftRoad - 48, y + 10, 1 + ((i % 2) * 0.2));
    drawTree(rightRoad + 48, y + 30, 0.9 + ((i % 3) * 0.15));

    drawStreetLight(leftRoad - 22, y + 2, lit);
    drawStreetLight(rightRoad + 16, y + 6, lit);

    if (i % 2 === 0) {
      drawBillboard(leftRoad - 115, y - 30, 'TURN SIGNAL');
      drawShop(rightRoad + 64, y - 8, i + 2);
    } else {
      drawBillboard(rightRoad + 25, y - 36, scenery.billboardText[(i + 11) % scenery.billboardText.length]);
      drawShop(leftRoad - 118, y + 4, i + 1);
    }
  }
}

function drawRoadBase() {
  drawBackground();

  const topLeft = roadLeftAtScreenY(0);
  const bottomLeft = roadLeftAtScreenY(canvas.height);

  const asphalt = ctx.createLinearGradient(0, 0, 0, canvas.height);
  asphalt.addColorStop(0, '#4b545c');
  asphalt.addColorStop(1, '#313941');
  ctx.fillStyle = asphalt;

  ctx.beginPath();
  ctx.moveTo(topLeft, 0);
  ctx.lineTo(topLeft + road.width, 0);
  ctx.lineTo(bottomLeft + road.width, canvas.height);
  ctx.lineTo(bottomLeft, canvas.height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.beginPath();
  ctx.moveTo(topLeft + road.width * 0.06, 0);
  ctx.lineTo(topLeft + road.width * 0.23, 0);
  ctx.lineTo(bottomLeft + road.width * 0.25, canvas.height);
  ctx.lineTo(bottomLeft + road.width * 0.08, canvas.height);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#f0f0f0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(topLeft + 2, 0);
  ctx.lineTo(bottomLeft + 2, canvas.height);
  ctx.moveTo(topLeft + road.width - 2, 0);
  ctx.lineTo(bottomLeft + road.width - 2, canvas.height);
  ctx.stroke();

  ctx.strokeStyle = '#f4dd8f';
  ctx.lineWidth = 3;
  ctx.setLineDash([24, 22]);
  ctx.beginPath();
  const centerTop = topLeft + laneWidth();
  const centerBottom = bottomLeft + laneWidth();
  ctx.moveTo(centerTop, 0);
  ctx.lineTo(centerBottom, canvas.height);
  ctx.stroke();
  ctx.setLineDash([]);

  drawRoadsideAttractions();
}

function drawTrafficElements() {
  const stopLineY = worldToScreenY(intersection.stopLineY);
  const stopLineLeft = roadLeftAtScreenY(stopLineY);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(stopLineLeft + 12, stopLineY);
  ctx.lineTo(stopLineLeft + road.width - 12, stopLineY);
  ctx.stroke();

  const crossY = worldToScreenY(intersection.crossingZone.start);
  const crossHeight = intersection.crossingZone.end - intersection.crossingZone.start;
  for (let i = 0; i < 8; i += 1) {
    const left = roadLeftAtScreenY(crossY);
    ctx.fillStyle = i % 2 === 0 ? '#f4f4f4' : '#cbcbcb';
    ctx.fillRect(left + 12 + i * 58, crossY, 34, crossHeight);
  }

  drawSignal();
  drawStopSign();
}

function drawParallelElements() {
  const bay = training.parallel.bay;
  const y = worldToScreenY(bay.yWorld);
  const x = roadCenterAtScreenY(y) + road.width * bay.sideOffset;

  ctx.strokeStyle = '#e8f5f0';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.strokeRect(x - bay.width / 2, y - bay.height / 2, bay.width, bay.height);
  ctx.setLineDash([]);
}

function drawHillElements() {
  const y = worldToScreenY(intersection.stopLineY);
  const left = roadLeftAtScreenY(y);
  const slopeY = y - 60;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.moveTo(left, slopeY + 50);
  ctx.lineTo(left + road.width, slopeY + 10);
  ctx.lineTo(left + road.width, slopeY + 85);
  ctx.lineTo(left, slopeY + 85);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(left + 12, y);
  ctx.lineTo(left + road.width - 12, y);
  ctx.stroke();
}

function drawReverseElements() {
  const top = worldToScreenY(training.reverse.yStart);
  const bottom = worldToScreenY(training.reverse.yEnd);
  const centerTop = roadCenterAtScreenY(top) + road.width * training.reverse.sideOffset;
  const centerBottom = roadCenterAtScreenY(bottom) + road.width * training.reverse.sideOffset;
  const width = training.reverse.width;

  ctx.strokeStyle = '#f4f4f4';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(centerTop - width / 2, top);
  ctx.lineTo(centerTop + width / 2, top);
  ctx.lineTo(centerBottom + width / 2, bottom);
  ctx.lineTo(centerBottom - width / 2, bottom);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawSignal() {
  const poleY = worldToScreenY(intersection.y);
  const poleX = roadLeftAtScreenY(poleY) + road.width + 30;

  ctx.fillStyle = '#424242';
  ctx.fillRect(poleX, poleY, 9, 120);
  ctx.fillStyle = '#212121';
  ctx.fillRect(poleX - 18, poleY - 8, 45, 74);

  const colors = { red: '#501519', yellow: '#6a5418', green: '#1a5d33' };
  colors[intersection.state] =
    intersection.state === 'green' ? '#18b65d' : intersection.state === 'yellow' ? '#f2be3f' : '#d63a3f';

  ctx.fillStyle = colors.red;
  ctx.beginPath();
  ctx.arc(poleX + 4, poleY + 9, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.yellow;
  ctx.beginPath();
  ctx.arc(poleX + 4, poleY + 28, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colors.green;
  ctx.beginPath();
  ctx.arc(poleX + 4, poleY + 47, 9, 0, Math.PI * 2);
  ctx.fill();
}

function drawStopSign() {
  const sy = worldToScreenY(intersection.stopSign.y);
  const sx = roadLeftAtScreenY(sy) - 74;

  ctx.fillStyle = '#606060';
  ctx.fillRect(sx + 20, sy + 12, 5, 44);

  ctx.fillStyle = '#c93133';
  ctx.beginPath();
  const r = intersection.stopSign.radius;
  for (let i = 0; i < 8; i += 1) {
    const angle = ((Math.PI * 2) / 8) * i + Math.PI / 8;
    const px = sx + 22 + r * Math.cos(angle);
    const py = sy + 12 + r * Math.sin(angle);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STOP', sx + 22, sy + 16);
}

function drawPedestrian() {
  if (!pedestrian.active) return;

  const y = worldToScreenY(pedestrian.yWorld);
  ctx.fillStyle = '#2e53c4';
  ctx.beginPath();
  ctx.arc(pedestrian.x, y - 8, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(pedestrian.x - 4, y - 2, 8, 16);
  ctx.fillRect(pedestrian.x - 8, y + 12, 6, 12);
  ctx.fillRect(pedestrian.x + 2, y + 12, 6, 12);
}

function drawCar(x, y, width, height, color, heading = 0, indicators = { left: false, right: false }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(-width * 0.46, height * 0.34, width * 0.92, 8);

  ctx.fillStyle = color;
  ctx.fillRect(-width / 2, -height / 2, width, height);

  const gloss = ctx.createLinearGradient(-width / 2, -height / 2, width / 2, height / 2);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(-width / 2, -height / 2, width, height);

  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(-width / 2 + 5, -height / 2 + 9, width - 10, height - 22);

  ctx.fillStyle = '#d4e9ff';
  ctx.fillRect(-width / 2 + 7, -height / 2 + 11, width - 14, 11);

  const blinkOn = Math.floor(world.time * 2.5) % 2 === 0;
  if (blinkOn && indicators.left) {
    ctx.fillStyle = '#ffc22e';
    ctx.fillRect(-width / 2 - 2, -height / 2 + 4, 4, 7);
    ctx.fillRect(-width / 2 - 2, height / 2 - 11, 4, 7);
  }
  if (blinkOn && indicators.right) {
    ctx.fillStyle = '#ffc22e';
    ctx.fillRect(width / 2 - 2, -height / 2 + 4, 4, 7);
    ctx.fillRect(width / 2 - 2, height / 2 - 11, 4, 7);
  }

  ctx.restore();
}

function drawCars() {
  if (world.scenario === 'traffic') {
    for (const car of npcCars) {
      drawCar(car.x, car.y, car.width, car.height, car.color, 0);
    }
  }

  const heading = (controls.left ? -0.06 : 0) + (controls.right ? 0.06 : 0);
  drawCar(player.x, player.y, player.width, player.height, '#ef7d22', heading, {
    left: controls.indicatorLeft,
    right: controls.indicatorRight,
  });
}

function drawRouteMiniMap() {
  const w = 166;
  const h = 118;
  const x = canvas.width - w - 18;
  const y = 16;

  ctx.fillStyle = 'rgba(6, 13, 23, 0.62)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.strokeRect(x, y, w, h);

  ctx.fillStyle = '#fff';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Route Preview', x + 10, y + 16);

  let px = x + w / 2;
  let py = y + h - 16;
  ctx.strokeStyle = '#8cd8ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px, py);

  for (let i = 1; i <= 5; i += 1) {
    const turn = turnForSegment(world.segmentIndex + i);
    const dx = turn === 'left' ? -14 : turn === 'right' ? 14 : 0;
    const dy = -18;
    px += dx;
    py += dy;
    ctx.lineTo(px, py);
  }
  ctx.stroke();

  ctx.fillStyle = '#ffd54a';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h - 16, 4, 0, Math.PI * 2);
  ctx.fill();

  const next = world.nextTurn.toUpperCase();
  const meters = Math.round(world.nextTurnDistance);
  ctx.fillStyle = '#f8f8f8';
  ctx.font = '11px sans-serif';
  ctx.fillText(`Next: ${next} in ${meters}m`, x + 10, y + h - 8);
}

function drawRainAndNightOverlay() {
  const night = Math.max(0, 0.6 - (Math.sin(world.dayPhase) + 1) * 0.3);
  if (night > 0.01) {
    ctx.fillStyle = `rgba(9, 17, 34, ${night})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.strokeStyle = 'rgba(180, 220, 255, 0.32)';
  ctx.lineWidth = 1;
  for (const drop of scenery.rainDrops) {
    ctx.beginPath();
    ctx.moveTo(drop.x, drop.y);
    ctx.lineTo(drop.x - 3, drop.y + drop.len);
    ctx.stroke();
  }
}

function drawScene() {
  drawRoadBase();

  if (world.scenario === 'traffic') drawTrafficElements();
  else if (world.scenario === 'parallel') drawParallelElements();
  else if (world.scenario === 'hill') drawHillElements();
  else if (world.scenario === 'reverse') drawReverseElements();

  drawPedestrian();
  drawCars();
  drawRainAndNightOverlay();
}

function drawHud() {
  const speedKmH = Math.max(0, Math.round(player.speed * 1.6));
  speedValue.textContent = speedKmH;
  scoreValue.textContent = Math.round(world.score);
  violationsValue.textContent = world.violations;

  const grade = currentGrade();
  const passing = grade !== 'FAIL';
  licenseStatus.textContent = passing ? 'PASSING' : 'FAILING';
  licenseStatus.style.color = passing ? '#1d7d4a' : '#bf2f39';

  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(16, 16, 390, 124);

  ctx.fillStyle = '#fff';
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Scenario: ${world.scenario.toUpperCase()}`, 30, 40);
  ctx.fillText(`Speed Limit: ${world.speedLimit} km/h`, 30, 62);

  if (world.scenario === 'traffic') {
    const next = world.nextTurn.toUpperCase();
    const indicators = controls.indicatorLeft ? 'LEFT' : controls.indicatorRight ? 'RIGHT' : 'OFF';
    ctx.fillText(`Next Turn: ${next} (${Math.round(world.nextTurnDistance)}m)`, 30, 84);
    ctx.fillText(`Indicator: ${indicators}`, 30, 106);
    drawRouteMiniMap();
  } else {
    ctx.fillText(`Grade Forecast: ${grade}`, 30, 84);
  }
}

function resetSession(fullReset = true) {
  player.x = canvas.width / 2;
  player.speed = 0;

  controls.indicatorLeft = false;
  controls.indicatorRight = false;

  world.scrollY = 0;
  world.score = 0;
  world.time = 0;
  world.finished = false;
  world.violations = 0;
  world.roadCurve = 0;
  world.roadCurveAhead = 0;
  world.segmentIndex = 0;
  world.turnBias = 0;
  world.turnBiasStart = 0;
  world.turnBiasTarget = 0;
  world.turnBlend = 0;
  world.nextTurn = 'straight';
  world.nextTurnDistance = route.segmentLength;
  world.turnDecisionDone = false;
  world.approachLeft = 0;
  world.approachRight = 0;

  intersection.state = 'green';
  intersection.timer = 0;
  intersection.crossedOnRed = false;
  intersection.redStopSatisfied = false;

  npcCars.forEach((car, idx) => {
    car.lane = idx % 2;
    car.laneBias = (Math.random() * 0.24) - 0.12;
    car.y = -220 - idx * 290;
    car.speed = 32 + Math.random() * 14;
    car.x = laneCenterAtScreenY(car.lane, car.y, car.laneBias);
  });

  resetTrainingState();

  if (fullReset) resetExaminer();

  setInstruction('Session reset. Follow all traffic rules for your selected test.', 3);
}

function tick(now) {
  if (!tick.last) tick.last = now;
  const dt = Math.min(0.033, (now - tick.last) / 1000);
  tick.last = now;

  if (!world.finished) {
    updateSignal(dt);
    updatePlayer(dt);
    updateWorld(dt);
    updateNpc(dt);
    updatePedestrian(dt);
    updateRain(dt);

    checkSpeedLimit();
    checkTrafficSignalRules();
    checkPedestrianRightOfWay();
    checkNpcCollision();
    checkScenarioRules(dt);
  }

  drawScene();
  drawHud();
  requestAnimationFrame(tick);
}

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'a' || key === 'arrowleft') controls.left = true;
  if (key === 'd' || key === 'arrowright') controls.right = true;
  if (key === 'w' || key === 'arrowup') controls.accel = true;
  if (key === 's' || key === 'arrowdown') controls.brake = true;
  if (key === 'r') resetSession(true);

  if (key === 'q') {
    controls.indicatorLeft = !controls.indicatorLeft;
    controls.indicatorRight = false;
  }
  if (key === 'e') {
    controls.indicatorRight = !controls.indicatorRight;
    controls.indicatorLeft = false;
  }
  if (key === 'c') {
    controls.indicatorLeft = false;
    controls.indicatorRight = false;
  }
});

document.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'a' || key === 'arrowleft') controls.left = false;
  if (key === 'd' || key === 'arrowright') controls.right = false;
  if (key === 'w' || key === 'arrowup') controls.accel = false;
  if (key === 's' || key === 'arrowdown') controls.brake = false;
});

restartBtn.addEventListener('click', () => resetSession(true));
completeBtn.addEventListener('click', () => finalizeExam('Manual grading requested by user.'));

scenarioSelect.addEventListener('change', (event) => {
  switchScenario(event.target.value);
});

if ('ontouchstart' in window) {
  touchControls.addEventListener('touchstart', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    controls[button.dataset.action] = true;
  });

  touchControls.addEventListener('touchend', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    controls[button.dataset.action] = false;
  });

  touchControls.addEventListener('touchcancel', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    controls[button.dataset.action] = false;
  });
}

applyScenarioSettings();
resetRain();
resetSession(true);
requestAnimationFrame(tick);
