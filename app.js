// Defocus landing page interactive timeline and block simulator

(function () {
  const timelineFrames = [
    {
      time: "08:30",
      state: "Schedule active",
      tone: "blocked",
      rule: "Morning Deep Work (08:00 – 12:00)",
      desc: "Social feeds, shopping apps, and mobile games stay closed on-device until noon.",
      blockedCount: "18 attempts",
      reclaimed: "1h 12m",
      shieldApp: "Instagram Reels",
      shieldTitle: "This is your focus time",
      shieldSub: "Instagram Reels is closed until your schedule ends at 12:00.",
      shieldAction: "Not now",
      shieldSecondary: "Log urge in Defocus"
    },
    {
      time: "12:15",
      state: "Earned pass",
      tone: "open",
      rule: "Walk 2,500 steps to unlock",
      desc: "HealthKit / Health Connect verified 2,640 morning steps. A 15-minute pass is ready.",
      blockedCount: "21 attempts",
      reclaimed: "1h 48m",
      shieldApp: "YouTube Shorts",
      shieldTitle: "Earned time ready",
      shieldSub: "You walked 2,640 steps today. Open YouTube Shorts for 15 minutes?",
      shieldAction: "Open for 15 min",
      shieldSecondary: "Save for later"
    },
    {
      time: "14:20",
      state: "Pause check",
      tone: "paused",
      rule: "Daily Open Cap (2 of 3 left)",
      desc: "Before opening a shopping app, Defocus inserts a 12-second pause so you decide intentionally.",
      blockedCount: "27 attempts",
      reclaimed: "2h 14m",
      shieldApp: "Shopping Apps",
      shieldTitle: "Do you need this now?",
      shieldSub: "Opening this app uses up one of today's 3 opens. Wait 12s to continue.",
      shieldAction: "Not now",
      shieldSecondary: "Wait 12s to open"
    },
    {
      time: "19:45",
      state: "Place rule",
      tone: "blocked",
      rule: "Evening Wind-Down at Home",
      desc: "Short-form video and games lock automatically when your evening wind-down begins.",
      blockedCount: "34 attempts",
      reclaimed: "2h 55m",
      shieldApp: "Mobile Games",
      shieldTitle: "You're focusing",
      shieldSub: "Games can wait until tomorrow morning. Calls and maps stay open.",
      shieldAction: "Close app",
      shieldSecondary: "Ask accountability partner"
    }
  ];

  const clockEl = document.getElementById("hero-clock");
  const stateEl = document.getElementById("hero-state");
  const ruleEl = document.getElementById("hero-rule");
  const descEl = document.getElementById("hero-desc");
  const blockedEl = document.getElementById("hero-blocked");
  const reclaimedEl = document.getElementById("hero-reclaimed");
  const shieldAppEl = document.getElementById("shield-app");
  const shieldTitleEl = document.getElementById("shield-title");
  const shieldSubEl = document.getElementById("shield-sub");
  const shieldPrimaryEl = document.getElementById("shield-primary");
  const shieldSecondaryEl = document.getElementById("shield-secondary");
  const scrubEl = document.getElementById("hero-scrubber");
  const playBtn = document.getElementById("hero-play");

  let currentFrame = 2; // Open paused at 14:20
  let timerId = null;

  function renderFrame(index) {
    if (!clockEl) return;
    const idx = Math.max(0, Math.min(timelineFrames.length - 1, Number(index)));
    currentFrame = idx;
    const f = timelineFrames[idx];
    clockEl.textContent = f.time;
    stateEl.textContent = f.state;
    stateEl.setAttribute("data-tone", f.tone);
    ruleEl.textContent = f.rule;
    descEl.textContent = f.desc;
    blockedEl.textContent = f.blockedCount;
    reclaimedEl.textContent = f.reclaimed;
    shieldAppEl.textContent = f.shieldApp;
    shieldTitleEl.textContent = f.shieldTitle;
    shieldSubEl.textContent = f.shieldSub;
    shieldPrimaryEl.textContent = f.shieldAction;
    shieldSecondaryEl.textContent = f.shieldSecondary;
    if (scrubEl) scrubEl.value = String(idx);
  }

  function stopPlayback() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    if (playBtn) {
      playBtn.textContent = "Play day";
      playBtn.setAttribute("aria-pressed", "false");
    }
  }

  if (scrubEl) {
    scrubEl.addEventListener("input", function (e) {
      stopPlayback();
      renderFrame(e.target.value);
    });
  }

  if (playBtn) {
    playBtn.addEventListener("click", function () {
      if (timerId !== null) {
        stopPlayback();
        return;
      }
      playBtn.textContent = "Pause";
      playBtn.setAttribute("aria-pressed", "true");
      timerId = setInterval(function () {
        const next = (currentFrame + 1) % timelineFrames.length;
        renderFrame(next);
      }, 2400);
    });
  }

  renderFrame(currentFrame);

  // Interactive "Try it" simulator (piece-3)
  const categoryData = {
    social: {
      label: "Social & Short Video",
      apps: ["Instagram Reels", "YouTube Shorts", "TikTok", "Snapchat Spotlight", "reddit.com"],
      saved: "~1h 45m / day"
    },
    shopping: {
      label: "Shopping & Deals",
      apps: ["Amazon", "Flipkart", "Myntra", "Temu", "eBay"],
      saved: "~40m / day"
    },
    games: {
      label: "Mobile Games",
      apps: ["Clash Royale", "Roblox", "Candy Crush", "PUBG Mobile", "Steam"],
      saved: "~1h 15m / day"
    },
    allowonly: {
      label: "Allow-only Focus Mode",
      apps: ["Calls", "Messages", "Maps", "Notes", "Defocus"],
      saved: "All distractions closed"
    }
  };

  const unlockData = {
    pause: {
      title: "15-second pause + urge log",
      desc: "Wait 15 seconds and name your urge before a pass opens."
    },
    earn: {
      title: "Earn this first",
      desc: "Walk 2,000 steps or complete a 25-minute focus session to earn 15 minutes."
    },
    partner: {
      title: "Accountability partner code",
      desc: "Show your 6-digit request number to a trusted friend to get a one-time unlock code."
    }
  };

  let activeCat = "social";
  let activeUnlock = "pause";

  const simCatLabel = document.getElementById("sim-cat-label");
  const simSaved = document.getElementById("sim-saved");
  const simApps = document.getElementById("sim-apps");
  const simUnlockTitle = document.getElementById("sim-unlock-title");
  const simUnlockDesc = document.getElementById("sim-unlock-desc");

  function renderSim() {
    if (!simApps) return;
    const cat = categoryData[activeCat];
    const unlock = unlockData[activeUnlock];
    simCatLabel.textContent = cat.label;
    simSaved.textContent = cat.saved;
    simApps.innerHTML = "";
    cat.apps.forEach(function (name) {
      const span = document.createElement("span");
      span.className = "sim-chip";
      span.textContent = activeCat === "allowonly" ? "Allowed: " + name : "Blocked: " + name;
      simApps.appendChild(span);
    });
    simUnlockTitle.textContent = unlock.title;
    simUnlockDesc.textContent = unlock.desc;
  }

  document.querySelectorAll("[data-sim-cat]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      activeCat = btn.getAttribute("data-sim-cat");
      document.querySelectorAll("[data-sim-cat]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b === btn));
      });
      renderSim();
    });
  });

  document.querySelectorAll("[data-sim-unlock]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      activeUnlock = btn.getAttribute("data-sim-unlock");
      document.querySelectorAll("[data-sim-unlock]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b === btn));
      });
      renderSim();
    });
  });

  renderSim();
})();
