(function(){
  "use strict";

  /*  CONFIG  */
  const TICK_MS = 100;              // main loop resolution
  const TURN_SECONDS = 60;          // shift duration
  const MAX_SLOTS = 5;              // simultaneous customers at the bar
  const GLASS_MAX_ITEMS = 6;        // maximum ingredients in the glass

  const INGREDIENTS = [
    { key:"ice",   emoji:"🧊", name:"Ice" },
    { key:"beer",  emoji:"🍺", name:"Beer" },
    { key:"soda",  emoji:"🥤", name:"Soda" },
    { key:"lemon", emoji:"🍋", name:"Lemon" },
    { key:"rum",   emoji:"🥃", name:"Rum" }
  ];
  const ING_BY_KEY = Object.fromEntries(INGREDIENTS.map(i => [i.key, i]));

  const RECIPES = [
    { name:"Cold Beer",        icon:"🍺", items:["beer","ice"] },
    { name:"Lemon Soda",       icon:"🥤", items:["soda","lemon"] },
    { name:"Rum on the Rocks", icon:"🥃", items:["rum","ice"] },
    { name:"Cuba Libre",       icon:"🍹", items:["rum","soda","ice"] },
    { name:"Special Lemonade", icon:"🍋", items:["soda","lemon","ice"] },
    { name:"Tropical Cocktail",icon:"🍹", items:["rum","lemon","soda","ice"] }
  ];

  const ACTIONS = {
    shake: { label:"Shake", icon:"↔", prompt:"Shake the glass side to side" },
    stir: { label:"Stir", icon:"↻", prompt:"Stir in circles inside the glass" },
    pour: { label:"Pour", icon:"↓", prompt:"Hold the glass to pour" }
  };
  const ACTION_KEYS = Object.keys(ACTIONS);

  const AVATARS = ["🧑","👩","👨","🧔","👵","👴","🧑‍🦱","👱","🧑‍🦳","👩‍🦰"];

  /*  STATE  */
  let score = 0;
  let timeLeft = TURN_SECONDS;
  let running = false;
  let loopId = null;
  let timeSinceLastSpawn = 999; // trigger a spawn almost immediately on start
  let nextCustomerId = 1;
  let slots = new Array(MAX_SLOTS).fill(null); // cada slot: null o objeto customer
  let activeMaxSlots = MAX_SLOTS;
  let currentMode = "classic";
  let currentGlass = [];
  let selectedCustomerId = null;
  let audioCtx = null;

  /*  DOM REFS  */
  const scoreDisplay = document.getElementById("scoreDisplay");
  const timeDisplay = document.getElementById("timeDisplay");
  const globalTimerFill = document.getElementById("globalTimerFill");
  const barCounter = document.getElementById("barCounter");
  const glassDisplay = document.getElementById("glassDisplay");
  const ingredientsRow = document.getElementById("ingredientsRow");
  const serveBtn = document.getElementById("serveBtn");
  const discardBtn = document.getElementById("discardBtn");
  const startOverlay = document.getElementById("startOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const finalScore = document.getElementById("finalScore");
  const gameOverMsg = document.getElementById("gameOverMsg");
  const gameMode = document.getElementById("gameMode");
  const gestureHelp = document.getElementById("gestureHelp");
  const gesturePrompt = document.getElementById("gesturePrompt");
  const toastContainer = document.getElementById("toastContainer");
  const startBtn = document.getElementById("startBtn");
  const startBtnOverlay = document.getElementById("startBtnOverlay");
  const restartBtn = document.getElementById("restartBtn");

  /* AUDIO */
  function ensureAudio(){
    if(!audioCtx){
      try{
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }catch(e){ audioCtx = null; }
    }
  }
  function beep(freq, duration, type){
    if(!audioCtx) return;
    try{
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || "square";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    }catch(e){ /* silently ignore if the browser blocks audio */ }
  }
  const sfx = {
    click:  () => beep(420, 0.05, "square"),
    good:   () => { beep(660,0.09,"triangle"); setTimeout(()=>beep(880,0.12,"triangle"),80); },
    bad:    () => beep(140, 0.25, "sawtooth"),
    leave:  () => beep(110, 0.3, "sawtooth"),
    tick:   () => beep(900, 0.03, "square")
  };

  /*  UTILITIES  */
  function rand(min, max){ return Math.random() * (max-min) + min; }
  function pick(arr){ return arr[Math.floor(Math.random()*arr.length)]; }
  function clampScore(v){ return Math.max(0, v); }

  function multisetEqual(a, b){
    if(a.length !== b.length) return false;
    const as = [...a].sort();
    const bs = [...b].sort();
    return as.every((v,i) => v === bs[i]);
  }

  function moodForPct(pct){
    if(pct > 60) return "😊";
    if(pct > 30) return "😐";
    return "😟";
  }

  function showToast(text, type){
    const el = document.createElement("div");
    el.className = "toast " + (type || "info");
    el.textContent = text;
    toastContainer.appendChild(el);
    el.addEventListener("animationend", () => el.remove());
  }

  /* RENDER: INGREDIENTS  */
  function renderIngredientButtons(){
    ingredientsRow.innerHTML = "";
    ingredientsRow.classList.toggle("hidden", currentMode !== "classic");
    gestureHelp.classList.toggle("hidden", currentMode === "classic");
    if(currentMode !== "classic") updateGesturePrompt();
    INGREDIENTS.forEach((ing, idx) => {
      const btn = document.createElement("button");
      btn.className = "ingredient-btn";
      btn.disabled = !running;
      btn.innerHTML =
        '<span class="ingredient-emoji">'+ing.emoji+'</span>' +
        '<span class="ingredient-name">'+ing.name+'</span>' +
        '<span class="ingredient-key">key '+(idx+1)+'</span>';
      btn.addEventListener("click", () => addIngredient(ing.key));
      ingredientsRow.appendChild(btn);
    });
  }

  /*  RENDER: GLASS  */
  function renderGlass(){
    glassDisplay.innerHTML = "";
    if(currentGlass.length === 0){
      const hint = document.createElement("span");
      hint.className = "glass-empty-hint";
      hint.textContent = "empty";
      glassDisplay.appendChild(hint);
    } else {
      currentGlass.forEach(key => {
        const span = document.createElement("span");
        span.className = "glass-item";
        span.textContent = ING_BY_KEY[key].emoji;
        glassDisplay.appendChild(span);
      });
    }
    discardBtn.disabled = !running || currentGlass.length === 0;
    updateServeButton();
  }

  function getActiveCustomer(){
    return slots.find(Boolean) || null;
  }

  function updateServeButton(){
    const customer = getActiveCustomer();
    const actionsComplete = currentMode === "classic" ||
      (customer && customer.actionProgress >= customer.actionSequence.length);
    serveBtn.disabled = !running || !actionsComplete;
  }

  function updateGesturePrompt(){
    const customer = getActiveCustomer();
    if(!customer){
      gesturePrompt.textContent = "Waiting for a customer";
      return;
    }
    const action = ACTIONS[customer.actionSequence[customer.actionProgress]];
    gesturePrompt.textContent = action ? action.prompt : "Sequence complete - serve";
  }

  function renderActionSequence(customer){
    return '<div class="action-sequence">' + customer.actionSequence.map((key, index) => {
      const state = index < customer.actionProgress ? "done" : index === customer.actionProgress ? "current" : "future";
      const action = ACTIONS[key];
      return '<span class="action-step '+state+'" title="'+action.label+'">' + action.icon + " " + action.label + "</span>";
    }).join('<span class="action-arrow">›</span>') + '</div>';
  }

  /* RENDER: BAR / CUSTOMERS  */
  function renderSlot(index){
    const slotEl = barCounter.children[index];
    const customer = slots[index];
    slotEl.innerHTML = "";

    if(!customer){
      const stool = document.createElement("div");
      stool.className = "stool";
      stool.textContent = "🪑";
      slotEl.appendChild(stool);
      return;
    }

    const card = document.createElement("div");
    card.className = "customer-card" + (customer.id === selectedCustomerId ? " selected" : "");
    card.dataset.id = customer.id;

    const pct = Math.max(0, (customer.patience / customer.maxPatience) * 100);

    const recipeIcons = customer.recipe.items.map(k => ING_BY_KEY[k].emoji).join("");

    card.innerHTML =
      '<div class="customer-top">' +
        '<span>'+customer.avatar+'</span>' +
        '<span class="mood-badge">'+moodForPct(pct)+'</span>' +
      '</div>' +
      '<div class="speech-bubble">'+(currentMode === "classic" ? recipeIcons : renderActionSequence(customer))+'</div>' +
      '<div class="patience-track"><div class="patience-fill'+(pct<25 ? ' urgent' : '')+'" style="width:'+pct+'%; background:'+patienceColor(pct)+';"></div></div>';

    card.addEventListener("click", () => selectCustomer(customer.id));
    slotEl.appendChild(card);
  }

  function patienceColor(pct){
    if(pct > 50) return "var(--success)";
    if(pct > 20) return "var(--neon-amber)";
    return "var(--danger)";
  }

  function renderAllSlots(){
    for(let i=0;i<activeMaxSlots;i++) renderSlot(i);
  }

  function updatePatienceUI(index){
    const customer = slots[index];
    if(!customer) return;
    const slotEl = barCounter.children[index];
    const cardEl = slotEl.querySelector(".customer-card");
    if(!cardEl) return;

    const pct = Math.max(0, (customer.patience / customer.maxPatience) * 100);

    const moodEl = cardEl.querySelector(".mood-badge");
    if(moodEl) moodEl.textContent = moodForPct(pct);

    const fillEl = cardEl.querySelector(".patience-fill");
    if(fillEl){
      fillEl.style.width = pct + "%";
      fillEl.style.background = patienceColor(pct);
      fillEl.classList.toggle("urgent", pct < 25);
    }
  }

  // Light update for the selected card highlight without recreating cards.
  function updateSelectionUI(){
    slots.forEach((c, idx) => {
      if(!c) return;
      const slotEl = barCounter.children[idx];
      const cardEl = slotEl.querySelector(".customer-card");
      if(cardEl) cardEl.classList.toggle("selected", c.id === selectedCustomerId);
    });
  }

  /* CUSTOMERS */
  function freeSlotIndex(){
    return slots.findIndex(s => s === null);
  }

  function spawnCustomer(){
    const idx = freeSlotIndex();
    if(idx === -1) return;

    const recipe = pick(RECIPES);
    const progress = 1 - (timeLeft / TURN_SECONDS); // 0 at start, 1 at end
    const basePatience = 9 + recipe.items.length * 3 + rand(-1.5, 1.5);
    const difficultyFactor = 1 - Math.min(0.35, progress * 0.35); // up to 35% less patience at the end
    const maxPatience = Math.max(6, basePatience * difficultyFactor);

    const customer = {
      id: nextCustomerId++,
      recipe,
      patience: maxPatience,
      maxPatience,
      avatar: pick(AVATARS),
      actionSequence: currentMode === "actions" ? randomActionSequence() : [],
      actionProgress: 0
    };
    slots[idx] = customer;

    if(selectedCustomerId === null) selectedCustomerId = customer.id;

    renderSlot(idx);
    updateGesturePrompt();
  }

  function findSlotIndexById(id){
    return slots.findIndex(s => s && s.id === id);
  }

  function removeCustomer(id, reason){
    const idx = findSlotIndexById(id);
    if(idx === -1) return;
    const slotEl = barCounter.children[idx];
    const cardEl = slotEl.querySelector(".customer-card");

    let done = false;
    const cleanup = () => {
      if(done) return; // prevent duplicate cleanup if animationend and timeout coincide
      done = true;
      slots[idx] = null;
      renderSlot(idx);
      if(selectedCustomerId === id){
        selectedCustomerId = null;
        autoSelectMostUrgent();
      }
    };

    if(cardEl){
      cardEl.classList.add(reason === "left" ? "leaving" : "served-ok");
      cardEl.addEventListener("animationend", cleanup, { once:true });
      // Fallback cleanup if "animationend" does not fire, so a customer
      // never remains stuck occupying a spot at the bar.
      setTimeout(cleanup, 600);
    } else {
      cleanup();
    }
  }

  function autoSelectMostUrgent(){
    let best = null;
    slots.forEach(c => {
      if(c && (best === null || c.patience < best.patience)) best = c;
    });
    selectedCustomerId = best ? best.id : null;
    updateSelectionUI();
  }

  function selectCustomer(id){
    if(!running) return;
    selectedCustomerId = id;
    sfx.click();
    updateSelectionUI();
  }

  /* ACCIONES DEL JUGADOR */
  function addIngredient(key){
    if(!running) return;
    if(currentGlass.length >= GLASS_MAX_ITEMS){
      showToast("Glass is full!", "bad");
      return;
    }
    currentGlass.push(key);
    sfx.click();
    renderGlass();
  }

  function discardGlass(){
    if(!running) return;
    currentGlass = [];
    renderGlass();
  }

  function serveDrink(){
    if(!running) return;

    let target = slots.find(c => c && c.id === selectedCustomerId);
    if(!target){
      target = slots.filter(Boolean).sort((a,b) => a.patience - b.patience)[0];
    }
    if(!target){
      showToast("No customers waiting", "bad");
      return;
    }

    if(currentMode === "actions"){
      if(target.actionProgress < target.actionSequence.length){
        showToast("Complete the tests first", "bad");
        return;
      }
      const gained = 30 + target.actionSequence.length * 15;
      score = clampScore(score + gained);
      showToast("Great technique! +"+gained, "good");
      sfx.good();
      removeCustomer(target.id, "served");
      currentGlass = [];
      renderGlass();
      updateScoreUI();
      return;
    }

    if(currentGlass.length === 0){
      showToast("The glass is empty", "bad");
      return;
    }

    const correct = multisetEqual(currentGlass, target.recipe.items);

    if(correct){
      const gained = 20 + target.recipe.items.length * 10;
      score = clampScore(score + gained);
      showToast("Perfect! +"+gained, "good");
      sfx.good();
      removeCustomer(target.id, "served");
    } else {
      score = clampScore(score - 15);
      showToast("Wrong order! -15", "bad");
      sfx.bad();
      target.patience = Math.max(0, target.patience - 3); // patience penalty
    }

    currentGlass = [];
    renderGlass();
    updateScoreUI();
  }

  /* BUCLE PRINCIPAL  */
  function updateScoreUI(){
    scoreDisplay.textContent = score;
  }

  function spawnIntervalForProgress(progress){
    // 4.5s at the start -> 1.3s at the end (more chaos over time)
    const interval = 4.5 - progress * 3.2;
    return Math.max(1.3, interval);
  }

  function randomActionSequence(){
    const sequence = [];
    const length = 3 + Math.floor(Math.random() * 2);
    while(sequence.length < length){
      const action = pick(ACTION_KEYS);
      if(sequence[sequence.length - 1] !== action) sequence.push(action);
    }
    return sequence;
  }

  function performAction(actionKey){
    if(!running || currentMode !== "actions") return;
    const customer = getActiveCustomer();
    if(!customer) return;
    const expected = customer.actionSequence[customer.actionProgress];
    if(actionKey !== expected){
      customer.patience = Math.max(0, customer.patience - 2);
      showToast("Wrong test. Next: "+ACTIONS[expected].label, "bad");
      sfx.bad();
      return;
    }
    customer.actionProgress++;
    showToast(ACTIONS[actionKey].label+" done", "good");
    sfx.click();
    renderSlot(findSlotIndexById(customer.id));
    updateGesturePrompt();
    updateServeButton();
  }

  function tick(){
    const dt = TICK_MS / 1000;
    timeLeft = Math.max(0, timeLeft - dt);

    timeDisplay.textContent = Math.ceil(timeLeft);
    const pct = (timeLeft / TURN_SECONDS) * 100;
    globalTimerFill.style.width = pct + "%";
    globalTimerFill.classList.toggle("critical", pct < 20);

    // customer patience decay
    slots.forEach((c, idx) => {
      if(!c) return;
      c.patience = Math.max(0, c.patience - dt);
      if(c.patience <= 0){
        score = clampScore(score - 20);
        updateScoreUI();
        showToast("😠 A customer left angry! -20", "bad");
        sfx.leave();
        removeCustomer(c.id, "left");
      } else {
        updatePatienceUI(idx);
      }
    });

    // Spawns
    timeSinceLastSpawn += dt;
    const progress = 1 - (timeLeft / TURN_SECONDS);
    if(timeSinceLastSpawn >= spawnIntervalForProgress(progress)){
      timeSinceLastSpawn = 0;
      if(currentMode === "classic" || !getActiveCustomer()) spawnCustomer();
    }

    if(timeLeft <= 0){
      endGame();
    }
  }

  /* GAME LOOP  */
  function startGame(){
    ensureAudio();

    currentMode = gameMode.value === "actions" ? "actions" : "classic";
    activeMaxSlots = currentMode === "actions" ? 1 : MAX_SLOTS;
    score = 0;
    timeLeft = TURN_SECONDS;
    slots = new Array(activeMaxSlots).fill(null);
    currentGlass = [];
    selectedCustomerId = null;
    timeSinceLastSpawn = 999;
    running = true;

    updateScoreUI();
    timeDisplay.textContent = TURN_SECONDS;
    globalTimerFill.style.width = "100%";
    globalTimerFill.classList.remove("critical");

    startOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    startBtn.classList.add("hidden");

    buildSlotContainers();
    renderGlass();
    renderIngredientButtons();

    if(loopId) clearInterval(loopId);
    loopId = setInterval(tick, TICK_MS);
  }

  function endGame(){
    running = false;
    if(loopId){ clearInterval(loopId); loopId = null; }

    finalScore.textContent = score + " pts";
    let msg = "Good shift, keep practicing.";
    if(score >= 400) msg = "You're a legendary bartender! 🏆";
    else if(score >= 200) msg = "Great work behind the bar! 🍹";
    else if(score < 60) msg = "The bar was chaotic... another round!";
    gameOverMsg.textContent = msg;

    gameOverOverlay.classList.remove("hidden");
    startBtn.classList.remove("hidden");
    startBtn.textContent = "▶ Start";

    renderIngredientButtons();
    renderGlass();
  }

  /* DOM SLOT INITIALIZATION  */
  function buildSlotContainers(){
    barCounter.innerHTML = "";
    for(let i=0;i<activeMaxSlots;i++){
      const div = document.createElement("div");
      div.className = "slot";
      barCounter.appendChild(div);
    }
    renderAllSlots();
  }

  /* EVENTS  */
  startBtn.addEventListener("click", startGame);
  startBtnOverlay.addEventListener("click", startGame);
  restartBtn.addEventListener("click", startGame);
  serveBtn.addEventListener("click", serveDrink);
  discardBtn.addEventListener("click", discardGlass);

  let gestureState = null;
  glassDisplay.addEventListener("pointerdown", (event) => {
    if(!running || currentMode !== "actions") return;
    event.preventDefault();
    glassDisplay.setPointerCapture(event.pointerId);
    gestureState = {
      lastX:event.clientX,
      lastY:event.clientY,
      distance:0,
      pathLength:0,
      points:1,
      minX:event.clientX,
      maxX:event.clientX,
      minY:event.clientY,
      maxY:event.clientY,
      timer:null
    };
    gestureState.timer = setTimeout(() => performAction("pour"), 700);
  });
  glassDisplay.addEventListener("pointermove", (event) => {
    if(!gestureState) return;
    const movement = Math.abs(event.clientX - gestureState.lastX);
    gestureState.distance += movement;
    gestureState.pathLength += Math.hypot(event.clientX - gestureState.lastX, event.clientY - gestureState.lastY);
    gestureState.lastX = event.clientX;
    gestureState.lastY = event.clientY;
    gestureState.points++;
    gestureState.minX = Math.min(gestureState.minX, event.clientX);
    gestureState.maxX = Math.max(gestureState.maxX, event.clientX);
    gestureState.minY = Math.min(gestureState.minY, event.clientY);
    gestureState.maxY = Math.max(gestureState.maxY, event.clientY);
    const width = gestureState.maxX - gestureState.minX;
    const height = gestureState.maxY - gestureState.minY;
    if(gestureState.points > 12 && gestureState.pathLength > 150 && width > 25 && height > 25){
      clearTimeout(gestureState.timer);
      performAction("stir");
      gestureState = null;
    } else if(gestureState.distance > 170 && height < 30){
      clearTimeout(gestureState.timer);
      performAction("shake");
      gestureState = null;
    }
  });
  glassDisplay.addEventListener("pointerup", () => {
    if(gestureState) clearTimeout(gestureState.timer);
    gestureState = null;
  });

  document.addEventListener("keydown", (e) => {
    if(!running) return;
    if(e.key >= "1" && e.key <= "5"){
      const idx = parseInt(e.key, 10) - 1;
      if(INGREDIENTS[idx]) addIngredient(INGREDIENTS[idx].key);
    } else if(e.key === "Enter"){
      serveDrink();
    } else if(e.key === "Backspace" || e.key.toLowerCase() === "c"){
      e.preventDefault();
      discardGlass();
    }
  });

  /* STARTUP  */
  buildSlotContainers();
  renderIngredientButtons();
  renderGlass();
  updateScoreUI();

})();
