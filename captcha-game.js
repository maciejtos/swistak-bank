(() => {
  class WaferRound {
    constructor(challenge) {
      const g = challenge?.game;
      if (g?.type !== "wafer-jigsaw" || g.width !== 320 || g.height !== 176 || g.piece !== 46 || !Number.isFinite(g.target) || g.target < 140 || g.target > 250 || !Number.isFinite(g.row) || typeof g.nonce !== "string") throw Error("Nieprawidłowy wafelek.");
      this.id = challenge.id;
      this.game = g;
      this.position = 12;
      this.complete = false;
    }
    moveTo(x) {
      if (this.complete || !Number.isFinite(Number(x))) return;
      this.position = Math.max(0, Math.min(this.game.width - this.game.piece, Number(x)));
    }
    get matches() {
      return Math.abs(this.position - this.game.target) <= this.game.tolerance;
    }
    commit() {
      if (this.matches) {
        this.position = this.game.target;
        this.complete = true;
      }
      return this.complete;
    }
    proof() {
      return this.complete ? { id: this.id, answer: this.game.nonce + ":" + Math.round(this.position) } : null;
    }
  }
  const TASKS = [
    { name: "Ślad ugryzienia", instruction: "Wybierz wafelek z takim samym ugryzieniem jak na wzorze." },
    { name: "Wzór polewy", instruction: "Wybierz wafelek z takim samym wzorem polewy." },
    { name: "Pieczęć opakowania", instruction: "Wybierz opakowanie z taką samą pieczęcią." }
  ];
  function shuffled(values) {
    const result = [...values];
    for (let i = result.length - 1; i > 0; i--) {
      const value = new Uint32Array(1);
      crypto.getRandomValues(value);
      const j = value[0] % (i + 1);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  function illustration(kind, variant) {
    const grid = Array.from({ length: 12 }, (_, i) => `<rect x="${19 + i % 4 * 20}" y="${23 + Math.floor(i / 4) * 20}" width="17" height="17" rx="2"/>`).join("");
    let detail = "";
    if (kind === 0) {
      const bite = [0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${[24, 38, 52, 66, 80, 94][i]}" cy="${17 + (variant >> i & 1) * 8}" r="${7}"/>`).join("");
      detail = `<g class="captcha-bites">${bite}</g>`;
    } else if (kind === 1) {
      detail = '<g class="captcha-icing">' + [0, 1, 2, 3, 4, 5].map((i) => `<path d="M${23 + i * 11} ${variant >> i & 1 ? 30 : 62}l8 ${variant >> i & 1 ? 25 : -25}"/>`).join("") + "</g>";
    } else {
      detail = '<g class="captcha-stamp">' + [0, 1, 2, 3, 4, 5].map((i) => variant >> i & 1 ? `<circle cx="${34 + i % 3 * 21}" cy="${38 + Math.floor(i / 3) * 24}" r="6"/>` : `<path d="M${29 + i % 3 * 21} ${33 + Math.floor(i / 3) * 24}l10 10m0-10l-10 10"/>`).join("") + "</g>";
    }
    return `<svg viewBox="0 0 116 100" aria-hidden="true"><rect class="captcha-wafer-edge" x="15" y="17" width="86" height="67" rx="7"/><g class="captcha-wafer-grid">${grid}</g>${detail}</svg>`;
  }
  class WaferCaptcha {
    constructor(root, onComplete) {
      this.root = root;
      this.onComplete = onComplete;
      this.scene = root.querySelector(".wafer-puzzle");
      this.board = this.scene;
      this.scene.tabIndex = 0;
      this.progress = root.querySelector(".wafer-progress");
      this.label = root.querySelector(".wafer-check");
      this.notified = false;

      this.scene.addEventListener("click", (event) => {
        const choice = event.target.closest("[data-captcha-choice]");
        if (choice) this.select(Number(choice.dataset.captchaChoice));
      });
      this.reset();
    }
    get complete() {
      return !!this.round?.complete;
    }
    proof() {
      return this.round?.proof() || null;
    }
    stop() {
      clearTimeout(this.completionTimer);
    }
    reset(challenge = null) {
      this.stop();
      this.readyAt = performance.now() + (challenge?.game.duration || 0);

      this.round = challenge ? new WaferRound(challenge) : null;
      this.notified = false;
      this.root.classList.remove("is-complete", "is-mismatch");
      this.label.textContent = "";
      if (!this.round) {
        this.scene.innerHTML = '<p class="captcha-await">Przygotowanie zadania.</p>';
        this.progress.textContent = "Łączenie z bankiem.";
        return;
      }
      const seed = this.round.game.seed;
      this.kind = seed % TASKS.length;
      this.variant = seed % 64;
      const variants = shuffled(Array.from({ length: 64 }, (_, i) => i).filter((i) => i !== this.variant)).slice(0, 5);
      this.choices = shuffled([this.variant, ...variants]);
      this.scene.innerHTML = '<div class="captcha-match-header"><div><span>WZÓR</span>' + illustration(this.kind, this.variant) + "</div><p>" + TASKS[this.kind].instruction + '</p></div><div class="captcha-choices" role="group" aria-label="Wybierz pasujący wzór">' + this.choices.map((variant, i) => '<button type="button" data-captcha-choice="' + i + '" aria-label="Wzór ' + (i + 1) + ", " + this.describe(variant) + '" aria-pressed="false">' + illustration(this.kind, variant) + "<span>" + (i + 1) + "</span></button>").join("") + '</div><details class="captcha-text-alternative"><summary>Opis tekstowy wzoru</summary><p class="captcha-reference-description">Wzór odniesienia: ' + this.describe(this.variant) + ".</p></details>";
      this.progress.textContent = TASKS[this.kind].name;
    }
    describe(variant) {
      const bits = Array.from({ length: 6 }, (_, i) => variant >> i & 1);
      return this.kind === 0 ? "głębokość sześciu śladów od lewej: " + bits.map((n) => n ? "głęboki" : "płytki").join(", ") : this.kind === 1 ? "kierunki sześciu kresek od lewej: " + bits.map((n) => n ? "w dół" : "w górę").join(", ") : "znaki od lewej, górny i dolny rząd: " + bits.map((n) => n ? "kółko" : "krzyżyk").join(", ");
    }
    select(index) {
      if (!this.round || this.complete || !Number.isInteger(index) || index < 0 || index >= this.choices.length) return;
      const buttons = [...this.scene.querySelectorAll("[data-captcha-choice]")];
      buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
      const correct = this.choices[index] === this.variant;
      this.round.moveTo(correct ? this.round.game.target : 0);
      if (!this.round.commit()) {
        this.progress.textContent = "Ten wzór się różni. Porównaj szczegóły i wybierz ponownie.";
        this.root.classList.add("is-mismatch");
        return;
      }
      this.root.classList.remove("is-mismatch");
      this.root.classList.add("is-complete");
      this.label.textContent = "✓";
      this.progress.textContent = "Weryfikacja ukończona.";
      buttons.forEach((button) => button.disabled = true);
      if (!this.notified) {
        this.notified = true;
        this.completionTimer = setTimeout(() => {
          this.onComplete();
          document.dispatchEvent(new CustomEvent("swistak:captcha", { detail: { complete: true } }));
        }, Math.max(0, this.readyAt - performance.now()));
      }
    }
  }

  class LightHuntCaptcha {
    constructor(root, onComplete) {
      this.root=root;this.onComplete=onComplete;this.scene=root.querySelector('.wafer-puzzle');this.board=this.scene;this.progress=root.querySelector('.wafer-progress');this.label=root.querySelector('.wafer-check');this.beam={x:50,y:50};this.targets=[];this.frame=0;
      root.classList.add('login-light-hunt');this.scene.tabIndex=0;this.scene.setAttribute('role','group');this.scene.setAttribute('aria-label','Sreberko. Znajdź trzy Świstaki. Strzałki przesuwają światło, Enter zaznacza.');
      this.scene.addEventListener('pointermove',event=>{if(!this.round||this.complete)return;this.pending={x:event.clientX,y:event.clientY};if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;if(this.pending){this.point(this.pending);this.pending=null;}});});
      this.scene.addEventListener('pointerdown',event=>{if(!this.round||this.complete)return;this.scene.focus({preventScroll:true});this.scene.setPointerCapture(event.pointerId);this.point({x:event.clientX,y:event.clientY});});
      this.scene.addEventListener('click',event=>{if(!this.round||this.complete)return;this.point({x:event.clientX,y:event.clientY});const rect=this.scene.getBoundingClientRect();const target=this.targets.find(t=>!t.found&&t.lit&&Math.hypot((t.x-this.beam.x)*rect.width/100,(t.y-this.beam.y)*rect.height/100)<=27);if(target)this.find(target);});
      this.scene.addEventListener('keydown',event=>{if(!this.round||this.complete)return;const moves={ArrowLeft:[-6,0],ArrowRight:[6,0],ArrowUp:[0,-8],ArrowDown:[0,8]};if(moves[event.key]){event.preventDefault();this.beam.x=Math.max(0,Math.min(100,this.beam.x+moves[event.key][0]));this.beam.y=Math.max(0,Math.min(100,this.beam.y+moves[event.key][1]));this.paint();}else if(['Enter',' '].includes(event.key)){event.preventDefault();const target=this.targets.filter(t=>t.lit&&!t.found).sort((a,b)=>Math.hypot(a.x-this.beam.x,a.y-this.beam.y)-Math.hypot(b.x-this.beam.x,b.y-this.beam.y))[0];if(target)this.find(target);}});
      this.reset();
    }
    get complete(){return !!this.round?.complete;}
    proof(){return this.round?.proof()||null;}
    stop(){cancelAnimationFrame(this.frame);this.frame=0;this.pending=null;clearTimeout(this.completionTimer);}
    reset(challenge=null){
      this.stop();this.round=challenge?new WaferRound(challenge):null;this.targets=[];this.beam={x:50,y:50};this.label.textContent='';this.root.classList.remove('is-complete');this.readyAt=performance.now()+(challenge?.game.duration||0);
      if(!this.round){this.scene.innerHTML='<span class="login-hunt-wait">Przygotowanie weryfikacji.</span>';this.progress.textContent='Weryfikacja';return;}
      this.scene.innerHTML='<span class="login-hunt-light" aria-hidden="true"></span>';
      const face='<svg viewBox="0 0 50 58" aria-hidden="true"><path d="M9 50q-3-12 4-19Q5 24 10 17q-2-10 6-10l4 4q5-2 10 0l4-4q8 0 6 10 5 7-3 14 7 7 4 19Z"/><ellipse cx="25" cy="29" rx="10" ry="7"/><circle cx="18" cy="22" r="1.7"/><circle cx="32" cy="22" r="1.7"/><path d="M22 28h6l-3 3Zm1 6h4v5h-4ZM7 29l8 1M35 30l8-1M7 34l8-1M35 33l8 1"/></svg>';
      const seed=this.round.game.seed;
      this.targets=[0,1,2].map(i=>{const x=15+i*32+(seed*(i+3)%7),y=25+(seed*(i+7)%48),node=document.createElement('span');node.className='login-hunt-target';node.style.left=x+'%';node.style.top=y+'%';node.innerHTML=face+'<span aria-hidden="true">✓</span>';node.setAttribute('role','img');node.setAttribute('aria-label','Świstak '+(i+1));this.scene.append(node);return{x,y,node,lit:false,found:false};});this.progress.textContent='Znajdź 3 Świstaki · 0/3';this.paint();
    }
    point(point){const rect=this.scene.getBoundingClientRect();this.beam.x=Math.max(0,Math.min(100,(point.x-rect.left)/rect.width*100));this.beam.y=Math.max(0,Math.min(100,(point.y-rect.top)/rect.height*100));this.paint();}
    paint(){this.scene.style.setProperty('--light-x',this.beam.x+'%');this.scene.style.setProperty('--light-y',this.beam.y+'%');const rect=this.scene.getBoundingClientRect();this.targets.forEach(t=>{t.lit=Math.hypot((t.x-this.beam.x)*rect.width/100,(t.y-this.beam.y)*rect.height/100)<Math.min(68,rect.width*.24);t.node.classList.toggle('is-lit',t.lit);t.node.setAttribute('aria-hidden',String(!t.lit&&!t.found));});}
    find(target){if(target.found||!target.lit||this.complete)return;target.found=true;target.node.classList.add('is-found');target.node.setAttribute('aria-label','Świstak znaleziony');const found=this.targets.filter(t=>t.found).length;this.progress.textContent='Znajdź 3 Świstaki · '+found+'/3';if(found!==3)return;this.round.moveTo(this.round.game.target);this.round.commit();this.root.classList.add('is-complete');this.label.textContent='✓';this.progress.textContent='Weryfikacja ukończona';this.completionTimer=setTimeout(()=>{this.onComplete();document.dispatchEvent(new CustomEvent('swistak:captcha',{detail:{complete:true}}));},Math.max(0,this.readyAt-performance.now()));}
  }
  if (typeof window !== "undefined") {
    window.WaferCaptcha = WaferCaptcha;
    window.LightHuntCaptcha = LightHuntCaptcha;
    window.WaferRound = WaferRound;
  }
  if (typeof module !== "undefined") module.exports = { WaferRound };
})();
