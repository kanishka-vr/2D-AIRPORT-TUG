(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;

  // HUD & Overlay Elements
  const hudLevel = document.getElementById("hud-level");
  const hudScore = document.getElementById("hud-score");
  const hudTime = document.getElementById("hud-time");
  const hudHealth = document.getElementById("hud-health");
  const hudStatus = document.getElementById("hud-status");
  const levelObjective = document.getElementById("level-objective");

  const overlays = {
    menu: document.getElementById("overlay-menu"),
    instructions: document.getElementById("overlay-instructions"),
    paused: document.getElementById("overlay-pause"),
    complete: document.getElementById("overlay-complete"),
    gameover: document.getElementById("overlay-gameover")
  };

  const levelGrid = document.getElementById("level-grid");
  const completeTitle = document.getElementById("complete-title");
  const completeSummary = document.getElementById("complete-summary");
  const gameoverTitle = document.getElementById("gameover-title");
  const gameoverSummary = document.getElementById("gameover-summary");
  const btnNextLevel = document.getElementById("btn-next-level");

  // Input state
  const keys = new Set();

  // Game state
  let gameState = "menu"; // menu | playing | paused | complete | gameover
  let currentLevelIndex = 0;
  let elapsedTime = 0;
  let remainingTime = 60;
  let health = 100;
  let score = 0;
  let trafficPenaltyTimer = 0;
  let lastTimestamp = 0;
  let beaconTimer = 0;
  let hitCooldown = 0;
  let warningText = "";
  let warningKind = "traffic"; // "traffic" | "collision"
  let warningTimer = 0;

  // Visual juice: particles, tire tracks & screen shake
  let particles = [];
  let tireTracks = [];
  let screenShake = 0;
  let trackTimer = 0;

  function spawnBurst(x, y, color = "#22c55e", count = 18) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 55 + Math.random() * 115;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.55 + Math.random() * 0.45,
        maxLife: 1,
        size: 3 + Math.random() * 3.5,
        color
      });
    }
  }

  function updateEffects(dt) {
    if (screenShake > 0) screenShake = Math.max(0, screenShake - 18 * dt);

    // Exhaust & tire tracks when moving
    trackTimer += dt;
    if (gameState === "playing" && Math.abs(tug.speed) > 18 && trackTimer > 0.06) {
      trackTimer = 0;
      const cos = Math.cos(tug.angle);
      const sin = Math.sin(tug.angle);
      tireTracks.push(
        { x: tug.x - cos * 16 - sin * 9, y: tug.y - sin * 16 + cos * 9, alpha: 0.28 },
        { x: tug.x - cos * 16 + sin * 9, y: tug.y - sin * 16 - cos * 9, alpha: 0.28 }
      );
      if (tireTracks.length > 90) tireTracks.splice(0, 2);

      // Subtle exhaust puff
      particles.push({
        x: tug.x - cos * 24,
        y: tug.y - sin * 24,
        vx: -cos * 16 + (Math.random() - 0.5) * 14,
        vy: -sin * 16 + (Math.random() - 0.5) * 14,
        life: 0.45,
        maxLife: 0.45,
        size: 3 + Math.random() * 2.5,
        color: "rgba(226, 232, 240, 0.5)"
      });
    }

    for (let i = tireTracks.length - 1; i >= 0; i--) {
      tireTracks[i].alpha -= dt * 0.14;
      if (tireTracks[i].alpha <= 0) tireTracks.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function drawEffects() {
    // Tire tracks
    tireTracks.forEach((t) => {
      ctx.fillStyle = `rgba(15, 23, 42, ${Math.max(0, t.alpha)})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Particles
    particles.forEach((p) => {
      const a = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.6 + a * 0.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function showWarning(text, kind = "collision", duration = 1.6) {
    warningText = text;
    warningKind = kind;
    warningTimer = duration;
  }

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

  const hitchDistance = 72;
  let aircraftList = [];
  let connectedAircraft = null;
  let nearbyAircraft = null;

  // Ambient airport traffic moving along designated service paths
  let trafficVehicles = [];

  function initTraffic(level) {
    if (level && level.traffic) {
      trafficVehicles = level.traffic.map((v) => ({ ...v }));
      return;
    }
    trafficVehicles = [
      {
        id: "tf-1",
        x: 120,
        y: 534,
        dir: 1,
        speed: 68,
        currentSpeed: 68,
        minX: 40,
        maxX: WIDTH - 40,
        w: 44,
        h: 18,
        color: "#ef4444",
        label: "FUEL",
        yielding: false
      },
      {
        id: "tf-2",
        x: WIDTH - 140,
        y: 550,
        dir: -1,
        speed: 58,
        currentSpeed: 58,
        minX: 40,
        maxX: WIDTH - 40,
        w: 38,
        h: 16,
        color: "#0284c7",
        label: "BAG",
        yielding: false
      },
      {
        id: "tf-3",
        x: 520,
        y: 108,
        dir: 1,
        speed: 64,
        currentSpeed: 64,
        minX: 160,
        maxX: WIDTH - 160,
        w: 36,
        h: 16,
        color: "#10b981",
        label: "VAN",
        yielding: false
      }
    ];
  }

  function updateTraffic(dt) {
    trafficVehicles.forEach((v) => {
      // Check if player tug or towed aircraft is ahead on this vehicle's path
      let blocked = false;
      const checkPoints = [{ x: tug.x, y: tug.y, pad: 44 }];
      if (connectedAircraft) {
        checkPoints.push({ x: connectedAircraft.x, y: connectedAircraft.y, pad: 52 });
      }
      for (const pt of checkPoints) {
        const dx = (pt.x - v.x) * v.dir;
        const dy = Math.abs(pt.y - v.y);
        if (dx > 0 && dx < pt.pad + 42 && dy < 32) {
          blocked = true;
          break;
        }
      }

      v.yielding = blocked;
      const targetSpeed = blocked ? 0 : v.speed;
      v.currentSpeed += (targetSpeed - v.currentSpeed) * Math.min(1, 6 * dt);
      v.x += v.dir * v.currentSpeed * dt;

      // Wrap smoothly along designated path
      if (v.dir === 1 && v.x > v.maxX) v.x = v.minX;
      if (v.dir === -1 && v.x < v.minX) v.x = v.maxX;
    });
  }

  function drawTraffic() {
    trafficVehicles.forEach((v) => {
      ctx.save();
      ctx.translate(v.x, v.y);
      if (v.dir === -1) ctx.rotate(Math.PI);

      // Shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
      ctx.fillRect(-v.w / 2 + 1, -v.h / 2 + 2, v.w, v.h);

      // Body
      ctx.fillStyle = v.color;
      ctx.fillRect(-v.w / 2, -v.h / 2, v.w, v.h);

      // Windshield
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(v.w / 2 - 11, -v.h / 2 + 2, 7, v.h - 4);

      // Brake lights when yielding to player
      if (v.yielding) {
        ctx.fillStyle = "#ff4d4d";
        ctx.fillRect(-v.w / 2 - 1, -v.h / 2 + 2, 3, 4);
        ctx.fillRect(-v.w / 2 - 1, v.h / 2 - 6, 3, 4);
      }

      // Flashing amber roof light
      const on = Math.floor(beaconTimer * 6) % 2 === 0;
      ctx.fillStyle = on ? "#fef08a" : "#f59e0b";
      ctx.beginPath();
      ctx.arc(-2, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });
  }

  // Lightweight Web Audio sound effects & ambient music (no external files)
  let audioCtx = null;
  let soundEnabled = true;
  let musicTimer = null;
  let musicStep = 0;
  let engineOsc = null;
  let engineGain = null;
  let lastWarningBeep = 0;

  const btnSound = document.getElementById("btn-sound");

  function ensureAudio() {
    if (!soundEnabled) return null;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function startEngineHum() {
    const ac = ensureAudio();
    if (!ac || engineOsc) return;
    engineOsc = ac.createOscillator();
    engineGain = ac.createGain();
    engineOsc.type = "triangle";
    engineOsc.frequency.setValueAtTime(55, ac.currentTime);
    engineGain.gain.setValueAtTime(0, ac.currentTime);
    engineOsc.connect(engineGain);
    engineGain.connect(ac.destination);
    engineOsc.start();
  }

  function updateEngineHum() {
    if (!engineOsc || !engineGain || !audioCtx) return;
    const active = soundEnabled && gameState === "playing";
    const speedRatio = Math.min(1, Math.abs(tug.speed) / tug.maxSpeed);
    const targetFreq = 52 + speedRatio * 58;
    const targetVol = active ? 0.015 + speedRatio * 0.032 : 0;
    engineOsc.frequency.setTargetAtTime(targetFreq, audioCtx.currentTime, 0.06);
    engineGain.gain.setTargetAtTime(targetVol, audioCtx.currentTime, 0.08);
  }

  function startMusic() {
    if (musicTimer || !soundEnabled) return;
    const notes = [196, 220, 246.94, 293.66, 246.94, 220, 174.61, 196];
    musicTimer = setInterval(() => {
      if (!soundEnabled || gameState !== "playing") return;
      const freq = notes[musicStep % notes.length];
      musicStep += 1;
      playTone(freq, 0.42, "sine", 0.025);
    }, 520);
  }

  function stopMusic() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    if (btnSound) btnSound.textContent = soundEnabled ? "Sound: ON" : "Sound: OFF";
    if (soundEnabled) {
      ensureAudio();
      startEngineHum();
      if (gameState === "playing") startMusic();
    } else {
      stopMusic();
      updateEngineHum();
    }
  }

  function playTone(freq, duration = 0.12, type = "sine", volume = 0.08) {
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      gain.gain.setValueAtTime(volume, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + duration);
    } catch (_) {
      // Audio optional
    }
  }

  function playSfx(kind) {
    if (!soundEnabled) return;
    if (kind === "connect") {
      playTone(320, 0.07, "triangle", 0.09);
      setTimeout(() => playTone(480, 0.1, "triangle", 0.09), 65);
    } else if (kind === "disconnect") {
      playTone(360, 0.07, "triangle", 0.07);
    } else if (kind === "hit") {
      playTone(110, 0.16, "sawtooth", 0.08);
    } else if (kind === "warn") {
      const now = performance.now();
      if (now - lastWarningBeep < 1400) return;
      lastWarningBeep = now;
      playTone(620, 0.08, "square", 0.03);
      setTimeout(() => playTone(620, 0.08, "square", 0.03), 120);
    } else if (kind === "deliver") {
      playTone(523, 0.1, "sine", 0.09);
      setTimeout(() => playTone(659, 0.14, "sine", 0.09), 90);
    } else if (kind === "clear") {
      playTone(523, 0.12, "sine", 0.1);
      setTimeout(() => playTone(659, 0.12, "sine", 0.1), 110);
      setTimeout(() => playTone(784, 0.24, "sine", 0.1), 220);
    }
  }

  // Persistent level progress (completed levels, best scores, unlocks)
  const PROGRESS_KEY = "airport_tug_progress_v1";
  let progress = { unlockedLevel: 1, completed: {}, bestScores: {} };

  function loadProgress() {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        progress = {
          unlockedLevel: Math.max(1, Number(parsed.unlockedLevel) || 1),
          completed: parsed.completed || {},
          bestScores: parsed.bestScores || {}
        };
      }
    } catch (_) {
      // localStorage unavailable
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch (_) {
      // localStorage unavailable
    }
  }

  function recordLevelCompletion(levelId, finalScore) {
    progress.completed[levelId] = true;
    const prevBest = Number(progress.bestScores[levelId]) || 0;
    if (finalScore > prevBest) {
      progress.bestScores[levelId] = Math.round(finalScore);
    }
    if (levelId + 1 <= LEVELS.length && levelId + 1 > progress.unlockedLevel) {
      progress.unlockedLevel = levelId + 1;
    }
    saveProgress();
  }

  // Build level selection cards
  function buildLevelGrid() {
    levelGrid.innerHTML = "";
    LEVELS.forEach((level, idx) => {
      const isLocked = level.id > progress.unlockedLevel;
      const isDone = Boolean(progress.completed[level.id]);
      const best = progress.bestScores[level.id];

      const card = document.createElement("button");
      card.type = "button";
      card.className = isLocked ? "level-card locked" : "level-card";
      card.disabled = isLocked;
      card.innerHTML = `
        <div class="level-card-top">
          <span class="level-num">LEVEL ${level.id}</span>
          <span class="level-diff">${level.difficulty}</span>
        </div>
        <div class="level-name">${level.name}</div>
        <div class="level-desc">${level.description}</div>
        <div class="level-meta ${isLocked ? "locked-text" : ""}">
          <span>${isLocked ? "🔒 LOCKED" : isDone ? "✓ CLEARED" : "PLAYABLE"}</span>
          <span>${best !== undefined ? `BEST: ${best}` : ""}</span>
        </div>
      `;
      if (!isLocked) {
        card.addEventListener("click", () => startLevel(idx));
      }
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

    if (newState === "playing") {
      startEngineHum();
      startMusic();
    } else {
      stopMusic();
      updateEngineHum();
    }

    if (newState === "menu") {
      buildLevelGrid();
      showOverlay("menu");
    }
    else if (newState === "paused") showOverlay("paused");
    else if (newState === "complete") showOverlay("complete");
    else if (newState === "gameover") {
      if (gameoverTitle) {
        gameoverTitle.textContent = remainingTime <= 0 ? "Time's Up!" : "Too Much Damage";
      }
      if (gameoverSummary) {
        gameoverSummary.textContent = `Final Score: ${Math.round(score)} • Time Left: ${formatTime(remainingTime)} • Hull: ${Math.max(0, Math.round(health))}%`;
      }
      showOverlay("gameover");
    } else showOverlay(null);
  }

  function loadLevel(index) {
    currentLevelIndex = Math.max(0, Math.min(index, LEVELS.length - 1));
    const level = LEVELS[currentLevelIndex];

    tug.x = level.tugStart.x;
    tug.y = level.tugStart.y;
    tug.angle = level.tugStart.angle;
    tug.speed = 0;
    tug.steer = 0;

    // Spawn aircraft at different airport locations ready to connect
    if (level.aircraft && level.aircraft.length > 0) {
      aircraftList = level.aircraft.map((a) => ({ ...a, connected: false, delivered: false }));
    } else {
      aircraftList = [
        {
          id: "ac-1",
          callsign: `FL-${level.id}01`,
          x: Math.max(120, Math.min(WIDTH - 160, level.tugStart.x - Math.cos(level.tugStart.angle) * hitchDistance)),
          y: Math.max(140, Math.min(500, level.tugStart.y - Math.sin(level.tugStart.angle) * hitchDistance)),
          angle: level.tugStart.angle,
          color: "#0284c7",
          assignedGate: { ...level.target },
          connected: false,
          delivered: false
        },
        {
          id: "ac-2",
          callsign: `FL-${level.id}02`,
          x: level.id % 2 === 1 ? 260 : 720,
          y: level.id % 2 === 1 ? 430 : 230,
          angle: 0,
          color: "#16a34a",
          assignedGate: {
            x: level.id % 2 === 1 ? 910 : 180,
            y: level.id % 2 === 1 ? 185 : 370,
            width: 140,
            height: 96,
            label: level.id % 2 === 1 ? "GATE B1" : "GATE A2"
          },
          connected: false,
          delivered: false
        }
      ];
    }

    connectedAircraft = null;
    nearbyAircraft = null;
    initTraffic(level);

    elapsedTime = 0;
    remainingTime = level.timeLimit || 90;
    health = 100;
    score = 0;
    trafficPenaltyTimer = 0;
    hitCooldown = 0;

    hudLevel.textContent = `${level.id} / ${LEVELS.length}`;
    hudScore.textContent = "0";
    hudHealth.textContent = "100%";
    hudTime.textContent = formatTime(remainingTime);
    hudTime.style.color = "";
    updateObjectiveText();
  }

  function updateObjectiveText() {
    const level = LEVELS[currentLevelIndex];
    const done = aircraftList.filter((a) => a.delivered).length;
    const total = aircraftList.length;
    if (connectedAircraft) {
      levelObjective.textContent = `Towing ${connectedAircraft.callsign} -> ${connectedAircraft.assignedGate.label} (${done}/${total} delivered)`;
    } else {
      levelObjective.textContent = `${level.objective}  [${done}/${total} delivered — Drive near an aircraft and press E]`;
    }
  }

  function toggleConnect() {
    if (gameState !== "playing") return;
    if (connectedAircraft) {
      connectedAircraft.connected = false;
      connectedAircraft = null;
      playSfx("disconnect");
      updateObjectiveText();
      return;
    }
    if (nearbyAircraft && !nearbyAircraft.delivered) {
      connectedAircraft = nearbyAircraft;
      connectedAircraft.connected = true;
      playSfx("connect");
      updateObjectiveText();
    }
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
    remainingTime = Math.max(0, remainingTime - dt);
    if (remainingTime <= 0) {
      hudTime.textContent = "00:00";
      showWarning("TIME'S UP! SHIFT FAILED", "collision", 2.0);
      setState("gameover");
      return;
    }
    if (hitCooldown > 0) hitCooldown -= dt;
    if (warningTimer > 0) warningTimer -= dt;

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

    // Connected aircraft follows behind tug hitch
    if (connectedAircraft) {
      const dx = tug.x - connectedAircraft.x;
      const dy = tug.y - connectedAircraft.y;
      connectedAircraft.angle = Math.atan2(dy, dx);
      connectedAircraft.x = tug.x - Math.cos(connectedAircraft.angle) * hitchDistance;
      connectedAircraft.y = tug.y - Math.sin(connectedAircraft.angle) * hitchDistance;
      nearbyAircraft = null;
    } else {
      // Find closest waiting aircraft ready to connect
      nearbyAircraft = null;
      let bestDist = 78;
      for (const ac of aircraftList) {
        if (ac.delivered) continue;
        const noseX = ac.x + Math.cos(ac.angle) * 28;
        const noseY = ac.y + Math.sin(ac.angle) * 28;
        const d = Math.hypot(tug.x - noseX, tug.y - noseY);
        if (d < bestDist) {
          bestDist = d;
          nearbyAircraft = ac;
        }
      }
    }

    checkCollisions();
    checkGoal();
    updateTraffic(dt);
    updateEngineHum();
    updateEffects(dt);

    hudTime.textContent = formatTime(remainingTime);
    hudTime.style.color = remainingTime <= 15 ? "#ef4444" : "";
    hudHealth.textContent = `${Math.max(0, Math.round(health))}%`;
    hudScore.textContent = `${Math.max(0, Math.round(score))}`;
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
      const hitPlane = connectedAircraft
        ? circleIntersectsRect(connectedAircraft.x, connectedAircraft.y, 20, obs)
        : false;

      if (hitTug || hitPlane) {
        if (hitCooldown <= 0) {
          const isCone = obs.type === "cone";
          health -= isCone ? 10 : 22;
          score = Math.max(0, score - (isCone ? 50 : 100));
          hitCooldown = 0.55;
          playSfx("hit");
          screenShake = 7;
          spawnBurst(tug.x, tug.y, "#f97316", 12);
          showWarning(isCone ? "COLLISION! HIT CONE (-50 pts)" : "COLLISION! OBSTACLE IMPACT (-100 pts)", "collision", 1.8);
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

    // Collisions with moving airport service vehicles
    for (const v of trafficVehicles) {
      const rect = { x: v.x - v.w / 2, y: v.y - v.h / 2, w: v.w, h: v.h };
      const hitTug = circleIntersectsRect(tug.x, tug.y, 16, rect);
      const hitPlane = connectedAircraft
        ? circleIntersectsRect(connectedAircraft.x, connectedAircraft.y, 18, rect)
        : false;
      if (hitTug || hitPlane) {
        if (hitCooldown <= 0) {
          health -= 15;
          score = Math.max(0, score - 50);
          hitCooldown = 0.65;
          playSfx("hit");
          showWarning(`COLLISION WITH ${v.label} VEHICLE (-50 pts)`, "collision", 1.8);
        }
        tug.speed *= -0.4;
        if (health <= 0) {
          health = 0;
          hudHealth.textContent = "0%";
          setState("gameover");
        }
        return;
      }
    }

    // Traffic blocked warning & score deduction
    const anyYielding = trafficVehicles.some((v) => v.yielding);
    if (anyYielding) {
      if (warningTimer <= 0.1) {
        showWarning("TRAFFIC BLOCKED — CLEAR SERVICE LANE (-10 pts)", "traffic", 0.5);
      }
      playSfx("warn");
      trafficPenaltyTimer += 1 / 60;
      if (trafficPenaltyTimer >= 0.8) {
        score = Math.max(0, score - 10);
        trafficPenaltyTimer = 0;
      }
    } else {
      trafficPenaltyTimer = 0;
    }

    // Check bump with other parked aircraft
    for (const ac of aircraftList) {
      if (connectedAircraft && ac.id === connectedAircraft.id) continue;
      if (connectedAircraft) {
        const dist = Math.hypot(connectedAircraft.x - ac.x, connectedAircraft.y - ac.y);
        if (dist < 42) {
          if (hitCooldown <= 0) {
            health -= 12;
            score = Math.max(0, score - 60);
            hitCooldown = 0.6;
            playSfx("hit");
            showWarning(`AIRCRAFT PROXIMITY COLLISION (${ac.callsign}) (-60 pts)`, "collision", 1.8);
          }
          tug.speed *= -0.35;
          if (health <= 0) {
            health = 0;
            hudHealth.textContent = "0%";
            setState("gameover");
          }
          return;
        }
      }
    }
  }

  function checkGoal() {
    if (!connectedAircraft) return;
    const target = connectedAircraft.assignedGate;
    const halfW = target.width / 2;
    const halfH = target.height / 2;

    const inside =
      connectedAircraft.x > target.x - halfW &&
      connectedAircraft.x < target.x + halfW &&
      connectedAircraft.y > target.y - halfH &&
      connectedAircraft.y < target.y + halfH;

    if (inside && Math.abs(tug.speed) < 60) {
      connectedAircraft.delivered = true;
      connectedAircraft.connected = false;
      spawnBurst(connectedAircraft.x, connectedAircraft.y, "#22c55e", 22);
      connectedAircraft = null;
      score += 250 + (health === 100 ? 100 : 0);
      hudScore.textContent = `${Math.round(score)}`;
      playSfx("deliver");
      updateObjectiveText();

      const allDelivered = aircraftList.every((a) => a.delivered);
      if (allDelivered) {
        playSfx("clear");
        const timeBonus = Math.floor(remainingTime) * 2;
        score += timeBonus;
        hudScore.textContent = `${Math.round(score)}`;
        recordLevelCompletion(LEVELS[currentLevelIndex].id, score);
        const stars = health >= 90 && remainingTime >= 20 ? "★★★" : health >= 60 ? "★★☆" : "★☆☆";
        const isLast = currentLevelIndex === LEVELS.length - 1;
        completeTitle.textContent = isLast ? `All Shifts Cleared! ${stars}` : `Level ${LEVELS[currentLevelIndex].id} Cleared! ${stars}`;
        completeSummary.textContent = `Score: ${Math.round(score)} (+${timeBonus} time bonus) • Left: ${formatTime(remainingTime)} • Hull: ${Math.round(health)}%`;
        btnNextLevel.style.display = isLast ? "none" : "inline-block";
        setState("complete");
      }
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

    // Realistic runway aiming points (touchdown zone bars)
    ctx.fillStyle = "rgba(248, 250, 252, 0.8)";
    ctx.fillRect(190, rwY + 12, 54, 10);
    ctx.fillRect(190, rwY + rwH - 22, 54, 10);
    ctx.fillRect(WIDTH - 244, rwY + 12, 54, 10);
    ctx.fillRect(WIDTH - 244, rwY + rwH - 22, 54, 10);

    // Painted taxiway designation boxes on apron
    const taxiSigns = [
      { x: 240, y: 128, label: "TWY A" },
      { x: 550, y: 128, label: "TWY B" },
      { x: 860, y: 128, label: "TWY C" }
    ];
    taxiSigns.forEach((s) => {
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 1.5;
      ctx.fillRect(s.x - 26, s.y - 9, 52, 18);
      ctx.strokeRect(s.x - 26, s.y - 9, 52, 18);
      ctx.fillStyle = "#fde68a";
      ctx.font = "bold 9px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(s.label, s.x, s.y);
      ctx.restore();
    });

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

    // Painted aircraft gate stands (background markings with visible gate numbers & parking zones)
    const gates = [
      { x: 118, y: 185, code: "A1", label: "GATE A1" },
      { x: 118, y: 310, code: "A2", label: "GATE A2" },
      { x: 118, y: 435, code: "A3", label: "GATE A3" },
      { x: 965, y: 185, code: "B1", label: "GATE B1" },
      { x: 965, y: 310, code: "B2", label: "GATE B2" },
      { x: 965, y: 435, code: "B3", label: "GATE B3" }
    ];
    gates.forEach((g) => {
      ctx.save();
      // Shaded parking zone
      ctx.fillStyle = "rgba(245, 158, 11, 0.06)";
      ctx.fillRect(g.x - 52, g.y - 36, 104, 72);

      // Outer parking zone box
      ctx.strokeStyle = "rgba(245, 158, 11, 0.42)";
      ctx.lineWidth = 2;
      ctx.strokeRect(g.x - 52, g.y - 36, 104, 72);

      // Dashed inner aircraft alignment guide
      ctx.save();
      ctx.strokeStyle = "rgba(253, 230, 138, 0.25)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(g.x - 42, g.y);
      ctx.lineTo(g.x + 42, g.y);
      ctx.stroke();
      ctx.restore();

      // Lead-in stop bar
      ctx.strokeStyle = "rgba(239, 68, 68, 0.65)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(g.x, g.y - 16);
      ctx.lineTo(g.x, g.y + 16);
      ctx.stroke();

      // Gate number badge
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.fillRect(g.x - 20, g.y - 31, 40, 16);
      ctx.fillStyle = "#fde68a";
      ctx.font = "bold 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(g.code, g.x, g.y - 23);

      // Full gate label below zone
      ctx.fillStyle = "rgba(253, 230, 138, 0.6)";
      ctx.font = "bold 9px ui-monospace, monospace";
      ctx.fillText(g.label, g.x, g.y + 27);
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
    if (!connectedAircraft) return;
    ctx.save();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(tug.x, tug.y);
    ctx.lineTo(connectedAircraft.x, connectedAircraft.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawAircraftUnit(ac) {
    ctx.save();
    ctx.translate(ac.x, ac.y);
    ctx.rotate(ac.angle);

    // Shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
    ctx.beginPath();
    ctx.ellipse(2, 4, 34, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wings
    ctx.fillStyle = ac.delivered ? "#bbf7d0" : "#cbd5e1";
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
    ctx.fillStyle = ac.delivered ? "#86efac" : "#94a3b8";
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
    ctx.fillStyle = ac.delivered ? "#22c55e" : (ac.color || "#0284c7");
    ctx.fillRect(-28, -2, 44, 4);

    // Waiting hitch beacon on nose
    if (!ac.connected && !ac.delivered) {
      const pulse = 0.5 + Math.sin(beaconTimer * 6) * 0.4;
      ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(34, 0, 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // Callsign / status tag
    ctx.save();
    ctx.font = "bold 10px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = ac.delivered ? "#86efac" : "#fde68a";
    const tag = ac.delivered ? `${ac.callsign} ✓` : `${ac.callsign} → ${ac.assignedGate.label}`;
    ctx.fillText(tag, ac.x, ac.y - 34);
    ctx.restore();
  }

  function drawConnectPrompt() {
    if (!nearbyAircraft || connectedAircraft || gameState !== "playing") return;
    const x = nearbyAircraft.x;
    const y = nearbyAircraft.y + 38;
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 1.5;
    ctx.fillRect(x - 68, y - 12, 136, 22);
    ctx.strokeRect(x - 68, y - 12, 136, 22);
    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 11px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PRESS E TO CONNECT", x, y - 1);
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

    // Night/Dusk headlight beam cones
    const level = LEVELS[currentLevelIndex];
    if (level.theme === "night" || level.theme === "dusk") {
      const grad = ctx.createLinearGradient(tug.width / 2, 0, tug.width / 2 + 125, 0);
      grad.addColorStop(0, "rgba(254, 249, 195, 0.34)");
      grad.addColorStop(1, "rgba(254, 249, 195, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(tug.width / 2, -8);
      ctx.lineTo(tug.width / 2 + 125, -42);
      ctx.lineTo(tug.width / 2 + 125, 42);
      ctx.lineTo(tug.width / 2, 8);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  function drawWarningBanner() {
    if (gameState !== "playing" || warningTimer <= 0 || !warningText) return;
    const isCollision = warningKind === "collision";
    ctx.save();
    ctx.fillStyle = isCollision ? "rgba(185, 28, 28, 0.92)" : "rgba(180, 83, 9, 0.92)";
    ctx.strokeStyle = isCollision ? "#fca5a5" : "#fde68a";
    ctx.lineWidth = 2;
    const bw = 420;
    const bh = 32;
    const bx = (WIDTH - bw) / 2;
    const by = 104;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeRect(bx, by, bw, bh);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`⚠ ${warningText}`, WIDTH / 2, by + bh / 2);
    ctx.restore();
  }

  function drawMinimap(level) {
    if (gameState !== "playing") return;
    const mw = 148;
    const mh = 84;
    const mx = WIDTH - mw - 16;
    const my = HEIGHT - mh - 16;
    const sx = mw / WIDTH;
    const sy = mh / HEIGHT;

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
    ctx.strokeStyle = "rgba(245, 158, 11, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeRect(mx, my, mw, mh);

    // Obstacles
    ctx.fillStyle = "#64748b";
    level.obstacles.forEach((o) => {
      ctx.fillRect(mx + o.x * sx, my + o.y * sy, Math.max(2, o.w * sx), Math.max(2, o.h * sy));
    });

    // Target gates
    aircraftList.forEach((ac) => {
      if (ac.delivered) return;
      const g = ac.assignedGate;
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 1;
      ctx.strokeRect(
        mx + (g.x - g.width / 2) * sx,
        my + (g.y - g.height / 2) * sy,
        g.width * sx,
        g.height * sy
      );
    });

    // Aircraft dots
    aircraftList.forEach((ac) => {
      ctx.fillStyle = ac.delivered ? "#22c55e" : "#38bdf8";
      ctx.beginPath();
      ctx.arc(mx + ac.x * sx, my + ac.y * sy, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Tug dot
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(mx + tug.x * sx, my + tug.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function render() {
    const level = LEVELS[currentLevelIndex];
    ctx.save();
    if (screenShake > 0.2) {
      ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
    }
    drawTarmac(level);
    drawEffects();

    // Draw assigned gates for undelivered aircraft
    if (connectedAircraft) {
      drawTarget(connectedAircraft.assignedGate);
      // Dashed destination guide line from towed aircraft to assigned gate
      ctx.save();
      ctx.strokeStyle = "rgba(251, 191, 36, 0.5)";
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(connectedAircraft.x, connectedAircraft.y);
      ctx.lineTo(connectedAircraft.assignedGate.x, connectedAircraft.assignedGate.y);
      ctx.stroke();
      ctx.restore();
    } else {
      aircraftList.forEach((ac) => {
        if (!ac.delivered) drawTarget(ac.assignedGate);
      });
    }

    drawObstacles(level.obstacles);
    drawTraffic();
    drawTowBar();
    aircraftList.forEach(drawAircraftUnit);
    drawTug();
    drawConnectPrompt();
    drawWarningBanner();
    drawMinimap(level);
    ctx.restore();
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
    if (e.code === "KeyE") toggleConnect();
    if (e.code === "KeyM") toggleSound();
    if (e.code === "KeyR" && (gameState === "playing" || gameState === "paused" || gameState === "gameover")) {
      startLevel(currentLevelIndex);
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  if (btnSound) btnSound.addEventListener("click", toggleSound);
  document.getElementById("btn-start-play").addEventListener("click", () => startLevel(0));
  document.getElementById("btn-start-restart").addEventListener("click", () => startLevel(currentLevelIndex));
  document.getElementById("btn-instructions").addEventListener("click", () => showOverlay("instructions"));
  document.getElementById("btn-close-instructions").addEventListener("click", () => showOverlay("menu"));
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

  // On-screen arrow & action controls
  document.querySelectorAll(".ctrl-btn[data-key]").forEach((btn) => {
    const code = btn.dataset.key;
    const press = (e) => {
      e.preventDefault();
      keys.add(code);
      btn.classList.add("pressed");
    };
    const release = () => {
      keys.delete(code);
      btn.classList.remove("pressed");
    };
    btn.addEventListener("pointerdown", press);
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointerleave", release);
    btn.addEventListener("pointercancel", release);
  });

  const btnTouchConnect = document.getElementById("btn-touch-connect");
  if (btnTouchConnect) {
    btnTouchConnect.addEventListener("click", toggleConnect);
  }

  // Boot
  loadProgress();
  buildLevelGrid();
  loadLevel(0);
  setState("menu");
  requestAnimationFrame(loop);
})();
