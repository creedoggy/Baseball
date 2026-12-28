const key="baseballLabV2";let state={wallet:0,cards:[],selected:null};try{Object.assign(state,JSON.parse(localStorage.getItem(key)||"{}"))}catch{}const v=document.getElementById("view");const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));function save(){localStorage.setItem(key,JSON.stringify(state));document.getElementById("wallet").textContent=state.wallet+" P"}const statNames=['파워','정확','선구','인내'];
function values(c){return (c.baseStats||[0,0,0,0]).map((v,i)=>v+(c.bonus||0)+(c.stats?.[i]||0))}
function roster(){v.innerHTML='<div class="panel"><h2>보유 선수 · '+state.cards.length+'장</h2><p>카드를 선택하면 훈련할 수 있습니다.</p>'+'<div class="roster-grid">'+state.cards.map(c=>{const st=values(c);return '<button data-card="'+esc(c.id)+'">'+renderPlayerCard(c)+'</button>'}).join('')+'</div>'+(state.cards.length?'':'<p>상점에서 선수를 지급받으세요.</p>')+'</div>';v.querySelectorAll('[data-card]').forEach(b=>b.onclick=()=>{state.selected=b.dataset.card;save();train()})}
function train(){const c=state.cards.find(c=>c.id===state.selected);if(!c){v.innerHTML='<div class="panel"><h2>훈련소</h2><p>선수단에서 카드를 선택하세요.</p></div>';return}c.stats??=[0,0,0,0];c.points??=0;const render=()=>{const st=values(c);v.innerHTML='<div class="panel"><h2>'+esc(c.year)+' '+esc(c.name)+'</h2><p>'+esc(c.grade)+' · OVR '+(st.reduce((a,b)=>a+b,0)/4).toFixed(1)+'</p><p>개인 훈련 포인트 '+c.points+'P</p><p>테스트 훈련: 개인 5P 소모, 선택 능력치 +1</p><button id="grantTraining">테스트 훈련 포인트 +5P</button>'+statNames.map((n,i)=>'<p>'+n+' '+st[i]+' <button data-stat="'+i+'" '+(c.points<5?'disabled':'')+'>훈련 +1</button></p>').join('')+'<button id="backRoster">선수단</button></div>';document.getElementById('grantTraining').onclick=()=>{c.points+=5;save();render()};v.querySelectorAll('[data-stat]').forEach(b=>b.onclick=()=>{if(c.points<5)return;c.points-=5;c.stats[Number(b.dataset.stat)]++;save();render()});document.getElementById('backRoster').onclick=roster};render()}
let batterPoolPromise;
function parseCardCSV(text){
 const rows=[];let row=[],cell='',quoted=false;
 text=text.replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){
 const ch=text[i];
 if(ch==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
 else if(ch===','&&!quoted){row.push(cell);cell='';}
 else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}
 else cell+=ch;
 }
 if(cell||row.length){row.push(cell);rows.push(row);}
 const headers=rows.shift()||[];
 return rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]||''])))
 .filter(r=>r['선수ID']&&r['카드 ID']&&r['이름']&&r['등급']&&!r['계획'].trim())
 .map(r=>({cardId:r['카드 ID'],playerId:r['선수ID'],name:r['이름'],year:r['연도'],team:r['팀'],type:r['종류'],position:r['포지션'],hand:r['투타'],number:r['번호'],grade:r['등급'],baseStats:['파워','정확','선구','인내'].map(k=>Number(r[k]))}));
}
function loadBatterPool(){
 return batterPoolPromise??=fetch('./data/batters.csv').then(r=>{if(!r.ok)throw Error('CSV HTTP '+r.status);return r.text();}).then(parseCardCSV);
}
async function shop(){
 v.innerHTML='<div class="panel"><h2>선수팩</h2><p>공통 선수 데이터 불러오는 중…</p></div>';
 let pool;try{pool=await loadBatterPool();}catch(e){batterPoolPromise=null;v.innerHTML='<div class="panel"><h2>선수 데이터 로드 실패</h2><p>새로고침 후 다시 시도하세요.</p></div>';return;}
 let pack="season",index=0,bonus=2,results=[];
 const render=()=>{
 const t=pool[index],signature=pack==="signature",price=signature?20:5;
 v.innerHTML=`<div class="panel"><h2>선수팩 (테스트 선택 지급)</h2><p>공통 CSV: ${pool.length}종 · 확률 기능 미구현</p><button id="seasonPack" aria-pressed="${!signature}">일반 선수팩 · 5P</button><button id="signaturePack" aria-pressed="${signature}">시그니처 선수팩 · 20P</button><button id="testPoints">테스트 포인트 +50P</button></div><div class="panel"><h2>선수 미리보기</h2>${t?`<div class="card-preview">${renderPlayerCard({...t,grade:t.grade,star:Number(String(t.grade).match(/[345]/)?.[0]||3),type:signature?'시그니처':'시즌',bonus:signature?bonus:0})}</div>`+`<p>${index+1} / ${pool.length}</p><p>${esc(t.year)} ${esc(t.name)} · ${esc(t.team)} · ${esc(t.position)}</p><p>${signature?'시그니처':esc(t.grade)}</p>${signature?`<label>테스트 보너스 <select id="sigBonus"><option value="2" ${bonus===2?'selected':''}>+2</option><option value="3" ${bonus===3?'selected':''}>+3</option></select></label>`:''}${['파워','정확','선구','인내'].map((n,i)=>`<p>${n} ${t.baseStats[i]+(signature?bonus:0)}</p>`).join('')}<button id="prevCard" ${index===0?'disabled':''}>이전 선수</button><button id="nextCard" ${index===pool.length-1?'disabled':''}>다음 선수</button><button id="claimCard" ${state.wallet<price?'disabled':''}>선택 카드 지급 · ${price}P</button>`:'<p>사용 가능한 선수 데이터가 없습니다.</p>'}</div><div class="panel"><h2>획득 결과</h2>${results.length?results.map(c=>`<p>${esc(c.year)} ${esc(c.name)} · ${esc(c.grade)}${c.bonus?' · 전 능력치 +'+c.bonus:''}</p>`).join(''):'<p>아직 지급받은 카드가 없습니다.</p>'}</div>`;
 document.getElementById('seasonPack').onclick=()=>{pack="season";render()};
 document.getElementById('signaturePack').onclick=()=>{pack="signature";render()};
 document.getElementById('testPoints').onclick=()=>{state.wallet+=50;save();render()};
 if(!t)return;
 if(signature)document.getElementById('sigBonus').onchange=e=>{bonus=Number(e.target.value);render()};
 document.getElementById('prevCard').onclick=()=>{if(index>0){index--;render()}};
 document.getElementById('nextCard').onclick=()=>{if(index<pool.length-1){index++;render()}};
 document.getElementById('claimCard').onclick=()=>{
 if(state.wallet<price)return;
 const c={...t,id:globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random(),grade:signature?'시그니처':t.grade,type:signature?'시그니처':'시즌',bonus:signature?bonus:0,points:0,level:0,stats:[0,0,0,0],baseStats:[...t.baseStats]};
 state.wallet-=price;state.cards.push(c);state.drawHistory=[c.id,...(state.drawHistory||[])].slice(0,100);results=[c];save();render();
 };
 };
 render();
}
function derby(){let hits=0,swings=0;const c=state.cards.find(c=>c.id===state.selected)||state.cards[0];const render=(done=false)=>{v.innerHTML='<div class="panel"><h2>홈런 레이스 · 간이판</h2><p>타자: '+esc(c?.name||'테스트 타자')+'</p><p>남은 스윙 '+(10-swings)+'</p><p>홈런 '+hits+'</p>'+(done?'<p>획득 '+(hits*5)+'P</p><button id="retryDerby">다시 시작</button>':'<button id="swing">스윙!</button>')+'</div>';if(done)document.getElementById('retryDerby').onclick=derby;else document.getElementById('swing').onclick=()=>{if(Math.random()<0.35+(c?values(c)[0]:50)/500)hits++;swings++;if(swings===10){state.wallet+=hits*5;save();render(true)}else render()}};render()}
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>({roster,train,shop,derby}[b.dataset.tab])());save();if(new URLSearchParams(location.search).get('tab')==='shop'){document.querySelector('[data-tab="shop"]')?.classList.add('active');shop();}else roster();
