(() => {
  'use strict';
  const host = document.querySelector('#lab-grid');
  if (!host) return;
  // Presentation only: no verification, interaction handlers, timers or saved state.
  const frame = content => '<svg viewBox="0 0 480 260" role="img" aria-label="Poglądowa ilustracja mechanizmu"><defs><linearGradient id="frost" x2="1" y2="1"><stop stop-color="#e5eeea"/><stop offset="1" stop-color="#a8c5bb"/></linearGradient><linearGradient id="foil" x2="1" y2="1"><stop stop-color="#d6dfda"/><stop offset=".4" stop-color="#fafcf7"/><stop offset=".7" stop-color="#a0b5aa"/><stop offset="1" stop-color="#e1e8df"/></linearGradient></defs>'+content+'</svg>';
  const wafer = (x,y,w=100,h=60) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="8" fill="#deb77a" stroke="#b18a51" stroke-width="2"/>'+Array.from({length:4},(_,i)=>'<path d="M'+(x+12+i*(w-24)/3)+' '+(y+5)+'v'+(h-10)+'" stroke="#b18a51" opacity=".6"/>').join('')+'<path d="M'+x+' '+(y+h/2)+'h'+w+'" stroke="#b18a51"/>';
  const concepts = [
    {title:'Zaparowane okienko',category:'Gest powierzchniowy',description:'Przetrzyj zaparowaną szybkę, aby odsłonić znak na opakowaniu. Jedno spokojne przesunięcie zamiast układanki.',hint:'Przetrzyj szybkę i odsłoń symbol.',action:'Podgląd przetarcia',art:frame('<rect x="85" y="28" width="310" height="204" rx="24" fill="url(#frost)"/>'+wafer(175,95,130,78)+'<path d="M125 180Q185 20 250 100T365 70" fill="none" stroke="#f9fcf8" stroke-width="53" stroke-linecap="round" opacity=".88"/><path d="M125 180Q185 20 250 100T365 70" fill="none" stroke="#aecabd" stroke-width="2" stroke-dasharray="5 8"/><circle cx="125" cy="180" r="14" fill="#fff" stroke="#567d68"/><text x="240" y="151" text-anchor="middle" fill="#234f3b" font-size="34">ś</text>')},
    {title:'Czekoladowa linia',category:'Płyn i granica',description:'Wypełnij czekoladą wąskie zagłębienie w wafelku. Efekt przypomina nalewanie polewy, a nie przesuwanie suwaka.',hint:'Napełnij rowek do oznaczonej krawędzi.',action:'Podgląd nalewania',art:frame(wafer(90,100,300,110)+'<rect x="110" y="138" width="260" height="29" rx="14" fill="#bb8c4e"/><path d="M125 152h145" stroke="#624130" stroke-width="24" stroke-linecap="round"/><path d="M280 118v65" stroke="#fff8df" stroke-width="2" stroke-dasharray="5 5"/><path d="M155 46l60 14-9 40-60-14Z" fill="#254f3e"/><path d="M173 92q-5 29 0 50" stroke="#624130" stroke-width="9" fill="none"/><circle cx="173" cy="149" r="11" fill="#624130"/>')},
    {title:'Okruchy pod magnesem',category:'Przyciąganie cząstek',description:'Zbliż magnes do rozsypanych okruchów. Drobiny zbierają się w jeden znak, który zamyka weryfikację.',hint:'Zbierz okruchy w obrys symbolu.',action:'Podgląd przyciągania',art:frame('<text x="240" y="187" text-anchor="middle" font-size="150" fill="none" stroke="#7d9c7c" stroke-width="2" stroke-dasharray="5 6">ś</text>'+Array.from({length:32},(_,i)=>'<circle cx="'+(95+(i*61)%290)+'" cy="'+(50+(i*37)%160)+'" r="'+(2+i%3)+'" fill="#ba8a4c"/>').join('')+'<path d="M350 92v34a25 25 0 0 1-50 0V92" fill="none" stroke="#305c46" stroke-width="18"/><path d="M300 92v15M350 92v15" stroke="#a9b8af" stroke-width="18"/>')},
    {title:'Ciepło dłoni',category:'Odkrywanie termiczne',description:'Przytrzymanie dłoni nad etykietą ujawnia termiczny nadruk. Grafika płynnie przechodzi od chłodnej folii do ciepłego znaku.',hint:'Ogrzej etykietę, aby pojawił się nadruk.',action:'Podgląd ogrzania',art:frame('<rect x="95" y="48" width="290" height="166" rx="18" fill="url(#foil)"/><ellipse cx="240" cy="131" rx="100" ry="65" fill="#edc38c" opacity=".48"/><ellipse cx="240" cy="131" rx="65" ry="44" fill="#d9a36d" opacity=".4"/><text x="240" y="155" text-anchor="middle" font-size="78" fill="#42664b">ś</text><path d="M137 82q-15 15 0 30m206 38q15 15 0 30" fill="none" stroke="#607d6a" stroke-width="2"/>')},
    {title:'Zamek plecaka',category:'Rozpinanie po łuku',description:'Pociągnij metalowy uchwyt po łuku zamka. Z wnętrza plecaka wygląda opakowanie, bez liczb i wybierania kafelków.',hint:'Rozepnij kieszeń wzdłuż szwu.',action:'Podgląd rozpięcia',art:frame('<path d="M135 221V100q0-65 105-65t105 65v121Z" fill="#335d49"/><path d="M165 104q75-72 150 0" fill="none" stroke="#c3cba7" stroke-width="8" stroke-dasharray="3 5"/>'+wafer(190,120,100,60)+'<path d="M155 221v-96q85 42 170 0v96" fill="#6d8b68" stroke="#244f3c" stroke-width="2"/><rect x="284" y="83" width="18" height="34" rx="6" fill="url(#foil)" stroke="#74877b"/><circle cx="293" cy="103" r="3" fill="#6d8575"/>')},
    {title:'Odcisk łapki',category:'Gest zarysu',description:'Przejdź palcem po zarysie łapki Świstaka. Miękki ślad w sreberku pozostaje po ruchu, jak odciśnięty znak.',hint:'Odtwórz jeden obrys łapki.',action:'Podgląd odcisku',art:frame('<rect x="85" y="30" width="310" height="200" rx="24" fill="url(#foil)"/><path d="M185 176q-13-26 9-40l5-42q2-17 15-9l8 30 2-54q3-18 15-9l5 60 10-46q8-18 18-4l-5 59 17-26q14-11 19 4l-24 64q-35 34-69 16Z" fill="#b6c6b8" stroke="#56775f" stroke-width="2" stroke-dasharray="5 5"/><path d="M185 176q-13-26 9-40l5-42" fill="none" stroke="#315f45" stroke-width="6" stroke-linecap="round"/><circle cx="199" cy="94" r="9" fill="#fff7de" stroke="#315f45"/>')},
    {title:'Lupa odkrywcy',category:'Powiększenie szczegółu',description:'Najedź lupą na miniaturową etykietę. W powiększeniu pojawia się znak ukryty pomiędzy liniami nadruku.',hint:'Odnajdź znak przez soczewkę.',action:'Podgląd lupy',art:frame('<rect x="95" y="55" width="285" height="140" rx="14" fill="#e0c08d"/>'+Array.from({length:9},(_,i)=>'<path d="M115 '+(73+i*12)+'h245" stroke="#a58a62" stroke-width="2"/>').join('')+'<circle cx="253" cy="114" r="62" fill="#f6f5e9" stroke="#315942" stroke-width="9"/><path d="M297 161l49 52" stroke="#315942" stroke-width="18" stroke-linecap="round"/><text x="253" y="137" text-anchor="middle" font-size="66" fill="#315942">ś</text><path d="M213 89q8-19 30-21" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/>')},
    {title:'Hologram na opakowaniu',category:'Zmiana perspektywy',description:'Przechyl opakowanie, aby paski hologramu złożyły się w znak. Projekt oparty na perspektywie, a nie pamięci lub czasie.',hint:'Znajdź kąt, pod którym widać pełny znak.',action:'Podgląd hologramu',art:frame('<path d="M140 55l205-20-8 181-205-9Z" fill="url(#foil)" stroke="#8ca393" stroke-width="2"/><text x="240" y="164" text-anchor="middle" font-size="110" fill="#2d6351" transform="skewY(-5)">ś</text>'+Array.from({length:16},(_,i)=>'<path d="M'+(145+i*12)+' 60l-8 140" stroke="'+(i%2?'#f0e1b9':'#a6c2b7')+'" stroke-width="5" opacity=".5"/>').join('')+'<path d="M88 127q-12 35 20 52m-10-17l10 17-20-1M386 129q12-35-20-52m10 17l-10-17 20 1" stroke="#4c7159" stroke-width="2" fill="none"/>')},
    {title:'Przekrój wafelka',category:'Odkrywanie warstw',description:'Rozsuń warstwy opakowania jak przekrój techniczny. W środku znajduje się ukryty znak, odsłaniany jednym ruchem.',hint:'Rozchyl warstwy i odsłoń środek.',action:'Podgląd przekroju',art:frame('<path d="M118 73l143-35 101 38-144 36Z" fill="#e3c18b" stroke="#b18b57"/><path d="M118 99l143-35 101 38-144 36Z" fill="#7a513b"/><path d="M118 127l143-35 101 38-144 36Z" fill="#f0d99f" stroke="#c2a674"/><path d="M118 155l143-35 101 38-144 36Z" fill="#7a513b"/><path d="M118 184l143-35 101 38-144 36Z" fill="#e3c18b" stroke="#b18b57"/><text x="239" y="139" text-anchor="middle" font-size="38" fill="#356347">ś</text><path d="M90 97v-37m-7 9 7-9 7 9M386 175v37m-7-9 7 9 7-9" stroke="#4c7159" stroke-width="2" fill="none"/>')},
    {title:'Światło przez sreberko',category:'Prześwietlenie materiału',description:'Przesuń źródło światła pod opakowaniem. Otwory w folii tworzą czytelny symbol tylko w podświetlonym fragmencie.',hint:'Prześwietl opakowanie, aby odczytać znak.',action:'Podgląd podświetlenia',art:frame('<rect x="90" y="43" width="300" height="177" rx="19" fill="#244c3b"/><ellipse cx="238" cy="133" rx="89" ry="71" fill="#d8d6a2" opacity=".18"/><ellipse cx="238" cy="133" rx="68" ry="55" fill="#e5daab" opacity=".24"/><text x="240" y="166" text-anchor="middle" font-size="112" fill="none" stroke="#fff1bd" stroke-width="3" stroke-dasharray="2 6">ś</text><path d="M155 230h166" stroke="#e6bd6c" stroke-width="8" stroke-linecap="round"/><circle cx="235" cy="230" r="9" fill="#fff0bc" stroke="#b58e4d"/>')}
  ];
  host.className = 'preview-gallery';
  const navigation = document.createElement('nav'); navigation.className = 'preview-index'; navigation.setAttribute('aria-label','Spis makiet');
  concepts.forEach((concept,index) => {
    const number = String(index+1).padStart(2,'0');
    const link = document.createElement('a'); link.href = '#preview-'+number; link.textContent = number+' '+concept.title; navigation.append(link);
    const card = document.createElement('article'); card.className = 'captcha-preview'; card.id = 'preview-'+number;
    // All content is fixed author-controlled markup. Decorative controls are deliberately disabled.
    card.innerHTML = '<header><span class="preview-number">'+number+'</span><div><p>'+concept.category+'</p><h3>'+concept.title+'</h3></div><span class="preview-badge">MAKIETA</span></header><div class="preview-art">'+concept.art.replaceAll('id="frost"','id="frost-'+number+'"').replaceAll('id="foil"','id="foil-'+number+'"').replaceAll('url(#frost)','url(#frost-'+number+')').replaceAll('url(#foil)','url(#foil-'+number+')')+'</div><div class="preview-copy"><p>'+concept.description+'</p><div class="preview-prompt"><span aria-hidden="true">↳</span>'+concept.hint+'</div><button type="button" disabled>'+concept.action+'</button><small>Statyczny podgląd. Brak obsługi gestów i weryfikacji.</small></div>';
    host.append(card);
  });
  host.before(navigation);
  mountLightHunt(document.querySelector('#preview-10'));

  function mountLightHunt(card) {
    card.classList.add('light-hunt-card');
    card.querySelector('.preview-badge').textContent = 'PROTOTYP';
    card.querySelector('header p').textContent = 'Odnajdź trzech Świstaków';
    const artwork = card.querySelector('.preview-art');
    artwork.className = 'hunt-surface';
    artwork.innerHTML = '<div class="hunt-toolbar"><span>LATARKA</span><span class="hunt-count">0 / 3 znalezione</span></div><div class="hunt-board" tabindex="0" role="group" aria-label="Sreberko z trzema ukrytymi Świstakami. Przesuwaj światło strzałkami, Enter wybiera oświetlonego Świstaka."><div class="hunt-foil" aria-hidden="true"></div><span class="hunt-beam-label" aria-hidden="true">+</span></div><p class="hunt-status" role="status" aria-live="polite"></p><div class="hunt-actions"><button type="button" class="secondary hunt-reset">Nowe ukrycie</button><span>Bez limitu czasu</span></div>';
    const copy = card.querySelector('.preview-copy');
    copy.innerHTML = '<p>Prześwietl sreberko latarką i kliknij trzy ukryte Świstaki. W świetle wyglądają spod folii. Znalezione zostają zaznaczone, więc nie musisz szukać ich drugi raz.</p><div class="preview-prompt">Mysz: przesuwaj i klikaj. Telefon: przesuwaj palcem, stuknij Świstaka. Klawiatura: strzałki przesuwają światło, Enter wybiera.</div><small>To działający prototyp na stronie testowej. Nie zmienia logowania.</small>';
    const board = artwork.querySelector('.hunt-board'), status = artwork.querySelector('.hunt-status'), counter = artwork.querySelector('.hunt-count');
    const random = max => { const n = new Uint32Array(1); crypto.getRandomValues(n); return n[0] % max; };
    let targets = [], beam = {x:50,y:50}, frame = 0, pending = null, found = 0;
    const face = '<svg viewBox="0 0 64 70" aria-hidden="true"><ellipse cx="32" cy="50" rx="23" ry="18" fill="#a08056"/><circle cx="16" cy="18" r="9" fill="#95744d"/><circle cx="48" cy="18" r="9" fill="#95744d"/><ellipse cx="32" cy="30" rx="23" ry="22" fill="#b49465"/><ellipse cx="32" cy="39" rx="14" ry="10" fill="#ddc79d"/><circle cx="23" cy="28" r="3" fill="#192b22"/><circle cx="41" cy="28" r="3" fill="#192b22"/><ellipse cx="32" cy="36" rx="4" ry="3" fill="#493d2a"/><path d="M26 43q6 7 12 0" fill="none" stroke="#705237" stroke-width="2"/><path d="M29 43h6v7h-6Z" fill="#fff5d7"/><path d="M32 44v6" stroke="#cbbb8c"/><path d="M9 37l13 2M8 43l14-1M42 39l13-2M42 42l14 1" stroke="#6b654b" stroke-width="1"/></svg>';
    function renderBeam() {
      board.style.setProperty('--beam-x', beam.x+'%'); board.style.setProperty('--beam-y', beam.y+'%');
      const rect = board.getBoundingClientRect();
      targets.forEach(target => {
        const distance = Math.hypot((beam.x-target.x)*rect.width/100,(beam.y-target.y)*rect.height/100);
        target.lit = distance <= Math.min(rect.width*.24,95);
        target.node.classList.toggle('is-lit',target.lit);
        target.node.setAttribute('aria-hidden',String(!target.lit&&!target.found));
      });
    }
    function move(event) {
      const rect = board.getBoundingClientRect();
      beam.x = Math.max(0,Math.min(100,(event.clientX-rect.left)/rect.width*100));
      beam.y = Math.max(0,Math.min(100,(event.clientY-rect.top)/rect.height*100));
      renderBeam();
    }
    function choose(target) {
      if (!target || target.found || !target.lit) return;
      target.found = true; found++; target.node.classList.add('is-found'); target.node.setAttribute('aria-label','Świstak '+target.id+' znaleziony');
      counter.textContent = found+' / 3 znalezione';
      status.textContent = found===3?'Wszystkie trzy Świstaki znalezione. Weryfikacja zakończona.':'Znaleziony! Pozostało: '+(3-found)+'.';
      if(found===3) { card.classList.add('hunt-complete'); board.setAttribute('aria-label','Wszystkie trzy Świstaki znalezione.'); }
    }
    function reset() {
      cancelAnimationFrame(frame); frame = 0; pending = null; found = 0; beam = {x:50,y:50}; card.classList.remove('hunt-complete');
      board.querySelectorAll('.hunt-target').forEach(node=>node.remove());
      targets = [0,1,2].map((index)=>{
        const x = 15+index*32+random(7), y = 22+random(57), node = document.createElement('span');
        node.className = 'hunt-target'; node.innerHTML = face+'<span class="hunt-found-mark" aria-hidden="true">✓</span>'; node.style.left=x+'%'; node.style.top=y+'%'; node.setAttribute('role','img'); node.setAttribute('aria-label','Ukryty Świstak '+(index+1)); node.dataset.huntTarget=index;
        board.append(node); return {id:index+1,x,y,node,lit:false,found:false};
      });
      counter.textContent='0 / 3 znalezione'; status.textContent='Przesuwaj światło po sreberku. Wypatruj uszu i wąsów.';
      board.setAttribute('aria-label','Sreberko z trzema ukrytymi Świstakami. Strzałki przesuwają światło, Enter wybiera.'); renderBeam();
    }
    board.addEventListener('pointermove',event=>{
      if(found===3)return; pending={clientX:event.clientX,clientY:event.clientY};
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(pending){move(pending);pending=null;}});
    });
    board.addEventListener('pointerdown',event=>{if(found===3)return;board.focus({preventScroll:true});board.setPointerCapture(event.pointerId);move(event);});
    board.addEventListener('click',event=>{
      if(found===3)return;cancelAnimationFrame(frame);frame=0;pending=null;move(event);
      const rect=board.getBoundingClientRect();
      const target=targets.find(t=>!t.found&&t.lit&&Math.hypot((t.x-beam.x)*rect.width/100,(t.y-beam.y)*rect.height/100)<=30);
      if(target)choose(target);else status.textContent='Tutaj pusto. Szukaj dalej, bez utraty postępu.';
    });
    board.addEventListener('keydown',event=>{
      if(found===3)return; const directions={ArrowLeft:[-6,0],ArrowRight:[6,0],ArrowUp:[0,-8],ArrowDown:[0,8]};
      if(directions[event.key]){event.preventDefault();beam.x=Math.max(0,Math.min(100,beam.x+directions[event.key][0]));beam.y=Math.max(0,Math.min(100,beam.y+directions[event.key][1]));renderBeam();}
      else if(event.key==='Enter'||event.key===' '){event.preventDefault();const candidates=targets.filter(t=>t.lit&&!t.found).sort((a,b)=>Math.hypot(a.x-beam.x,a.y-beam.y)-Math.hypot(b.x-beam.x,b.y-beam.y));if(candidates.length)choose(candidates[0]);else status.textContent='W tym miejscu nie widać Świstaka. Przesuń światło.';}
    });
    artwork.querySelector('.hunt-reset').addEventListener('click',()=>{reset();board.focus({preventScroll:true});});
    window.addEventListener('pagehide',()=>{cancelAnimationFrame(frame);frame=0;pending=null;});
    window.addEventListener('resize',renderBeam,{passive:true});
    reset();
  }

})();
