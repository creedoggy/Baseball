/* Probability-based pack opening and reveal flow. Loaded after app.js to replace the test-only shop(). */
function shop(){
 v.innerHTML='<div class="panel"><h2>선수팩</h2><p>선수 데이터를 불러오는 중…</p></div>';
 let pool;
 function poolPromiseForShop(){return loadBatterPool().then(x=>{pool=x;render()}).catch(()=>{v.innerHTML='<div class="panel"><h2>선수 데이터 로드 실패</h2><p>새로고침 후 다시 시도하세요.</p></div>'})}
 let pack='season',phase='select',drawn=[],revealed=0,message='',timer=null,step=0,flipped=new Set(),lastFlipped=-1;
 const prices={season:5,signature:20};
 const seasonPool=()=>pool.filter(c=>c.type==='시즌');
 const candidates=(type,grade)=>pool.filter(c=>c.type===type&&(!grade||c.grade===grade));
 const choose=a=>a[Math.floor(Math.random()*a.length)];
 const makeCard=(base,type)=>{
  const signature=type==='시그니처';
  const bonus=signature?(Math.random()<.5?2:3):0;
  return {...base,id:globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random(),type,grade:signature?'시그니처':base.grade,star:Number(String(base.grade).match(/[345]/)?.[0]||3),bonus,points:0,level:0,enhancement:0,stats:[0,0,0,0],baseStats:[...base.baseStats]};
 };
 const pickOne=()=>{
  const roll=Math.random()*100;
  let type='시즌',grade;
  if(roll<1)type=pack==='signature'?'시그니처':'임팩트';
  else if(roll<4)grade='5성';
  else if(roll<14)grade='4성';
  else grade='3성';
  const list=type==='시즌'?candidates('시즌',grade):candidates(type);
  if(!list.length)return {missing:type==='시즌'?grade:type};
  return {card:makeCard(choose(list),type)};
 };
 const draw=count=>{
  clearTimeout(timer);
  const cost=prices[pack]*count;
  if(state.wallet<cost){message='포인트가 부족합니다.';render();return}
  const next=[];
  for(let i=0;i<count;i++){
   const result=pickOne();
   if(!result.card){
    message=(result.missing==='임팩트'?'임팩트':result.missing==='시그니처'?'시그니처':result.missing)+' 카드 데이터가 아직 없어 뽑기를 취소했어. 포인트는 차감되지 않았어.';
    render();return;
   }
   next.push(result.card);
  }
  state.wallet-=cost;
  state.cards.push(...next);
  state.drawHistory=[...next.map(c=>c.id),...(state.drawHistory||[])].slice(0,100);
  save();
  drawn=next;revealed=0;flipped.clear();lastFlipped=-1;phase='opening';step=0;message='';
  render();
 };
 const switchPack=next=>{clearTimeout(timer);pack=next;phase='select';drawn=[];revealed=0;flipped.clear();lastFlipped=-1;step=0;message='';render()};
 const rarity=c=>c.type==='임팩트'?'impact':c.type==='시그니처'?'signature':c.grade==='5성'?'five':c.grade==='4성'?'four':'three';
 const flipOne=i=>{if(flipped.has(i)||i<0||i>=drawn.length)return;flipped.add(i);lastFlipped=i;revealed=flipped.size;phase=revealed===drawn.length?'done':'reveal';render()};
 const revealNext=()=>{clearTimeout(timer);flipOne(drawn.findIndex((_,i)=>!flipped.has(i)))};
 const revealAll=()=>{clearTimeout(timer);drawn.forEach((_,i)=>flipped.add(i));lastFlipped=-1;revealed=flipped.size;phase='done';render()};
 const render=()=>{
  const best=drawn.map(rarity).sort((a,b)=>['signature','impact','five','four','three'].indexOf(a)-['signature','impact','five','four','three'].indexOf(b))[0]||'three';
  const backs=Array.from({length:10},(_,i)=>'<div class="gacha-back" style="--i:'+i+'"><span>BASEBALL</span><b>PLAYER PACK</b></div>').join('');
  const signature=pack==='signature';
  const special=signature?'시그니처':'임팩트';
  const shown=drawn.slice(0,revealed);
  const cardFace=c=>'<div class="card-preview">'+(rarity(c)==='five'||rarity(c)==='four'?'<div class="gacha-rays"></div>':'')+renderPlayerCard(c)+'</div><b>'+esc(c.name)+'</b><small>'+esc(c.year)+' · '+esc(c.team)+' · '+esc(c.type==='시즌'?c.grade:c.type)+'</small>';
  const tenGrid='<div class="gacha-revealed-grid gacha-ten-grid">'+drawn.map((c,i)=>'<div class="gacha-slot '+(flipped.has(i)?'is-revealed '+rarity(c)+(i===lastFlipped?' just-flipped':''):'is-hidden')+'" '+(!flipped.has(i)?'data-flip="'+i+'" tabindex="0" role="button" aria-label="'+(i+1)+'번 카드 공개"':'')+'><div class="gacha-slot-inner"><div class="gacha-slot-back"><span>BASEBALL</span><b>PLAYER PACK</b></div><div class="gacha-slot-face">'+(flipped.has(i)?cardFace(c):'')+'</div></div></div>').join('')+'</div>';
  const tenControls=phase==='done'?'<div class="gacha-actions"><button id="gachaAgain" class="gacha-primary">계속 뽑기</button><button id="gachaRoster">선수단 확인</button></div>':'<div class="gacha-actions"><button id="revealNext" class="gacha-primary">다음 카드 뒤집기</button><button id="revealAll">모두 공개</button></div>';
  const counts={'임팩트':0,'시그니처':0,'5성':0,'4성':0,'3성':0};
  drawn.forEach(c=>{const k=c.type==='임팩트'?'임팩트':c.type==='시그니처'?'시그니처':c.grade;counts[k]=(counts[k]||0)+1});
  const revealMarkup = `<h3>${phase==='done'?'획득 결과':'카드 공개'}</h3><p class="gacha-progress">${revealed} / ${drawn.length}장 공개</p><div class="gacha-revealed-grid">${shown.map((c,i)=>'<div class="gacha-result-card '+rarity(c)+'" style="--reveal-delay:'+i*35+'ms"><div class="card-preview">'+(rarity(c)==='five'||rarity(c)==='four'?'<div class="gacha-rays"></div>':'')+renderPlayerCard(c)+'</div><b>'+esc(c.name)+'</b><small>'+esc(c.year)+' · '+esc(c.team)+' · '+esc(c.type==='시즌'?c.grade:c.type)+'</small></div>').join('')}</div>${phase==='done'?'<div class="gacha-actions"><button id="gachaAgain" class="gacha-primary">계속 뽑기</button><button id="gachaRoster">선수단 확인</button></div>':'<div class="gacha-actions"><button id="revealNext" class="gacha-primary">다음 카드 공개</button><button id="revealAll">모두 공개</button></div>'}`;
  v.innerHTML=`
   <section class="gacha-shell">
    <div class="gacha-heading"><div><small>BASEBALL LAB · PLAYER PACK</small><h2>${signature?'시그니처':'일반'} 선수팩</h2><p>한 번의 추첨으로 선수를 획득합니다.</p></div><div class="gacha-wallet">${state.wallet} <small>P</small></div></div>
    <div class="gacha-pack-tabs">
     <button id="gachaSeason" class="${!signature?'selected':''}" >일반 선수팩</button>
     <button id="gachaSignature" class="${signature?'selected':''}" >시그니처 선수팩</button>
    </div>
    <div class="gacha-odds">
     <div><b>${special}</b><strong>1%</strong></div><div><b>5성 시즌</b><strong>3%</strong></div><div><b>4성 시즌</b><strong>10%</strong></div><div><b>3성 시즌</b><strong>86%</strong></div>
    </div>
    <p class="gacha-data-note">${signature?'현재 시그니처 카드 2종이 등록되어 있어.':'임팩트 카드 데이터가 아직 없어. 임팩트 확률에 당첨되면 포인트 차감 없이 추첨이 취소돼.'}</p>
    ${phase==='select'?`
      <div class="gacha-stage">
       <div class="gacha-pack-art"><div class="pack-mark">BASEBALL<br><b>PLAYER PACK</b></div><div class="pack-shine"></div></div>
       <p class="gacha-stage-caption">팩을 열어 새로운 선수를 만나보세요.</p>
       <div class="gacha-actions"><button id="drawOne" class="gacha-primary">${prices[pack]}P · 1회 뽑기</button><button id="drawTen">${prices[pack]*10}P · 10회 뽑기</button></div>
      </div>`:`
      <div class="gacha-stage gacha-stage-${phase} rarity-${best}">
       <div class="gacha-flash ${phase==='opening'?'active':''}"></div>
       ${drawn.length===10&&(phase!=='opening'||step===2)?'<h3>'+(phase==='done'?'획득 결과':'카드를 한 장씩 뒤집으세요')+'</h3><p class="gacha-progress">'+revealed+' / 10장 공개</p>'+tenGrid+tenControls:phase==='opening'?(drawn.length===10?'<div class="gacha-flash active"></div><h3>'+(step===0?'10 PACK OPENING':step===1?'PACK OPEN!':'카드를 확인하세요')+'</h3><div class="gacha-ten '+(step>0?'opened':'')+'">'+backs+'</div><button id="revealNext" class="gacha-primary" '+(step<2?'disabled':'')+'>카드 공개</button><button id="skipOpening">연출 건너뛰기</button>':'<div class="gacha-pack-art opening"><div class="pack-mark">BASEBALL<br><b>REVEAL</b></div></div><h3>선수팩 개봉!</h3><button id="revealNext" class="gacha-primary">첫 번째 카드 공개</button>'):revealMarkup}
       }
      </div>`}
    ${message?'<p class="gacha-message" role="status">'+esc(message)+'</p>':''}
    ${phase==='done'?'<div class="gacha-summary"><b>획득 요약</b><p>'+Object.entries(counts).filter(([k,n])=>n>0).map(([k,n])=>k+' '+n+'장').join(' · ')+'</p></div>':''}
    <div class="gacha-dev"><button id="testPoints">테스트 포인트 +50P</button></div>
   </section>`;
  v.querySelectorAll('[data-flip]').forEach(el=>{const flip=()=>{const i=Number(el.dataset.flip);flipOne(i)};el.addEventListener('click',flip);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();flip()}})});
  document.getElementById('gachaSeason')?.addEventListener('click',()=>switchPack('season'));
  document.getElementById('gachaSignature')?.addEventListener('click',()=>switchPack('signature'));
  document.getElementById('testPoints').onclick=()=>{state.wallet+=50;save();render()};
  document.getElementById('drawOne')?.addEventListener('click',()=>draw(1));
  document.getElementById('drawTen')?.addEventListener('click',()=>draw(10));
  document.getElementById('revealNext')?.addEventListener('click',revealNext);
  document.getElementById('skipOpening')?.addEventListener('click',()=>{clearTimeout(timer);step=2;render()});
  if(phase==='opening'&&drawn.length===10&&step<2){clearTimeout(timer);timer=setTimeout(()=>{step++;render()},step===0?900:650)}
  document.getElementById('revealAll')?.addEventListener('click',revealAll);
  document.getElementById('gachaAgain')?.addEventListener('click',()=>{phase='select';drawn=[];revealed=0;flipped.clear();lastFlipped=-1;render()});
  document.getElementById('gachaRoster')?.addEventListener('click',roster);
 };
 poolPromiseForShop();
}
