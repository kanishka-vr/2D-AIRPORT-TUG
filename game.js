(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;

  // HUD & Overlay Elements
  const hudLevel = document.getElementById("hud-level");
  const hudTime = document.getElementById("hud-time");
  const hudHealth = document.getElementById("hud-health");
  const hudStatus = document.getElementById("hud-status");
  const levelObjective = document.getElementById("level-objective");

  const overlays = {
    menu: document.getElementById("overlay-menu"),
    paused: document.getElementById("overlay-pause"),
    complete: document.getElementById("overlay-complete"),
    gameover: document.getElementById("overlay-gameover")
  };

  const levelGrid = document.getElementById("level-grid");
  const completeTitle = document.getElementById("complete-title");
  const completeSummary = document.getElementById("complete-summary");
  const btnNextLevel = document.getElementById("btn-next-level");

  // Input state
  const keys = new Set();

  // Game state
  let gameState = "menu"; // menu | playing | paused | complete | gameover
  let currentLevelIndex = 0;
  let elapsedTime = 0;
  let health = 100;
  let lastTimestamp = 0;
  let beaconTimer = 0;
  let hitCooldown = 0;

  // Entities
  const tug = {
    x: 200,
    y: 300,
    angle: 0,
    speed: 0,
    width: 48,
    height: 28,
    maxSpeed: 185,
    maxReverse: -95,
    accel: 220,
    brakeDecel: 340,
    friction: 110,
    turnRate: 2.3
  };

  const aircraft = {
    x: 110,
    y: 300,
    angle: 0,
    hitchDistance: 72
  };

  // Build level selection cards
  function buildLevelGrid() {
    levelGrid.innerHTML = "";
    LEVELS.forEach((level, idx) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "level-card";
      card.innerHTML = `
        <div class="level-card-top">
          <span class="level-num">LEVEL ${level.id}</span>
          <span class="level-diff">${level.difficulty}</span>
        </div>
        <div class="level-name">${level.name}</div>
        <div class="level-desc">${level.description}</div>
      `;
      card.addEventListener("click", () => startLevel(idx));
      levelGrid.appendChild(card);
    });
  }

  function showOverlay(name) {
    Object.values(overlays).forEach((el) => el.classList.remove("active"));
    if (name && overlays[name]) {
      overlays[name].classList.add("active");
    }
  }

  function setState(newState) {
    gameState = newState;
    hudStatus.textContent = newState.toUpperCase();

    if (newState === "menu") showOverlay("menu");
    else if (newState === "paused") showOverlay("paused");
    else if (newState === "complete") showOverlay("complete");
    else if (newState === "gameover") showOverlay("gameover");
    else showOverlay(null);
  }

  function loadLevel(index) {
    currentLevelIndex = Math.max(0, Math.min(index, LEVELS.length - 1));
    const level = LEVELS[currentLevelIndex];

    tug.x = level.tugStart.x;
    tug.y = level.tugStart.y;
    tug.angle = level.tugStart.angle;
    tug.speed = 0;

    aircraft.angle = tug.angle;
    aircraft.x = tug.x - Math.cos(tug.angle) * aircraft.hitchDistance;
    aircraft.y = tug.y - Math.sin(tug.angle) * aircraft.hitchDistance;

    elapsedTime = 0;
    health = 100;
    hitCooldown = 0;

    hudLevel.textContent = `${level.id} / ${LEVELS.length}`;
    hudHealth.textContent = "100%";
    hudTime.textContent = "00:00";
    levelObjective.textContent = level.objective;
  }

  function startLevel(index) {
    loadLevel(index);
    setState("playing");
  }

  function togglePause() {
    if (gameState === "playing") setState("paused");
    else if (gameState === "paused") setState("playing");
  }

  function formatTime(sec) {
    const total = Math.floor(sec);
    const m = String(Math.floor(total / 60)).padStart(2, "0");
    const s = String(total % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function update(dt) {
    beaconTimer += dt;
    if (gameState !== "playing") return;

    elapsedTime += dt;
    if (hitCooldown > 0) hitCooldown -= dt;

    const forward = keys.has("ArrowUp") || keys.has("KeyW");
    const backward = keys.has("ArrowDown") || keys.has("KeyS");
    const left = keys.has("ArrowLeft") || keys.has("KeyA");
    const right = keys.has("ArrowRight") || keys.has("KeyD");
    const braking = keys.has("Space");

    if (braking) {
      if (tug.speed > 0) tug.speed = Math.max(0, tug.speed - tug.brakeDecel * dt);
      else if (tug.speed < 0) tug.speed = Math.min(0, tug.speed + tug.brakeDecel * dt);
    } else if (forward) {
      tug.speed = Math.min(tug.maxSpeed, tug.speed + tug.accel * dt);
    } else if (backward) {
      tug.speed = Math.max(tug.maxReverse, tug.speed - tug.accel * dt);
    } else {
      if (tug.speed > 0) tug.speed = Math.max(0, tug.speed - tug.friction * dt);
      else if (tug.speed < 0) tug.speed = Math.min(0, tug.speed + tug.friction * dt);
    }

    // Smooth steering interpolation
    const targetSteer = (right ? 1 : 0) - (left ? 1 : 0);
    tug.steer = tug.steer === undefined ? 0 : tug.steer;
    tug.steer += (targetSteer - tug.steer) * Math.min(1, 10 * dt);

    // Steering scales with speed so the tug doesn't spin in place
    if (Math.abs(tug.speed) > 4) {
      const dir = tug.speed >= 0 ? 1 : -1;
      const speedFactor = Math.min(1, Math.abs(tug.speed) / 85);
      tug.angle += tug.steer * tug.turnRate * speedFactor * dir * dt;
    }

    tug.x += Math.cos(tug.angle) * tug.speed * dt;
    tug.y += Math.sin(tug.angle) * tug.speed * dt;

    // Keep tug strictly inside the paved airport apron boundaries
    const minX = 34;
    const maxX = WIDTH - 34;
    const minY = 98;
    const maxY = 550;
    if (tug.x < minX) { tug.x = minX; tug.speed *= -0.25; }
    if (tug.x > maxX) { tug.x = maxX; tug.speed *= -0.25; }
    if (tug.y < minY) { tug.y = minY; tug.speed *= -0.25; }
    if (tug.y > maxY) { tug.y = maxY; tug.speed *= -0.25; }

    // Towed aircraft follows behind tug hitch
    const dx = tug.x - aircraft.x;
    const dy = tug.y - aircraft.y;
    aircraft.angle = Math.atan2(dy, dx);
    aircraft.x = tug.x - Math.cos(aircraft.angle) * aircraft.hitchDistance;
    aircraft.y = tug.y - Math.sin(aircraft.angle) * aircraft.hitchDistance;

    checkCollisions();
    checkGoal();

    hudTime.textContent = formatTime(elapsedTime);
    hudHealth.textContent = `${Math.max(0, Math.round(health))}%`;
  }

  function circleIntersectsRect(cx, cy, r, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const distX = cx - closestX;
    const distY = cy - closestY;
    return distX * distX + distY * distY < r * r;
  }

  function checkCollisions() {
    const level = LEVELS[currentLevelIndex];
    for (const obs of level.obstacles) {
      const hitTug = circleIntersectsRect(tug.x, tug.y, 18, obs);
      const hitPlane = circleIntersectsRect(aircraft.x, aircraft.y, 20, obs);

      if (hitTug || hitPlane) {
        if (hitCooldown <= 0) {
          health -= obs.type === "cone" ? 10 : 22;
          hitCooldown = 0.55;
        }
        tug.speed *= -0.45;
        if (health <= 0) {
          health = 0;
          hudHealth.textContent = "0%";
          setState("gameover");
        }
        return;
      }
    }
  }

  function checkGoal() {
    const target = LEVELS[currentLevelIndex].target;
    const halfW = target.width / 2;
    const halfH = target.height / 2;

    const inside =
      aircraft.x > target.x - halfW &&
      aircraft.x < target.x + halfW &&
      aircraft.y > target.y - halfH &&
      aircraft.y < target.y + halfH;

    if (inside && Math.abs(tug.speed) < 60) {
      const isLast = currentLevelIndex === LEVELS.length - 1;
      completeTitle.textContent = isLast ? "All Shifts Cleared!" : `Level ${LEVELS[currentLevelIndex].id} Cleared!`;
      completeSummary.textContent = `Time: ${formatTime(elapsedTime)} • Hull Health: ${Math.round(health)}%`;
      btnNextLevel.style.display = isLast ? "none" : "inline-block";
      setState("complete");
    }
  }

  // Rendering
  function drawTarmac(level) {
    const isNight = level.theme === "night";
    const isDusk = level.theme === "dusk";

    // Base apron concrete
    ctx.fillStyle = isNight ? "#1b2433" : isDusk ? "#2b3342" : "#3f4756";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Subtle concrete expansion joints
    ctx.strokeStyle = isNight
      ? "rgba(255, 255, 255, 0.03)"
      : "rgba(255, 255, 255, 0.055)";
    ctx.lineWidth = 1;
    const step = 64;
    for (let x = step; x < WIDTH; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, HEIGHT);
      ctx.stroke();
    }
    for (let y = step; y < HEIGHT; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }

    drawAirportEnvironment(level, isNight, isDusk);

    // Perimeter safety line
    ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, WIDTH - 28, HEIGHT - 28);

    // Level-specific active taxiway centerline
    ctx.save();
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 14]);
    level.taxiLines.forEach((line) => {
      ctx.beginPath();
      ctx.moveTo(line.x1, line.y1);
      ctx.lineTo(line.x2, line.y2);
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawAirportEnvironment(level, isNight, isDusk) {
    const grassColor = isNight ? "#12241c" : isDusk ? "#1f3a2c" : "#2d5a3f";
    const runwayColor = isNight ? "#141a24" : isDusk ? "#222936" : "#2a313d";
    const taxiwayColor = isNight ? "#19202c" : isDusk ? "#262e3c" : "#323a48";
    const roadColor = isNight ? "#161d29" : isDusk ? "#252c38" : "#343b46";

    // Grass shoulder along the top runway edge
    ctx.fillStyle = grassColor;
    ctx.fillRect(0, 0, WIDTH, 92);
    ctx.fillRect(0, 560, WIDTH, 60);

    // Main Runway 09/27 along top
    const rwY = 16;
    const rwH = 68;
    ctx.fillStyle = runwayColor;
    ctx.fillRect(16, rwY, WIDTH - 32, rwH);

    // Runway white edge lines
    ctx.strokeStyle = "rgba(248, 250, 252, 0.85)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(20, rwY + 4);
    ctx.lineTo(WIDTH - 20, rwY + 4);
    ctx.moveTo(20, rwY + rwH - 4);
    ctx.lineTo(WIDTH - 20, rwY + rwH - 4);
    ctx.stroke();

    // Runway threshold piano keys (left & right)
    ctx.fillStyle = "rgba(248, 250, 252, 0.85)";
    for (let i = 0; i < 6; i++) {
      const ky = rwY + 10 + i * 8.5;
      ctx.fillRect(28, ky, 26, 4.5);
      ctx.fillRect(WIDTH - 54, ky, 26, 4.5);
    }

    // Runway dashed white centerline
    ctx.save();
    ctx.strokeStyle = "rgba(248, 250, 252, 0.9)";
    ctx.lineWidth = 3;
    ctx.setLineDash([28, 22]);
    ctx.beginPath();
    ctx.moveTo(118, rwY + rwH / 2);
    ctx.lineTo(WIDTH - 118, rwY + rwH / 2);
    ctx.stroke();
    ctx.restore();

    // Runway numbers
    ctx.save();
    ctx.fillStyle = "rgba(248, 250, 252, 0.85)";
    ctx.font = "bold 20px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.translate(82, rwY + rwH / 2);
    ctx.rotate(Math.PI / 2);
    ctx.fillText("09", 0, 0);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = "rgba(248, 250, 252, 0.85)";
    ctx.font = "bold 20px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.translate(WIDTH - 82, rwY + rwH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("27", 0, 0);
    ctx.restore();

    // Runway edge lights
    for (let lx = 36; lx < WIDTH - 36; lx += 56) {
      ctx.fillStyle = isNight ? "rgba(254, 249, 195, 0.9)" : "rgba(254, 249, 195, 0.45)";
      ctx.beginPath();
      ctx.arc(lx, rwY + 2, 2.2, 0, Math.PI * 2);
      ctx.arc(lx, rwY + rwH - 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Vertical taxiway connectors from runway down to apron
    const connectors = [240, 860];
    connectors.forEach((cx) => {
      ctx.fillStyle = taxiwayColor;
      ctx.fillRect(cx - 42, 84, 84, 34);

      // Hold-short markings (2 solid + 2 dashed yellow lines)
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 38, 96);
      ctx.lineTo(cx + 38, 96);
      ctx.moveTo(cx - 38, 101);
      ctx.lineTo(cx + 38, 101);
      ctx.stroke();

      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(cx - 38, 106);
      ctx.lineTo(cx + 38, 106);
      ctx.moveTo(cx - 38, 111);
      ctx.lineTo(cx + 38, 111);
      ctx.stroke();
      ctx.restore();

      // Connector centerline
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, 84);
      ctx.lineTo(cx, 118);
      ctx.stroke();
    });

    // Lower apron vehicle service road
    const roadY = 524;
    const roadH = 36;
    ctx.fillStyle = roadColor;
    ctx.fillRect(16, roadY, WIDTH - 32, roadH);

    // Solid white road edges
    ctx.strokeStyle = "rgba(248, 250, 252, 0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, roadY);
    ctx.lineTo(WIDTH - 16, roadY);
    ctx.moveTo(16, roadY + roadH);
    ctx.lineTo(WIDTH - 16, roadY + roadH);
    ctx.stroke();

    // Dashed white road centerline
    ctx.save();
    ctx.strokeStyle = "rgba(248, 250, 252, 0.65)";
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 12]);
    ctx.beginPath();
    ctx.moveTo(24, roadY + roadH / 2);
    ctx.lineTo(WIDTH - 24, roadY + roadH / 2);
    ctx.stroke();
    ctx.restore();

    // Service road zebra crosswalk near center
    ctx.fillStyle = "rgba(248, 250, 252, 0.55)";
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(535, roadY + 4 + i * 8, 22, 4);
    }

    // Road label
    ctx.fillStyle = "rgba(248, 250, 252, 0.45)";
    ctx.font = "bold 10px ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("SERVICE ROAD", 32, roadY + roadH / 2);

    // Painted GSE (Ground Service Equipment) parking bays along bottom grass edge
    const bays = [
      { x: 140, w: 60, label: "GSE 1" },
      { x: 210, w: 60, label: "GSE 2" },
      { x: 830, w: 60, label: "GSE 3" },
      { x: 900, w: 60, label: "GSE 4" }
    ];
    bays.forEach((bay) => {
      ctx.fillStyle = "rgba(245, 158, 11, 0.08)";
      ctx.fillRect(bay.x, 568, bay.w, 34);
      ctx.strokeStyle = "rgba(245, 158, 11, 0.6)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bay.x, 568, bay.w, 34);

      ctx.fillStyle = "rgba(253, 230, 138, 0.7)";
      ctx.font = "bold 9px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(bay.label, bay.x + bay.w / 2, 585);
    });

    // Painted aircraft gate stands (background markings)
    const gates = [
      { x: 120, y: 185, label: "GATE A1" },
      { x: 120, y: 395, label: "GATE A2" },
      { x: 940, y: 245, label: "GATE B1" }
    ];
    gates.forEach((g) => {
      ctx.save();
      ctx.strokeStyle = "rgba(245, 158, 11, 0.32)";
      ctx.lineWidth = 2;
      ctx.strokeRect(g.x - 36, g.y - 26, 72, 52);

      // Lead-in stop bar
      ctx.strokeStyle = "rgba(239, 68, 68, 0.45)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(g.x - 16, g.y - 12);
      ctx.lineTo(g.x - 16, g.y + 12);
      ctx.stroke();

      ctx.fillStyle = "rgba(253, 230, 138, 0.55)";
      ctx.font = "bold 10px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(g.label, g.x, g.y + 34);
      ctx.restore();
    });
  }

  function drawTarget(target) {
    const pulse = 0.55 + Math.sin(beaconTimer * 4) * 0.2;
    ctx.save();
    ctx.translate(target.x, target.y);

    ctx.fillStyle = `rgba(245, 158, 11, ${0.14 + pulse * 0.08})`;
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.7 + pulse * 0.3})`;
    ctx.lineWidth = 3;
    ctx.fillRect(-target.width / 2, -target.height / 2, target.width, target.height);
    ctx.strokeRect(-target.width / 2, -target.height / 2, target.width, target.height);

    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 13px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(target.label, 0, target.height / 2 - 14);
    ctx.restore();
  }

  function drawObstacles(obstacles) {
    obstacles.forEach((obs) => {
      ctx.save();
      if (obs.type === "terminal") {
        ctx.fillStyle = "#475569";
        ctx.strokeStyle = "#94a3b8";
        ctx.lineWidth = 2;
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

        ctx.fillStyle = "#e2e8f0";
        ctx.font = "bold 13px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(obs.label || "BUILDING", obs.x + obs.w / 2, obs.y + obs.h / 2);
      } else if (obs.type === "truck") {
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        ctx.fillStyle = "#fef2f2";
        ctx.fillRect(obs.x + obs.w - 18, obs.y + 4, 14, obs.h - 8);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 10px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(obs.label || "TRUCK", obs.x + (obs.w - 18) / 2, obs.y + obs.h / 2);
      } else if (obs.type === "cart") {
        ctx.fillStyle = "#0284c7";
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
        ctx.strokeStyle = "#bae6fd";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);
        ctx.fillStyle = "#f0f9ff";
        ctx.font = "bold 10px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(obs.label || "CART", obs.x + obs.w / 2, obs.y + obs.h / 2);
      } else if (obs.type === "cone") {
        const cx = obs.x + obs.w / 2;
        const cy = obs.y + obs.h / 2;
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.arc(cx, cy, obs.w / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(cx, cy, obs.w / 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawTowBar() {
    ctx.save();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(tug.x, tug.y);
    ctx.lineTo(aircraft.x, aircraft.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawAircraft() {
    ctx.save();
    ctx.translate(aircraft.x, aircraft.y);
    ctx.rotate(aircraft.angle);

    // Shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
    ctx.beginPath();
    ctx.ellipse(2, 4, 34, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wings
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-10, -46);
    ctx.lineTo(-20, -44);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-20, 44);
    ctx.lineTo(-10, 46);
    ctx.closePath();
    ctx.fill();

    // Tail stabilizers
    ctx.fillStyle = "#94a3b8";
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.lineTo(-34, -18);
    ctx.lineTo(-38, -16);
    ctx.lineTo(-32, 0);
    ctx.lineTo(-38, 16);
    ctx.lineTo(-34, 18);
    ctx.closePath();
    ctx.fill();

    // Fuselage
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.ellipse(0, 0, 36, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cockpit window
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(24, 0, 4.5, -Math.PI / 2, Math.PI / 2);
    ctx.fill();

    // Accent stripe
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(-28, -2, 44, 4);

    ctx.restore();
  }

  function drawTug() {
    ctx.save();
    ctx.translate(tug.x, tug.y);
    ctx.rotate(tug.angle);

    // Shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    ctx.fillRect(-tug.width / 2 + 2, -tug.height / 2 + 3, tug.width, tug.height);

    // Body
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(-tug.width / 2, -tug.height / 2, tug.width, tug.height);
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 2;
    ctx.strokeRect(-tug.width / 2, -tug.height / 2, tug.width, tug.height);

    // Cab windshield
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(4, -tug.height / 2 + 4, 12, tug.height - 8);

    // Flashing roof beacon
    const beaconOn = Math.floor(beaconTimer * 6) % 2 === 0;
    ctx.fillStyle = beaconOn ? "#fef08a" : "#ea580c";
    ctx.beginPath();
    ctx.arc(-4, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    // Headlights
    ctx.fillStyle = "#fef9c3";
    ctx.fillRect(tug.width / 2 - 2, -tug.height / 2 + 4, 3, 5);
    ctx.fillRect(tug.width / 2 - 2, tug.height / 2 - 9, 3, 5);

    ctx.restore();
  }

  function render() {
    const level = LEVELS[currentLevelIndex];
    drawTarmac(level);
    drawTarget(level.target);
    drawObstacles(level.obstacles);
    drawTowBar();
    drawAircraft();
    drawTug();
  }

  function loop(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;

    update(dt);
    render();

    requestAnimationFrame(loop);
  }

  // Event listeners
  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);

    if (e.code === "KeyP") togglePause();
    if (e.code === "KeyR" && (gameState === "playing" || gameState === "paused" || gameState === "gameover")) {
      startLevel(currentLevelIndex);
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  document.getElementById("btn-restart").addEventListener("click", () => startLevel(currentLevelIndex));
  document.getElementById("btn-pause").addEventListener("click", togglePause);
  document.getElementById("btn-menu").addEventListener("click", () => setState("menu"));

  document.getElementById("btn-resume").addEventListener("click", () => setState("playing"));
  document.getElementById("btn-pause-restart").addEventListener("click", () => startLevel(currentLevelIndex));
  document.getElementById("btn-pause-menu").addEventListener("click", () => setState("menu"));

  btnNextLevel.addEventListener("click", () => startLevel(currentLevelIndex + 1));
  document.getElementById("btn-complete-retry").addEventListener("click", () => startLevel(currentLevelIndex));
  document.getElementById("btn-complete-menu").addEventListener("click", () => setState("menu"));

  document.getElementById("btn-retry").addEventListener("click", () => startLevel(currentLevelIndex));
  document.getElementById("btn-gameover-menu").addEventListener("click", () => setState("menu"));

  // Boot
  buildLevelGrid();
  loadLevel(0);
  setState("menu");
  requestAnimationFrame(loop);
})();
