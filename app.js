(() => {
  const CONFIG = window.APP_CONFIG;
  const DATA = window.QUIZ_DATA;
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  // ==================== 状态管理 ====================
  const state = {
    nickname: "",
    soundOn: true,
    selectedTarot: null,
    currentIdx: 0,
    answers: [],
    result: null,
    posterTheme: "dark",
    unlockedCode: null,
  };

  // ==================== 克制的 Web Audio 微交互音效 ====================
  let audioCtx = null;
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

  function playTone(freq, duration = 0.08, type = "sine", volume = 0.04) {
    const ctx = getAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playUnlockChord() {
    playTone(392, 0.25, "sine", 0.045);
    setTimeout(() => playTone(493.88, 0.28, "sine", 0.04), 65);
    setTimeout(() => playTone(587.33, 0.36, "triangle", 0.035), 130);
  }

  // ==================== DOM 引用 ====================
  const screens = {
    cover: document.getElementById("screen-cover"),
    tarot: document.getElementById("screen-tarot"),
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
    tarotGrid: document.getElementById("tarot-grid"),
    tarotFeedback: document.getElementById("tarot-feedback"),
    btnPrev: document.getElementById("btn-prev"),
    pulseMeter: document.querySelector(".pulse-meter"),
    qCurrent: document.getElementById("q-current"),
    qTotal: document.getElementById("q-total"),
    progressFill: document.getElementById("progress-fill"),
    qScene: document.getElementById("q-scene"),
    qText: document.getElementById("q-text"),
    qBody: document.getElementById("question-body"),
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
    resEn: document.getElementById("res-en"),
    resDanger: document.getElementById("res-danger"),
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
    resLove: document.getElementById("res-love"),
    resTriggers: document.getElementById("res-triggers"),
    resBest: document.getElementById("res-best"),
    resRival: document.getElementById("res-rival"),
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
    themeTabs: document.querySelectorAll(".theme-tab"),
  };

  // ==================== 卡密校验算法（与 admin.html 保持一致） ====================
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

  function normalizeCode(raw) {
    return (raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  }

  function validateRedeemCode(rawInput) {
    const clean = normalizeCode(rawInput);
    if (!clean) return { ok: false, msg: "请输入兑换码" };
    if (CONFIG.demoCode && clean === normalizeCode(CONFIG.demoCode)) {
      return { ok: true, code: clean };
    }
    if (clean.length !== 8) {
      return { ok: false, msg: "兑换码格式应为 8 位字符（如 SH7K-9M2P）" };
    }
    const payload = clean.slice(0, 5);
    const sig = clean.slice(5);
    if (sig !== computeChecksum(payload, CONFIG.codeSecret)) {
      return { ok: false, msg: "兑换码无效，请核对小红书订单中的卡密" };
    }
    if (CONFIG.maxUsesPerCode > 0) {
      const usageMap = JSON.parse(localStorage.getItem("shadow_code_uses") || "{}");
      if ((usageMap[clean] || 0) >= CONFIG.maxUsesPerCode) {
        return { ok: false, msg: `该兑换码已达到使用上限（${CONFIG.maxUsesPerCode} 次）` };
      }
    }
    return { ok: true, code: clean };
  }

  function recordCodeUsage(code) {
    if (!code || (CONFIG.demoCode && code === normalizeCode(CONFIG.demoCode))) return;
    if (CONFIG.maxUsesPerCode <= 0) return;
    const usageMap = JSON.parse(localStorage.getItem("shadow_code_uses") || "{}");
    usageMap[code] = (usageMap[code] || 0) + 1;
    localStorage.setItem("shadow_code_uses", JSON.stringify(usageMap));
  }

  // ==================== 切屏与入口 ====================
  function showScreen(name) {
    Object.entries(screens).forEach(([key, el]) => {
      el.classList.toggle("active", key === name);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function tryBeginFlow() {
    if (!CONFIG.requireRedeemCode || state.unlockedCode) {
      beginTarotStep();
    } else {
      els.redeemError.textContent = "";
      openModal(els.modalRedeem);
      setTimeout(() => els.inputCode.focus(), 100);
    }
  }

  // ==================== 封面长按解封互动 ====================
  function setupSealHold() {
    const CIRC = 339.29;
    const HOLD_MS = 750;
    let rafId = null;
    let startTime = 0;
    let unlocked = false;

    const resetSeal = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
      els.btnSeal.classList.remove("pressing");
      if (!unlocked) {
        els.sealRing.style.strokeDashoffset = CIRC;
        els.sealText.textContent = "长按解封";
      }
    };

    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / HOLD_MS);
      els.sealRing.style.strokeDashoffset = CIRC * (1 - progress);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        unlocked = true;
        els.sealText.textContent = "已解封";
        playUnlockChord();
        setTimeout(() => {
          unlocked = false;
          els.sealRing.style.strokeDashoffset = CIRC;
          els.sealText.textContent = "长按解封";
          els.btnSeal.classList.remove("pressing");
          tryBeginFlow();
        }, 180);
      }
    };

    const startHold = (e) => {
      e.preventDefault();
      unlocked = false;
      startTime = performance.now();
      els.btnSeal.classList.add("pressing");
      els.sealText.textContent = "解封中...";
      playTone(260, 0.1, "sine", 0.03);
      rafId = requestAnimationFrame(tick);
    };

    els.btnSeal.addEventListener("pointerdown", startHold);
    els.btnSeal.addEventListener("pointerup", resetSeal);
    els.btnSeal.addEventListener("pointerleave", resetSeal);
    els.btnSeal.addEventListener("pointercancel", resetSeal);
  }

  // ==================== STEP 1: 直觉盲选暗面牌 ====================
  function beginTarotStep() {
    state.nickname = els.nicknameInput.value.trim();
    state.selectedTarot = null;
    els.tarotFeedback.textContent = "";
    els.tarotGrid.innerHTML = "";

    DATA.tarotCards.forEach((card) => {
      const el = document.createElement("div");
      el.className = "tarot-card";
      el.innerHTML = `
        <div class="tarot-face tarot-back">
          <div class="tarot-back-frame"></div>
          <div class="tarot-roman">${card.roman}</div>
          <div class="tarot-back-tip">SHADOW CARD</div>
        </div>
        <div class="tarot-face tarot-front">
          <div class="tarot-front-kw">${card.keyword}</div>
          <div class="tarot-front-title">${card.title}</div>
          <p class="tarot-front-whisper">${card.whisper}</p>
        </div>
      `;

      el.addEventListener("click", () => {
        if (state.selectedTarot) return;
        state.selectedTarot = card;
        playUnlockChord();
        el.classList.add("flipped");
        els.tarotGrid.querySelectorAll(".tarot-card").forEach((other) => {
          if (other !== el) other.classList.add("dimmed");
        });
        els.tarotFeedback.textContent = `已记录直觉印记「${card.title}」，即将进入深度校准...`;
        setTimeout(() => startQuiz(), 1150);
      });

      els.tarotGrid.appendChild(el);
    });

    showScreen("tarot");
  }

  // ==================== STEP 2: 情景选择 + 滑块校准 ====================
  function startQuiz() {
    state.currentIdx = 0;
    state.answers = new Array(DATA.questions.length).fill(null);
    els.qTotal.textContent = String(DATA.questions.length).padStart(2, "0");
    renderQuestion();
    showScreen("quiz");
  }

  function triggerPulse() {
    els.pulseMeter.classList.remove("active-beat");
    void els.pulseMeter.offsetWidth;
    els.pulseMeter.classList.add("active-beat");
    setTimeout(() => els.pulseMeter.classList.remove("active-beat"), 340);
  }

  function advanceQuestion() {
    if (state.currentIdx < DATA.questions.length - 1) {
      state.currentIdx += 1;
      renderQuestion();
    } else {
      runAnalyzing();
    }
  }

  function renderQuestion() {
    const q = DATA.questions[state.currentIdx];
    const total = DATA.questions.length;

    els.qCurrent.textContent = String(state.currentIdx + 1).padStart(2, "0");
    els.progressFill.style.width = `${((state.currentIdx + 1) / total) * 100}%`;
    els.btnPrev.disabled = state.currentIdx === 0;
    els.qScene.textContent = q.scene;
    els.qText.textContent = q.text;
    els.qBody.innerHTML = "";

    if (q.type === "slider") {
      renderSliderQuestion(q);
    } else {
      renderChoiceQuestion(q);
    }
  }

  function renderChoiceQuestion(q) {
    const list = document.createElement("div");
    list.className = "options-list";

    q.options.forEach((opt, optIdx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      if (state.answers[state.currentIdx] === optIdx) {
        btn.classList.add("selected");
      }
      btn.innerHTML = `
        <span class="option-letter">${opt.label}</span>
        <span>${opt.text}</span>
      `;
      btn.addEventListener("click", () => {
        state.answers[state.currentIdx] = optIdx;
        playTone(460 + optIdx * 35, 0.07, "sine", 0.032);
        triggerPulse();
        list.querySelectorAll(".option-btn").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        setTimeout(advanceQuestion, 230);
      });
      list.appendChild(btn);
    });

    els.qBody.appendChild(list);
  }

  function findSliderStop(q, val) {
    return q.stops.find((s) => val <= s.max) || q.stops[q.stops.length - 1];
  }

  function renderSliderQuestion(q) {
    const initialVal = typeof state.answers[state.currentIdx] === "number" ? state.answers[state.currentIdx] : 50;
    const initialStop = findSliderStop(q, initialVal);

    const card = document.createElement("div");
    card.className = "slider-card";
    card.innerHTML = `
      <div class="slider-readout">
        <strong id="slider-title">${initialStop.title}</strong>
        <span id="slider-desc">${initialStop.desc}</span>
      </div>
      <input id="slider-range" class="range-input" type="range" min="0" max="100" value="${initialVal}" />
      <div class="slider-ends">
        <span>${q.leftLabel}</span>
        <span>${q.rightLabel}</span>
      </div>
      <button id="btn-slider-confirm" class="btn-primary" type="button">确认直觉校准</button>
    `;

    els.qBody.appendChild(card);

    const range = card.querySelector("#slider-range");
    const titleEl = card.querySelector("#slider-title");
    const descEl = card.querySelector("#slider-desc");
    let lastStopTitle = initialStop.title;

    range.addEventListener("input", () => {
      const val = Number(range.value);
      const stop = findSliderStop(q, val);
      titleEl.textContent = stop.title;
      descEl.textContent = stop.desc;
      if (stop.title !== lastStopTitle) {
        lastStopTitle = stop.title;
        playTone(340 + val * 2, 0.04, "sine", 0.02);
      }
    });

    card.querySelector("#btn-slider-confirm").addEventListener("click", () => {
      state.answers[state.currentIdx] = Number(range.value);
      playTone(540, 0.09, "triangle", 0.035);
      triggerPulse();
      setTimeout(advanceQuestion, 180);
    });
  }

  // ==================== 结果计算 ====================
  function calculateResult() {
    const scoreMap = {};
    Object.keys(DATA.personas).forEach((id) => {
      scoreMap[id] = 0;
    });

    if (state.selectedTarot) {
      Object.entries(state.selectedTarot.scores).forEach(([id, pts]) => {
        scoreMap[id] = (scoreMap[id] || 0) + pts;
      });
    }

    state.answers.forEach((ans, qIdx) => {
      if (ans === null) return;
      const q = DATA.questions[qIdx];
      let scoresObj = null;
      if (q.type === "slider") {
        scoresObj = findSliderStop(q, ans).scores;
      } else {
        scoresObj = q.options[ans]?.scores;
      }
      if (scoresObj) {
        Object.entries(scoresObj).forEach(([id, pts]) => {
          scoreMap[id] = (scoreMap[id] || 0) + pts;
        });
      }
    });

    const ranked = Object.entries(scoreMap).sort((a, b) => b[1] - a[1]);
    const primary = DATA.personas[ranked[0][0]];
    const secondary = DATA.personas[ranked[1][0]];

    const topScore = ranked[0][1] || 1;
    const secScore = ranked[1][1] || 0;
    const primaryPct = Math.min(78, Math.max(54, Math.round((topScore / (topScore + secScore)) * 100)));
    const secondaryPct = 100 - primaryPct;

    const blendRatio = Math.min(0.32, secScore / (topScore * 2.5));
    const radarValues = {};
    DATA.dimensions.forEach(({ key }) => {
      const val = Math.round(primary.profile[key] * (1 - blendRatio) + secondary.profile[key] * blendRatio);
      radarValues[key] = Math.max(26, Math.min(99, val));
    });

    const dangerScore = Math.min(98, Math.max(68, primary.dangerBase + Math.round((topScore - 14) * 0.65)));

    return {
      primary,
      secondary,
      primaryPct,
      secondaryPct,
      dangerScore,
      radarValues,
      nickname: state.nickname || "匿名受试者",
    };
  }

  function runAnalyzing() {
    showScreen("analyzing");
    const items = els.decodingSteps.querySelectorAll("li");
    items.forEach((li) => {
      li.classList.remove("done");
      li.querySelector("span").textContent = "○";
    });

    let step = 0;
    const timer = setInterval(() => {
      if (step < items.length) {
        items[step].classList.add("done");
        items[step].querySelector("span").textContent = "✦";
        playTone(420 + step * 70, 0.08, "sine", 0.025);
        step += 1;
      } else {
        clearInterval(timer);
        if (state.unlockedCode) recordCodeUsage(state.unlockedCode);
        state.result = calculateResult();
        renderResult(state.result);
        playUnlockChord();
        showScreen("result");
      }
    }, 520);
  }

  // ==================== 渲染结果页与 3D 卡片微倾斜 ====================
  function animateNumber(el, target) {
    let curr = Math.max(20, target - 36);
    const step = () => {
      curr += 2;
      if (curr >= target) {
        el.textContent = `${target}%`;
      } else {
        el.textContent = `${curr}%`;
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  }

  function renderResult(res) {
    const p = res.primary;

    els.resultCard.style.background = `linear-gradient(155deg, ${p.bgGrad[0]}, ${p.bgGrad[1]})`;
    els.resultCard.style.boxShadow = `0 20px 50px ${p.glow}`;
    els.resCode.textContent = p.code;
    els.resRarity.textContent = `稀有度 ${p.rarity}`;
    els.resUser.textContent = `档案归属：${res.nickname}`;
    els.resTag.textContent = p.tag;
    els.resTag.style.color = p.color;
    els.resName.textContent = p.name;
    els.resEn.textContent = p.en;
    els.resDanger.style.color = p.color;
    animateNumber(els.resDanger, res.dangerScore);
    els.resQuote.textContent = p.quote;
    els.resQuote.style.borderLeftColor = p.color;

    els.resTraits.innerHTML = p.traits.map((t) => `<span class="trait-pill"># ${t}</span>`).join("");
    els.resSurface.textContent = p.surfaceSelf;
    els.resShadow.textContent = p.shadowSelf;

    els.mixPrimaryLabel.textContent = `${p.name} ${res.primaryPct}%`;
    els.mixSecondaryLabel.textContent = `${res.secondary.name} ${res.secondaryPct}%`;
    els.mixPrimaryBar.style.width = `${res.primaryPct}%`;
    els.mixPrimaryBar.style.background = p.color;
    els.mixSecondaryBar.style.width = `${res.secondaryPct}%`;

    els.resSummary.textContent = p.summary;
    els.resLove.textContent = p.loveStyle;
    els.resTriggers.innerHTML = p.triggers.map((tr) => `<li>${tr}</li>`).join("");
    els.resBest.textContent = p.matchBest;
    els.resRival.textContent = p.matchRival;

    renderRadarSvg(res.radarValues, p.color);
  }

  function setupCardTilt() {
    const card = els.resultCard;
    const sheen = els.cardSheen;

    const handleMove = (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      const rotY = (x - 0.5) * 9;
      const rotX = (0.5 - y) * 9;
      card.style.transform = `perspective(700px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
      sheen.style.opacity = "1";
      sheen.style.background = `radial-gradient(circle at ${x * 100}% ${y * 100}%, rgba(255,255,255,0.16), transparent 58%)`;
    };

    const resetTilt = () => {
      card.style.transform = "perspective(700px) rotateX(0deg) rotateY(0deg)";
      sheen.style.opacity = "0";
    };

    card.addEventListener("pointermove", handleMove);
    card.addEventListener("pointerleave", resetTilt);
  }

  function renderRadarSvg(values, accentColor) {
    const cx = 140;
    const cy = 122;
    const maxR = 76;
    const dims = DATA.dimensions;
    const count = dims.length;

    const getPoint = (idx, r) => {
      const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
      return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
    };

    let svg = "";
    [0.25, 0.5, 0.75, 1].forEach((scale) => {
      const pts = dims.map((_, i) => getPoint(i, maxR * scale).join(",")).join(" ");
      svg += `<polygon points="${pts}" fill="none" stroke="rgba(255,255,255,0.11)" stroke-width="1" />`;
    });

    dims.forEach((d, i) => {
      const [x, y] = getPoint(i, maxR);
      const [lx, ly] = getPoint(i, maxR + 24);
      svg += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(255,255,255,0.09)" stroke-width="1" />`;
      svg += `<text x="${lx}" y="${ly}" fill="#c6ccd9" font-size="11" text-anchor="middle" dominant-baseline="middle">${d.label}</text>`;
      svg += `<text x="${lx}" y="${ly + 13}" fill="${accentColor}" font-size="10" font-weight="700" text-anchor="middle">${values[d.key]}</text>`;
    });

    const dataPts = dims.map((d, i) => getPoint(i, (values[d.key] / 100) * maxR).join(",")).join(" ");
    svg += `<polygon points="${dataPts}" fill="${accentColor}" fill-opacity="0.22" stroke="${accentColor}" stroke-width="2" />`;

    dims.forEach((d, i) => {
      const [x, y] = getPoint(i, (values[d.key] / 100) * maxR);
      svg += `<circle cx="${x}" cy="${y}" r="3.2" fill="#ffffff" stroke="${accentColor}" stroke-width="1.8" />`;
    });

    els.radarSvg.innerHTML = svg;
  }

  // ==================== 双风格高清海报生成 (900x1560) ====================
  function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    const chars = Array.from(text);
    let line = "";
    let currY = y;
    for (let i = 0; i < chars.length; i++) {
      const test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line !== "") {
        ctx.fillText(line, x, currY);
        line = chars[i];
        currY += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, currY);
      currY += lineHeight;
    }
    return currY;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function generatePoster(res, theme = "dark") {
    const canvas = els.posterCanvas;
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    const p = res.primary;
    const isLight = theme === "editorial";

    const palette = isLight
      ? {
          bg1: "#f6f2ea",
          bg2: "#ebe3d5",
          cardBg: "#ffffff",
          cardBorder: "rgba(25, 22, 18, 0.12)",
          textMain: "#171614",
          textSub: "#6c665c",
          accent: "#8c6239",
          grid: "rgba(25, 22, 18, 0.04)",
          quoteBg: "#f3eee4",
          pillBg: "#f1ece2",
        }
      : {
          bg1: p.bgGrad[0],
          bg2: "#08090f",
          cardBg: "rgba(255, 255, 255, 0.045)",
          cardBorder: "rgba(255, 255, 255, 0.14)",
          textMain: "#f5f4f0",
          textSub: "rgba(255, 255, 255, 0.6)",
          accent: p.color,
          grid: "rgba(255, 255, 255, 0.03)",
          quoteBg: "rgba(0, 0, 0, 0.34)",
          pillBg: "rgba(255, 255, 255, 0.08)",
        };

    // 背景
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, palette.bg1);
    bgGrad.addColorStop(1, palette.bg2);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 细网格
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // 顶部栏
    ctx.fillStyle = palette.textSub;
    ctx.font = "600 22px -apple-system, 'PingFang SC', sans-serif";
    ctx.fillText("SHADOW ARCHIVE // 暗面人格档案", 64, 86);
    ctx.textAlign = "right";
    ctx.fillStyle = palette.accent;
    ctx.fillText(`稀有度 ${p.rarity}`, W - 64, 86);
    ctx.textAlign = "left";

    ctx.strokeStyle = palette.cardBorder;
    ctx.beginPath(); ctx.moveTo(64, 112); ctx.lineTo(W - 64, 112); ctx.stroke();

    // 主档案卡片
    roundRect(ctx, 56, 146, W - 112, 430, 30);
    ctx.fillStyle = palette.cardBg;
    ctx.fill();
    ctx.strokeStyle = palette.cardBorder;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = palette.textSub;
    ctx.font = "500 22px -apple-system, 'PingFang SC', sans-serif";
    ctx.fillText(`受试者：${res.nickname}   ·   ${p.code}`, 94, 200);

    // 分类标签
    roundRect(ctx, 94, 224, 186, 40, 20);
    ctx.fillStyle = palette.pillBg;
    ctx.fill();
    ctx.fillStyle = palette.accent;
    ctx.font = "700 21px -apple-system, 'PingFang SC', sans-serif";
    ctx.fillText(p.tag, 118, 252);

    // 主标题（衬线体）
    ctx.fillStyle = palette.textMain;
    ctx.font = "700 84px 'Songti SC', 'Noto Serif SC', Georgia, serif";
    ctx.fillText(p.name, 92, 356);

    ctx.fillStyle = palette.textSub;
    ctx.font = "600 21px ui-monospace, Menlo, monospace";
    ctx.fillText(p.en, 96, 398);

    // 危险浓度
    ctx.textAlign = "right";
    ctx.fillStyle = palette.textSub;
    ctx.font = "500 21px -apple-system, 'PingFang SC', sans-serif";
    ctx.fillText("危险浓度", W - 94, 258);
    ctx.fillStyle = palette.accent;
    ctx.font = "700 84px ui-monospace, Menlo, monospace";
    ctx.fillText(`${res.dangerScore}%`, W - 92, 352);
    ctx.textAlign = "left";

    // 金句
    roundRect(ctx, 94, 436, W - 188, 102, 16);
    ctx.fillStyle = palette.quoteBg;
    ctx.fill();
    ctx.fillStyle = palette.accent;
    ctx.fillRect(94, 436, 6, 102);

    ctx.fillStyle = palette.textMain;
    ctx.font = "500 24px 'Songti SC', 'PingFang SC', serif";
    wrapText(ctx, p.quote, 120, 480, W - 240, 35);

    // 雷达图
    const rCx = W / 2;
    const rCy = 800;
    const maxR = 144;
    const dims = DATA.dimensions;
    const getPt = (idx, r) => {
      const ang = (Math.PI * 2 * idx) / dims.length - Math.PI / 2;
      return [rCx + Math.cos(ang) * r, rCy + Math.sin(ang) * r];
    };

    [0.25, 0.5, 0.75, 1].forEach((scale) => {
      ctx.beginPath();
      dims.forEach((_, i) => {
        const [x, y] = getPt(i, maxR * scale);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.strokeStyle = palette.cardBorder;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    });

    dims.forEach((d, i) => {
      const [x, y] = getPt(i, maxR);
      ctx.beginPath(); ctx.moveTo(rCx, rCy); ctx.lineTo(x, y);
      ctx.strokeStyle = palette.cardBorder;
      ctx.stroke();

      const [lx, ly] = getPt(i, maxR + 44);
      ctx.textAlign = "center";
      ctx.fillStyle = palette.textMain;
      ctx.font = "600 22px -apple-system, 'PingFang SC', sans-serif";
      ctx.fillText(d.label, lx, ly);
      ctx.fillStyle = palette.accent;
      ctx.font = "700 21px ui-monospace, Menlo, monospace";
      ctx.fillText(String(res.radarValues[d.key]), lx, ly + 26);
    });
    ctx.textAlign = "left";

    ctx.beginPath();
    dims.forEach((d, i) => {
      const [x, y] = getPt(i, (res.radarValues[d.key] / 100) * maxR);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = isLight ? "rgba(140, 98, 57, 0.18)" : p.glow;
    ctx.fill();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // 底部反差对照与副人格
    roundRect(ctx, 56, 1020, W - 112, 390, 26);
    ctx.fillStyle = palette.cardBg;
    ctx.fill();
    ctx.strokeStyle = palette.cardBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    ctx.font = "700 22px -apple-system, 'PingFang SC', sans-serif";
    ctx.fillText(`主暗面 ${p.name} ${res.primaryPct}%  ×  副人格 ${res.secondary.name} ${res.secondaryPct}%`, 92, 1074);

    ctx.fillStyle = palette.textSub;
    ctx.font = "600 20px -apple-system, 'PingFang SC', sans-serif";
    ctx.fillText("表象 · 别人眼中的你", 92, 1124);
    ctx.fillStyle = palette.textMain;
    ctx.font = "400 23px -apple-system, 'PingFang SC', sans-serif";
    wrapText(ctx, p.surfaceSelf, 92, 1162, W - 184, 34);

    ctx.fillStyle = palette.accent;
    ctx.font = "600 20px -apple-system, 'PingFang SC', sans-serif";
    ctx.fillText("暗面 · 深夜真实的你", 92, 1236);
    ctx.fillStyle = palette.textMain;
    ctx.font = "400 23px -apple-system, 'PingFang SC', sans-serif";
    wrapText(ctx, p.shadowSelf, 92, 1274, W - 184, 34);

    // 标签
    let tagX = 92;
    p.traits.forEach((t) => {
      const label = `# ${t}`;
      ctx.font = "600 20px -apple-system, 'PingFang SC', sans-serif";
      const tw = ctx.measureText(label).width + 34;
      roundRect(ctx, tagX, 1344, tw, 40, 20);
      ctx.fillStyle = palette.pillBg;
      ctx.fill();
      ctx.fillStyle = palette.textMain;
      ctx.fillText(label, tagX + 17, 1371);
      tagX += tw + 12;
    });

    // 页脚水印
    ctx.fillStyle = palette.textSub;
    ctx.font = "600 21px -apple-system, 'PingFang SC', sans-serif";
    ctx.fillText(CONFIG.brandName, 64, 1488);
    ctx.textAlign = "right";
    ctx.fillStyle = palette.accent;
    ctx.fillText(CONFIG.xhsHandle, W - 64, 1488);
    ctx.textAlign = "left";

    return canvas.toDataURL("image/png");
  }

  function refreshPoster() {
    if (!state.result) return;
    const dataUrl = generatePoster(state.result, state.posterTheme);
    els.posterPreview.src = dataUrl;
    els.btnDownloadPoster.href = dataUrl;
    els.btnDownloadPoster.download = `暗面档案-${state.result.primary.name}-${state.posterTheme}.png`;
  }

  // ==================== 弹窗与初始化 ====================
  function openModal(modal) {
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
  }

  function closeModal(modal) {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  }

  function init() {
    els.coverBrand.textContent = CONFIG.brandName;
    els.footerBrand.textContent = `${CONFIG.brandName} · ${CONFIG.xhsHandle}`;
    els.redeemTip.textContent = CONFIG.purchaseTip;

    setupSealHold();
    setupCardTilt();

    // 音效开关
    els.btnSound.addEventListener("click", () => {
      state.soundOn = !state.soundOn;
      els.btnSound.classList.toggle("muted", !state.soundOn);
      els.soundLabel.textContent = state.soundOn ? "音效 开" : "音效 关";
      if (state.soundOn) playTone(520, 0.06, "sine", 0.03);
    });

    // URL 参数支持 ?code=XXXX-XXXX 与 ?preview=xxx
    const params = new URLSearchParams(window.location.search);
    const urlCode = params.get("code");
    if (urlCode) {
      const check = validateRedeemCode(urlCode);
      if (check.ok) state.unlockedCode = check.code;
    }

    const previewId = params.get("preview");
    if (previewId && DATA.personas[previewId]) {
      const p = DATA.personas[previewId];
      const allIds = Object.keys(DATA.personas);
      const secId = allIds[(allIds.indexOf(previewId) + 1) % allIds.length];
      state.result = {
        primary: p,
        secondary: DATA.personas[secId],
        primaryPct: 68,
        secondaryPct: 32,
        dangerScore: p.dangerBase + 3,
        radarValues: { ...p.profile },
        nickname: "小红书体验官",
      };
      renderResult(state.result);
      showScreen("result");
    }

    els.btnQuickStart.addEventListener("click", () => {
      playTone(440, 0.07, "sine", 0.03);
      tryBeginFlow();
    });

    els.btnVerifyCode.addEventListener("click", () => {
      const res = validateRedeemCode(els.inputCode.value);
      if (!res.ok) {
        els.redeemError.textContent = res.msg;
        return;
      }
      state.unlockedCode = res.code;
      closeModal(els.modalRedeem);
      beginTarotStep();
    });

    els.inputCode.addEventListener("keydown", (e) => {
      if (e.key === "Enter") els.btnVerifyCode.click();
    });

    els.btnPrev.addEventListener("click", () => {
      if (state.currentIdx > 0) {
        state.currentIdx -= 1;
        renderQuestion();
      }
    });

    els.btnRetakeTop.addEventListener("click", () => showScreen("cover"));

    els.btnPoster.addEventListener("click", () => {
      playTone(500, 0.08, "triangle", 0.03);
      refreshPoster();
      openModal(els.modalPoster);
    });

    els.themeTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        els.themeTabs.forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        state.posterTheme = tab.dataset.theme;
        playTone(480, 0.05, "sine", 0.025);
        refreshPoster();
      });
    });

    els.btnCloseRedeem.addEventListener("click", () => closeModal(els.modalRedeem));
    els.btnClosePoster.addEventListener("click", () => closeModal(els.modalPoster));
    [els.modalRedeem, els.modalPoster].forEach((m) => {
      m.addEventListener("click", (e) => {
        if (e.target === m) closeModal(m);
      });
    });
  }

  init();
})();
