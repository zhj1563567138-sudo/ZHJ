(() => {
  const CONFIG = window.APP_CONFIG;
  const DATA = window.PALACE_DATA;
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  // ==================== 全局状态 ====================
  const state = {
    nickname: "",
    soundOn: true,
    selectedRelic: null,
    currentIdx: 0,
    answers: [],
    result: null,
    posterTheme: "imperial",
    unlockedCode: null,
    lastFortuneIdx: -1,
    plaqueFlipped: false,
  };

  // ==================== 五声音阶古风微交互音效 ====================
  let audioCtx = null;
  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0]; // C5 D5 E5 G5 A5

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

  function playPluck(freq, duration = 0.22, volume = 0.04) {
    const ctx = getAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  function playSealChord() {
    playPluck(392.0, 0.36, 0.045);
    setTimeout(() => playPluck(523.25, 0.38, 0.042), 75);
    setTimeout(() => playPluck(659.25, 0.45, 0.04), 150);
    setTimeout(() => playPluck(783.99, 0.52, 0.035), 225);
  }

  function playPentatonicStep(stepIdx = 0) {
    const freq = PENTATONIC[Math.abs(stepIdx) % PENTATONIC.length];
    playPluck(freq, 0.2, 0.036);
  }

  // ==================== 紫禁落梅飘雪粒子画布 ====================
  function initPetals() {
    const canvas = document.getElementById("petal-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    window.addEventListener("resize", () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    const petals = Array.from({ length: 24 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 2.2 + Math.random() * 3.4,
      vx: -0.35 + Math.random() * 0.7,
      vy: 0.38 + Math.random() * 0.65,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.025,
      gold: Math.random() > 0.68,
      alpha: 0.25 + Math.random() * 0.4,
    }));

    function draw() {
      ctx.clearRect(0, 0, width, height);
      petals.forEach((p) => {
        p.x += p.vx + Math.sin(p.angle) * 0.25;
        p.y += p.vy;
        p.angle += p.spin;
        if (p.y > height + 12) {
          p.y = -12;
          p.x = Math.random() * width;
        }
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.gold ? "#dfc07c" : "#d95b50";
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 1.4, p.r * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      requestAnimationFrame(draw);
    }
    draw();
  }

  // ==================== DOM 引用 ====================
  const screens = {
    cover: document.getElementById("screen-cover"),
    relics: document.getElementById("screen-relics"),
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
    btnSeal: document.getElementById("btn-seal"),
    sealRing: document.getElementById("seal-ring"),
    sealText: document.getElementById("seal-text"),
    btnQuickStart: document.getElementById("btn-quick-start"),
    relicGrid: document.getElementById("relic-grid"),
    relicFeedback: document.getElementById("relic-feedback"),
    btnPrev: document.getElementById("btn-prev"),
    qLocation: document.getElementById("q-location"),
    qCurrent: document.getElementById("q-current"),
    qTotal: document.getElementById("q-total"),
    progressFill: document.getElementById("progress-fill"),
    questionStage: document.getElementById("question-stage"),
    qChapter: document.getElementById("q-chapter"),
    qSpeaker: document.getElementById("q-speaker"),
    qDialogue: document.getElementById("q-dialogue"),
    qPrompt: document.getElementById("q-prompt"),
    qBody: document.getElementById("question-body"),
    storyReaction: document.getElementById("story-reaction"),
    decodingSteps: document.getElementById("decoding-steps"),
    // 结果页
    btnRetakeTop: document.getElementById("btn-retake-top"),
    resultCard: document.getElementById("result-card"),
    cardSheen: document.getElementById("card-sheen"),
    resCode: document.getElementById("res-code"),
    resRarity: document.getElementById("res-rarity"),
    resUser: document.getElementById("res-user"),
    resTag: document.getElementById("res-tag"),
    resName: document.getElementById("res-name"),
    resFullTitle: document.getElementById("res-full-title"),
    resSurvival: document.getElementById("res-survival"),
    resQuote: document.getElementById("res-quote"),
    resTraits: document.getElementById("res-traits"),
    resSurface: document.getElementById("res-surface"),
    resShadow: document.getElementById("res-shadow"),
    radarSvg: document.getElementById("radar-svg"),
    mixPrimaryLabel: document.getElementById("mix-primary-label"),
    mixSecondaryLabel: document.getElementById("mix-secondary-label"),
    mixPrimaryBar: document.getElementById("mix-primary-bar"),
    mixSecondaryBar: document.getElementById("mix-secondary-bar"),
    resSummary: document.getElementById("res-summary"),
    resModern: document.getElementById("res-modern"),
    resWeakness: document.getElementById("res-weakness"),
    resAlly: document.getElementById("res-ally"),
    resRival: document.getElementById("res-rival"),
    // 结果页彩蛋
    duelSpeaker: document.getElementById("duel-speaker"),
    duelLine: document.getElementById("duel-line"),
    duelChoices: document.getElementById("duel-choices"),
    duelResult: document.getElementById("duel-result"),
    btnFlipPlaque: document.getElementById("btn-flip-plaque"),
    plaqueInner: document.getElementById("plaque-inner"),
    btnRedrawFortune: document.getElementById("btn-redraw-fortune"),
    fortuneLuck: document.getElementById("fortune-luck"),
    fortuneTitle: document.getElementById("fortune-title"),
    fortuneOracle: document.getElementById("fortune-oracle"),
    fortuneYi: document.getElementById("fortune-yi"),
    fortuneJi: document.getElementById("fortune-ji"),
    fortuneNoble: document.getElementById("fortune-noble"),
    // 弹窗
    btnPoster: document.getElementById("btn-poster"),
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

  function showScreen(name) {
    Object.entries(screens).forEach(([k, el]) => {
      el.classList.toggle("active", k === name);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ==================== 卡密校验工具（与 admin.html 保持一致） ====================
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

  function validateCode(rawCode) {
    const clean = (rawCode || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!clean) return { ok: false, msg: "请输入入宫通行令（兑换码）" };
    if (CONFIG.demoCode && clean === CONFIG.demoCode.toUpperCase().replace(/[^A-Z0-9]/g, "")) {
      return { ok: true, code: clean };
    }
    if (clean.length !== 8) return { ok: false, msg: "通行令格式有误，应为 8 位字母与数字组合" };
    const payload = clean.slice(0, 5);
    const sig = clean.slice(5);
    if (computeChecksum(payload, CONFIG.codeSecret) !== sig) {
      return { ok: false, msg: "通行令无效，请核对后重新输入" };
    }
    if (CONFIG.maxUsesPerCode > 0) {
      const key = `zh_code_uses_${clean}`;
      const used = parseInt(localStorage.getItem(key) || "0", 10);
      if (used >= CONFIG.maxUsesPerCode) {
        return { ok: false, msg: `该通行令已达到本设备最大使用次数（${CONFIG.maxUsesPerCode}次）` };
      }
    }
    return { ok: true, code: clean };
  }

  function recordCodeUsage(code) {
    if (!code || CONFIG.maxUsesPerCode <= 0) return;
    if (CONFIG.demoCode && code === CONFIG.demoCode.toUpperCase().replace(/[^A-Z0-9]/g, "")) return;
    const key = `zh_code_uses_${code}`;
    const used = parseInt(localStorage.getItem(key) || "0", 10);
    localStorage.setItem(key, String(used + 1));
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

  // ==================== 封面交互：长按朱红御印启封 ====================
  function attemptStart() {
    state.nickname = els.nicknameInput.value.trim();
    if (CONFIG.requireRedeemCode && !state.unlockedCode) {
      openRedeemModal();
      return;
    }
    if (state.unlockedCode) {
      recordCodeUsage(state.unlockedCode);
    }
    playSealChord();
    startJourney();
  }

  function initSealTrigger() {
    const CIRCUMFERENCE = 352;
    let rafId = null;
    let startTime = 0;
    const HOLD_MS = 780;
    let triggered = false;

    function resetRing() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
      els.btnSeal.classList.remove("pressing");
      els.sealRing.style.strokeDashoffset = String(CIRCUMFERENCE);
      els.sealText.textContent = "长按落印";
    }

    function step(ts) {
      if (!startTime) startTime = ts;
      const pct = Math.min(1, (ts - startTime) / HOLD_MS);
      els.sealRing.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - pct));
      els.sealText.textContent = pct < 0.99 ? "御印落款中..." : "花名册已启";
      if (pct >= 1) {
        triggered = true;
        resetRing();
        attemptStart();
        return;
      }
      rafId = requestAnimationFrame(step);
    }

    function onDown(e) {
      e.preventDefault();
      triggered = false;
      startTime = 0;
      els.btnSeal.classList.add("pressing");
      playPluck(330, 0.16, 0.03);
      rafId = requestAnimationFrame(step);
    }

    function onUp() {
      if (!triggered) resetRing();
    }

    els.btnSeal.addEventListener("pointerdown", onDown);
    els.btnSeal.addEventListener("pointerup", onUp);
    els.btnSeal.addEventListener("pointerleave", onUp);
    els.btnSeal.addEventListener("pointercancel", onUp);
    els.btnQuickStart.addEventListener("click", attemptStart);
  }

  // ==================== 互动一：内务府呈贡 · 择一随身信物 ====================
  function getRelicSvg(id, color) {
    if (id === "meizan") {
      return `<svg viewBox="0 0 48 48" width="36" height="36" fill="none">
        <path d="M9 39 L36 12" stroke="${color}" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="35" cy="13" r="4" fill="#d94b43"/>
        <circle cx="31" cy="9" r="3" fill="${color}"/>
        <circle cx="39" cy="17" r="3" fill="${color}"/>
        <circle cx="35" cy="13" r="1.4" fill="#fff4db"/>
        <path d="M22 26 C26 24, 30 27, 28 32" stroke="${color}" stroke-width="1.4" stroke-linecap="round"/>
      </svg>`;
    }
    if (id === "huanyixiang") {
      return `<svg viewBox="0 0 48 48" width="36" height="36" fill="none">
        <path d="M20 12 L28 12 L31 18 C34 23, 34 32, 24 36 C14 32, 14 23, 17 18 Z" fill="rgba(217,91,80,0.22)" stroke="${color}" stroke-width="2"/>
        <path d="M24 7 L24 12" stroke="#dfc07c" stroke-width="2"/>
        <circle cx="24" cy="24" r="4" stroke="#dfc07c" stroke-width="1.5"/>
        <path d="M24 36 L24 43 M21 37 L19 42 M27 37 L29 42" stroke="#dfc07c" stroke-width="1.4" stroke-linecap="round"/>
      </svg>`;
    }
    if (id === "fozhu") {
      return `<svg viewBox="0 0 48 48" width="36" height="36" fill="none">
        <circle cx="24" cy="22" r="13" stroke="${color}" stroke-width="1.5" stroke-dasharray="1 5" stroke-linecap="round"/>
        <circle cx="24" cy="9" r="3.2" fill="${color}"/>
        <circle cx="34" cy="14" r="3" fill="${color}"/>
        <circle cx="36" cy="25" r="3" fill="${color}"/>
        <circle cx="30" cy="34" r="3" fill="${color}"/>
        <circle cx="18" cy="34" r="3" fill="${color}"/>
        <circle cx="12" cy="25" r="3" fill="${color}"/>
        <circle cx="14" cy="14" r="3" fill="${color}"/>
        <path d="M24 35 L24 43" stroke="#d94b43" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 48 48" width="36" height="36" fill="none">
      <ellipse cx="24" cy="19" rx="14" ry="7" fill="rgba(168,138,217,0.18)" stroke="${color}" stroke-width="2"/>
      <path d="M10 19 L10 30 C10 35, 38 35, 38 30 L38 19" stroke="${color}" stroke-width="2"/>
      <ellipse cx="24" cy="19" rx="5.5" ry="2.6" stroke="#dfc07c" stroke-width="1.4"/>
    </svg>`;
  }

  function renderRelics() {
    els.relicGrid.innerHTML = "";
    els.relicFeedback.classList.remove("show");
    els.relicFeedback.textContent = "";

    DATA.relics.forEach((relic, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "relic-card";
      btn.innerHTML = `
        <div class="relic-art" style="border-color:${relic.color}66">${getRelicSvg(relic.id, relic.color)}</div>
        <span class="relic-tag">${relic.tag}</span>
        <strong class="relic-name">${relic.name}</strong>
        <p class="relic-desc">${relic.desc}</p>
      `;
      btn.addEventListener("click", () => {
        if (state.selectedRelic) return;
        state.selectedRelic = relic;
        playPentatonicStep(idx + 1);
        Array.from(els.relicGrid.children).forEach((card, i) => {
          card.classList.toggle("selected", i === idx);
          card.classList.toggle("dimmed", i !== idx);
        });
        els.relicFeedback.innerHTML = `<strong style="color:${relic.color}">${relic.name}</strong> · ${relic.whisper}`;
        els.relicFeedback.classList.add("show");

        setTimeout(() => {
          showScreen("quiz");
          renderChapter();
        }, 1450);
      });
      els.relicGrid.appendChild(btn);
    });
  }

  function startJourney() {
    state.selectedRelic = null;
    state.currentIdx = 0;
    state.answers = [];
    state.result = null;
    state.plaqueFlipped = false;
    renderRelics();
    showScreen("relics");
  }

  // ==================== 互动二：十回《甄嬛传》剧情试炼 ====================
  function advanceChapter(answerRecord, reactionText) {
    state.answers[state.currentIdx] = answerRecord;

    const proceed = () => {
      if (state.currentIdx < DATA.chapters.length - 1) {
        els.questionStage.classList.add("switching");
        setTimeout(() => {
          state.currentIdx += 1;
          renderChapter();
          els.questionStage.classList.remove("switching");
        }, 230);
      } else {
        runAnalyzing();
      }
    };

    if (reactionText) {
      els.storyReaction.innerHTML = `<b>剧情回响：</b>${reactionText}`;
      els.storyReaction.classList.add("show");
      setTimeout(proceed, 1180);
    } else {
      proceed();
    }
  }

  function renderChapter() {
    const total = DATA.chapters.length;
    const ch = DATA.chapters[state.currentIdx];

    els.qTotal.textContent = String(total).padStart(2, "0");
    els.qCurrent.textContent = String(state.currentIdx + 1).padStart(2, "0");
    els.progressFill.style.width = `${((state.currentIdx + 1) / total) * 100}%`;
    els.btnPrev.disabled = state.currentIdx === 0;

    els.qLocation.textContent = ch.location;
    els.qChapter.textContent = ch.chapter;
    els.qSpeaker.textContent = ch.speaker;
    els.qDialogue.textContent = ch.dialogue;
    els.qPrompt.textContent = ch.prompt;
    els.qBody.innerHTML = "";
    els.storyReaction.classList.remove("show");
    els.storyReaction.innerHTML = "";

    if (ch.type === "choice") {
      renderChoiceOptions(ch.options, els.qBody);
    } else if (ch.type === "silver_needle") {
      renderSilverNeedleGame(ch);
    } else if (ch.type === "slider") {
      renderSliderGame(ch);
    } else if (ch.type === "incense") {
      renderIncenseGame(ch);
    }
  }

  function renderChoiceOptions(options, container) {
    const list = document.createElement("div");
    list.className = "options-list";
    const labels = ["甲", "乙", "丙", "丁"];
    let locked = false;

    options.forEach((opt, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.innerHTML = `<span class="option-idx">${labels[i] || i + 1}</span><span>${opt.text}</span>`;
      btn.addEventListener("click", () => {
        if (locked) return;
        locked = true;
        playPentatonicStep(i);
        btn.classList.add("selected");
        advanceChapter({ weights: opt.weights, affinity: opt.affinity }, opt.reaction);
      });
      list.appendChild(btn);
    });
    container.appendChild(list);
  }

  // ---------- 特色互动 A：翊坤宫赐羹 · 银针验毒 ----------
  function renderSilverNeedleGame(ch) {
    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div class="needle-arena">
        <div class="bowl-scene">
          <svg class="bowl-svg" viewBox="0 0 220 158" fill="none">
            <!-- 热气袅袅 -->
            <path class="steam-line s1" d="M84 56 C78 44, 90 36, 84 24" stroke="rgba(247,232,204,0.45)" stroke-width="2" stroke-linecap="round"/>
            <path class="steam-line s2" d="M110 52 C104 40, 116 32, 110 18" stroke="rgba(247,232,204,0.5)" stroke-width="2" stroke-linecap="round"/>
            <path class="steam-line s3" d="M136 56 C130 44, 142 36, 136 24" stroke="rgba(247,232,204,0.45)" stroke-width="2" stroke-linecap="round"/>

            <!-- 鎏金青瓷玉碗 -->
            <ellipse cx="110" cy="84" rx="68" ry="18" fill="#5e1b18" stroke="#dfc07c" stroke-width="2"/>
            <ellipse cx="110" cy="86" rx="58" ry="12" fill="#8b261e"/>
            <!-- 红枣阿胶漂浮光泽 -->
            <ellipse cx="94" cy="85" rx="9" ry="4" fill="#c44536" opacity="0.85"/>
            <ellipse cx="126" cy="88" rx="7" ry="3.2" fill="#d96b43" opacity="0.8"/>
            <path d="M42 84 C44 128, 72 142, 110 142 C148 142, 176 128, 178 84" fill="url(#bowlGrad)" stroke="#dfc07c" stroke-width="2"/>
            <path d="M74 140 L74 148 L146 148 L146 140" stroke="#dfc07c" stroke-width="2" fill="#2a1213"/>
            <path d="M62 104 Q110 116 158 104" stroke="rgba(223,192,124,0.38)" stroke-width="1.2" fill="none"/>

            <!-- 银针 -->
            <g id="silver-needle-group" class="silver-needle-group">
              <circle cx="110" cy="14" r="5" fill="#dfc07c" stroke="#fff3d6" stroke-width="1.2"/>
              <line x1="110" y1="19" x2="110" y2="54" stroke="#e4edf2" stroke-width="2.6" stroke-linecap="round"/>
              <line id="needle-tip" class="needle-tip-path" x1="110" y1="54" x2="110" y2="74" stroke="#f0f7fa" stroke-width="2.4" stroke-linecap="round"/>
            </g>

            <defs>
              <linearGradient id="bowlGrad" x1="42" y1="84" x2="178" y2="142" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#3a1719"/>
                <stop offset="50%" stop-color="#5c2426"/>
                <stop offset="100%" stop-color="#2c1012"/>
              </linearGradient>
            </defs>
          </svg>
        </div>

        <div class="needle-controls" id="needle-controls">
          <div class="needle-progress-track">
            <div id="needle-bar" class="needle-progress-bar"></div>
          </div>
          <button id="btn-dip-needle" type="button" class="needle-action-btn">
            按住或点击 · 探入银针验毒
          </button>
        </div>

        <div id="needle-clue-slot"></div>
      </div>
      <div id="needle-followup-slot"></div>
    `;

    els.qBody.appendChild(wrap);

    const needleGroup = wrap.querySelector("#silver-needle-group");
    const needleTip = wrap.querySelector("#needle-tip");
    const needleBar = wrap.querySelector("#needle-bar");
    const btnDip = wrap.querySelector("#btn-dip-needle");
    const controls = wrap.querySelector("#needle-controls");
    const clueSlot = wrap.querySelector("#needle-clue-slot");
    const followSlot = wrap.querySelector("#needle-followup-slot");

    let tested = false;
    let progress = 0;
    let timer = null;

    function completeTest() {
      if (tested) return;
      tested = true;
      clearInterval(timer);
      needleBar.style.width = "100%";
      needleGroup.classList.remove("dipping");
      needleGroup.classList.add("tainted");
      needleTip.setAttribute("stroke", "#4f4a5a");
      playPluck(311.13, 0.45, 0.05);
      setTimeout(() => playPluck(293.66, 0.45, 0.04), 110);

      controls.style.display = "none";
      clueSlot.innerHTML = `
        <div class="needle-clue-card">
          <strong>⚠ ${ch.clueTitle}</strong>
          <p>${ch.clueDesc}</p>
        </div>
      `;

      const p = document.createElement("p");
      p.className = "question-text";
      p.style.fontSize = "15px";
      p.style.margin = "14px 0 10px";
      p.textContent = ch.followUpPrompt;
      followSlot.appendChild(p);
      renderChoiceOptions(ch.options, followSlot);
    }

    // 既支持长按验毒，也支持轻点一键完成验毒动画，手机和电脑都丝滑顺手
    btnDip.addEventListener("click", () => {
      if (tested || timer) return;
      needleGroup.classList.add("dipping");
      btnDip.textContent = "银针探汤搅动中...";
      playPluck(587.33, 0.18, 0.035);
      timer = setInterval(() => {
        progress += 12;
        needleBar.style.width = `${Math.min(100, progress)}%`;
        if (progress >= 100) {
          completeTest();
        }
      }, 75);
    });
  }

  // ---------- 特色互动 B：景仁宫话锋 · 城府刻度尺 ----------
  function renderSliderGame(ch) {
    let val = 55;
    const getTier = (v) => ch.tiers.find((t) => v <= t.max) || ch.tiers[ch.tiers.length - 1];

    const box = document.createElement("div");
    box.className = "slider-arena";
    box.innerHTML = `
      <div class="fan-meter">
        <div class="fan-visual">
          <svg id="fan-icon" class="fan-icon" viewBox="0 0 48 44" width="40" height="36" fill="none">
            <path d="M24 38 L6 16 C12 7, 36 7, 42 16 Z" fill="rgba(223,192,124,0.22)" stroke="#dfc07c" stroke-width="1.8"/>
            <path d="M24 38 L15 12 M24 38 L24 10 M24 38 L33 12" stroke="rgba(223,192,124,0.55)" stroke-width="1.2"/>
            <circle cx="24" cy="38" r="2.4" fill="#d94b43"/>
          </svg>
          <div>
            <div style="font-size:11px;color:#938370;">当前城府刻度</div>
            <div id="slider-pct" class="slider-percent">55%</div>
          </div>
        </div>
        <span id="slider-tier" class="slider-tier-badge"></span>
      </div>

      <input id="palace-range" class="palace-range" type="range" min="0" max="100" value="55" />
      <div class="range-labels">
        <span>${ch.leftLabel}</span>
        <span>${ch.rightLabel}</span>
      </div>

      <div class="slider-preview-box">
        <p id="slider-mono"></p>
        <small id="slider-note"></small>
      </div>

      <button id="btn-confirm-slider" type="button" class="btn-primary">以此话锋回敬皇后 →</button>
    `;

    els.qBody.appendChild(box);

    const range = box.querySelector("#palace-range");
    const pctEl = box.querySelector("#slider-pct");
    const tierEl = box.querySelector("#slider-tier");
    const monoEl = box.querySelector("#slider-mono");
    const noteEl = box.querySelector("#slider-note");
    const fanIcon = box.querySelector("#fan-icon");
    const confirmBtn = box.querySelector("#btn-confirm-slider");

    function syncUI(v) {
      val = v;
      const tier = getTier(v);
      pctEl.textContent = `${v}%`;
      tierEl.textContent = tier.title;
      monoEl.textContent = tier.monologue;
      noteEl.textContent = `旁白批注：${tier.note}`;
      const deg = -22 + (v / 100) * 44;
      fanIcon.style.transform = `rotate(${deg}deg)`;
    }

    syncUI(val);
    range.addEventListener("input", (e) => {
      syncUI(parseInt(e.target.value, 10));
    });
    range.addEventListener("change", () => playPentatonicStep(Math.floor(val / 20)));

    confirmBtn.addEventListener("click", () => {
      confirmBtn.disabled = true;
      const tier = getTier(val);
      playPentatonicStep(3);
      advanceChapter(
        { weights: tier.weights, affinity: tier.affinity },
        `你选择了「${tier.title}」——皇后轻呷一口茶，眼中闪过一丝难以捉摸的审视。`
      );
    });
  }

  // ---------- 特色互动 C：延禧宫自调寝香 ----------
  function renderIncenseGame(ch) {
    const picked = [];
    const box = document.createElement("div");
    box.className = "incense-stage";
    box.innerHTML = `
      <div class="censer-visual">
        <div class="smoke-plumes">
          <div id="smoke-1" class="smoke-wisp w1"></div>
          <div id="smoke-2" class="smoke-wisp w2"></div>
        </div>
        <svg viewBox="0 0 120 72" width="108" height="64" fill="none">
          <path d="M36 28 C44 10, 76 10, 84 28 Z" fill="rgba(223,192,124,0.2)" stroke="#dfc07c" stroke-width="1.8"/>
          <circle cx="60" cy="11" r="3" fill="#dfc07c"/>
          <path d="M28 30 L92 30 C92 50, 78 58, 60 58 C42 58, 28 50, 28 30 Z" fill="url(#censerGrad)" stroke="#dfc07c" stroke-width="2"/>
          <path d="M28 34 C18 34, 18 46, 30 46 M92 34 C102 34, 102 46, 90 46" stroke="#dfc07c" stroke-width="2"/>
          <path d="M44 57 L40 68 M60 58 L60 69 M76 57 L80 68" stroke="#dfc07c" stroke-width="2.4" stroke-linecap="round"/>
          <defs>
            <linearGradient id="censerGrad" x1="28" y1="30" x2="92" y2="58" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#694825"/>
              <stop offset="50%" stop-color="#a87c3e"/>
              <stop offset="100%" stop-color="#4e3116"/>
            </linearGradient>
          </defs>
        </svg>
      </div>
      <div id="blend-readout" class="blend-readout">请任选 2 味香料投入博山香炉（0 / 2）</div>
      <div id="herbs-grid" class="herbs-grid"></div>
      <button id="btn-confirm-incense" type="button" class="btn-primary" disabled>请先选满 2 味香料</button>
    `;

    els.qBody.appendChild(box);

    const smoke1 = box.querySelector("#smoke-1");
    const smoke2 = box.querySelector("#smoke-2");
    const readout = box.querySelector("#blend-readout");
    const grid = box.querySelector("#herbs-grid");
    const confirmBtn = box.querySelector("#btn-confirm-incense");

    function updateCenser() {
      smoke1.classList.toggle("active", picked.length >= 1);
      smoke2.classList.toggle("active", picked.length >= 2);
      if (picked[0]) smoke1.style.background = picked[0].color;
      if (picked[1]) smoke2.style.background = picked[1].color;

      if (picked.length === 0) {
        readout.textContent = "请任选 2 味香料投入博山香炉（0 / 2）";
        confirmBtn.disabled = true;
        confirmBtn.textContent = "请先选满 2 味香料";
      } else if (picked.length === 1) {
        readout.textContent = `炉中已燃「${picked[0].name}」，再添 1 味合香（1 / 2）`;
        confirmBtn.disabled = true;
        confirmBtn.textContent = "再选 1 味即可合香";
      } else {
        readout.textContent = `✦ 合香已成：「${picked[0].name} × ${picked[1].name}」`;
        confirmBtn.disabled = false;
        confirmBtn.textContent = "点燃寝香 · 进入下一回 →";
      }
    }

    ch.herbs.forEach((herb, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "herb-btn";
      btn.innerHTML = `
        <strong><i class="herb-dot" style="background:${herb.color}"></i>${herb.name}</strong>
        <span>${herb.note}</span>
      `;
      btn.addEventListener("click", () => {
        const pos = picked.findIndex((h) => h.id === herb.id);
        if (pos >= 0) {
          picked.splice(pos, 1);
          btn.classList.remove("picked");
          playPluck(440, 0.14, 0.025);
        } else {
          if (picked.length >= 2) {
            const removed = picked.shift();
            Array.from(grid.children).forEach((el, i) => {
              if (ch.herbs[i].id === removed.id) el.classList.remove("picked");
            });
          }
          picked.push(herb);
          btn.classList.add("picked");
          playPentatonicStep(idx);
        }
        updateCenser();
      });
      grid.appendChild(btn);
    });

    confirmBtn.addEventListener("click", () => {
      if (picked.length !== 2) return;
      confirmBtn.disabled = true;
      const mergedWeights = { scheme: 0, edge: 0, endure: 0, charm: 0, clarity: 0 };
      const mergedAffinity = {};
      picked.forEach((h) => {
        Object.keys(mergedWeights).forEach((k) => {
          mergedWeights[k] += h.weights[k] || 0;
        });
        Object.entries(h.affinity || {}).forEach(([cid, pts]) => {
          mergedAffinity[cid] = (mergedAffinity[cid] || 0) + pts;
        });
      });
      playSealChord();
      advanceChapter(
        { weights: mergedWeights, affinity: mergedAffinity },
        `袅袅轻烟升起，满殿萦绕「${picked[0].name} × ${picked[1].name}」的独门气息，你的心境已被记入花名册。`
      );
    });
  }

  // 上一回按钮
  els.btnPrev.addEventListener("click", () => {
    if (state.currentIdx <= 0) return;
    playPluck(440, 0.12, 0.025);
    state.currentIdx -= 1;
    renderChapter();
  });

  // ==================== 结算算法与拟旨动画 ====================
  function calculateResult() {
    const dimRaw = { scheme: 0, edge: 0, endure: 0, charm: 0, clarity: 0 };
    const charScores = {};
    Object.keys(DATA.characters).forEach((id) => (charScores[id] = 0));

    const accumulate = (weights, affinity) => {
      if (weights) {
        Object.keys(dimRaw).forEach((k) => {
          dimRaw[k] += weights[k] || 0;
        });
      }
      if (affinity) {
        Object.entries(affinity).forEach(([id, pts]) => {
          if (charScores[id] !== undefined) charScores[id] += pts;
        });
      }
    };

    if (state.selectedRelic) {
      accumulate(state.selectedRelic.weights, state.selectedRelic.affinity);
    }
    state.answers.forEach((ans) => {
      if (ans) accumulate(ans.weights, ans.affinity);
    });

    // 归一化到 38 ~ 98 区间，视觉更丰满且有区分度
    const dims = {};
    Object.keys(dimRaw).forEach((k) => {
      const scaled = Math.round(35 + (dimRaw[k] / 160) * 63);
      dims[k] = Math.max(36, Math.min(98, scaled));
    });

    // 综合「直接剧情亲和度 + 5维光谱相似度」排名
    const ranked = Object.values(DATA.characters)
      .map((char) => {
        let dist = 0;
        Object.keys(dims).forEach((k) => {
          dist += Math.abs(dims[k] - char.targetWeights[k]);
        });
        const spectrumScore = Math.max(0, 100 - dist / 5);
        const totalScore = (charScores[char.id] || 0) * 1.35 + spectrumScore * 0.48;
        return { char, totalScore };
      })
      .sort((a, b) => b.totalScore - a.totalScore);

    const primary = ranked[0].char;
    const secondary = ranked[1].char;
    const sumTop = ranked[0].totalScore + ranked[1].totalScore || 1;
    const primaryPct = Math.min(79, Math.max(56, Math.round((ranked[0].totalScore / sumTop) * 100) + 12));
    const secondaryPct = 100 - primaryPct;

    return { primary, secondary, primaryPct, secondaryPct, dims };
  }

  function runAnalyzing() {
    showScreen("analyzing");
    const items = Array.from(els.decodingSteps.querySelectorAll("li"));
    items.forEach((li) => {
      li.classList.remove("done");
      li.querySelector("span").textContent = "○";
    });

    items.forEach((li, i) => {
      setTimeout(() => {
        li.classList.add("done");
        li.querySelector("span").textContent = "✦";
        playPentatonicStep(i + 1);
      }, 420 + i * 520);
    });

    setTimeout(() => {
      state.result = calculateResult();
      playSealChord();
      renderResult();
      showScreen("result");
    }, 2150);
  }

  // ==================== 渲染结果页与双彩蛋 ====================
  function renderRadarSvg(dims, accentColor) {
    const cx = 145;
    const cy = 128;
    const R = 82;
    const keys = DATA.dimensions;
    const pointAt = (i, ratio) => {
      const angle = -Math.PI / 2 + (i * Math.PI * 2) / keys.length;
      return [cx + Math.cos(angle) * R * ratio, cy + Math.sin(angle) * R * ratio];
    };

    let svg = "";
    [0.25, 0.5, 0.75, 1].forEach((r) => {
      const pts = keys.map((_, i) => pointAt(i, r).join(",")).join(" ");
      svg += `<polygon points="${pts}" fill="none" stroke="rgba(223,192,124,0.22)" stroke-width="1"/>`;
    });

    keys.forEach((dim, i) => {
      const [x, y] = pointAt(i, 1);
      const [lx, ly] = pointAt(i, 1.24);
      svg += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(223,192,124,0.2)" stroke-width="1"/>`;
      svg += `<text x="${lx}" y="${ly}" fill="#e6d6bc" font-size="11.5" text-anchor="middle" dominant-baseline="middle">${dim.label}</text>`;
      svg += `<text x="${lx}" y="${ly + 14}" fill="#dfc07c" font-size="10.5" font-weight="600" text-anchor="middle">${dims[dim.key]}</text>`;
    });

    const dataPts = keys.map((d, i) => pointAt(i, dims[d.key] / 100).join(",")).join(" ");
    svg += `<polygon points="${dataPts}" fill="${accentColor}38" stroke="${accentColor}" stroke-width="2.2"/>`;
    keys.forEach((d, i) => {
      const [px, py] = pointAt(i, dims[d.key] / 100);
      svg += `<circle cx="${px}" cy="${py}" r="3.6" fill="#fff5e0" stroke="${accentColor}" stroke-width="2"/>`;
    });

    els.radarSvg.innerHTML = svg;
  }

  function renderDuel(char) {
    const duel = char.duel;
    els.duelSpeaker.textContent = duel.speaker;
    els.duelLine.textContent = duel.line;
    els.duelChoices.innerHTML = "";
    els.duelResult.classList.remove("show");
    els.duelResult.innerHTML = "";

    duel.choices.forEach((c, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "duel-btn";
      btn.innerHTML = `<b>${c.label}</b>${c.text}`;
      btn.addEventListener("click", () => {
        playPentatonicStep(idx + 2);
        Array.from(els.duelChoices.children).forEach((el, i) => el.classList.toggle("active", i === idx));
        els.duelResult.innerHTML = `
          <span class="duel-aura">${c.aura}</span>
          <p>${c.reply}</p>
        `;
        els.duelResult.classList.add("show");
      });
      els.duelChoices.appendChild(btn);
    });
  }

  function drawFortune() {
    let idx = Math.floor(Math.random() * DATA.fortunes.length);
    if (DATA.fortunes.length > 1 && idx === state.lastFortuneIdx) {
      idx = (idx + 1) % DATA.fortunes.length;
    }
    state.lastFortuneIdx = idx;
    const f = DATA.fortunes[idx];
    els.fortuneLuck.textContent = f.luck;
    els.fortuneTitle.textContent = f.title;
    els.fortuneOracle.textContent = f.oracle;
    els.fortuneYi.textContent = f.yi;
    els.fortuneJi.textContent = f.ji;
    els.fortuneNoble.textContent = f.noble;
  }

  function initFortunePlaque() {
    els.btnFlipPlaque.addEventListener("click", () => {
      if (state.plaqueFlipped) return;
      drawFortune();
      state.plaqueFlipped = true;
      els.plaqueInner.classList.add("flipped");
      els.btnRedrawFortune.style.display = "inline-block";
      playSealChord();
    });

    els.btnRedrawFortune.addEventListener("click", () => {
      playPluck(659.25, 0.2, 0.038);
      els.plaqueInner.classList.remove("flipped");
      setTimeout(() => {
        drawFortune();
        els.plaqueInner.classList.add("flipped");
        playPluck(783.99, 0.24, 0.038);
      }, 280);
    });
  }

  function renderResult() {
    const { primary, secondary, primaryPct, secondaryPct, dims } = state.result;
    const userTitle = state.nickname || "无名秀女";

    els.resCode.textContent = primary.code;
    els.resRarity.textContent = `同频稀有度 ${primary.rarity}`;
    els.resUser.textContent = `册封归属：${userTitle}`;
    els.resTag.textContent = primary.tag;
    els.resName.textContent = primary.name;
    els.resName.style.color = primary.color;
    els.resFullTitle.textContent = `${primary.fullTitle} · ${primary.palace}`;
    els.resSurvival.textContent = primary.survival.split("·")[0].trim();
    els.resQuote.textContent = primary.quote;

    els.resTraits.innerHTML = primary.traits
      .map((t) => `<span class="trait-pill"># ${t}</span>`)
      .join("");

    els.resSurface.textContent = primary.surface;
    els.resShadow.textContent = primary.shadow;
    renderRadarSvg(dims, primary.color);

    els.mixPrimaryLabel.textContent = `${primary.name} ${primaryPct}%`;
    els.mixSecondaryLabel.textContent = `${secondary.name} ${secondaryPct}%`;
    els.mixPrimaryBar.style.width = `${primaryPct}%`;
    els.mixSecondaryBar.style.width = `${secondaryPct}%`;

    els.resSummary.textContent = primary.summary;
    els.resModern.textContent = primary.modernRole;
    els.resWeakness.innerHTML = primary.weakness.map((w) => `<li>${w}</li>`).join("");
    els.resAlly.textContent = primary.bestAlly;
    els.resRival.textContent = primary.rival;

    // 重置并渲染两个互动彩蛋
    renderDuel(primary);
    state.plaqueFlipped = false;
    els.plaqueInner.classList.remove("flipped");
    els.btnRedrawFortune.style.display = "none";
  }

  // 3D 烫金卡片倾斜光效
  function initCardTilt() {
    const card = els.resultCard;
    const sheen = els.cardSheen;
    card.addEventListener("pointermove", (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      const rx = (0.5 - y) * 10;
      const ry = (x - 0.5) * 12;
      card.style.transform = `perspective(700px) rotateX(${rx}deg) rotateY(${ry}deg)`;
      sheen.style.opacity = "1";
      sheen.style.transform = `translate(${(x - 0.5) * 40}%, ${(y - 0.5) * 40}%)`;
    });
    card.addEventListener("pointerleave", () => {
      card.style.transform = "perspective(700px) rotateX(0deg) rotateY(0deg)";
      sheen.style.opacity = "0";
    });
  }

  // ==================== 双风格高清圣旨海报生成（Canvas 900×1580） ====================
  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 6) {
    const chars = Array.from(text);
    let line = "";
    let lines = [];
    for (let i = 0; i < chars.length; i++) {
      const test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = chars[i];
        if (lines.length >= maxLines - 1) break;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    lines.forEach((l, idx) => ctx.fillText(l, x, y + idx * lineHeight));
    return y + lines.length * lineHeight;
  }

  function renderPosterCanvas(theme) {
    const canvas = els.posterCanvas;
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    const { primary, secondary, primaryPct, secondaryPct, dims } = state.result;
    const userTitle = state.nickname || "无名秀女";

    const isImperial = theme === "imperial";
    const bgStart = isImperial ? "#2d0f12" : "#f8f1e1";
    const bgEnd = isImperial ? "#120607" : "#ece0c8";
    const inkMain = isImperial ? "#faf0dc" : "#261212";
    const inkSub = isImperial ? "#cdbca4" : "#5e463a";
    const accent = isImperial ? "#dfc07c" : "#a92c27";
    const cardBg = isImperial ? "rgba(255, 245, 224, 0.05)" : "rgba(169, 44, 39, 0.06)";
    const borderCol = isImperial ? "rgba(223, 192, 124, 0.42)" : "rgba(169, 44, 39, 0.34)";

    // 背景渐变
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, bgStart);
    grad.addColorStop(1, bgEnd);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 宫廷双框线
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, W - 72, H - 72);
    ctx.lineWidth = 1;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    // 顶部角标与朱红御印
    ctx.fillStyle = accent;
    ctx.font = "600 22px 'Songti SC', 'Microsoft YaHei', serif";
    ctx.fillText("雍正元年 · 紫禁花名册 · 册封圣旨", 78, 108);

    // 右上角印章
    ctx.save();
    ctx.fillStyle = "#b9332e";
    ctx.fillRect(W - 154, 72, 76, 76);
    ctx.strokeStyle = "#f5d79b";
    ctx.lineWidth = 2;
    ctx.strokeRect(W - 148, 78, 64, 64);
    ctx.fillStyle = "#fff5e2";
    ctx.font = "700 24px 'Songti SC', serif";
    ctx.textAlign = "center";
    ctx.fillText("甄学", W - 116, 106);
    ctx.fillText("御鉴", W - 116, 134);
    ctx.restore();

    // 用户归属与主角色名
    ctx.textAlign = "left";
    ctx.fillStyle = inkSub;
    ctx.font = "24px 'PingFang SC', 'Microsoft YaHei', sans-serif";
    ctx.fillText(`册封归属：${userTitle}   |   ${primary.survival}`, 78, 166);

    ctx.fillStyle = accent;
    ctx.font = "600 26px 'Songti SC', serif";
    ctx.fillText(primary.tag, 78, 224);

    ctx.fillStyle = isImperial ? primary.color : "#8e1f1c";
    ctx.font = "700 92px 'Songti SC', 'SimSun', serif";
    ctx.fillText(primary.name, 78, 324);

    ctx.fillStyle = inkSub;
    ctx.font = "25px 'Songti SC', serif";
    ctx.fillText(`${primary.fullTitle}  ·  ${primary.palace}`, 78, 372);

    // 经典台词卡
    ctx.fillStyle = cardBg;
    ctx.fillRect(78, 404, W - 156, 118);
    ctx.fillStyle = "#b9332e";
    ctx.fillRect(78, 404, 8, 118);
    ctx.fillStyle = inkMain;
    ctx.font = "27px 'Songti SC', serif";
    wrapCanvasText(ctx, primary.quote, 108, 452, W - 210, 42, 2);

    // 五维光谱雷达图
    const cx = W / 2;
    const cy = 735;
    const R = 148;
    const keys = DATA.dimensions;
    const pt = (i, r) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / keys.length;
      return [cx + Math.cos(a) * R * r, cy + Math.sin(a) * R * r];
    };

    [0.33, 0.66, 1].forEach((r) => {
      ctx.beginPath();
      keys.forEach((_, i) => {
        const [x, y] = pt(i, r);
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
      const [x, y] = pt(i, dims[d.key] / 100);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = isImperial ? "rgba(223, 192, 124, 0.28)" : "rgba(185, 51, 46, 0.22)";
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = "center";
    keys.forEach((d, i) => {
      const [lx, ly] = pt(i, 1.24);
      ctx.fillStyle = inkMain;
      ctx.font = "600 22px 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.fillText(`${d.label} ${dims[d.key]}`, lx, ly);
    });

    // 双魂成分条
    ctx.textAlign = "left";
    ctx.fillStyle = inkSub;
    ctx.font = "23px 'PingFang SC', 'Microsoft YaHei', sans-serif";
    ctx.fillText(`本命主魂：${primary.name} ${primaryPct}%`, 78, 965);
    ctx.textAlign = "right";
    ctx.fillText(`潜藏副魂：${secondary.name} ${secondaryPct}%`, W - 78, 965);

    const barW = W - 156;
    ctx.fillStyle = "#b9332e";
    ctx.fillRect(78, 984, (barW * primaryPct) / 100, 14);
    ctx.fillStyle = "#6ea88c";
    ctx.fillRect(78 + (barW * primaryPct) / 100, 984, (barW * secondaryPct) / 100, 14);

    // 深度剖析摘要
    ctx.textAlign = "left";
    ctx.fillStyle = cardBg;
    ctx.fillRect(78, 1030, W - 156, 330);
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(78, 1030, W - 156, 330);

    ctx.fillStyle = accent;
    ctx.font = "700 25px 'Songti SC', serif";
    ctx.fillText("❖ 甄学人格批注", 108, 1078);

    ctx.fillStyle = inkMain;
    ctx.font = "24px 'PingFang SC', 'Microsoft YaHei', sans-serif";
    const nextY = wrapCanvasText(ctx, primary.summary, 108, 1122, W - 216, 38, 4);

    ctx.fillStyle = inkSub;
    ctx.font = "22px 'PingFang SC', 'Microsoft YaHei', sans-serif";
    wrapCanvasText(ctx, `紫禁铁盟：${primary.bestAlly}  |  宿命死敌：${primary.rival}`, 108, Math.max(nextY + 20, 1295), W - 216, 32, 2);

    // 底部品牌水印
    ctx.fillStyle = accent;
    ctx.font = "600 23px 'Songti SC', serif";
    ctx.fillText(CONFIG.brandName, 78, 1455);
    ctx.fillStyle = inkSub;
    ctx.font = "20px 'PingFang SC', 'Microsoft YaHei', sans-serif";
    ctx.fillText(`${CONFIG.xhsHandle} · 测测你是《甄嬛传》里的谁`, 78, 1492);

    const dataUrl = canvas.toDataURL("image/png");
    els.posterPreview.src = dataUrl;
    els.btnDownloadPoster.href = dataUrl;
    els.btnDownloadPoster.download = `紫禁花名册-${primary.name}.png`;
  }

  // ==================== 初始化与事件绑定 ====================
  function init() {
    initPetals();
    initSealTrigger();
    initCardTilt();
    initFortunePlaque();

    els.coverBrand.textContent = CONFIG.brandName;
    els.footerBrand.textContent = CONFIG.brandName;
    els.redeemTip.textContent = CONFIG.purchaseTip;

    // 音效开关
    els.btnSound.addEventListener("click", () => {
      state.soundOn = !state.soundOn;
      els.btnSound.classList.toggle("muted", !state.soundOn);
      els.soundLabel.textContent = state.soundOn ? "琴音 开" : "琴音 关";
      if (state.soundOn) playPentatonicStep(2);
    });

    // 重新测试
    els.btnRetakeTop.addEventListener("click", () => {
      playPluck(523.25, 0.16, 0.03);
      showScreen("cover");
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
      recordCodeUsage(check.code);
      closeRedeemModal();
      playSealChord();
      startJourney();
    });

    // 海报弹窗与双主题切换
    els.btnPoster.addEventListener("click", () => {
      playPentatonicStep(4);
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
        playPentatonicStep(1);
        renderPosterCanvas(state.posterTheme);
      });
    });

    // 支持 URL 参数 ?code= 自动核验 与 ?preview=<角色ID> 快速截小红书主图
    const params = new URLSearchParams(window.location.search);
    const urlCode = params.get("code");
    if (urlCode) {
      const check = validateCode(urlCode);
      if (check.ok) state.unlockedCode = check.code;
    }

    const previewId = params.get("preview");
    if (previewId && DATA.characters[previewId]) {
      const primary = DATA.characters[previewId];
      const others = Object.values(DATA.characters).filter((c) => c.id !== previewId);
      state.nickname = "甄学十级选手";
      state.result = {
        primary,
        secondary: others[0],
        primaryPct: 72,
        secondaryPct: 28,
        dims: { ...primary.targetWeights },
      };
      renderResult();
      showScreen("result");
    }
  }

  init();
})();
