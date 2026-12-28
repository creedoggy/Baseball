const key="baseballLabV2";let state={wallet:0,cards:[],selected:null};try{Object.assign(state,JSON.parse(localStorage.getItem(key)||"{}"))}catch{}const v=document.getElementById("view");const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));function save(){localStorage.setItem(key,JSON.stringify(state));document.getElementById("wallet").textContent=state.wallet+" P"}function roster(){v.innerHTML=`<div class="panel"><h2>선수 등록 (테스트)</h2><label>선수명 <input id="name"></label><label>연도 <input id="year" type="number"></label><select id="grade">${["3성","4성","5성","시그니처","골든글러브"].map(g=>`<option>${g}</option>`).join("")}</select><button id="add">등록</button></div><div class="panel"><h2>보유 카드</h2>${state.cards.map(c=>`<button data-card="${esc(c.id)}">${esc(c.year)} ${esc(c.name)} · ${esc(c.grade)}${c.bonus?" · 전 능력치 +"+c.bonus:""}</button>`).join("")}</div>`;document.getElementById("add").onclick=()=>{let name=document.getElementById("name").value.trim(),year=document.getElementById("year").value,grade=document.getElementById("grade").value;if(!name||!year)return;let c={id:Date.now()+"-"+Math.random(),name,year,grade,bonus:grade==="시그니처"?2+Math.floor(Math.random()*2):0,points:0,level:0,stats:[0,0,0,0]};state.cards.push(c);state.selected=c.id;save();roster()};v.querySelectorAll("[data-card]").forEach(b=>b.onclick=()=>{state.selected=b.dataset.card;train()})}function train(){let c=state.cards.find(c=>c.id===state.selected);if(!c){v.innerHTML="<p>선수단에서 카드를 등록하세요.</p>";return}v.innerHTML=`<div class="panel"><h2>${esc(c.year)} ${esc(c.name)}</h2><p>${esc(c.grade)} · Lv.${c.level}</p><p>개인 훈련 포인트 ${c.points} P</p>${["파워","정확","선구","인내"].map((n,i)=>`<p>${n} +${c.stats[i]+c.bonus}</p>`).join("")}<p>레벨업 비용표 및 기존 저장 데이터 연동은 미구현입니다.</p><p>훈련은 비용표 확인 전까지 비활성화했습니다.</p></div>`;save()}function shop(){
 const pool=[...new Map(state.cards.map(c=>[JSON.stringify([c.name,c.year,c.grade]),c])).values()];
 const render=(results=[])=>{
 v.innerHTML=`<div class="panel"><h2>카드 뽑기 (테스트)</h2><p>등록된 카드 ${pool.length}종 · 종류별 동일 확률</p><p>1회 5P / 10회 50P</p><button id="draw1" ${!pool.length||state.wallet<5?'disabled':''}>1회 뽑기 · 5P</button><button id="draw10" ${!pool.length||state.wallet<50?'disabled':''}>10회 뽑기 · 50P</button><button id="testPoints">테스트 포인트 +50P</button>${pool.length?'':'<p>먼저 선수단에서 테스트 카드를 등록하세요.</p>'}<p>중복 카드 획득 가능</p></div><div class="panel"><h2>획득 결과</h2>${results.length?results.map(c=>`<p>${esc(c.year)} ${esc(c.name)} · ${esc(c.grade)}${c.bonus?' · 전 능력치 +'+c.bonus:''}</p>`).join(''):'<p>아직 뽑은 카드가 없습니다.</p>'}</div>`;
 const draw=n=>{
 if(!pool.length||state.wallet<n*5)return;
 const results=Array.from({length:n},()=>{
 const template=pool[Math.floor(Math.random()*pool.length)];
 return {id:Date.now()+'-'+Math.random(),name:template.name,year:template.year,grade:template.grade,bonus:template.grade==='시그니처'?2+Math.floor(Math.random()*2):0,points:0,level:0,stats:[0,0,0,0],cardId:template.cardId??null,playerId:template.playerId??null};
 });
 state.wallet-=n*5;state.cards.push(...results);state.drawHistory=[...results.map(c=>c.id),...(state.drawHistory||[])].slice(0,100);save();render(results);
 };
 document.getElementById('draw1').onclick=()=>draw(1);
 document.getElementById('draw10').onclick=()=>draw(10);
 document.getElementById('testPoints').onclick=()=>{state.wallet+=50;save();render(results)};
 };
 render();
}
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>({roster,train,shop}[b.dataset.tab])());save();roster();