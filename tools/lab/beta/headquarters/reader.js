// Runs inside Expedition. Use the roster's own crest, keep the collection
// mounted behind the dialog and return focus without resetting its filters.
function readFaction(id){
  const file=book.factions.find(f=>f.id===id);
  if(!file)return;
  const origin=document.activeElement;
  const panel=document.createElement('dialog');
  panel.className='hqReader';
  panel.dataset.house=id;
  panel.setAttribute('aria-labelledby','hqTitle');
  panel.innerHTML=`<img class="hqScene" alt="" decoding="async">
    <header>${crest(id)}<b>${file.name}</b><span>시즌 ${book.season}　/　${book.title}</span>
      <button type="button" class="hqClose" aria-label="세력 기록 닫기" autofocus>닫기 <span aria-hidden="true">×</span></button></header>
    <article tabindex="0" aria-live="polite">
      <div class="hqKicker"><b></b><span></span></div>
      <h2 id="hqTitle"></h2>
      <div class="hqText"></div>
    </article>
    <nav aria-label="세력 기록 순서">
      ${file.entries.map(e=>`<button type="button"><small>${String(e.chapter).padStart(2,'0')}</small>${e.label}</button>`).join('')}
    </nav>`;
  const get=css=>panel.querySelector(css),tabs=Array.from(panel.querySelectorAll('nav button'));
  let current=0;
  function render(n){
    if(n<0||n>=tabs.length)return;
    current=n;
    const entry=file.entries[n];
    panel.dataset.side=entry.textSide;
    const scene=get('img');
    scene.hidden=false;
    scene.onerror=()=>{scene.hidden=true};
    scene.src='./territos/v17/hq/'+entry.art+'?v='+artRevision;
    get('.hqKicker b').textContent=entry.label;
    get('.hqKicker span').textContent=entry.keyword;
    get('h2').textContent=entry.title;
    get('.hqText').replaceChildren(...entry.paragraphs.map(text=>{
      const p=document.createElement('p');
      for(const sentence of text.split(/(?<=[.!?]) +/)){
        const row=document.createElement('span');
        row.className='hqSentence';
        for(const phrase of sentence.split('\n')){
          const run=document.createElement('span');
          run.textContent=descriptionLines(phrase);
          if(row.childNodes.length)row.append(' ');
          row.append(run);
        }
        p.append(row);
      }
      p.classList.toggle('speech',text.startsWith('“'));
      return p;
    }));
    get('article').scrollTop=0;
    tabs.forEach((b,i)=>b.setAttribute('aria-current',i===n?'step':'false'));
    uiSound(n?'select':'open');
  }
  tabs.forEach((b,i)=>b.onclick=()=>render(i));
  get('.hqClose').onclick=()=>panel.close();
  panel.onkeydown=event=>{
    if(event.key==='Escape'){
      event.preventDefault();event.stopPropagation();panel.close();return;
    }
    if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
    event.preventDefault();
    const target=({Home:0,End:tabs.length-1,ArrowRight:current+1,ArrowLeft:current-1})[event.key];
    render(target);
    tabs[current].focus({preventScroll:true});
  };
  panel.onclose=()=>{
    panel.remove();
    if(origin?.isConnected)origin.focus({preventScroll:true});
  };
  document.body.append(panel);
  render(0);
  panel.showModal();
}
