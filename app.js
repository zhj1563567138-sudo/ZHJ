(() => {
  const CONFIG = window.APP_CONFIG;
  const DATA = window.LAB_DATA;
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  // ==================== 状态管理 ====================
  const state = {
    nickname: "",
    ageGroup: DATA.ageGroups[1], // 默认 8-9 岁
    soundOn: true,
    currentIdx: 0,
    records: [], // { dim, score (0~1), elapsedMs }
    result: null,
    posterTheme: "paper",
    unlockedCode: null,
    activeTimer: null,
    teaserIdx: 0,
  };

  // ==================== 温和木琴微交互音效 ====================
  let audioCtx = null;
  const NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

  function getAudio() {
    if (!state.soundOn) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playNote(freq, dur = 0.16, vol = 0.045) {
    const ctx = getAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playSuccessChord() {
    playNote(523.25, 0.22, 0.04);
    setTimeout(() => playNote(659.25, 0.24, 0.04), 70);
    setTimeout(() => playNote(783.99, 0.3, 0.04), 140);
  }

  // ==================== DOM 引用 ====================
  const screens = {
    cover: document.getElementById("screen-cover"),
    quiz: document.getElementById("screen-quiz"),
    analyzing: document.getElementById("screen-analyzing"),
    result: document.getElementById("screen-result"),
  };

  const els = {
    coverBrand: document.getElementById("cover-brand"),
    footerBrand: document.getElementById("footer-brand"),
    btnSound: document.getElementById("btn-sound"),
    soundLabel: document.getElementById("sound-label"),
    nicknameInput: document.getElementById("input-nickname"),
    ageSelector: document.getElementById("age-selector"),
    btnStart: document.getElementById("btn-start"),
    btnHome: document.getElementById("btn-home"),
    qDimTag: document.getElementById("q-dim-tag"),
    qCurrent: document.getElementById("q-current"),
    qTotal: document.getElementById("q-total"),
    progressFill: document.getElementById("progress-fill"),
    stageCard: document.getElementById("stage-card"),
    qBadge: document.getElementById("q-badge"),
    qTitle: document.getElementById("q-title"),
    qHint: document.getElementById("q-hint"),
    stageBody: document.getElementById("stage-body"),
    stageFeedback: document.getElementById("stage-feedback"),
    analyzingSteps: document.getElementById("analyzing-steps"),
    // 结果页
    btnRetake: document.getElementById("btn-retake"),
    heroCard: document.getElementById("hero-result-card"),
    cardGlow: document.getElementById("card-glow"),
    resAgeTag: document.getElementById("res-age-tag"),
    resBadge: document.getElementById("res-badge"),
    resKidName: document.getElementById("res-kid-name"),
    resProfileTitle: document.getElementById("res-profile-title"),
    resProfileEn: document.getElementById("res-profile-en"),
    resIndex: document.getElementById("res-index"),
    resTier: document.getElementById("res-tier"),
    resKidPraise: document.getElementById("res-kid-praise"),
    resAcc: document.getElementById("res-acc"),
    resPace: document.getElementById("res-pace"),
    resTopDim: document.getElementById("res-top-dim"),
    radarSvg: document.getElementById("radar-svg"),
    dimBars: document.getElementById("dim-bars"),
    resSummary: document.getElementById("res-summary"),
    resFit: document.getElementById("res-fit"),
    playbookIntro: document.getElementById("playbook-intro"),
    homeGamesList: document.getElementById("home-games-list"),
    teaserQ: document.getElementById("teaser-q"),
    teaserA: document.getElementById("teaser-a"),
    btnRevealTeaser: document.getElementById("btn-reveal-teaser"),
    btnNextTeaser: document.getElementById("btn-next-teaser"),
    btnPoster: document.getElementById("btn-poster"),
    // 弹窗
    modalRedeem: document.getElementById("modal-redeem"),
    btnCloseRedeem: document.getElementById("btn-close-redeem"),
    redeemTip: document.getElementById("redeem-tip"),
    inputCode: document.getElementById("input-code"),
    redeemError: document.getElementById("redeem-error"),
    btnVerifyCode: document.getElementById("btn-verify-code"),
    modalPoster: document.getElementById("modal-poster"),
    btnClosePoster: document.getElementById("btn-close-poster"),
    posterPreview: document.getElementById("poster-preview"),
    btnDownloadPoster: document.getElementById("btn-download-poster"),
    posterCanvas: document.getElementById("poster-canvas"),
  };

  function clearActiveTimer() {
    if (state.activeTimer) {
      clearInterval(state.activeTimer);
      state.activeTimer = null;
    }
  }

  function showScreen(name) {
    clearActiveTimer();
    Object.entries(screens).forEach(([k, el]) => el.classList.toggle("active", k === name));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ==================== 卡密校验（与 admin.html 一致） ====================
  function computeChecksum(payload, secret) {
    const str = `${payload}::${secret}`;
    let h1 = 2166136261 >>> 0;
    let h2 = 33554467 >>> 0;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
      h2 = Math.imul(h2 ^ (c + i * 31), 2246822519) >>> 0;
    }
    return (
      ALPHABET[h1 % ALPHABET.length] +
      ALPHABET[(h1 >>> 8) % ALPHABET.length] +
      ALPHABET[h2 % ALPHABET.length]
    );
  }

  function validateCode(raw) {
    const clean = (raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!clean) return { ok: false, msg: "请输入 8 位探索通行码" };
    if (CONFIG.demoCode && clean === CONFIG.demoCode.toUpperCase().replace(/[^A-Z0-9]/g, "")) {
      return { ok: true, code: clean };
    }
    if (clean.length !== 8) return { ok: false, msg: "通行码格式有误，应为 8 位字母或数字" };
    const payload = clean.slice(0, 5);
    const sig = clean.slice(5);
    if (computeChecksum(payload, CONFIG.codeSecret) !== sig) {
      return { ok: false, msg: "通行码无效，请检查后重试" };
    }
    if (CONFIG.maxUsesPerCode > 0) {
      const key = `starlab_uses_${clean}`;
      const used = parseInt(localStorage.getItem(key) || "0", 10);
      if (used >= CONFIG.maxUsesPerCode) {
        return { ok: false, msg: `该通行码已达本设备最大使用次数（${CONFIG.maxUsesPerCode}次）` };
      }
    }
    return { ok: true, code: clean };
  }

  function recordCodeUsage(code) {
    if (!code || CONFIG.maxUsesPerCode <= 0) return;
    if (CONFIG.demoCode && code === CONFIG.demoCode.toUpperCase().replace(/[^A-Z0-9]/g, "")) return;
    const key = `starlab_uses_${code}`;
    localStorage.setItem(key, String(parseInt(localStorage.getItem(key) || "0", 10) + 1));
  }

  function openRedeemModal() {
    els.redeemError.textContent = "";
    els.modalRedeem.classList.add("open");
    els.modalRedeem.setAttribute("aria-hidden", "false");
    setTimeout(() => els.inputCode.focus(), 100);
  }

  function closeRedeemModal() {
    els.modalRedeem.classList.remove("open");
    els.modalRedeem.setAttribute("aria-hidden", "true");
  }

  // ==================== SVG 几何图形渲染器 ====================
  function renderShapeSvg(shape, color, size = 40) {
    if (shape === "circle") {
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}"><circle cx="24" cy="24" r="16" fill="${color}"/></svg>`;
    }
    if (shape === "triangle") {
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}"><polygon points="24,7 41,39 7,39" fill="${color}"/></svg>`;
    }
    if (shape === "square") {
      return `<svg viewBox="0 0 48 48" width="${size}" height="${size}"><rect x="10" y="10" width="28" height="28" rx="4" fill="${color}"/></svg>`;
    }
    return `<svg viewBox="0 0 48 48" width="${size}" height="${size}"><polygon points="24,6 29.3,17.2 41.6,18.8 32.6,27.3 34.9,39.4 24,33.5 13.1,39.4 15.4,27.3 6.4,18.8 18.7,17.2" fill="${color}"/></svg>`;
  }

  function renderDotsSvg(count, size = 48) {
    const coords = {
      1: [[24, 24]],
      2: [[15, 24], [33, 24]],
      3: [[14, 15], [24, 24], [34, 33]],
      4: [[15, 15], [33, 15], [15, 33], [33, 33]],
      5: [[14, 14], [34, 14], [24, 24], [14, 34], [34, 34]],
      6: [[14, 13], [34, 13], [14, 24], [34, 24], [14, 35], [34, 35]],
    };
    const pts = coords[count] || coords[1];
    const circles = pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.8" fill="#23395b"/>`).join("");
    return `<svg viewBox="0 0 48 48" width="${size}" height="${size}">${circles}</svg>`;
  }

  function renderArrowSvg(deg, color, size = 44) {
    return `<svg viewBox="0 0 48 48" width="${size}" height="${size}">
      <g transform="rotate(${deg} 24 24)">
        <line x1="24" y1="38" x2="24" y2="12" stroke="${color}" stroke-width="5" stroke-linecap="round"/>
        <polyline points="14,21 24,10 34,21" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    </svg>`;
  }

  function renderLBlockSvg(deg, size = 64) {
    return `<svg viewBox="0 0 64 64" width="${size}" height="${size}">
      <g transform="rotate(${deg} 32 32)">
        <rect x="14" y="10" width="16" height="44" rx="4" fill="#2b5485"/>
        <rect x="14" y="38" width="36" height="16" rx="4" fill="#3b7a75"/>
        <circle cx="22" cy="18" r="4.5" fill="#ffd98e"/>
      </g>
    </svg>`;
  }

  function renderBadgeSvg(isOdd, size = 42) {
    return `<svg viewBox="0 0 48 48" width="${size}" height="${size}">
      <circle cx="24" cy="24" r="18" fill="${isOdd ? "rgba(201,100,74,0.14)" : "rgba(59,122,117,0.14)"}" stroke="${isOdd ? "#c9644a" : "#3b7a75"}" stroke-width="2"/>
      <rect x="16" y="16" width="16" height="16" rx="3" fill="#23395b"/>
      <circle cx="${isOdd ? 15 : 33}" cy="${isOdd ? 33 : 15}" r="4.5" fill="${isOdd ? "#c9644a" : "#d4933b"}"/>
    </svg>`;
  }

  // ==================== 闯关主引擎 ====================
  let levelStartTime = 0;

  function completeLevel(score, customNote) {
    clearActiveTimer();
    const lv = DATA.levels[state.currentIdx];
    const elapsedMs = Math.max(800, Date.now() - levelStartTime);
    state.records[state.currentIdx] = { dim: lv.dim, score: Math.max(0, Math.min(1, score)), elapsedMs };

    playSuccessChord();
    els.stageFeedback.textContent = customNote || lv.praise;
    els.stageFeedback.classList.add("show");

    setTimeout(() => {
      if (state.currentIdx < DATA.levels.length - 1) {
        els.stageCard.classList.add("switching");
        setTimeout(() => {
          state.currentIdx += 1;
          renderLevel();
          els.stageCard.classList.remove("switching");
        }, 220);
      } else {
        runAnalyzing();
      }
    }, 1050);
  }

  function renderLevel() {
    clearActiveTimer();
    const total = DATA.levels.length;
    const lv = DATA.levels[state.currentIdx];
    const dimMeta = DATA.dimensions.find((d) => d.key === lv.dim);
    levelStartTime = Date.now();

    els.qTotal.textContent = String(total).padStart(2, "0");
    els.qCurrent.textContent = String(state.currentIdx + 1).padStart(2, "0");
    els.progressFill.style.width = `${((state.currentIdx + 1) / total) * 100}%`;
    els.qDimTag.textContent = dimMeta.label;
    els.qDimTag.style.background = dimMeta.color;
    els.qBadge.textContent = lv.badge;
    els.qTitle.textContent = lv.title;
    els.qHint.textContent = lv.hint;
    els.stageBody.innerHTML = "";
    els.stageFeedback.classList.remove("show");
    els.stageFeedback.textContent = "";

    if (lv.type === "block_match") renderBlockMatch(lv);
    else if (lv.type === "spatial_rotate") renderSpatialRotate(lv);
    else if (lv.type === "matrix_shapes" || lv.type === "matrix_dots" || lv.type === "matrix_arrows") renderMatrixPuzzle(lv);
    else if (lv.type === "memory_grid") renderMemoryGrid(lv);
    else if (lv.type === "memory_reverse") renderMemoryReverse(lv);
    else if (lv.type === "speed_cipher") renderSpeedCipher(lv);
    else if (lv.type === "speed_find") renderSpeedFind(lv);
    else if (lv.type === "verbal") renderVerbalAnalogy(lv);
  }

  // ---------- 1. 蒙氏积木拼图 ----------
  function renderBlockMatch(lv) {
    const userGrid = new Array(lv.target.length).fill(0);
    let submitted = false;

    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div class="block-arena">
        <div class="board-wrap">
          <div class="board-label">目标蓝图</div>
          <div id="target-board" class="block-grid" style="grid-template-columns:repeat(${lv.gridSize},1fr)"></div>
        </div>
        <div class="board-wrap">
          <div class="board-label">点击这里来拼图</div>
          <div id="user-board" class="block-grid" style="grid-template-columns:repeat(${lv.gridSize},1fr)"></div>
        </div>
      </div>
      <button id="btn-submit-blocks" type="button" class="btn-primary">我拼好啦 · 检查一下 ✓</button>
    `;
    els.stageBody.appendChild(wrap);

    const targetEl = wrap.querySelector("#target-board");
    const userEl = wrap.querySelector("#user-board");
    const submitBtn = wrap.querySelector("#btn-submit-blocks");

    lv.target.forEach((v) => {
      const cell = document.createElement("div");
      cell.className = `block-cell${v ? " lit" : ""}`;
      targetEl.appendChild(cell);
    });

    userGrid.forEach((_, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "block-cell interactive";
      btn.setAttribute("aria-label", `格子 ${idx + 1}`);
      btn.addEventListener("click", () => {
        if (submitted) return;
        userGrid[idx] = userGrid[idx] ? 0 : 1;
        btn.classList.toggle("lit", Boolean(userGrid[idx]));
        playNote(NOTES[idx % NOTES.length], 0.12, 0.035);
      });
      userEl.appendChild(btn);
    });

    submitBtn.addEventListener("click", () => {
      if (submitted) return;
      submitted = true;
      submitBtn.disabled = true;
      let matches = 0;
      lv.target.forEach((v, i) => {
        if (v === userGrid[i]) matches += 1;
      });
      const ratio = matches / lv.target.length;
      const score = ratio === 1 ? 1 : Math.max(0.25, ratio * 0.65);
      const msg = ratio === 1 ? lv.praise : "很接近啦！已经顺利记录下你的空间观察轨迹，继续下一站~";
      completeLevel(score, msg);
    });
  }

  // ---------- 2. 空间 90° 顺时针旋转 ----------
  function renderSpatialRotate(lv) {
    const rotations = [0, 90, 180, 270];
    const tags = ["A", "B", "C", "D"];
    let locked = false;

    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div class="ref-figure-box">
        ${renderLBlockSvg(0, 78)}
        <span class="rotate-cue">↻ 向右顺时针旋转 90°</span>
      </div>
      <div class="visual-options-grid" id="rot-opts"></div>
    `;
    els.stageBody.appendChild(wrap);

    const grid = wrap.querySelector("#rot-opts");
    rotations.forEach((deg, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "visual-opt-btn";
      btn.innerHTML = `<span class="opt-tag">${tags[idx]}</span>${renderLBlockSvg(deg, 58)}`;
      btn.addEventListener("click", () => {
        if (locked) return;
        locked = true;
        btn.classList.add("picked");
        const ok = idx === lv.correctIndex;
        completeLevel(ok ? 1 : 0.25, ok ? lv.praise : "旋转方向记好啦，已经稳稳记录完成，继续前进！");
      });
      grid.appendChild(btn);
    });
  }

  // ---------- 3. 3×3 图形矩阵规律（瑞文风格） ----------
  function renderMatrixPuzzle(lv) {
    const tags = ["A", "B", "C", "D"];
    let locked = false;

    const renderCellContent = (item) => {
      if (lv.type === "matrix_shapes") return renderShapeSvg(item.shape, item.color, 40);
      if (lv.type === "matrix_dots") return renderDotsSvg(item, 46);
      return renderArrowSvg(item.deg, item.color, 42);
    };

    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div class="matrix-grid" id="mat-grid"></div>
      <div class="visual-options-grid" id="mat-opts"></div>
    `;
    els.stageBody.appendChild(wrap);

    const matGrid = wrap.querySelector("#mat-grid");
    lv.cells.forEach((cell) => {
      const div = document.createElement("div");
      if (cell === null) {
        div.className = "matrix-cell missing";
        div.textContent = "?";
      } else {
        div.className = "matrix-cell";
        div.innerHTML = renderCellContent(cell);
      }
      matGrid.appendChild(div);
    });

    const optsGrid = wrap.querySelector("#mat-opts");
    lv.options.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "visual-opt-btn";
      btn.innerHTML = `<span class="opt-tag">${tags[idx]}</span>${renderCellContent(opt)}`;
      btn.addEventListener("click", () => {
        if (locked) return;
        locked = true;
        btn.classList.add("picked");
        const ok = idx === lv.correctIndex;
        completeLevel(ok ? 1 : 0.25, ok ? lv.praise : "这道规律小挑战有点巧妙，已经记录完毕，去看看下一站吧！");
      });
      optsGrid.appendChild(btn);
    });
  }

  // ---------- 4. 星空瞬时顺序记忆 ----------
  function renderMemoryGrid(lv) {
    const count = state.ageGroup.memCount;
    const pool = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    const sequence = [];
    while (sequence.length < count) {
      const pick = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      sequence.push(pick);
    }

    let phase = "ready"; // ready | showing | input | done
    const userSeq = [];

    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div id="mem-status" class="memory-status">共会依次亮起 ${count} 颗星星，准备好后点击下方按钮</div>
      <div id="star-grid" class="star-grid"></div>
      <button id="btn-play-stars" type="button" class="btn-primary">准备好了 · 点亮星星 ★</button>
    `;
    els.stageBody.appendChild(wrap);

    const statusEl = wrap.querySelector("#mem-status");
    const gridEl = wrap.querySelector("#star-grid");
    const playBtn = wrap.querySelector("#btn-play-stars");

    const cells = [];
    for (let i = 0; i < 9; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "star-cell";
      btn.textContent = "★";
      btn.addEventListener("click", () => {
        if (phase !== "input" || userSeq.includes(i)) return;
        userSeq.push(i);
        btn.classList.add("chosen");
        btn.textContent = String(userSeq.length);
        playNote(NOTES[userSeq.length % NOTES.length], 0.14, 0.04);

        if (userSeq.length === count) {
          phase = "done";
          let exact = 0;
          sequence.forEach((s, idx) => {
            if (userSeq[idx] === s) exact += 1;
          });
          const score = exact === count ? 1 : Math.max(0.3, exact / count);
          const msg = exact === count ? lv.praise : `记对了 ${exact}/${count} 个顺序，表现很棒，继续挑战下一站！`;
          completeLevel(score, msg);
        }
      });
      gridEl.appendChild(btn);
      cells.push(btn);
    }

    playBtn.addEventListener("click", () => {
      if (phase !== "ready") return;
      phase = "showing";
      playBtn.style.display = "none";
      statusEl.textContent = "仔细看，星星正在点亮中...";

      sequence.forEach((cellIdx, step) => {
        setTimeout(() => {
          cells[cellIdx].classList.add("flash");
          playNote(NOTES[step % NOTES.length], 0.22, 0.045);
          setTimeout(() => cells[cellIdx].classList.remove("flash"), 580);
        }, 450 + step * 820);
      });

      setTimeout(() => {
        phase = "input";
        statusEl.textContent = `轮到你啦！请按刚刚亮起的顺序，依次点出这 ${count} 个格子`;
      }, 450 + sequence.length * 820 + 120);
    });
  }

  // ---------- 5. 神奇数字倒背挑战 ----------
  function renderMemoryReverse(lv) {
    const digits = [...state.ageGroup.reverseDigits];
    const expected = [...digits].reverse();
    const typed = [];
    let phase = "ready";

    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div id="rev-status" class="memory-status">接下来会显示 ${digits.length} 位数字，请记住它们，然后「倒着输入」</div>
      <div id="rev-display" class="digit-display"></div>
      <div id="rev-pad-area" style="display:none;">
        <div id="rev-numpad" class="numpad"></div>
        <button id="btn-clear-rev" type="button" class="mini-ghost-btn" style="width:100%;justify-content:center;padding:8px;">重新输入</button>
      </div>
      <button id="btn-show-digits" type="button" class="btn-primary">准备好了 · 显示数字</button>
    `;
    els.stageBody.appendChild(wrap);

    const statusEl = wrap.querySelector("#rev-status");
    const displayEl = wrap.querySelector("#rev-display");
    const padArea = wrap.querySelector("#rev-pad-area");
    const numpad = wrap.querySelector("#rev-numpad");
    const showBtn = wrap.querySelector("#btn-show-digits");
    const clearBtn = wrap.querySelector("#btn-clear-rev");

    function renderSlots() {
      displayEl.innerHTML = "";
      for (let i = 0; i < digits.length; i++) {
        const box = document.createElement("div");
        box.className = `digit-box slot${typed[i] !== undefined ? " filled" : ""}`;
        box.textContent = typed[i] !== undefined ? String(typed[i]) : "?";
        displayEl.appendChild(box);
      }
    }

    for (let n = 0; n <= 9; n++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "num-btn";
      btn.textContent = String(n);
      btn.addEventListener("click", () => {
        if (phase !== "input" || typed.length >= digits.length) return;
        typed.push(n);
        playNote(NOTES[n % NOTES.length], 0.11, 0.035);
        renderSlots();

        if (typed.length === digits.length) {
          phase = "done";
          let exact = 0;
          expected.forEach((d, idx) => {
            if (typed[idx] === d) exact += 1;
          });
          const score = exact === digits.length ? 1 : Math.max(0.3, exact / digits.length);
          const msg =
            exact === digits.length
              ? lv.praise
              : `倒着输入了 ${exact}/${digits.length} 位，逆向思维很赞，继续闯关！`;
          completeLevel(score, msg);
        }
      });
      numpad.appendChild(btn);
    }

    clearBtn.addEventListener("click", () => {
      if (phase !== "input") return;
      typed.length = 0;
      renderSlots();
    });

    showBtn.addEventListener("click", () => {
      if (phase !== "ready") return;
      phase = "showing";
      showBtn.style.display = "none";
      displayEl.innerHTML = digits.map((d) => `<div class="digit-box">${d}</div>`).join("");
      playNote(587.33, 0.2, 0.04);

      let sec = 4;
      statusEl.textContent = `仔细记一记哦！${sec} 秒后数字隐藏...`;
      state.activeTimer = setInterval(() => {
        sec -= 1;
        if (sec > 0) {
          statusEl.textContent = `仔细记一记哦！${sec} 秒后数字隐藏...`;
        } else {
          clearActiveTimer();
          phase = "input";
          statusEl.textContent = "数字藏起来啦！请从最后一位往前「倒着」点出刚才的数字：";
          renderSlots();
          padArea.style.display = "block";
        }
      }, 950);
    });
  }

  // ---------- 6. 闪电密码破译（加工速度） ----------
  function renderSpeedCipher(lv) {
    const maxSec = state.ageGroup.speedTime;
    let remaining = maxSec;
    let pos = 0;
    let correct = 0;
    let finished = false;
    const keyLookup = {};
    lv.keyMap.forEach((k) => (keyLookup[k.shape] = k));

    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div class="timer-bar-wrap">
        <div class="timer-track"><div id="cipher-timer-fill" class="timer-fill"></div></div>
        <span id="cipher-timer-txt" class="timer-text">${maxSec}s</span>
      </div>
      <div class="cipher-key-bar">
        ${lv.keyMap.map((k) => `<div class="cipher-key-item">${renderShapeSvg(k.shape, k.color, 28)}<b>= ${k.digit}</b></div>`).join("")}
      </div>
      <div id="cipher-strip" class="cipher-strip"></div>
      <div id="cipher-pad" class="cipher-pad">
        ${lv.keyMap.map((k) => `<button type="button" class="cipher-btn" data-digit="${k.digit}">${k.digit}</button>`).join("")}
      </div>
    `;
    els.stageBody.appendChild(wrap);

    const timerFill = wrap.querySelector("#cipher-timer-fill");
    const timerTxt = wrap.querySelector("#cipher-timer-txt");
    const stripEl = wrap.querySelector("#cipher-strip");

    const targetEls = lv.sequence.map((shape, idx) => {
      const k = keyLookup[shape];
      const div = document.createElement("div");
      div.className = `cipher-target${idx === 0 ? " active" : ""}`;
      div.innerHTML = `${renderShapeSvg(shape, k.color, 26)}<span class="cipher-ans">_</span>`;
      stripEl.appendChild(div);
      return div;
    });

    function finishCipher() {
      if (finished) return;
      finished = true;
      clearActiveTimer();
      const acc = correct / lv.sequence.length;
      const speedBonus = (remaining / maxSec) * 0.2;
      const finalScore = Math.min(1, acc * 0.85 + (acc >= 0.8 ? speedBonus : 0));
      completeLevel(finalScore, `完成破译！正确率 ${Math.round(acc * 100)}%，剩余 ${Math.max(0, remaining)} 秒，${lv.praise}`);
    }

    state.activeTimer = setInterval(() => {
      remaining -= 1;
      timerTxt.textContent = `${Math.max(0, remaining)}s`;
      timerFill.style.width = `${Math.max(0, (remaining / maxSec) * 100)}%`;
      if (remaining <= 0) finishCipher();
    }, 1000);

    wrap.querySelectorAll(".cipher-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (finished || pos >= lv.sequence.length) return;
        const digit = parseInt(btn.dataset.digit, 10);
        const expected = keyLookup[lv.sequence[pos]].digit;
        if (digit === expected) correct += 1;

        targetEls[pos].querySelector(".cipher-ans").textContent = String(digit);
        targetEls[pos].classList.remove("active");
        targetEls[pos].classList.add("done");
        playNote(NOTES[pos % NOTES.length], 0.1, 0.035);

        pos += 1;
        if (pos < lv.sequence.length) {
          targetEls[pos].classList.add("active");
        } else {
          finishCipher();
        }
      });
    });
  }

  // ---------- 7. 鹰眼专注搜索 ----------
  function renderSpeedFind(lv) {
    let locked = false;
    const grid = document.createElement("div");
    grid.className = "find-grid";

    for (let i = 0; i < lv.total; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "find-btn";
      btn.innerHTML = renderBadgeSvg(i === lv.oddIndex, 44);
      btn.addEventListener("click", () => {
        if (locked) return;
        locked = true;
        btn.classList.add("picked");
        const elapsedSec = (Date.now() - levelStartTime) / 1000;
        const ok = i === lv.oddIndex;
        const speedFactor = elapsedSec < 6 ? 1 : elapsedSec < 12 ? 0.9 : 0.78;
        completeLevel(ok ? speedFactor : 0.3, ok ? `仅用 ${elapsedSec.toFixed(1)} 秒就找到了！${lv.praise}` : "那枚小徽章藏得真深！专注力已记录，来看最后两站语言类比~");
      });
      grid.appendChild(btn);
    }
    els.stageBody.appendChild(grid);
  }

  // ---------- 8. 语言类比桥梁 ----------
  function renderVerbalAnalogy(lv) {
    let locked = false;
    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div class="analogy-bridge">
        <span class="analogy-pill">${lv.pairA}</span>
        <span>→</span>
        <span class="analogy-pill">${lv.pairB}</span>
        <span style="opacity:0.45;margin:0 4px;">::</span>
        <span class="analogy-pill">${lv.pairC}</span>
        <span>→</span>
        <span class="analogy-pill blank">？</span>
      </div>
      <div id="verbal-opts" class="verbal-list"></div>
    `;
    els.stageBody.appendChild(wrap);

    const list = wrap.querySelector("#verbal-opts");
    lv.options.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "verbal-opt";
      btn.innerHTML = `<strong>${opt.text}</strong><span>${opt.sub}</span>`;
      btn.addEventListener("click", () => {
        if (locked) return;
        locked = true;
        btn.classList.add("picked");
        const ok = idx === lv.correctIndex;
        completeLevel(ok ? 1 : 0.3, ok ? lv.praise : "想法也很有趣！已经为你记入思维星图啦。");
      });
      list.appendChild(btn);
    });
  }

  // ==================== 结算算法与成长报告生成 ====================
  function computeResult() {
    const bucket = { spatial: [], reasoning: [], memory: [], speed: [], verbal: [] };
    let totalScore = 0;
    let totalMs = 0;

    state.records.forEach((r) => {
      if (!r) return;
      bucket[r.dim].push(r.score);
      totalScore += r.score;
      totalMs += r.elapsedMs;
    });

    const dims = {};
    DATA.dimensions.forEach((d) => {
      const arr = bucket[d.key];
      const avg = arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0.7;
      // 映射到 64 ~ 98 区间，清晰反映强弱差异又保护孩子信心
      dims[d.key] = Math.round(62 + avg * 36);
    });

    const sorted = [...DATA.dimensions].sort((a, b) => dims[b.key] - dims[a.key]);
    const topDim = sorted[0];
    const lowestDims = [sorted[sorted.length - 1], sorted[sorted.length - 2]];
    const spread = dims[sorted[0].key] - dims[sorted[sorted.length - 1].key];

    const profileKey = spread <= 8 ? "balanced" : topDim.key;
    const profile = DATA.profiles[profileKey];

    const avgAll = Object.values(dims).reduce((a, b) => a + b, 0) / 5;
    // 思维探索指数（教育向趣味探索值 92 ~ 136）
    const indexScore = Math.round(88 + ((avgAll - 62) / 36) * 48);
    let tier = "同龄稳健成长";
    if (indexScore >= 126) tier = "同龄卓越探索者";
    else if (indexScore >= 114) tier = "同龄优秀水平";
    else if (indexScore >= 102) tier = "同龄良好水平";

    const accPct = Math.round((totalScore / DATA.levels.length) * 100);
    const avgSec = (totalMs / Math.max(1, state.records.length) / 1000).toFixed(1);

    // 针对薄弱的 1-2 个维度挑选 3 个可落地居家亲子游戏
    const games = [
      { dimLabel: lowestDims[0].label, ...DATA.homeGames[lowestDims[0].key][0] },
      { dimLabel: lowestDims[0].label, ...DATA.homeGames[lowestDims[0].key][1] },
      { dimLabel: lowestDims[1].label, ...DATA.homeGames[lowestDims[1].key][0] },
    ];

    return { profile, dims, topDim, lowestDims, indexScore, tier, accPct, avgSec, games };
  }

  function runAnalyzing() {
    showScreen("analyzing");
    const items = Array.from(els.analyzingSteps.querySelectorAll("li"));
    items.forEach((li) => {
      li.classList.remove("done");
      li.querySelector("span").textContent = "○";
    });
    items.forEach((li, i) => {
      setTimeout(() => {
        li.classList.add("done");
        li.querySelector("span").textContent = "✦";
        playNote(NOTES[i + 1], 0.16, 0.04);
      }, 380 + i * 480);
    });
    setTimeout(() => {
      state.result = computeResult();
      playSuccessChord();
      renderResult();
      showScreen("result");
    }, 1950);
  }

  // ==================== 渲染结果报告 ====================
  function renderRadarSvg(dims, accent) {
    const cx = 150;
    const cy = 132;
    const R = 84;
    const keys = DATA.dimensions;
    const pt = (i, r) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / keys.length;
      return [cx + Math.cos(a) * R * r, cy + Math.sin(a) * R * r];
    };

    let svg = "";
    [0.25, 0.5, 0.75, 1].forEach((r) => {
      const pts = keys.map((_, i) => pt(i, r).join(",")).join(" ");
      svg += `<polygon points="${pts}" fill="none" stroke="rgba(31,51,82,0.14)" stroke-width="1"/>`;
    });

    keys.forEach((d, i) => {
      const [x, y] = pt(i, 1);
      const [lx, ly] = pt(i, 1.24);
      svg += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(31,51,82,0.12)" stroke-width="1"/>`;
      svg += `<text x="${lx}" y="${ly}" fill="#1f3352" font-size="12" font-weight="600" text-anchor="middle" dominant-baseline="middle">${d.label}</text>`;
      svg += `<text x="${lx}" y="${ly + 15}" fill="${d.color}" font-size="11.5" font-weight="700" text-anchor="middle">${dims[d.key]}</text>`;
    });

    const dataPts = keys.map((d, i) => pt(i, dims[d.key] / 100).join(",")).join(" ");
    svg += `<polygon points="${dataPts}" fill="${accent}2e" stroke="${accent}" stroke-width="2.4"/>`;
    keys.forEach((d, i) => {
      const [px, py] = pt(i, dims[d.key] / 100);
      svg += `<circle cx="${px}" cy="${py}" r="4" fill="#ffffff" stroke="${d.color}" stroke-width="2.2"/>`;
    });
    els.radarSvg.innerHTML = svg;
  }

  function renderTeaser() {
    const t = DATA.bonusTeasers[state.teaserIdx % DATA.bonusTeasers.length];
    els.teaserQ.textContent = t.q;
    els.teaserA.textContent = t.a;
    els.teaserA.classList.remove("show");
  }

  function renderResult() {
    const r = state.result;
    const kidName = state.nickname || "小星星";

    els.resAgeTag.textContent = `${state.ageGroup.label} · ${state.ageGroup.sub}`;
    els.resBadge.textContent = r.profile.badge;
    els.resKidName.textContent = `小探索家：${kidName}`;
    els.resProfileTitle.textContent = r.profile.title;
    els.resProfileEn.textContent = r.profile.en;
    els.resIndex.textContent = String(r.indexScore);
    els.resTier.textContent = r.tier;
    els.resKidPraise.textContent = r.profile.kidPraise;
    els.resAcc.textContent = `${r.accPct}%`;
    els.resPace.textContent = `${r.avgSec} 秒/站`;
    els.resTopDim.textContent = r.topDim.label;

    renderRadarSvg(r.dims, r.profile.color);

    els.dimBars.innerHTML = DATA.dimensions
      .map(
        (d) => `
        <div class="dim-bar-row">
          <span class="dim-bar-label">${d.label}</span>
          <div class="dim-bar-track"><div class="dim-bar-fill" style="width:${r.dims[d.key]}%;background:${d.color}"></div></div>
          <span class="dim-bar-val">${r.dims[d.key]}</span>
        </div>`
      )
      .join("");

    els.resSummary.textContent = r.profile.summary;
    els.resFit.textContent = r.profile.futureFit;

    els.playbookIntro.textContent = `根据本次探索数据，建议在继续发挥「${r.topDim.label}」优势的同时，通过以下 3 个轻松的居家亲子小游戏，重点滋养「${r.lowestDims[0].label}」与「${r.lowestDims[1].label}」：`;
    els.homeGamesList.innerHTML = r.games
      .map(
        (g) => `
        <div class="game-tip-card">
          <div class="game-tip-top">
            <strong>${g.name}</strong>
            <span class="game-dim-tag">提升 · ${g.dimLabel}</span>
          </div>
          <p>${g.how}</p>
          <span class="game-freq">建议频率：${g.freq}</span>
        </div>`
      )
      .join("");

    state.teaserIdx = Math.floor(Math.random() * DATA.bonusTeasers.length);
    renderTeaser();
  }

  // ==================== 双风格高清成长报告海报（Canvas 900×1580） ====================
  function wrapText(ctx, text, x, y, maxW, lineH, maxLines = 5) {
    const chars = Array.from(text);
    let line = "";
    const lines = [];
    for (let i = 0; i < chars.length; i++) {
      const test = line + chars[i];
      if (ctx.measureText(test).width > maxW && line) {
        lines.push(line);
        line = chars[i];
        if (lines.length >= maxLines - 1) break;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    lines.forEach((l, idx) => ctx.fillText(l, x, y + idx * lineH));
    return y + lines.length * lineH;
  }

  function renderPosterCanvas(theme) {
    const canvas = els.posterCanvas;
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    const r = state.result;
    const kidName = state.nickname || "小星星";
    const isPaper = theme === "paper";

    const bgTop = isPaper ? "#faf6ee" : "#1d314f";
    const bgBot = isPaper ? "#f0e8da" : "#111e33";
    const ink = isPaper ? "#1f3352" : "#f7f3ea";
    const subInk = isPaper ? "#586a80" : "#b8c9de";
    const accent = isPaper ? "#3b7a75" : "#f0c271";
    const cardBg = isPaper ? "#ffffff" : "rgba(255,255,255,0.06)";
    const borderCol = isPaper ? "rgba(31,51,82,0.16)" : "rgba(240,194,113,0.32)";

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, bgTop);
    grad.addColorStop(1, bgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 外框
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, W - 72, H - 72);
    ctx.lineWidth = 1;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    // 标题头
    ctx.fillStyle = accent;
    ctx.font = "700 22px 'PingFang SC', 'Microsoft YaHei', sans-serif";
    ctx.fillText("STAR MAP COGNITIVE LAB · 6–12岁思维潜能成长档案", 78, 108);

    ctx.fillStyle = subInk;
    ctx.font = "24px 'PingFang SC', 'Microsoft YaHei', sans-serif";
    ctx.fillText(`小探索家：${kidName}   |   ${state.ageGroup.label}（${state.ageGroup.sub}）`, 78, 160);

    // 天赋大标题 + 指数徽章
    ctx.fillStyle = ink;
    ctx.font = "700 66px 'Songti SC', 'Microsoft YaHei', serif";
    ctx.fillText(r.profile.title, 78, 256);

    ctx.fillStyle = accent;
    ctx.font = "600 22px 'PingFang SC', sans-serif";
    ctx.fillText(`${r.profile.badge}  ·  ${r.profile.en}`, 78, 302);

    // 右侧探索指数盒
    ctx.fillStyle = isPaper ? "#1f3352" : "rgba(240,194,113,0.16)";
    ctx.fillRect(W - 252, 180, 174, 136);
    ctx.fillStyle = isPaper ? "#c6d6ea" : "#e9d2a2";
    ctx.font = "20px 'PingFang SC', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("思维探索指数", W - 165, 218);
    ctx.fillStyle = "#ffd98e";
    ctx.font = "800 52px 'PingFang SC', sans-serif";
    ctx.fillText(String(r.indexScore), W - 165, 274);
    ctx.fillStyle = "#b7e3d9";
    ctx.font = "18px 'PingFang SC', sans-serif";
    ctx.fillText(r.tier, W - 165, 302);

    // 孩子夸奖评语框
    ctx.textAlign = "left";
    ctx.fillStyle = cardBg;
    ctx.fillRect(78, 344, W - 156, 122);
    ctx.fillStyle = accent;
    ctx.fillRect(78, 344, 8, 122);
    ctx.fillStyle = ink;
    ctx.font = "24px 'PingFang SC', 'Microsoft YaHei', sans-serif";
    wrapText(ctx, `★ ${r.profile.kidPraise}`, 108, 392, W - 210, 38, 2);

    // 五维雷达图
    const cx = W / 2;
    const cy = 678;
    const R = 148;
    const keys = DATA.dimensions;
    const pt = (i, ratio) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / keys.length;
      return [cx + Math.cos(a) * R * ratio, cy + Math.sin(a) * R * ratio];
    };

    [0.33, 0.66, 1].forEach((ratio) => {
      ctx.beginPath();
      keys.forEach((_, i) => {
        const [x, y] = pt(i, ratio);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    ctx.beginPath();
    keys.forEach((d, i) => {
      const [x, y] = pt(i, r.dims[d.key] / 100);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = isPaper ? "rgba(59,122,117,0.22)" : "rgba(240,194,113,0.26)";
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = "center";
    keys.forEach((d, i) => {
      const [lx, ly] = pt(i, 1.24);
      ctx.fillStyle = ink;
      ctx.font = "600 22px 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.fillText(`${d.label} ${r.dims[d.key]}`, lx, ly);
    });

    // 家长摘要与定制居家游戏
    ctx.textAlign = "left";
    ctx.fillStyle = cardBg;
    ctx.fillRect(78, 916, W - 156, 468);
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(78, 916, W - 156, 468);

    ctx.fillStyle = accent;
    ctx.font = "700 24px 'PingFang SC', sans-serif";
    ctx.fillText("✦ 核心天赋与家庭培养建议", 108, 964);

    ctx.fillStyle = ink;
    ctx.font = "22px 'PingFang SC', 'Microsoft YaHei', sans-serif";
    const yAfterSummary = wrapText(ctx, r.profile.summary, 108, 1008, W - 216, 35, 4);

    ctx.fillStyle = accent;
    ctx.font = "700 22px 'PingFang SC', sans-serif";
    ctx.fillText(`推荐居家亲子游戏（重点提升 ${r.lowestDims[0].label} / ${r.lowestDims[1].label}）：`, 108, yAfterSummary + 28);

    ctx.fillStyle = subInk;
    ctx.font = "21px 'PingFang SC', 'Microsoft YaHei', sans-serif";
    let gy = yAfterSummary + 68;
    r.games.forEach((g, idx) => {
      gy = wrapText(ctx, `${idx + 1}. ${g.name}：${g.how}`, 108, gy, W - 216, 31, 2) + 12;
    });

    // 底部品牌水印与免责声明
    ctx.fillStyle = accent;
    ctx.font = "700 22px 'Songti SC', serif";
    ctx.fillText(CONFIG.brandName, 78, 1460);
    ctx.fillStyle = subInk;
    ctx.font = "19px 'PingFang SC', 'Microsoft YaHei', sans-serif";
    ctx.fillText(`${CONFIG.xhsHandle} · 仅供家庭教育趣味探索，非医疗诊断`, 78, 1498);

    const url = canvas.toDataURL("image/png");
    els.posterPreview.src = url;
    els.btnDownloadPoster.href = url;
    els.btnDownloadPoster.download = `星图思维报告-${kidName}.png`;
  }

  // ==================== 初始化 ====================
  function renderAgeSelector() {
    els.ageSelector.innerHTML = "";
    DATA.ageGroups.forEach((ag) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `age-btn${ag.id === state.ageGroup.id ? " active" : ""}`;
      btn.innerHTML = `<strong>${ag.label}</strong><span>${ag.sub}</span>`;
      btn.addEventListener("click", () => {
        state.ageGroup = ag;
        playNote(659.25, 0.12, 0.035);
        renderAgeSelector();
      });
      els.ageSelector.appendChild(btn);
    });
  }

  function startExploration() {
    state.nickname = els.nicknameInput.value.trim();
    if (CONFIG.requireRedeemCode && !state.unlockedCode) {
      openRedeemModal();
      return;
    }
    if (state.unlockedCode) recordCodeUsage(state.unlockedCode);
    state.currentIdx = 0;
    state.records = [];
    playSuccessChord();
    showScreen("quiz");
    renderLevel();
  }

  function initCardTilt() {
    els.heroCard.addEventListener("pointermove", (e) => {
      const rect = els.heroCard.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      els.heroCard.style.transform = `perspective(750px) rotateX(${(0.5 - y) * 8}deg) rotateY(${(x - 0.5) * 10}deg)`;
      els.cardGlow.style.opacity = "1";
      els.cardGlow.style.transform = `translate(${(x - 0.5) * 36}%, ${(y - 0.5) * 36}%)`;
    });
    els.heroCard.addEventListener("pointerleave", () => {
      els.heroCard.style.transform = "perspective(750px) rotateX(0deg) rotateY(0deg)";
      els.cardGlow.style.opacity = "0";
    });
  }

  function init() {
    els.coverBrand.textContent = CONFIG.brandName;
    els.footerBrand.textContent = CONFIG.brandName;
    els.redeemTip.textContent = CONFIG.purchaseTip;

    renderAgeSelector();
    initCardTilt();

    els.btnSound.addEventListener("click", () => {
      state.soundOn = !state.soundOn;
      els.btnSound.classList.toggle("muted", !state.soundOn);
      els.soundLabel.textContent = state.soundOn ? "音效 开" : "音效 关";
      if (state.soundOn) playNote(659.25, 0.15, 0.04);
    });

    els.btnStart.addEventListener("click", startExploration);
    els.btnHome.addEventListener("click", () => showScreen("cover"));
    els.btnRetake.addEventListener("click", () => showScreen("cover"));

    // 亲子彩蛋按钮
    els.btnRevealTeaser.addEventListener("click", () => {
      els.teaserA.classList.add("show");
      playNote(783.99, 0.16, 0.04);
    });
    els.btnNextTeaser.addEventListener("click", () => {
      state.teaserIdx = (state.teaserIdx + 1) % DATA.bonusTeasers.length;
      renderTeaser();
      playNote(587.33, 0.14, 0.035);
    });

    // 兑换码弹窗
    els.btnCloseRedeem.addEventListener("click", closeRedeemModal);
    els.btnVerifyCode.addEventListener("click", () => {
      const check = validateCode(els.inputCode.value);
      if (!check.ok) {
        els.redeemError.textContent = check.msg;
        return;
      }
      state.unlockedCode = check.code;
      closeRedeemModal();
      startExploration();
    });

    // 海报弹窗
    els.btnPoster.addEventListener("click", () => {
      playNote(783.99, 0.16, 0.04);
      renderPosterCanvas(state.posterTheme);
      els.modalPoster.classList.add("open");
      els.modalPoster.setAttribute("aria-hidden", "false");
    });
    els.btnClosePoster.addEventListener("click", () => {
      els.modalPoster.classList.remove("open");
      els.modalPoster.setAttribute("aria-hidden", "true");
    });
    document.querySelectorAll(".theme-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".theme-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        state.posterTheme = tab.dataset.theme;
        playNote(659.25, 0.12, 0.035);
        renderPosterCanvas(state.posterTheme);
      });
    });

    // URL 参数 ?code= 和 ?preview=<profileId>（方便小红书截主图）
    const params = new URLSearchParams(window.location.search);
    const urlCode = params.get("code");
    if (urlCode) {
      const check = validateCode(urlCode);
      if (check.ok) state.unlockedCode = check.code;
    }

    const previewId = params.get("preview");
    if (previewId && DATA.profiles[previewId]) {
      state.nickname = "乐乐";
      const baseDims = { spatial: 84, reasoning: 82, memory: 76, speed: 79, verbal: 81 };
      if (previewId !== "balanced") baseDims[previewId] = 95;
      const sorted = [...DATA.dimensions].sort((a, b) => baseDims[b.key] - baseDims[a.key]);
      const lowestDims = [sorted[sorted.length - 1], sorted[sorted.length - 2]];
      state.result = {
        profile: DATA.profiles[previewId],
        dims: baseDims,
        topDim: sorted[0],
        lowestDims,
        indexScore: 122,
        tier: "同龄优秀水平",
        accPct: 92,
        avgSec: "8.4",
        games: [
          { dimLabel: lowestDims[0].label, ...DATA.homeGames[lowestDims[0].key][0] },
          { dimLabel: lowestDims[0].label, ...DATA.homeGames[lowestDims[0].key][1] },
          { dimLabel: lowestDims[1].label, ...DATA.homeGames[lowestDims[1].key][0] },
        ],
      };
      renderResult();
      showScreen("result");
    }
  }

  init();
})();
