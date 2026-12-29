const key="baseballLabV2";let state={wallet:0,cards:[],selected:null};try{Object.assign(state,JSON.parse(localStorage.getItem(key)||"{}"))}catch{}const v=document.getElementById("view");const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));function save(){localStorage.setItem(key,JSON.stringify(state));document.getElementById("wallet").textContent=state.wallet+" P"}const statNames=['파워','정확','선구','인내'];
function values(c){return (c.baseStats||[0,0,0,0]).map((v,i)=>v+(c.bonus||0)+(c.stats?.[i]||0))}
async function roster(){try{const pool=await loadBatterPool();for(const c of state.cards){const base=pool.find(x=>x.cardId===c.cardId);if(!base)continue;const sig=c.type==='시그니처'||(!c.type&&c.grade==='시그니처');c.star=Number(String(base.grade).match(/[345]/)?.[0]||3);if(sig)c.type='시그니처';else{c.type=base.type;c.grade=base.grade}}save()}catch(e){console.warn('Card metadata unavailable',e)}v.innerHTML='<div class="panel"><h2>보유 선수 · '+state.cards.length+'장</h2><p>카드를 선택하면 훈련할 수 있습니다.</p>'+'<div class="roster-grid">'+state.cards.map(c=>{const st=values(c);return '<button data-card="'+esc(c.id)+'">'+renderPlayerCard(c)+'</button>'}).join('')+'</div>'+(state.cards.length?'':'<p>상점에서 선수를 지급받으세요.</p>')+'</div>';v.querySelectorAll('[data-card]').forEach(b=>b.onclick=()=>{state.selected=b.dataset.card;save();train()})}
function train(){const c=state.cards.find(c=>c.id===state.selected);if(!c){v.innerHTML='<div class="panel"><h2>훈련소</h2><p>선수단에서 카드를 선택하세요.</p></div>';return}c.stats??=[0,0,0,0];c.points??=0;const render=()=>{const st=values(c);v.innerHTML='<div class="panel"><h2>'+esc(c.year)+' '+esc(c.name)+'</h2><p>'+esc(c.grade)+' · OVR '+(st.reduce((a,b)=>a+b,0)/4).toFixed(1)+'</p><p>개인 훈련 포인트 '+c.points+'P</p><p>테스트 훈련: 개인 5P 소모, 선택 능력치 +1</p><button id="grantTraining">테스트 훈련 포인트 +5P</button>'+statNames.map((n,i)=>'<p>'+n+' '+st[i]+' <button data-stat="'+i+'" '+(c.points<5?'disabled':'')+'>훈련 +1</button></p>').join('')+'<button id="backRoster">선수단</button></div>';document.getElementById('grantTraining').onclick=()=>{c.points+=5;save();render()};v.querySelectorAll('[data-stat]').forEach(b=>b.onclick=()=>{if(c.points<5)return;c.points-=5;c.stats[Number(b.dataset.stat)]++;save();render()});document.getElementById('backRoster').onclick=roster};render()}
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
 const c={...t,id:globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random(),grade:signature?'시그니처':t.grade,type:signature?'시그니처':'시즌',star:Number(String(t.grade).match(/[345]/)?.[0]||3),bonus:signature?bonus:0,points:0,level:0,stats:[0,0,0,0],baseStats:[...t.baseStats]};
 state.wallet-=price;state.cards.push(c);state.drawHistory=[c.id,...(state.drawHistory||[])].slice(0,100);results=[c];save();render();
 };
 };
 render();
}
function derby(){
 let timer=0,frame=0,round=0,hits=0,score=0,phase='select',startTime=0,result='',ball=null,flight=null,finished=false;
 let c=state.cards.find(x=>x.id===state.selected)||state.cards[0]||null;
 const power=()=>c?values(c)[0]:65;
 function stop(){cancelAnimationFrame(frame);clearTimeout(timer);document.removeEventListener('keydown',key);}
 function key(e){if(e.code==='Space'&&!e.repeat&&document.getElementById('derbyCanvas')){e.preventDefault();swing();}}
 function render(){
 cancelAnimationFrame(frame);
 v.innerHTML='<div class="panel hr-panel"><h2>HOME RUN RACE</h2><div class="hr-score"><span>홈런 <b>'+hits+'</b></span><span>타격 '+round+' / 10</span><span>비거리 <b>'+score+'m</b></span></div><canvas id="derbyCanvas" width="720" height="420" aria-label="홈런 레이스 경기장"></canvas><div class="hr-message" aria-live="polite">'+esc(result||'타자를 선택하고 시작하세요')+'</div>'+(phase==='select'?'<label>타자 선택 <select id="hrPlayer"><option value="">테스트 타자 · 파워 65</option>'+state.cards.map(x=>'<option value="'+esc(x.id)+'" '+(x===c?'selected':'')+'>'+esc(x.year)+' '+esc(x.name)+' · 파워 '+values(x)[0]+'</option>').join('')+'</select></label><p>파워 '+power()+' · 총 10회 타격 · 홈런당 5P (테스트 보상)</p><button id="hrStart">경기 시작</button>':phase==='end'?'<p>'+hits+'홈런 · 최장 '+score+'m · 보상 '+hits*5+'P</p><button id="hrRetry">다시 시작</button>':'<div class="hr-meter"><div id="hrTiming"></div></div><button id="hrSwing">스윙! <small>SPACE / 터치</small></button>')+'</div>';
 const canvas=document.getElementById('derbyCanvas'),ctx=canvas.getContext('2d');
 if(phase==='select'){document.getElementById('hrPlayer').onchange=e=>{c=state.cards.find(x=>x.id===e.target.value)||null;stop();render()};document.getElementById('hrStart').onclick=()=>{phase='play';result='준비!';document.addEventListener('keydown',key);render();timer=setTimeout(pitch,800)};drawScene(ctx,0);}
 else if(phase==='end'){document.getElementById('hrRetry').onclick=derby;drawScene(ctx,0);}
 else{document.getElementById('hrSwing').onclick=swing;loop(ctx);}
 }
 function drawScene(g,t){
 const w=720,h=420;const sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#09132e');sky.addColorStop(1,'#304f77');g.fillStyle=sky;g.fillRect(0,0,w,h);
 g.fillStyle='#15243a';g.fillRect(0,65,w,135);for(let y=75;y<190;y+=12){g.fillStyle=y%24?'#293c55':'#1e3048';g.fillRect(0,y,w,4);}
 for(const x of [35,610]){g.fillStyle='#d8edff';g.shadowColor='#b9e2ff';g.shadowBlur=25;g.fillRect(x,15,75,7);g.shadowBlur=0;}
 g.fillStyle='#24563e';g.beginPath();g.moveTo(0,230);g.quadraticCurveTo(360,110,720,230);g.lineTo(720,420);g.lineTo(0,420);g.fill();
 g.strokeStyle='#ffffff55';g.lineWidth=3;g.beginPath();g.moveTo(360,410);g.lineTo(0,220);g.moveTo(360,410);g.lineTo(720,220);g.stroke();
 g.fillStyle='#9c7654';g.beginPath();g.ellipse(360,365,130,42,0,0,Math.PI*2);g.fill();g.fillStyle='#c6ad88';g.beginPath();g.moveTo(340,405);g.lineTo(380,405);g.lineTo(380,415);g.lineTo(360,425);g.lineTo(340,415);g.fill();
 // 투수: 투구 동작
 g.save();const pitchProgress=ball&&!ball.swung?Math.min(1,(t-startTime)/ball.duration):0;g.translate(360,225);g.rotate(pitchProgress<.25?-pitchProgress*.8:Math.min(.25,(pitchProgress-.25)*.7));g.translate(-360,-225);
 g.fillStyle='#e5eaf2';g.fillRect(348,205,24,38);g.fillStyle='#e7b995';g.beginPath();g.arc(360,196,10,0,Math.PI*2);g.fill();g.fillStyle='#18243a';g.fillRect(348,185,24,5);g.fillRect(348,242,9,20);g.fillRect(363,242,9,20);
 g.strokeStyle='#e5eaf2';g.lineWidth=9;g.beginPath();g.moveTo(355,215);g.lineTo(phase==='play'&&ball?390:340,phase==='play'&&ball?245:205);g.stroke();g.restore();
 // 타자
 g.fillStyle='#f2f4f8';g.fillRect(423,323,35,52);g.fillStyle='#18223a';g.fillRect(425,373,12,36);g.fillRect(447,373,12,36);g.fillStyle='#dba982';g.beginPath();g.arc(440,310,15,0,Math.PI*2);g.fill();g.fillStyle='#15213b';g.fillRect(424,293,32,12);g.strokeStyle='#d5a46e';g.lineWidth=8;g.lineCap='round';g.beginPath();g.moveTo(451,337);g.lineTo(phase==='play'&&ball?.swung?375:495,phase==='play'&&ball?.swung?320:285);g.stroke();
 if(ball&&!ball.swung){g.fillStyle='#fff';g.shadowColor='#fff';g.shadowBlur=12;g.beginPath();g.arc(ball.x,ball.y,ball.r,0,Math.PI*2);g.fill();g.shadowBlur=0;}
 if(flight){g.fillStyle='#ffe78c';g.shadowColor='#ffd45c';g.shadowBlur=22;g.beginPath();g.arc(flight.x,flight.y,8,0,Math.PI*2);g.fill();g.shadowBlur=0;}
 g.fillStyle='#fff';g.font='bold 17px Arial';g.fillText('HOME RUN RACE',20,30);g.fillStyle='#9fd8ff';g.font='bold 14px Arial';g.fillText('POWER '+power(),20,51);
 }
 function loop(ctx){
 if(!document.getElementById('derbyCanvas')||document.getElementById('derbyCanvas').getContext('2d')!==ctx){return;}
 const now=performance.now();if(ball&&!ball.swung){const p=Math.min(1,(now-startTime)/ball.duration);ball.x=360+40*p;ball.y=210+140*p;ball.r=4+12*p;const marker=document.getElementById('hrTiming');if(marker)marker.style.left=(p*100)+'%';if(p>=1){ball.swung=true;resolve('MISS',0);}}
 if(flight){const p=Math.min(1,(now-flight.start)/900);flight.x=400+(flight.targetX-400)*p;flight.y=350-310*Math.sin(p*Math.PI*.75);if(p>=1)flight=null;}
 drawScene(ctx,now);frame=requestAnimationFrame(()=>loop(ctx));
 }
 function pitch(){if(phase!=='play'||!document.getElementById('derbyCanvas'))return;round++;flight=null;ball={x:360,y:210,r:4,duration:1600+Math.random()*400,swung:false};startTime=performance.now();result='공을 보고 스윙!';const msg=v.querySelector('.hr-message');if(msg)msg.textContent=result;const board=v.querySelector('.hr-score');if(board)board.innerHTML='<span>홈런 <b>'+hits+'</b></span><span>타격 '+round+' / 10</span><span>비거리 <b>'+score+'m</b></span>';}
 function swing(){if(phase!=='play'||!ball||ball.swung)return;const p=(performance.now()-startTime)/ball.duration;ball.swung=true;const delta=Math.abs(p-.82);let label='MISS',distance=0;
 if(delta<=.065){label='PERFECT';distance=Math.round(115+power()*1.6+Math.random()*25);}
 else if(delta<=.14){label='GOOD';distance=Math.round(90+power()*1.25+Math.random()*25);}
 else if(delta<=.23){label='FOUL / OUT';distance=Math.round(35+Math.random()*45);}
 if(label==='PERFECT'||label==='GOOD'){flight={start:performance.now(),targetX:200+Math.random()*320,x:400,y:350};if(distance>=110){hits++;score=Math.max(score,distance);resolve(label+' · HOME RUN! · '+distance+'m',1);}else resolve(label+' · 외야 뜬공 · '+distance+'m',0);}
 else resolve(label,0);
 }
 function resolve(label,hr){result=label;const msg=v.querySelector('.hr-message');if(msg)msg.textContent=result;const board=v.querySelector('.hr-score');if(board)board.innerHTML='<span>홈런 <b>'+hits+'</b></span><span>타격 '+round+' / 10</span><span>비거리 <b>'+score+'m</b></span>';timer=setTimeout(()=>{if(phase!=='play')return;if(round>=10){phase='end';if(!finished){finished=true;state.wallet+=hits*5;save();}stop();render();}else pitch();},1100);}
 stop();render();
}
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>({roster,train,shop,derby}[b.dataset.tab])());save();if(new URLSearchParams(location.search).get('tab')==='shop'){document.querySelector('[data-tab="shop"]')?.classList.add('active');setTimeout(()=>shop(),0);}else roster();
