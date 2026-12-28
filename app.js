const key="baseballLabV2";let state={wallet:0,cards:[],selected:null};try{Object.assign(state,JSON.parse(localStorage.getItem(key)||"{}"))}catch{}const v=document.getElementById("view");const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));function save(){localStorage.setItem(key,JSON.stringify(state));document.getElementById("wallet").textContent=state.wallet+" P"}function roster(){v.innerHTML=`<div class="panel"><h2>선수 등록 (테스트)</h2><label>선수명 <input id="name"></label><label>연도 <input id="year" type="number"></label><select id="grade">${["3성","4성","5성","시그니처","골든글러브"].map(g=>`<option>${g}</option>`).join("")}</select><button id="add">등록</button></div><div class="panel"><h2>보유 카드</h2>${state.cards.map(c=>`<button data-card="${esc(c.id)}">${esc(c.year)} ${esc(c.name)} · ${esc(c.grade)}${c.bonus?" · 전 능력치 +"+c.bonus:""}</button>`).join("")}</div>`;document.getElementById("add").onclick=()=>{let name=document.getElementById("name").value.trim(),year=document.getElementById("year").value,grade=document.getElementById("grade").value;if(!name||!year)return;let c={id:Date.now()+"-"+Math.random(),name,year,grade,bonus:grade==="시그니처"?2+Math.floor(Math.random()*2):0,points:0,level:0,stats:[0,0,0,0]};state.cards.push(c);state.selected=c.id;save();roster()};v.querySelectorAll("[data-card]").forEach(b=>b.onclick=()=>{state.selected=b.dataset.card;train()})}function train(){let c=state.cards.find(c=>c.id===state.selected);if(!c){v.innerHTML="<p>선수단에서 카드를 등록하세요.</p>";return}v.innerHTML=`<div class="panel"><h2>${esc(c.year)} ${esc(c.name)}</h2><p>${esc(c.grade)} · Lv.${c.level}</p><p>개인 훈련 포인트 ${c.points} P</p>${["파워","정확","선구","인내"].map((n,i)=>`<p>${n} +${c.stats[i]+c.bonus}</p>`).join("")}<p>레벨업 비용표 및 기존 저장 데이터 연동은 미구현입니다.</p><p>훈련은 비용표 확인 전까지 비활성화했습니다.</p></div>`;save()}let batterPoolPromise;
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
 v.innerHTML=`<div class="panel"><h2>선수팩 (테스트 선택 지급)</h2><p>공통 CSV: ${pool.length}종 · 확률 기능 미구현</p><button id="seasonPack" aria-pressed="${!signature}">일반 선수팩 · 5P</button><button id="signaturePack" aria-pressed="${signature}">시그니처 선수팩 · 20P</button><button id="testPoints">테스트 포인트 +50P</button></div><div class="panel"><h2>선수 미리보기</h2>${t?`<p>${index+1} / ${pool.length}</p><p>${esc(t.year)} ${esc(t.name)} · ${esc(t.team)} · ${esc(t.position)}</p><p>${signature?'시그니처':esc(t.grade)}</p>${signature?`<label>테스트 보너스 <select id="sigBonus"><option value="2" ${bonus===2?'selected':''}>+2</option><option value="3" ${bonus===3?'selected':''}>+3</option></select></label>`:''}${['파워','정확','선구','인내'].map((n,i)=>`<p>${n} ${t.baseStats[i]+(signature?bonus:0)}</p>`).join('')}<button id="prevCard" ${index===0?'disabled':''}>이전 선수</button><button id="nextCard" ${index===pool.length-1?'disabled':''}>다음 선수</button><button id="claimCard" ${state.wallet<price?'disabled':''}>선택 카드 지급 · ${price}P</button>`:'<p>사용 가능한 선수 데이터가 없습니다.</p>'}</div><div class="panel"><h2>획득 결과</h2>${results.length?results.map(c=>`<p>${esc(c.year)} ${esc(c.name)} · ${esc(c.grade)}${c.bonus?' · 전 능력치 +'+c.bonus:''}</p>`).join(''):'<p>아직 지급받은 카드가 없습니다.</p>'}</div>`;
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
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>({roster,train,shop}[b.dataset.tab])());save();if(new URLSearchParams(location.search).get('tab')==='shop'){document.querySelector('[data-tab="shop"]')?.classList.add('active');shop();}else roster();
