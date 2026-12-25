(() => {
  "use strict";

  // ====== 0. КЛИЕНТСКИЙ АНТИ-ЧИТ (ПОДПИСЬ ХРАНИЛИЩА + ЗАЩИТА ОТ АВТОКЛИКА) ======
  const SIGN_SALT = "fp::pixel_pelmeni::v2::hc1703l";
  const STORAGE_KEY = "floppa_save_v2";

  function signValue(pelmeni, best) {
    const raw = `${SIGN_SALT}|p=${pelmeni}|b=${best}|s=${(pelmeni * 31 + best * 17) ^ 0x5f3759df}`;
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < raw.length; i++) {
      const ch = raw.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= ch + i;
      h2 = Math.imul(h2, 0x27d4eb2d);
    }
    return ((h1 >>> 0).toString(36) + "-" + (h2 >>> 0).toString(36));
  }

  function loadSignedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const p = Number(parsed.p);
        const b = Number(parsed.b);
        if (
          Number.isInteger(p) && p >= 0 && p <= 999999 &&
          Number.isInteger(b) && b >= 0 && b <= 999999 &&
          parsed.sig === signValue(p, b)
        ) {
          return { pelmeni: p, best: b, tampered: false };
        }
        // Подпись не совпала — кто-то правил localStorage руками
        return { pelmeni: 0, best: 0, tampered: true };
      }

      // Мягкая миграция старого сохранения (с разумным лимитом, без переноса накрутки)
      const oldP = Math.min(500, Math.max(0, parseInt(localStorage.getItem("floppa_pelmeni_eaten") || "0", 10) || 0));
      const oldB = Math.min(500, Math.max(0, parseInt(localStorage.getItem("floppa_claude_best") || "0", 10) || 0));
      return { pelmeni: oldP, best: oldB, tampered: false };
    } catch (_) {
      return { pelmeni: 0, best: 0, tampered: true };
    }
  }

  function saveSignedState(pelmeni, best) {
    try {
      const payload = { p: pelmeni, b: best, sig: signValue(pelmeni, best) };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      localStorage.removeItem("floppa_pelmeni_eaten");
      localStorage.removeItem("floppa_claude_best");
    } catch (_) {}
  }

  const saved = loadSignedState();
  let eatenCount = saved.pelmeni;
  let gBest = saved.best;
  saveSignedState(eatenCount, gBest);

  const floppaBubble = document.getElementById("floppa-bubble");
  function warnCheat(msg) {
    if (floppaBubble) {
      floppaBubble.textContent = msg;
    }
  }
  if (saved.tampered) {
    warnCheat("Обнаружена правка localStorage — счёт сброшен");
  }

  // Отслеживаем ручную правку localStorage в реальном времени (из другой вкладки / DevTools)
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY) {
      const check = loadSignedState();
      if (check.tampered) {
        eatenCount = 0;
        gBest = 0;
        saveSignedState(0, 0);
        if (countEl) countEl.textContent = "0";
        if (bestEl) bestEl.textContent = "0";
        warnCheat("Попытка подмены счёта заблокирована");
      }
    }
  });

  // ====== 1. 8-BIT AUDIO ENGINE ======
  let audioCtx = null;
  let soundEnabled = localStorage.getItem("floppa_sound") !== "off";
  const soundBtn = document.getElementById("sound-toggle");

  function updateSoundBtn() {
    if (!soundBtn) return;
    soundBtn.setAttribute("aria-pressed", String(soundEnabled));
    soundBtn.textContent = soundEnabled ? "Звук: вкл" : "Звук: выкл";
  }
  updateSoundBtn();

  if (soundBtn) {
    soundBtn.addEventListener("click", (e) => {
      if (!e.isTrusted) return;
      soundEnabled = !soundEnabled;
      localStorage.setItem("floppa_sound", soundEnabled ? "on" : "off");
      updateSoundBtn();
      if (soundEnabled) playBeep(440, 660, 0.06, "square", 0.045);
    });
  }

  function playBeep(freqStart, freqEnd, dur = 0.08, type = "square", vol = 0.05) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freqEnd, audioCtx.currentTime + dur);
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur + 0.02);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur + 0.02);
    } catch (_) {}
  }

  // ====== 2. INTERACTIVE PIXEL FLOPPA STAGE ======
  const floppaBtn = document.getElementById("floppa-interact");
  const quips = [
    "Пельмени сами себя не съедят",
    "Собрал camd под ARMv7 — ПК можно выключать",
    "BetaFPV подключён, погнали в FPV Drone Sim",
    "PixelAi 60 FPS даже без API-ключа",
    "Лимиты внизу сами себя не пробьют",
    "Vibeflopping в штатном режиме",
    "Уши на месте, пиксели чёткие"
  ];
  let quipIdx = 0;
  let lastBoopAt = 0;

  if (floppaBtn && floppaBubble) {
    floppaBtn.addEventListener("click", (e) => {
      if (!e.isTrusted) {
        warnCheat("Синтетический клик отклонён");
        return;
      }
      const now = performance.now();
      if (now - lastBoopAt < 220) return;
      lastBoopAt = now;

      floppaBtn.classList.remove("is-booped");
      void floppaBtn.offsetWidth;
      floppaBtn.classList.add("is-booped");

      floppaBubble.textContent = quips[quipIdx % quips.length];
      quipIdx++;

      playBeep(360, 620, 0.07, "square", 0.045);
      spawnPelmeni(2);
    });
  }

  // ====== 3. CLICKABLE PELMENI LAYER ======
  const pelmenSVG = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">
      <path fill="#a89362" d="M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2V2z"/>
      <path fill="#f5e6b3" d="M5 3h6v1h2v2h1v4h-1v2h-2v1H5v-1H3v-2H2V6h1V4h2V3z"/>
      <path fill="#fff8d6" d="M5 4h5v1h2v3h-1V6H9V5H5V4z"/>
      <path fill="#c9b478" d="M5 9h2v1h2v1H7v1H5v-1H4V9h1zm4 1h2v1H9v-1z"/>
    </svg>
  `;

  const layer = document.getElementById("pelmeni-layer");
  const countEl = document.getElementById("eat-count");
  const respawnBtn = document.getElementById("respawn-btn");
  const validPelmeni = new WeakSet();
  let lastEatAt = 0;
  let lastSpawnClickAt = 0;

  if (countEl) countEl.textContent = String(eatenCount);

  function showNomText(x, y) {
    const phrases = ["НЯМ +1", "ХРУМ +1", "ПЕЛЬМЕНЬ +1"];
    const el = document.createElement("div");
    el.className = "nom-text";
    el.textContent = phrases[Math.floor(Math.random() * phrases.length)];
    el.style.left = Math.max(10, Math.min(window.innerWidth - 110, x - 34)) + "px";
    el.style.top = Math.max(72, y - 18) + "px";
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 700);
  }

  function spawnPelmeni(amount = 6) {
    if (!layer) return;
    const maxOnScreen = 14;
    const allowed = Math.max(0, maxOnScreen - layer.children.length);
    const toSpawn = Math.min(amount, allowed);
    const w = window.innerWidth;
    const h = window.innerHeight;

    for (let i = 0; i < toSpawn; i++) {
      const p = document.createElement("div");
      p.className = "pelmen";
      p.innerHTML = pelmenSVG;
      validPelmeni.add(p);

      let x;
      const contentHalf = Math.min(w, 1040) / 2;
      const sideSpace = (w - contentHalf * 2) / 2;
      if (sideSpace > 64) {
        const left = Math.random() < 0.5;
        x = left
          ? 12 + Math.random() * (sideSpace - 56)
          : w - 56 - Math.random() * (sideSpace - 56);
      } else {
        const left = Math.random() < 0.5;
        x = left ? 8 + Math.random() * 24 : w - 56 - Math.random() * 24;
      }
      const y = 84 + Math.random() * Math.max(120, h - 160);
      const rot = Math.floor(Math.random() * 360);

      p.style.left = x + "px";
      p.style.top = y + "px";
      p.style.transform = `rotate(${rot}deg)`;

      p.addEventListener("pointerdown", (e) => {
        if (!e.isTrusted) {
          warnCheat("Автокликер не пройдёт");
          return;
        }
        e.preventDefault();
        e.stopPropagation();

        // Одноразовый токен + защита от сверхбыстрой накрутки (>12 кликов/с)
        if (!validPelmeni.has(p) || p.classList.contains("eaten")) return;
        const now = performance.now();
        if (now - lastEatAt < 80) return;
        lastEatAt = now;

        validPelmeni.delete(p);
        p.classList.add("eaten");
        eatenCount++;
        if (countEl) countEl.textContent = String(eatenCount);
        saveSignedState(eatenCount, gBest);
        playBeep(330, 740, 0.08, "square", 0.05);
        showNomText(e.clientX, e.clientY);
        setTimeout(() => p.remove(), 250);
      });

      layer.appendChild(p);
    }
  }

  if (respawnBtn) {
    respawnBtn.addEventListener("click", (e) => {
      if (!e.isTrusted) return;
      const now = performance.now();
      if (now - lastSpawnClickAt < 650) return;
      lastSpawnClickAt = now;
      playBeep(280, 420, 0.06, "triangle", 0.04);
      spawnPelmeni(6);
    });
  }

  if (window.innerWidth >= 1180) {
    spawnPelmeni(6);
  }

  // ====== 4. PROJECT CATEGORY FILTER ======
  const filterTabs = document.querySelectorAll(".filter-tab");
  const projectCards = document.querySelectorAll(".project-card");

  filterTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.filter;
      filterTabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", String(active));
      });

      projectCards.forEach((card) => {
        if (target === "all") {
          card.hidden = false;
        } else {
          const cats = (card.dataset.category || "").split(" ");
          card.hidden = !cats.includes(target);
        }
      });
    });
  });

  // ====== 5. LIVE GITHUB STATS HYDRATION (GRACEFUL FALLBACK) ======
  fetch("https://api.github.com/users/floppapixel/repos?per_page=100", {
    headers: { Accept: "application/vnd.github+json" }
  })
    .then((r) => (r.ok ? r.json() : null))
    .then((repos) => {
      if (!Array.isArray(repos)) return;
      const publicRepos = repos.filter((r) => !r.fork);
      const totalStars = publicRepos.reduce((sum, r) => sum + (Number(r.stargazers_count) || 0), 0);

      const statRepos = document.getElementById("stat-repos");
      const statStars = document.getElementById("stat-stars");
      if (statRepos) statRepos.textContent = String(publicRepos.length);
      if (statStars) statStars.textContent = String(totalStars);

      const byName = new Map(repos.map((r) => [String(r.name || "").toLowerCase(), r]));
      projectCards.forEach((card) => {
        const repoKey = (card.dataset.repo || "").toLowerCase();
        const info = byName.get(repoKey);
        if (!info) return;
        const badge = card.querySelector("[data-repo-stars]");
        const stars = Number(info.stargazers_count) || 0;
        if (badge && stars > 0) {
          badge.textContent = `★ ${stars}`;
        }
      });
    })
    .catch(() => {});

  // ====== 6. 16-BIT ARCADE GAME WITH REAL FLOPPA SPRITE ======
  const canvas = document.getElementById("game-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const scoreEl = document.getElementById("g-score");
  const bestEl = document.getElementById("g-best");
  const streakEl = document.getElementById("g-streak");
  const resetBtn = document.getElementById("game-reset");

  let gScore = 0;
  let gStreak = 0;
  let lastScoreAt = 0;
  if (bestEl) bestEl.textContent = String(gBest);

  const floppaImg = new Image();
  floppaImg.src = "floppa.png";

  const SPRITE_MINI_PELMEN = [
    "..AAAA..",
    ".ADDDDA.",
    "ADBBBBDA",
    "ADDDDDDA",
    "ADDDDDDA",
    "ADCSSSDA",
    ".ADSSDA.",
    "..AAAA.."
  ];
  const PAL_PELMEN = {
    A: "#a89362",
    D: "#f5e6b3",
    B: "#fff8d6",
    C: "#d4be85",
    S: "#c9b478"
  };

  const SPRITE_COIN = [
    ".....OOOOOO.....",
    "...OOYYYYYYOO...",
    "..OYYBBBBBBYYO..",
    ".OYBBYYYYYYBBYO.",
    ".OYBYDDDDDDYBYO.",
    "OYBYDYYYYYYDYBYO",
    "OYBYDYBBBBYDYBYO",
    "OYBYDYBYYYYDYBYO",
    "OYBYDYBYYYYDYBYO",
    "OYBYDYBBBBYDYBYO",
    "OYBYDYYYYYYDYBYO",
    ".OYBYDDDDDDYBYO.",
    ".OYBBYYYYYYBBYO.",
    "..OYYDDDDDDYYO..",
    "...OOYYYYYYOO...",
    ".....OOOOOO....."
  ];
  const PAL_COIN = {
    O: "#7a460b",
    D: "#c27d1a",
    Y: "#f2b632",
    B: "#fff08a"
  };

  function drawSprite(grid, pal, x, y, scale) {
    for (let r = 0; r < grid.length; r++) {
      const row = grid[r];
      for (let c = 0; c < row.length; c++) {
        const col = pal[row[c]];
        if (col) {
          ctx.fillStyle = col;
          ctx.fillRect(Math.floor(x + c * scale), Math.floor(y + r * scale), scale, scale);
        }
      }
    }
  }

  const player = {
    x: 202,
    y: 224,
    w: 36,
    h: 66,
    speed: 4.2,
    cooldown: 0,
    recoil: 0
  };

  let bullets = [];
  let coins = [];
  let particles = [];
  let popups = [];
  const stars = Array.from({ length: 34 }, () => ({
    x: Math.floor(Math.random() * canvas.width),
    y: Math.floor(Math.random() * canvas.height),
    s: Math.random() < 0.4 ? 2 : 1,
    v: 0.12 + Math.random() * 0.25
  }));

  const keys = { left: false, right: false, fire: false };
  let pointerActive = false;
  let spawnTimer = 24;

  function firePelmen() {
    if (player.cooldown > 0) return;
    bullets.push({
      x: player.x + player.w / 2 - 8,
      y: player.y - 6,
      w: 16,
      h: 16,
      vy: -6.2
    });
    player.cooldown = 12;
    player.recoil = 4;
    playBeep(480, 260, 0.05, "square", 0.035);
  }

  function spawnCoin() {
    const margin = 44;
    coins.push({
      x: margin + Math.random() * (canvas.width - margin * 2 - 32),
      y: -36,
      w: 32,
      h: 32,
      vy: 0.9 + Math.random() * 0.8 + Math.min(gScore * 0.012, 1.3),
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp: 0.45 + Math.random() * 0.65,
      hit: false
    });
  }

  function burstGold(x, y) {
    const cols = ["#fff08a", "#ffd452", "#f2b632", "#c88248"];
    for (let i = 0; i < 14; i++) {
      particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 5,
        vy: (Math.random() - 0.5) * 5,
        life: 16 + Math.floor(Math.random() * 14),
        color: cols[i % cols.length],
        size: Math.random() < 0.5 ? 3 : 2
      });
    }
  }

  function addPopup(x, y, text) {
    popups.push({ x, y, text, life: 36 });
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", (e) => {
      if (!e.isTrusted) return;
      gScore = 0;
      gStreak = 0;
      coins = [];
      bullets = [];
      particles = [];
      popups = [];
      if (scoreEl) scoreEl.textContent = "0";
      if (streakEl) streakEl.textContent = "×1";
      spawnCoin();
    });
  }

  window.addEventListener("keydown", (e) => {
    if (!e.isTrusted) return;
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = true;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true;
    if (e.code === "Space") {
      if (document.activeElement === document.body) e.preventDefault();
      keys.fire = true;
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
    if (e.code === "Space") keys.fire = false;
  });

  function bindBtn(id, keyName) {
    const btn = document.getElementById(id);
    if (!btn) return;
    const on = (e) => {
      if (!e.isTrusted) return;
      e.preventDefault();
      keys[keyName] = true;
      btn.classList.add("active");
    };
    const off = () => {
      keys[keyName] = false;
      btn.classList.remove("active");
    };
    btn.addEventListener("pointerdown", on);
    btn.addEventListener("pointerup", off);
    btn.addEventListener("pointerleave", off);
    btn.addEventListener("pointercancel", off);
  }
  bindBtn("btn-left", "left");
  bindBtn("btn-right", "right");
  bindBtn("btn-fire", "fire");

  function movePlayerToClientX(clientX) {
    const rect = canvas.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * canvas.width;
    player.x = Math.max(6, Math.min(canvas.width - player.w - 6, relX - player.w / 2));
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (!e.isTrusted) return;
    e.preventDefault();
    pointerActive = true;
    movePlayerToClientX(e.clientX);
    firePelmen();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!e.isTrusted) return;
    if (!pointerActive && e.pointerType === "touch") return;
    if (pointerActive) movePlayerToClientX(e.clientX);
  });

  window.addEventListener("pointerup", () => {
    pointerActive = false;
  });

  function updateGame() {
    if (keys.left) player.x -= player.speed;
    if (keys.right) player.x += player.speed;
    player.x = Math.max(6, Math.min(canvas.width - player.w - 6, player.x));

    if (player.cooldown > 0) player.cooldown--;
    if (player.recoil > 0) player.recoil--;
    if (keys.fire || pointerActive) firePelmen();

    for (const s of stars) {
      s.y += s.v;
      if (s.y > canvas.height) {
        s.y = 0;
        s.x = Math.floor(Math.random() * canvas.width);
      }
    }

    spawnTimer--;
    if (spawnTimer <= 0 && coins.length < 6) {
      spawnCoin();
      spawnTimer = Math.max(32, 74 - Math.floor(gScore * 0.65));
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
      bullets[i].y += bullets[i].vy;
      if (bullets[i].y < -20) bullets.splice(i, 1);
    }

    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.y += c.vy;
      c.swayPhase += 0.055;
      c.x += Math.sin(c.swayPhase) * c.swayAmp;
      c.x = Math.max(28, Math.min(canvas.width - c.w - 28, c.x));

      let hit = false;
      for (let j = bullets.length - 1; j >= 0; j--) {
        const b = bullets[j];
        if (!c.hit && b.x < c.x + c.w && b.x + b.w > c.x && b.y < c.y + c.h && b.y + b.h > c.y) {
          bullets.splice(j, 1);
          c.hit = true;
          hit = true;
          break;
        }
      }

      if (hit) {
        const now = performance.now();
        coins.splice(i, 1);
        burstGold(c.x + 16, c.y + 16);

        // Защита от искусственного ускорения тиков (физически не чаще 100 мс)
        if (now - lastScoreAt >= 100) {
          lastScoreAt = now;
          gStreak++;
          const mult = Math.min(4, 1 + Math.floor(gStreak / 5));
          gScore += mult;
          const labels = ["-ЛИМИТ!", "ПРОБИТО!", "NO LIMIT!", `+${mult}`];
          addPopup(c.x + 16, c.y + 8, labels[Math.floor(Math.random() * labels.length)]);

          if (scoreEl) scoreEl.textContent = String(gScore);
          if (streakEl) streakEl.textContent = `×${mult}`;

          if (gScore > gBest) {
            gBest = gScore;
            if (bestEl) bestEl.textContent = String(gBest);
            saveSignedState(eatenCount, gBest);
          }
          playBeep(520, 960, 0.08, "square", 0.05);
        }
        continue;
      }

      if (c.y > canvas.height + 24) {
        coins.splice(i, 1);
        gStreak = 0;
        if (streakEl) streakEl.textContent = "×1";
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.life--;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].y -= 0.7;
      popups[i].life--;
      if (popups[i].life <= 0) popups.splice(i, 1);
    }
  }

  function drawGame() {
    ctx.fillStyle = "#080706";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#2b251c";
    for (const s of stars) {
      ctx.fillRect(Math.floor(s.x), Math.floor(s.y), s.s, s.s);
    }

    ctx.fillStyle = "#1d1914";
    ctx.fillRect(0, canvas.height - 8, canvas.width, 8);

    for (const c of coins) {
      drawSprite(SPRITE_COIN, PAL_COIN, c.x, c.y, 2);
      ctx.font = "bold 9px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#000";
      ctx.fillText("ЛИМИТ", Math.floor(c.x + 17), Math.floor(c.y + 42));
      ctx.fillStyle = "#ffd452";
      ctx.fillText("ЛИМИТ", Math.floor(c.x + 16), Math.floor(c.y + 41));
    }

    for (const b of bullets) {
      drawSprite(SPRITE_MINI_PELMEN, PAL_PELMEN, b.x, b.y, 2);
    }

    if (floppaImg.complete && floppaImg.naturalWidth > 0) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        floppaImg,
        Math.floor(player.x),
        Math.floor(player.y + player.recoil * 0.7),
        player.w,
        player.h
      );
    }

    for (const pt of particles) {
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.floor(pt.x), Math.floor(pt.y), pt.size, pt.size);
    }

    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";
    for (const p of popups) {
      ctx.fillStyle = "#000";
      ctx.fillText(p.text, Math.floor(p.x + 1), Math.floor(p.y + 1));
      ctx.fillStyle = "#fff7dc";
      ctx.fillText(p.text, Math.floor(p.x), Math.floor(p.y));
    }
  }

  let running = true;
  const gameSection = document.getElementById("arcade");
  if ("IntersectionObserver" in window && gameSection) {
    const io = new IntersectionObserver(
      (entries) => {
        running = entries[0].isIntersecting;
      },
      { threshold: 0.05 }
    );
    io.observe(gameSection);
  }

  let lastFrameAt = 0;
  function loop(ts) {
    // Фиксированный потолок ~60 FPS, чтобы не ускорять на 240 Гц мониторах
    if (running && ts - lastFrameAt >= 15) {
      lastFrameAt = ts;
      updateGame();
      drawGame();
    }
    requestAnimationFrame(loop);
  }

  spawnCoin();
  drawGame();
  requestAnimationFrame(loop);
})();
