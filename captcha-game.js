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
      clearTimeout(this.completionTimer);clearTimeout(this.hintTimer);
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
      this.scene.addEventListener('pointerdown',event=>{if(!this.round||this.complete)return;this.scene.focus({preventScroll:true});if(event.pointerType==='touch')this.scene.setPointerCapture(event.pointerId);this.point({x:event.clientX,y:event.clientY});});
      this.scene.addEventListener('click',event=>{if(!this.round||this.complete)return;this.point({x:event.clientX,y:event.clientY});const target=this.targets.find(t=>{const box=t.node.getBoundingClientRect();return !t.found&&t.lit&&event.clientX>=box.left&&event.clientX<=box.right&&event.clientY>=box.top&&event.clientY<=box.bottom;});if(target)this.choose(target);});
      this.scene.addEventListener('keydown',event=>{if(!this.round||this.complete)return;const moves={ArrowLeft:[-6,0],ArrowRight:[6,0],ArrowUp:[0,-8],ArrowDown:[0,8]};if(moves[event.key]){event.preventDefault();this.beam.x=Math.max(0,Math.min(100,this.beam.x+moves[event.key][0]));this.beam.y=Math.max(0,Math.min(100,this.beam.y+moves[event.key][1]));this.paint();}else if(['Enter',' '].includes(event.key)){event.preventDefault();const target=this.targets.filter(t=>t.lit&&!t.found && Math.abs(t.x-this.beam.x)*this.scene.clientWidth/100<=t.node.offsetWidth/2 && Math.abs(t.y-this.beam.y)*this.scene.clientHeight/100<=t.node.offsetHeight/2).sort((a,b)=>Math.hypot(a.x-this.beam.x,a.y-this.beam.y)-Math.hypot(b.x-this.beam.x,b.y-this.beam.y))[0];if(target)this.choose(target);}});
      document.addEventListener('visibilitychange',()=>root.classList.toggle('hunt-paused',document.hidden));
      this.reset();
    }
    get complete(){return !!this.round?.complete;}
    proof(){return this.round?.proof()||null;}
    stop(){cancelAnimationFrame(this.frame);this.frame=0;this.pending=null;clearTimeout(this.completionTimer);clearTimeout(this.hintTimer);}
    reset(challenge=null){
      this.stop();this.round=challenge?new WaferRound(challenge):null;this.targets=[];this.beam={x:50,y:50};this.label.textContent='';this.root.classList.remove('is-complete','is-loading','is-unavailable');this.root.querySelector('.hunt-reference')?.remove();this.readyAt=performance.now()+(challenge?.game.duration||0);
      if(!this.round){this.root.classList.add('is-loading');this.scene.innerHTML='<span class="login-hunt-wait">Przygotowanie weryfikacji.</span>';this.progress.textContent='Weryfikacja';return;}
      this.scene.innerHTML='<span class="login-hunt-light" aria-hidden="true"></span>';
      const face='<svg viewBox="0 0 64 72" aria-hidden="true"><path class="hunt-fur" d="M13 64q-3-17 6-27-7-6-7-15 0-15 20-15t20 15q0 9-7 15 9 10 6 27-18 7-38 0Z"/><circle class="hunt-ear" cx="17" cy="14" r="7"/><circle class="hunt-ear" cx="47" cy="14" r="7"/><path class="hunt-cheek" d="M20 24q12-7 24 0v11q-12 12-24 0Z"/><ellipse class="hunt-eye" cx="23" cy="24" rx="2" ry="2.5"/><ellipse class="hunt-eye" cx="41" cy="24" rx="2" ry="2.5"/><path class="hunt-nose" d="m28 31 4 4 4-4Z"/><path class="hunt-line" d="M32 35v4m-6-1q6 5 12 0M14 33l9 2m18 0 9-2M19 55l6 7m20-7-6 7"/><rect class="hunt-teeth" x="28" y="40" width="3.5" height="6" rx=".7"/><rect class="hunt-teeth" x="32.5" y="40" width="3.5" height="6" rx=".7"/></svg>';
      const shapes=[
        '<svg viewBox="0 0 50 58" aria-hidden="true"><path d="M10 49q-4-12 3-20L11 9q3-7 7 0l5 16h4l5-16q4-7 7 0l-2 21q7 10 3 19Z"/><ellipse cx="25" cy="35" rx="10" ry="7"/><circle cx="19" cy="29" r="2"/><circle cx="31" cy="29" r="2"/><path d="m22 35 3 3 3-3"/></svg>',
        '<svg viewBox="0 0 50 58" aria-hidden="true"><path d="M11 48q-5-12 4-23-5-10 2-14 8-4 12 6 17 0 15 12l-9 1q3 16-6 19Z"/><circle cx="25" cy="23" r="2"/><path d="M35 21h12l-8 5M16 39q10 8 17-2"/></svg>',
        '<svg viewBox="0 0 50 58" aria-hidden="true"><path d="M25 5q22 19 14 36-4 13-14 13T11 41Q3 24 25 5Z"/><path d="m14 20 11 7 11-7M11 31l14 8 14-8M14 42l11 7 11-7M25 9v42"/></svg>'
      ];
      let seed=this.round.game.seed>>>0;
      const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
      const kinds=[0,0,0,1,1,2,2,3,3];for(let i=kinds.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[kinds[i],kinds[j]]=[kinds[j],kinds[i]];}
      this.targets=kinds.map((kind,i)=>{
        const x=100/6+(i%3)*100/3,y=100/6+Math.floor(i/3)*100/3,node=document.createElement('span');
        node.className=kind===0?'login-hunt-target':'login-hunt-decoy';node.style.left=x+'%';node.style.top=y+'%';node.style.setProperty('--hunt-delay',(-random()*4).toFixed(2)+'s');node.style.setProperty('--hunt-duration',(3+random()*2).toFixed(2)+'s');
        node.innerHTML=(kind===0?face:shapes[kind-1])+'<span aria-hidden="true">✓</span>';node.setAttribute('role','img');node.setAttribute('aria-label',kind===0?'Świstak':'Kształt: '+['','zając','ptak','szyszka'][kind]);this.scene.append(node);
        return{x,y,node,kind,lit:false,found:false};
      });
      let legend=this.root.querySelector('.hunt-reference');if(!legend){legend=document.createElement('div');legend.className='hunt-reference';this.scene.before(legend);}legend.innerHTML='<div class="hunt-task-copy"><strong>Zaznacz trzy Świstaki</strong><span>Małe uszy, krótki pysk i dwa zęby.</span></div><div class="hunt-example">'+face+'<span>Wzór</span></div>';
      this.progress.textContent='Znajdź 3 Świstaki · 0/3';this.paint();

    }
    point(point){const rect=this.scene.getBoundingClientRect();this.beam.x=Math.max(0,Math.min(100,(point.x-rect.left)/rect.width*100));this.beam.y=Math.max(0,Math.min(100,(point.y-rect.top)/rect.height*100));this.paint();}
    paint(){this.scene.style.setProperty('--light-x',this.beam.x+'%');this.scene.style.setProperty('--light-y',this.beam.y+'%');const rect=this.scene.getBoundingClientRect();this.targets.forEach(t=>{t.lit=Math.hypot((t.x-this.beam.x)*rect.width/100,(t.y-this.beam.y)*rect.height/100)<Math.min(68,rect.width*.24);t.node.classList.toggle('is-lit',t.lit);t.node.setAttribute('aria-hidden',String(!t.lit&&!t.found));});}
    unavailable(){this.reset();this.root.classList.remove('is-loading');this.root.classList.add('is-unavailable');this.scene.innerHTML='<span class="login-hunt-wait">Połącz z serwerem, aby rozpocząć weryfikację.</span>';this.progress.textContent='Oczekiwanie na połączenie';}
    choose(target){if(target.kind!==0){this.progress.textContent='To podobny kształt. Szukaj małych uszu i dwóch zębów.';target.node.classList.add('is-decoy-picked');clearTimeout(this.hintTimer);this.hintTimer=setTimeout(()=>{target.node.classList.remove('is-decoy-picked');if(this.round&&!this.complete)this.progress.textContent='Znajdź 3 Świstaki · '+this.targets.filter(t=>t.found).length+'/3';},1800);return;}this.find(target);}
    find(target){if(target.found||!target.lit||this.complete)return;target.found=true;target.node.classList.add('is-found');target.node.setAttribute('aria-label','Świstak znaleziony');const found=this.targets.filter(t=>t.found).length;this.progress.textContent='Znajdź 3 Świstaki · '+found+'/3';if(found!==3)return;this.round.moveTo(this.round.game.target);this.round.commit();this.root.classList.add('is-complete');this.label.textContent='✓';this.progress.textContent='Weryfikacja ukończona';this.completionTimer=setTimeout(()=>{this.onComplete();document.dispatchEvent(new CustomEvent('swistak:captcha',{detail:{complete:true}}));},Math.max(0,this.readyAt-performance.now()));}
  }
  if (typeof window !== "undefined") {
    window.WaferCaptcha = WaferCaptcha;
    window.LightHuntCaptcha = LightHuntCaptcha;
    window.WaferRound = WaferRound;
  }
  if (typeof module !== "undefined") module.exports = { WaferRound };
})();
