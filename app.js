(function () {
  const STORAGE_KEYS = {
    CUSTOM: "jarvis_copilot_custom_v1",
    SESSION: "jarvis_copilot_session_v1",
    PREFS: "jarvis_copilot_prefs_v1"
  };

  const BUILTIN_ITEMS = [
    {
      id: "b1",
      title: "Push current branch & set upstream",
      category: "git",
      tags: ["git", "push", "github", "upstream"],
      code: "git push -u origin HEAD"
    },
    {
      id: "b2",
      title: "Undo last commit (keep changes staged)",
      category: "git",
      tags: ["git", "reset", "undo", "fix"],
      code: "git reset --soft HEAD~1"
    },
    {
      id: "b3",
      title: "Discard local changes in a file",
      category: "git",
      tags: ["git", "restore", "checkout", "fix"],
      code: "git checkout -- index.html"
    },
    {
      id: "b4",
      title: "Sync branch with remote main via rebase",
      category: "git",
      tags: ["git", "pull", "rebase", "conflict"],
      code: "git fetch origin && git rebase origin/main"
    },
    {
      id: "b5",
      title: "Abort a messy merge or rebase",
      category: "git",
      tags: ["git", "merge", "rebase", "abort", "fix"],
      code: "git merge --abort || git rebase --abort"
    },
    {
      id: "b6",
      title: "Inspect remote URLs & branch tracking",
      category: "git",
      tags: ["git", "remote", "github", "branch"],
      code: "git remote -v && git branch -vv"
    },
    {
      id: "b7",
      title: "Fix case-sensitivity filename issues in Git",
      category: "git",
      tags: ["git", "case", "mv", "github", "fix"],
      code: "git mv --force OldName.html oldname.html && git status -s"
    },
    {
      id: "b8",
      title: "Serve local folder offline (Python)",
      category: "terminal",
      tags: ["terminal", "server", "local", "preview"],
      code: "python3 -m http.server 8080"
    },
    {
      id: "b9",
      title: "Find process using a local port",
      category: "terminal",
      tags: ["terminal", "port", "debug", "fix"],
      code: "lsof -i :8080 || ss -tulpn | grep 8080"
    },
    {
      id: "b10",
      title: "Inspect recent compact Git log",
      category: "terminal",
      tags: ["terminal", "git", "log", "history"],
      code: "git log --oneline --graph --decorate -n 12"
    },
    {
      id: "b11",
      title: "Accessible semantic HTML card template",
      category: "html",
      tags: ["html", "ui", "card", "semantic"],
      code: `<article style="padding:14px;border:1px solid #2de2ff;border-radius:10px;background:#071926;color:#e6f7ff;font-family:system-ui">
  <h4 style="margin:0 0 6px;color:#2de2ff">Status Module</h4>
  <p style="margin:0;font-size:13px">All offline subsystems operational.</p>
</article>`
    },
    {
      id: "b12",
      title: "Glassmorphic HUD surface CSS",
      category: "css",
      tags: ["css", "hud", "glass", "layout"],
      code: `.hud-surface {
  background: rgba(8, 24, 38, 0.78);
  border: 1px solid rgba(45, 226, 255, 0.35);
  border-radius: 12px;
  backdrop-filter: blur(8px);
}`
    },
    {
      id: "b13",
      title: "Safe localStorage helper wrapper",
      category: "js",
      tags: ["js", "storage", "offline", "helper"],
      code: `function saveLocal(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); return true; }
  catch (e) { console.warn("Storage error:", e); return false; }
}`
    }
  ];

  const NUDGES = [
    "Run 'git status -sb' before committing so untracked build files don't slip into GitHub Pages.",
    "Keep main branch deployable—test experimental UI tweaks on a feature branch or in the Live Sandbox first.",
    "If 'git push' is rejected with non-fast-forward, pull with rebase or fetch before forcing anything.",
    "Use conventional commit prefixes like 'fix:' or 'feat:' so your GitHub history stays easy to scan.",
    "Remember that custom trained modules live in your browser's localStorage—export or back up important snippets when switching browsers."
  ];

  const ERROR_RULES = [
    {
      match: /non-fast-forward|failed to push some refs|fetch first|rejected/i,
      label: "Git Push Rejected (Remote Ahead)",
      diagnosis: "Your local branch is behind the remote GitHub branch.",
      fix: "git pull --rebase origin main && git push"
    },
    {
      match: /merge conflict|conflict \(content\)|unmerged paths|both modified/i,
      label: "Git Merge / Rebase Conflict",
      diagnosis: "Conflicting edits exist between branches; resolve conflict markers before continuing.",
      fix: "git status && git rebase --continue"
    },
    {
      match: /permission denied \(publickey\)|authentication failed|repository not found|could not read from remote/i,
      label: "GitHub Authentication / Permission Error",
      diagnosis: "SSH key or token/credentials failed for the remote repository.",
      fix: "git remote -v && ssh -T git@github.com"
    },
    {
      match: /detached head|you are in 'detached head' state/i,
      label: "Detached HEAD State",
      diagnosis: "HEAD points directly to a commit rather than a branch.",
      fix: "git switch -c fix/detached-work"
    },
    {
      match: /not a git repository/i,
      label: "Not a Git Repository",
      diagnosis: "Current terminal folder has no .git directory initialized.",
      fix: "git init && git status"
    },
    {
      match: /pathspec .* did not match|no such file or directory/i,
      label: "File or Path Not Found",
      diagnosis: "The target filename or folder path does not match the current working directory.",
      fix: "pwd && ls -la"
    }
  ];

  const state = {
    customItems: [],
    activeCategory: "all",
    searchQuery: "",
    nudgeIndex: 0,
    lastFixCommand: "",
    session: { loggedIn: true, callsign: "Operator" },
    prefs: { voiceEnabled: true, gridEnabled: true, ambientEnabled: false, autoNudge: true }
  };

  let audioCtx = null;
  let ambientOsc = null;
  let ambientGain = null;
  let nudgeTimer = null;

  function loadState() {
    try {
      const rawCustom = localStorage.getItem(STORAGE_KEYS.CUSTOM);
      if (rawCustom) {
        const parsed = JSON.parse(rawCustom);
        if (Array.isArray(parsed)) state.customItems = parsed;
      }
    } catch (_) {}

    try {
      const rawSession = localStorage.getItem(STORAGE_KEYS.SESSION);
      if (rawSession) {
        const parsed = JSON.parse(rawSession);
        if (parsed && typeof parsed.loggedIn === "boolean") {
          state.session = {
            loggedIn: parsed.loggedIn,
            callsign: (parsed.callsign || "Operator").trim() || "Operator"
          };
        }
      }
    } catch (_) {}

    try {
      const rawPrefs = localStorage.getItem(STORAGE_KEYS.PREFS);
      if (rawPrefs) {
        const parsed = JSON.parse(rawPrefs);
        state.prefs = { ...state.prefs, ...parsed };
      }
    } catch (_) {}
  }

  function saveCustomItems() {
    try {
      localStorage.setItem(STORAGE_KEYS.CUSTOM, JSON.stringify(state.customItems));
    } catch (_) {}
  }

  function saveSession() {
    try {
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(state.session));
    } catch (_) {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEYS.PREFS, JSON.stringify(state.prefs));
    } catch (_) {}
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 2400);
  }

  function setSpeakingUI(active, text) {
    const widget = document.getElementById("voiceWidget");
    const label = document.getElementById("voiceStatusLabel");
    if (active) {
      widget.classList.add("speaking");
      label.textContent = text || "Speaking...";
    } else {
      widget.classList.remove("speaking");
      label.textContent = state.session.loggedIn
        ? (state.prefs.voiceEnabled ? "Ready" : "Muted")
        : "Locked";
    }
  }

  function speak(text, force = false) {
    if (!text) return;
    if (!force && (!state.session.loggedIn || !state.prefs.voiceEnabled)) return;
    if (!("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.02;
      utter.pitch = 0.96;
      utter.onstart = () => setSpeakingUI(true, "Speaking...");
      utter.onend = () => setSpeakingUI(false);
      utter.onerror = () => setSpeakingUI(false);
      window.speechSynthesis.speak(utter);
    } catch (_) {
      setSpeakingUI(false);
    }
  }

  function stopSpeech() {
    try {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    } catch (_) {}
    setSpeakingUI(false);
  }

  function ensureAudioContext() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function startAmbient() {
    if (!state.session.loggedIn) return;
    const ctx = ensureAudioContext();
    if (!ctx) return;
    if (ambientOsc) return;
    try {
      ambientOsc = ctx.createOscillator();
      ambientGain = ctx.createGain();
      ambientOsc.type = "sine";
      ambientOsc.frequency.setValueAtTime(64, ctx.currentTime);
      ambientGain.gain.setValueAtTime(0.015, ctx.currentTime);
      ambientOsc.connect(ambientGain);
      ambientGain.connect(ctx.destination);
      ambientOsc.start();
      state.prefs.ambientEnabled = true;
      savePrefs();
      syncButtons();
    } catch (_) {}
  }

  function stopAmbient() {
    try {
      if (ambientOsc) {
        ambientOsc.stop();
        ambientOsc.disconnect();
        ambientOsc = null;
      }
      if (ambientGain) {
        ambientGain.disconnect();
        ambientGain = null;
      }
    } catch (_) {}
    state.prefs.ambientEnabled = false;
    savePrefs();
    syncButtons();
  }

  function pauseAllMediaOnLogout() {
    stopSpeech();
    stopAmbient();
  }

  function getAllItems() {
    const mappedCustom = state.customItems.map((item) => ({
      ...item,
      isCustom: true
    }));
    return [...mappedCustom, ...BUILTIN_ITEMS];
  }

  function parseSearch(raw) {
    const trimmed = (raw || "").trim().toLowerCase();
    let catFilter = null;
    let tagFilter = null;
    const terms = [];

    trimmed.split(/\s+/).filter(Boolean).forEach((tok) => {
      if (tok.startsWith("cat:")) {
        catFilter = tok.slice(4);
      } else if (tok.startsWith("tag:")) {
        tagFilter = tok.slice(4);
      } else {
        terms.push(tok);
      }
    });

    return { catFilter, tagFilter, terms };
  }

  function getFilteredItems() {
    const { catFilter, tagFilter, terms } = parseSearch(state.searchQuery);
    return getAllItems().filter((item) => {
      if (state.activeCategory !== "all" && item.category !== state.activeCategory) {
        return false;
      }
      if (catFilter && item.category.toLowerCase() !== catFilter) {
        return false;
      }
      const tags = Array.isArray(item.tags) ? item.tags.map((t) => String(t).toLowerCase()) : [];
      if (tagFilter && !tags.some((t) => t.includes(tagFilter))) {
        return false;
      }
      if (terms.length > 0) {
        const hay = `${item.title} ${item.category} ${tags.join(" ")} ${item.code}`.toLowerCase();
        return terms.every((term) => hay.includes(term));
      }
      return true;
    });
  }

  function renderCategoryTabs() {
    const cats = [
      { id: "all", label: "All" },
      { id: "git", label: "Git & GitHub" },
      { id: "terminal", label: "Terminal" },
      { id: "html", label: "HTML" },
      { id: "css", label: "CSS" },
      { id: "js", label: "JS" }
    ];
    const bar = document.getElementById("categoryTabs");
    bar.innerHTML = "";
    cats.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tab-chip" + (state.activeCategory === c.id ? " active-pill" : "");
      btn.textContent = c.label;
      btn.addEventListener("click", () => {
        state.activeCategory = c.id;
        renderCategoryTabs();
        renderMatrix();
      });
      bar.appendChild(btn);
    });
  }

  function copyText(text, label = "Copied to clipboard") {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(label),
        () => fallbackCopy(text, label)
      );
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); showToast(label); } catch (_) {}
    document.body.removeChild(ta);
  }

  function runInSandbox(code) {
    const ta = document.getElementById("sandboxCode");
    const frame = document.getElementById("sandboxFrame");
    const src = typeof code === "string" ? code : ta.value;
    if (typeof code === "string") ta.value = code;
    const wrapped = `<!DOCTYPE html><html><body style="margin:0;padding:8px;background:#040d14;color:#e6f7ff;font-family:system-ui,sans-serif;">${src}</body></html>`;
    frame.srcdoc = wrapped;
    showToast("Sandbox preview updated");
  }

  function deleteCustomItem(id) {
    state.customItems = state.customItems.filter((x) => x.id !== id);
    saveCustomItems();
    renderAll();
    showToast("Removed custom module");
  }

  function renderMatrix() {
    const grid = document.getElementById("matrixGrid");
    const items = getFilteredItems();
    document.getElementById("matrixResultCount").textContent = `${items.length} item${items.length === 1 ? "" : "s"}`;

    if (items.length === 0) {
      grid.innerHTML = `<div class="dim" style="font-size:12px; padding:10px;">No matching modules found. Try clearing your filter or adding a module.</div>`;
      return;
    }

    grid.innerHTML = "";
    items.forEach((item) => {
      const card = document.createElement("div");
      card.className = "snippet-card";

      const top = document.createElement("div");
      top.className = "snippet-top";

      const title = document.createElement("div");
      title.style.fontWeight = "600";
      title.style.fontSize = "12.5px";
      title.textContent = item.title;

      const badge = document.createElement("span");
      badge.className = "snippet-tag";
      badge.textContent = item.isCustom ? `${item.category} • custom` : item.category;

      top.appendChild(title);
      top.appendChild(badge);

      const codeEl = document.createElement("pre");
      codeEl.className = "code-box";
      codeEl.textContent = item.code;

      const actions = document.createElement("div");
      actions.className = "card-actions";

      const btnCopy = document.createElement("button");
      btnCopy.type = "button";
      btnCopy.textContent = "Copy";
      btnCopy.addEventListener("click", () => copyText(item.code, `Copied "${item.title}"`));

      const btnPreview = document.createElement("button");
      btnPreview.type = "button";
      btnPreview.textContent = "Preview";
      btnPreview.addEventListener("click", () => runInSandbox(item.code));

      const btnSpeak = document.createElement("button");
      btnSpeak.type = "button";
      btnSpeak.textContent = "Speak";
      btnSpeak.addEventListener("click", () => speak(`${item.title}. ${item.code.slice(0, 120)}`));

      actions.appendChild(btnCopy);
      actions.appendChild(btnPreview);
      actions.appendChild(btnSpeak);

      if (item.isCustom) {
        const btnDel = document.createElement("button");
        btnDel.type = "button";
        btnDel.className = "danger";
        btnDel.textContent = "Delete";
        btnDel.addEventListener("click", () => deleteCustomItem(item.id));
        actions.appendChild(btnDel);
      }

      card.appendChild(top);
      card.appendChild(codeEl);
      card.appendChild(actions);
      grid.appendChild(card);
    });
  }

  function renderAddedModules() {
    const list = document.getElementById("addedModulesList");
    document.getElementById("addedBadgeCount").textContent = `${state.customItems.length} saved`;
    document.getElementById("navAddedCount").textContent = `${state.customItems.length}`;
    document.getElementById("statCustom").textContent = `${state.customItems.length}`;
    document.getElementById("statBuiltIn").textContent = `${BUILTIN_ITEMS.length}`;
    document.getElementById("navMatrixCount").textContent = `${getAllItems().length}`;

    if (state.customItems.length === 0) {
      list.innerHTML = `<div class="dim" style="font-size:11.5px;">No custom modules added yet in this browser.</div>`;
      return;
    }

    list.innerHTML = "";
    state.customItems.forEach((item) => {
      const row = document.createElement("div");
      row.className = "snippet-card";
      row.style.padding = "8px";

      const head = document.createElement("div");
      head.style.display = "flex";
      head.style.justifyContent = "space-between";
      head.style.alignItems = "center";
      head.style.gap = "6px";

      const t = document.createElement("strong");
      t.style.fontSize = "12px";
      t.textContent = item.title;

      const tag = document.createElement("span");
      tag.className = "snippet-tag";
      tag.textContent = item.category;

      head.appendChild(t);
      head.appendChild(tag);

      const c = document.createElement("div");
      c.className = "code-box";
      c.style.maxHeight = "54px";
      c.textContent = item.code;

      const btns = document.createElement("div");
      btns.className = "card-actions";

      const bCopy = document.createElement("button");
      bCopy.type = "button";
      bCopy.textContent = "Copy";
      bCopy.addEventListener("click", () => copyText(item.code, "Copied custom module"));

      const bPrev = document.createElement("button");
      bPrev.type = "button";
      bPrev.textContent = "Preview";
      bPrev.addEventListener("click", () => runInSandbox(item.code));

      const bDel = document.createElement("button");
      bDel.type = "button";
      bDel.className = "danger";
      bDel.textContent = "Delete";
      bDel.addEventListener("click", () => deleteCustomItem(item.id));

      btns.appendChild(bCopy);
      btns.appendChild(bPrev);
      btns.appendChild(bDel);

      row.appendChild(head);
      row.appendChild(c);
      row.appendChild(btns);
      list.appendChild(row);
    });
  }

  function updateCommandBuilder() {
    const action = document.getElementById("cmdAction").value;
    const target = document.getElementById("cmdTarget").value.trim();
    let out = "git status -sb";

    switch (action) {
      case "status":
        out = "git status -sb";
        break;
      case "pull-rebase":
        out = `git pull --rebase origin ${target || "main"}`;
        break;
      case "push-u":
        out = `git push -u origin ${target || "HEAD"}`;
        break;
      case "restore-file":
        out = `git checkout -- ${target || "index.html"}`;
        break;
      case "reset-soft":
        out = "git reset --soft HEAD~1";
        break;
      case "branch-new":
        out = `git switch -c ${target || "feature/update"}`;
        break;
      case "gh-pages-check":
        out = "git branch -a && git remote -v";
        break;
    }
    document.getElementById("builtCommandPreview").textContent = out;
  }

  function updateCommitBuilder() {
    const type = document.getElementById("commitType").value;
    const scope = document.getElementById("commitScope").value.trim();
    const msg = document.getElementById("commitMsg").value.trim() || "update workspace";
    const prefix = scope ? `${type}(${scope})` : type;
    document.getElementById("builtCommitPreview").textContent = `git commit -m "${prefix}: ${msg}"`;
  }

  function analyzeTerminalText(rawText) {
    const text = (rawText || "").trim();
    const diagEl = document.getElementById("diagResult");
    const fixWrap = document.getElementById("btnApplyFixWrap");

    if (!text) {
      diagEl.innerHTML = `<span class="warn">No terminal text provided.</span> Paste an error or use Simulate Error / Simulate Success.`;
      fixWrap.style.display = "none";
      return;
    }

    const isSuccess =
      /\b(success|succeeded|200 ok|up to date|fast-forward|pushed|done in|0 errors|passed)\b/i.test(text) &&
      !/\b(error|failed|fatal|conflict|rejected|permission denied|not found)\b/i.test(text);

    if (isSuccess) {
      state.lastFixCommand = "";
      fixWrap.style.display = "none";
      diagEl.innerHTML = `<span class="ok">[SUCCESS]</span> Operation completed cleanly with no blocking errors detected.`;
      speak("Terminal operation succeeded cleanly.");
      showToast("Success confirmed by voice");
      return;
    }

    const matched = ERROR_RULES.find((r) => r.match.test(text));
    if (matched) {
      state.lastFixCommand = matched.fix;
      fixWrap.style.display = "block";
      diagEl.innerHTML = `<span class="err">[ERROR: ${matched.label}]</span>\n${matched.diagnosis}\nSuggested fix: ${matched.fix}`;
      speak(`Error detected: ${matched.label}. Suggested fix: ${matched.fix}`);
    } else {
      state.lastFixCommand = "git status -sb";
      fixWrap.style.display = "block";
      diagEl.innerHTML = `<span class="err">[ERROR DETECTED]</span>\nUnclassified terminal or Git error. Start by checking repository status and recent changes.\nSuggested fix: git status -sb`;
      speak("Error detected in terminal output. Check git status first.");
    }
  }

  function addCustomModule(title, category, tagsRaw, code) {
    const cleanTitle = (title || "").trim();
    const cleanCode = (code || "").trim();
    if (!cleanTitle || !cleanCode) return;

    const tags = (tagsRaw || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!tags.includes(category)) tags.unshift(category);

    state.customItems.unshift({
      id: "c_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      title: cleanTitle,
      category,
      tags,
      code: cleanCode
    });
    saveCustomItems();
    renderAll();
    showToast(`Saved "${cleanTitle}" to localStorage`);
  }

  function cycleNudge(withVoice = true) {
    const msg = NUDGES[state.nudgeIndex % NUDGES.length];
    state.nudgeIndex = (state.nudgeIndex + 1) % NUDGES.length;
    document.getElementById("nudgeText").textContent = msg;
    if (withVoice) speak(msg);
  }

  function resetAutoNudgeTimer() {
    clearInterval(nudgeTimer);
    if (state.prefs.autoNudge && state.session.loggedIn) {
      nudgeTimer = setInterval(() => {
        if (state.session.loggedIn && state.prefs.autoNudge) {
          cycleNudge(true);
        }
      }, 90000);
    }
  }

  function syncButtons() {
    document.body.classList.toggle("grid-off", !state.prefs.gridEnabled);
    document.getElementById("btnToggleGrid").textContent = `Grid: ${state.prefs.gridEnabled ? "ON" : "OFF"}`;
    document.getElementById("btnToggleAmbient").textContent = `Ambient: ${state.prefs.ambientEnabled ? "ON" : "OFF"}`;
    document.getElementById("btnToggleVoice").textContent = `Voice: ${state.prefs.voiceEnabled ? "ON" : "OFF"}`;
    document.getElementById("btnToggleNudgeAuto").textContent = `Auto-Nudge: ${state.prefs.autoNudge ? "ON" : "OFF"}`;
    document.getElementById("nudgeModeBadge").textContent = `AUTO: ${state.prefs.autoNudge ? "ON" : "OFF"}`;

    const sessionBadge = document.getElementById("sessionBadge");
    const statSession = document.getElementById("statSession");
    if (state.session.loggedIn) {
      sessionBadge.textContent = `OPERATOR: ${state.session.callsign.toUpperCase()}`;
      statSession.textContent = "ACTIVE";
      statSession.className = "mono ok";
    } else {
      sessionBadge.textContent = "SESSION: LOCKED";
      statSession.textContent = "LOCKED";
      statSession.className = "mono warn";
    }
    setSpeakingUI(false);
  }

  function updateClock() {
    const now = new Date();
    document.getElementById("liveClock").textContent = now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
    document.getElementById("liveDate").textContent = now.toLocaleDateString([], {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  function openModal(id) {
    document.getElementById(id).classList.add("open");
  }
  function closeModal(id) {
    document.getElementById(id).classList.remove("open");
  }

  function renderAll() {
    renderCategoryTabs();
    renderMatrix();
    renderAddedModules();
    updateCommandBuilder();
    updateCommitBuilder();
    syncButtons();
  }

  function bindEvents() {
    document.getElementById("btnBootVoice").addEventListener("click", () => {
      ensureAudioContext();
      document.getElementById("bootOverlay").classList.add("hidden");
      speak(`Welcome back, ${state.session.callsign}. JARVIS offline co-pilot is online.`);
      showToast("JARVIS initialized with voice");
    });

    document.getElementById("btnBootSilent").addEventListener("click", () => {
      document.getElementById("bootOverlay").classList.add("hidden");
      showToast("JARVIS initialized (silent)");
    });

    document.getElementById("btnOpenAuth").addEventListener("click", () => {
      document.getElementById("callsignInput").value = state.session.callsign;
      openModal("authModal");
    });
    document.getElementById("btnCloseAuthModal").addEventListener("click", () => closeModal("authModal"));

    document.getElementById("authForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("callsignInput").value.trim() || "Operator";
      state.session = { loggedIn: true, callsign: name };
      saveSession();
      closeModal("authModal");
      renderAll();
      resetAutoNudgeTimer();
      speak(`Session unlocked for ${name}.`);
      showToast(`Logged in as ${name}`);
    });

    document.getElementById("btnLogoutSession").addEventListener("click", () => {
      pauseAllMediaOnLogout();
      state.session = { loggedIn: false, callsign: state.session.callsign || "Operator" };
      saveSession();
      closeModal("authModal");
      renderAll();
      resetAutoNudgeTimer();
      showToast("Logged out — audio & voice paused");
    });

    document.getElementById("btnOpenTrain").addEventListener("click", () => openModal("trainModal"));
    document.getElementById("btnCloseTrainModal").addEventListener("click", () => closeModal("trainModal"));
    document.getElementById("btnCancelTrain").addEventListener("click", () => closeModal("trainModal"));

    document.getElementById("trainForm").addEventListener("submit", (e) => {
      e.preventDefault();
      addCustomModule(
        document.getElementById("trainTitle").value,
        document.getElementById("trainCategory").value,
        document.getElementById("trainTags").value,
        document.getElementById("trainCode").value
      );
      e.target.reset();
      closeModal("trainModal");
    });

    document.getElementById("quickAddForm").addEventListener("submit", (e) => {
      e.preventDefault();
      addCustomModule(
        document.getElementById("quickTitle").value,
        document.getElementById("quickCat").value,
        "",
        document.getElementById("quickCode").value
      );
      e.target.reset();
    });

    const searchInput = document.getElementById("globalSearch");
    searchInput.addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      renderMatrix();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") {
        e.preventDefault();
        searchInput.focus();
      } else if (e.key === "Escape") {
        closeModal("authModal");
        closeModal("trainModal");
      }
    });

    document.querySelectorAll(".nav-btn[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const target = document.getElementById(btn.dataset.jump);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    document.getElementById("btnToggleGrid").addEventListener("click", () => {
      state.prefs.gridEnabled = !state.prefs.gridEnabled;
      savePrefs();
      syncButtons();
    });

    document.getElementById("btnToggleAmbient").addEventListener("click", () => {
      if (state.prefs.ambientEnabled) {
        stopAmbient();
        showToast("Ambient audio stopped");
      } else {
        if (!state.session.loggedIn) {
          showToast("Log in first to enable audio");
          return;
        }
        startAmbient();
        showToast("Offline ambient synth started");
      }
    });

    document.getElementById("btnToggleVoice").addEventListener("click", () => {
      state.prefs.voiceEnabled = !state.prefs.voiceEnabled;
      if (!state.prefs.voiceEnabled) stopSpeech();
      savePrefs();
      syncButtons();
    });

    document.getElementById("btnSpeakTest").addEventListener("click", () => {
      const msg = document.getElementById("nudgeText").textContent;
      speak(msg);
    });

    document.getElementById("btnNextNudge").addEventListener("click", () => cycleNudge(true));
    document.getElementById("btnToggleNudgeAuto").addEventListener("click", () => {
      state.prefs.autoNudge = !state.prefs.autoNudge;
      savePrefs();
      syncButtons();
      resetAutoNudgeTimer();
    });

    document.getElementById("cmdAction").addEventListener("change", updateCommandBuilder);
    document.getElementById("cmdTarget").addEventListener("input", updateCommandBuilder);
    document.getElementById("btnCopyCommand").addEventListener("click", () => {
      copyText(document.getElementById("builtCommandPreview").textContent, "Copied terminal command");
    });
    document.getElementById("btnSpeakCommand").addEventListener("click", () => {
      speak(document.getElementById("builtCommandPreview").textContent);
    });

    document.getElementById("commitType").addEventListener("change", updateCommitBuilder);
    document.getElementById("commitScope").addEventListener("input", updateCommitBuilder);
    document.getElementById("commitMsg").addEventListener("input", updateCommitBuilder);
    document.getElementById("btnCopyCommit").addEventListener("click", () => {
      copyText(document.getElementById("builtCommitPreview").textContent, "Copied commit command");
    });
    document.getElementById("btnSpeakCommit").addEventListener("click", () => {
      speak(document.getElementById("builtCommitPreview").textContent);
    });

    document.getElementById("btnAnalyzeTerm").addEventListener("click", () => {
      analyzeTerminalText(document.getElementById("termInput").value);
    });
    document.getElementById("btnSimError").addEventListener("click", () => {
      const sampleErr = "! [rejected] main -> main (non-fast-forward)\nerror: failed to push some refs to 'https://github.com/example/repo.git'";
      document.getElementById("termInput").value = sampleErr;
      analyzeTerminalText(sampleErr);
    });
    document.getElementById("btnSimSuccess").addEventListener("click", () => {
      const sampleOk = "To https://github.com/example/repo.git\n   a1b2c3d..e4f5g6h  main -> main\nEverything up to date";
      document.getElementById("termInput").value = sampleOk;
      analyzeTerminalText(sampleOk);
    });
    document.getElementById("btnCopyFix").addEventListener("click", () => {
      copyText(state.lastFixCommand, "Copied suggested fix");
    });

    const defaultSandbox = document.getElementById("sandboxCode").value;
    document.getElementById("btnRunSandbox").addEventListener("click", () => runInSandbox());
    document.getElementById("btnResetSandbox").addEventListener("click", () => runInSandbox(defaultSandbox));
  }

  loadState();
  bindEvents();
  renderAll();
  runInSandbox();
  updateClock();
  setInterval(updateClock, 1000);
  resetAutoNudgeTimer();
})();
