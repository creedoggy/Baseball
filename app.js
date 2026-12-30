const key="baseballLabV2";let state={wallet:0,cards:[],selected:null};try{Object.assign(state,JSON.parse(localStorage.getItem(key)||"{}"))}catch{}const v=document.getElementById("view");const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));function save(){localStorage.setItem(key,JSON.stringify(state));document.getElementById("wallet").textContent=state.wallet+" P"}const statNames=['파워','정확','선구','인내'];
function values(c){const level=Number(c.enhancement??c.level??0)||0;return (c.baseStats||[0,0,0,0]).map((v,i)=>v+(c.bonus||0)+(c.stats?.[i]||0)+level)}
async function roster(){try{const pool=await loadBatterPool();for(const c of state.cards){const base=pool.find(x=>x.cardId===c.cardId);if(!base)continue;const sig=c.type==='시그니처'||(!c.type&&c.grade==='시그니처');c.name=base.name;c.year=base.year;c.team=base.team;c.position=base.position;c.hand=base.hand;c.number=base.number;c.star=Number(String(base.grade).match(/[345]/)?.[0]||3);if(sig)c.type='시그니처';else{c.type=base.type;c.grade=base.grade}}save()}catch(e){console.warn('Card metadata unavailable',e)}v.innerHTML='<div class="panel"><h2>보유 선수 · '+state.cards.length+'장</h2><p>카드를 선택하면 훈련할 수 있습니다.</p>'+'<div class="roster-grid">'+state.cards.map(c=>{const st=values(c);return '<button data-card="'+esc(c.id)+'">'+renderPlayerCard(c)+'</button>'}).join('')+'</div>'+(state.cards.length?'':'<p>상점에서 선수를 지급받으세요.</p>')+'</div>';v.querySelectorAll('[data-card]').forEach(b=>b.onclick=()=>{state.selected=b.dataset.card;save();playerDetail()})}
function playerDetail(){
 const c=state.cards.find(x=>x.id===state.selected);
 if(!c){roster();return}
 const base=c.baseStats||[0,0,0,0],level=Number(c.enhancement??c.level??0)||0,st=values(c);
 const meta=[c.team,c.position,c.hand,c.number?('#'+c.number):null].filter(Boolean).map(esc).join(' · ');
 v.innerHTML='<style>.player-stat-grid{display:grid;gap:8px}.player-stat-row{display:grid;grid-template-columns:1fr auto;gap:3px 12px;padding:10px;border-bottom:1px solid #ffffff22}.player-stat-row small{grid-column:1/-1;opacity:.72}.detail-actions{display:flex;gap:8px}.detail-actions button{flex:1}</style><div class="panel"><button id="detailBack">← 선수단</button><div class="card-preview">'+renderPlayerCard(c)+'</div><h2>'+esc(c.year)+' '+esc(c.name)+'</h2><p>'+esc(c.grade||c.type||'선수 카드')+(meta?' · '+meta:'')+'</p><h3>세부 능력치</h3><div class="player-stat-grid">'+statNames.map((n,i)=>'<div class="player-stat-row"><span>'+n+'</span><strong>'+st[i]+'</strong><small>기본 '+base[i]+' · 카드 보너스 +'+(c.bonus||0)+' · 훈련 +'+(c.stats?.[i]||0)+' · 강화 +'+level+'</small></div>').join('')+'</div><p>OVR <b>'+ (st.reduce((x,y)=>x+y,0)/4).toFixed(1)+'</b> · 강화 +'+level+' / 10</p><div class="detail-actions"><button id="detailTrain">훈련하기</button><button id="detailEnhance">강화하기</button></div></div>';
 document.getElementById('detailBack').onclick=roster;
 document.getElementById('detailTrain').onclick=train;
 document.getElementById('detailEnhance').onclick=()=>{document.getElementById('enhancement-tab').click()};
}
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

/* Original vector artwork: stadium and articulated players. No external sprites. */
function drawDerbyArt(g,s){
 const {t,phase,ball,flight,startTime,power,name,swingAt}=s;
 const pi=Math.PI;
 function path(points,fill,stroke,w=1){g.beginPath();points(g);if(fill){g.fillStyle=fill;g.fill();}if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.lineJoin='round';g.lineCap='round';g.stroke();}}
 function ellipse(x,y,rx,ry,fill,stroke){g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*pi);g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=1.5;g.stroke();}}
 function grad(x,y,X,Y,stops){const z=g.createLinearGradient(x,y,X,Y);stops.forEach(([p,c])=>z.addColorStop(p,c));return z;}
 function limb(x,y,X,Y,w,color,edge){g.strokeStyle=edge;g.lineWidth=w+2;g.lineCap='round';g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();g.strokeStyle=color;g.lineWidth=w;g.stroke();}
 function polygon(coords,fill,stroke){path(q=>{q.moveTo(...coords[0]);coords.slice(1).forEach(p=>q.lineTo(...p));q.closePath();},fill,stroke);}
 g.clearRect(0,0,720,420);
 g.fillStyle=grad(0,0,0,420,[[0,'#101c3c'],[.55,'#344c76'],[1,'#7892a1']]);g.fillRect(0,0,720,420);
 // Stadium roof, tiers and crowd.
 path(q=>{q.moveTo(0,122);q.quadraticCurveTo(360,-25,720,122);q.lineTo(720,177);q.quadraticCurveTo(360,65,0,177);q.closePath();},'#101d32','#6b8099',3);
 path(q=>{q.moveTo(0,151);q.quadraticCurveTo(360,25,720,151);q.lineTo(720,240);q.quadraticCurveTo(360,100,0,240);q.closePath();},grad(0,130,0,240,[[0,'#15263b'],[.5,'#263e57'],[1,'#102536']]));
 let seed=173;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
 for(let i=0;i<2900;i++){const x=rnd()*720,y=137+rnd()*102;const boundary=151-115*(1-Math.pow((x-360)/360,2));const lower=240-140*(1-Math.pow((x-360)/360,2));if(y<boundary||y>lower)continue;g.fillStyle=['#70809a','#b2a28d','#536e82','#ad7770','#344c65'][i%5];g.globalAlpha=.35+rnd()*.45;g.fillRect(x,y,1.4+rnd()*2,1.2+rnd()*2);}g.globalAlpha=1;
 for(let i=0;i<4;i++){let y=161+i*15;path(q=>{q.moveTo(0,y+65);q.quadraticCurveTo(360,y-75,720,y+65);},null,'#8da5b044',1);}
 // Floodlights and roof supports.
 for(const x of [40,650]){g.fillStyle='#52647a';g.fillRect(x+30,20,5,105);g.shadowColor='#c8e7ff';g.shadowBlur=25;g.fillStyle='#dcefff';g.fillRect(x,17,65,12);g.shadowBlur=0;for(let j=0;j<8;j++){g.fillStyle='#ffffff';g.fillRect(x+3+j*7.5,20,4,5);}}
 // Field perspective.
 g.fillStyle=grad(0,170,0,420,[[0,'#427b57'],[1,'#1c4936']]);path(q=>{q.moveTo(0,230);q.quadraticCurveTo(360,120,720,230);q.lineTo(720,420);q.lineTo(0,420);q.closePath();},g.fillStyle);
 for(let i=0;i<14;i++){g.fillStyle=i%2?'#ffffff06':'#00000009';const x=i*60-60;polygon([[360,184],[x+60,420],[x+120,420]],g.fillStyle);}
 path(q=>{q.moveTo(360,390);q.lineTo(0,222);q.moveTo(360,390);q.lineTo(720,222);},null,'#e3e7c9aa',2);
 path(q=>{q.moveTo(360,390);q.lineTo(190,307);q.lineTo(360,205);q.lineTo(530,307);q.closePath();},'#b9946e','#d7b38a',2);
 path(q=>{q.moveTo(360,390);q.lineTo(210,309);q.lineTo(360,220);q.lineTo(510,309);q.closePath();},'#315c3d');
 ellipse(360,232,35,12,'#b89a72');ellipse(360,231,27,7,'#a17e5c');g.fillStyle='#e5e3cf';g.fillRect(351,229,18,3);
 // Catcher's box and home plate.
 path(q=>{q.moveTo(315,327);q.lineTo(295,399);q.moveTo(405,327);q.lineTo(425,399);},null,'#eee7ceaa',1.5);
 polygon([[349,386],[371,386],[371,397],[360,405],[349,397]],'#e5e1d5','#9b9b92');
 function player(x,y,scale,kind,pose){
  g.save();g.translate(x,y);g.scale(scale,scale);
  const pitcher=kind==='pitcher',jersey=pitcher?'#e8e8e1':'#f4f5f6',shade=pitcher?'#9fa9ae':'#aeb6c4',dark=pitcher?'#24374d':'#182d52',skin='#c99470',skinLight='#efbc94';
  const swing=pitcher?0:pose,wind=pitcher?pose:0;
  ellipse(0,83,34,8,'#071c20a0');
  // Legs, shoes and socks.
  const frontX=pitcher?8+wind*8:8+swing*12;
  limb(-8,35,-12-wind*8,66,11,dark,'#101b30');limb(8,35,frontX,65,11,dark,'#101b30');
  limb(-12-wind*8,66,-19-wind*8,72,8,'#e5e7e5','#142236');limb(frontX,65,frontX+8,72,8,'#e5e7e5','#142236');
  ellipse(-19-wind*8,73,9,3,'#17202d');ellipse(frontX+8,73,9,3,'#17202d');
  // Torso with uniform panels.
  g.save();g.rotate((pitcher?wind*.15:swing*.22));
  polygon([[-14,-14],[12,-14],[17,5],[13,40],[-14,40],[-19,5]],jersey,'#657382');
  polygon([[-14,-14],[-6,-16],[-2,39],[-14,40],[-19,5]],shade);
  path(q=>{q.moveTo(-1,-14);q.lineTo(2,39);},null,dark,1.4);
  g.fillStyle=dark;g.font='bold 10px Arial';g.textAlign='center';g.fillText(pitcher?'21':'10',7,10);
  for(const xx of [-13,13]){path(q=>{q.moveTo(xx,-10);q.lineTo(xx*1.15,2);},null,dark,3);}
  // Neck and head.
  g.fillStyle=skin;g.fillRect(-5,-24,10,12);
  ellipse(0,-33,11,13,skinLight,'#91664d');
  ellipse(9,-32,2,4,skin);
  path(q=>{q.moveTo(-11,-36);q.quadraticCurveTo(-13,-48,0,-48);q.quadraticCurveTo(11,-48,12,-37);q.closePath();},dark);
  path(q=>{q.moveTo(-12,-36);q.lineTo(17,-35);q.quadraticCurveTo(13,-32,4,-33);q.lineTo(-12,-33);q.closePath();},dark);
  path(q=>{q.moveTo(4,-30);q.lineTo(8,-29);q.moveTo(6,-23);q.lineTo(10,-24);},null,'#654738',.8);
  // Articulated arms and bat.
  if(pitcher){
   limb(-12,-8,-24,10,8,jersey,'#64717c');limb(-24,10,-18,22,6,skinLight,'#986c50');
   const ax=pose>0.15?15+wind*18:14,ay=pose>0.15?-2+wind*20:13;
   limb(12,-8,ax,ay,8,jersey,'#64717c');limb(ax,ay,ax+8,ay+9,6,skinLight,'#986c50');
   ellipse(-18,22,7,8,'#80552e','#4b321d');
  }else{
   const ax=12-swing*22,ay=-1+swing*9;
   limb(12,-8,ax,ay,9,jersey,'#657382');limb(ax,ay,ax+13,ay-8,6,skinLight,'#986c50');
   limb(-12,-8,-9+swing*10,12,8,jersey,'#657382');limb(-9+swing*10,12,ax+12,ay-6,6,skinLight,'#986c50');
   const bx=25-swing*54,by=-45+swing*28;
   limb(ax+13,ay-8,bx,by,5,'#b88a50','#684724');limb(bx,by,bx-3,by-5,6,'#d9ae70','#a77c43');
  }
  g.restore();g.restore();
 }
 const pitchP=ball&&!ball.swung?Math.min(1,(t-startTime)/ball.duration):0;
 const swingP=Math.max(0,1-(t-swingAt)/380);
 player(360,207,.78,'pitcher',pitchP);
 player(449,321,1.12,'batter',swingP);
 // Baseball with seam and motion trail.
 if(ball&&!ball.swung){
  g.save();g.globalAlpha=.18;ellipse(ball.x-8,ball.y-13,ball.r*.75,ball.r*2,'#e6f5ff');g.restore();
  g.shadowColor='#e4f5ff';g.shadowBlur=12;ellipse(ball.x,ball.y,ball.r,ball.r,'#faf8ee','#c7c4b6');g.shadowBlur=0;
  if(ball.r>8)path(q=>{q.moveTo(ball.x-ball.r*.55,ball.y-ball.r*.6);q.quadraticCurveTo(ball.x,ball.y,ball.x-ball.r*.5,ball.y+ball.r*.6);},null,'#b95e54',1);
 }
 if(flight){g.shadowColor='#ffdf81';g.shadowBlur=22;ellipse(flight.x,flight.y,7,7,'#fff1bc');g.shadowBlur=0;}
 g.fillStyle='#e8f4ff';g.font='bold 15px system-ui';g.textAlign='left';g.fillText('HOME RUN RACE',18,26);g.fillStyle='#a8c8e4';g.font='11px system-ui';g.fillText('POWER '+power+'  ACC '+(s.accuracy??0),18,45);g.textAlign='right';g.fillStyle='#ffffffcc';g.font='bold 12px system-ui';g.fillText(String(name),700,25);
 g.textAlign='left';
}

function derby(){
 let timer=0,frame=0,round=0,hits=0,score=0,phase='select',startTime=0,result='',ball=null,flight=null,finished=false,swingAt=-9999;
 let c=state.cards.find(x=>x.id===state.selected)||state.cards[0]||null;
 const power=()=>c?values(c)[0]:65;
 const accuracy=()=>c?values(c)[1]:65;
 function stop(){cancelAnimationFrame(frame);clearTimeout(timer);document.removeEventListener('keydown',key);}
 function key(e){if(e.code==='Space'&&!e.repeat&&document.getElementById('derbyCanvas')){e.preventDefault();swing();}}
 function render(){
 cancelAnimationFrame(frame);
 v.innerHTML='<div class="panel hr-panel"><h2>HOME RUN RACE</h2><div class="hr-score"><span>홈런 <b>'+hits+'</b></span><span>타격 '+round+' / 10</span><span>최장 비거리 <b>'+score+'m</b></span></div><canvas id="derbyCanvas" width="720" height="420" aria-label="홈런 레이스 경기장"></canvas><div class="hr-message" aria-live="polite">'+esc(result||'타자를 선택하고 시작하세요')+'</div>'+(phase==='select'?'<label>타자 선택 <select id="hrPlayer"><option value="">테스트 타자 · 파워 65</option>'+state.cards.map(x=>'<option value="'+esc(x.id)+'" '+(x===c?'selected':'')+'>'+esc(x.year)+' '+esc(x.name)+' · 파워 '+values(x)[0]+' / 정확 '+values(x)[1]+'</option>').join('')+'</select></label><p>파워 '+power()+' · 총 10회 타격 · 홈런당 5P (테스트 보상)</p><button id="hrStart">경기 시작</button>':phase==='end'?'<p>'+hits+'홈런 · 최장 '+score+'m · 보상 '+hits*5+'P</p><button id="hrRetry">다시 시작</button>':'<button id="hrSwing">스윙! <small>SPACE / 터치</small></button>')+'</div>';
 const canvas=document.getElementById('derbyCanvas');
 // 고해상도 디스플레이에서는 캔버스 내부 픽셀을 늘려 흐릿한 렌더링을 방지한다.
 const pixelRatio=Math.min(window.devicePixelRatio||1,3);
 canvas.width=Math.round(720*pixelRatio);
 canvas.height=Math.round(420*pixelRatio);
 const ctx=canvas.getContext('2d');
 ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
 ctx.imageSmoothingEnabled=true;
 if(phase==='select'){document.getElementById('hrPlayer').onchange=e=>{c=state.cards.find(x=>x.id===e.target.value)||null;stop();render()};document.getElementById('hrStart').onclick=()=>{phase='play';result='준비!';document.addEventListener('keydown',key);render();timer=setTimeout(pitch,800)};drawScene(ctx,0);}
 else if(phase==='end'){document.getElementById('hrRetry').onclick=derby;drawScene(ctx,0);}
 else{document.getElementById('hrSwing').onclick=swing;loop(ctx);}
 }

 function drawScene(g,t){
 drawDerbyArt(g,{t,phase,ball,flight,startTime,power:power(),accuracy:accuracy(),name:c?.name||'TEST BATTER',swingAt});
 }
 function loop(ctx){
 if(!document.getElementById('derbyCanvas')||document.getElementById('derbyCanvas').getContext('2d')!==ctx){return;}
 const now=performance.now();if(ball&&!ball.swung){const p=Math.min(1,(now-startTime)/ball.duration);ball.x=360+40*p;ball.y=210+140*p;ball.r=4+12*p;if(p>=1){ball.swung=true;resolve('MISS',0);}}
 if(flight){const p=Math.min(1,(now-flight.start)/900);flight.x=400+(flight.targetX-400)*p;flight.y=350-flight.height*Math.sin(p*Math.PI*.75);if(p>=1)flight=null;}
 drawScene(ctx,now);frame=requestAnimationFrame(()=>loop(ctx));
 }
 function pitch(){if(phase!=='play'||!document.getElementById('derbyCanvas'))return;round++;flight=null;swingAt=-9999;ball={x:360,y:210,r:4,duration:1600+Math.random()*400,swung:false};startTime=performance.now();result='공을 보고 스윙!';const msg=v.querySelector('.hr-message');if(msg)msg.textContent=result;const board=v.querySelector('.hr-score');if(board)board.innerHTML='<span>홈런 <b>'+hits+'</b></span><span>타격 '+round+' / 10</span><span>최장 비거리 <b>'+score+'m</b></span>';}
 function swing(){if(phase!=='play'||!ball||ball.swung)return;const p=(performance.now()-startTime)/ball.duration;ball.swung=true;swingAt=performance.now();const delta=Math.abs(p-.82),pw=Math.max(0,Math.min(100,power()));let label='MISS',distance=0;
 // 비거리는 파워와 타이밍으로 결정한다. 파워가 낮은 카드의 비현실적인 초장거리 타구를 방지한다.
 let qualityBonus=0;
 if(delta<=.045){label='PERFECT';qualityBonus=22;}
 else if(delta<=.10){label='GOOD';qualityBonus=11;}
 else if(delta<=.17){label='CONTACT';qualityBonus=0;}
 if(label!=='MISS'){
   const acc=Math.max(0,Math.min(100,accuracy()));
   const variation=Math.floor(Math.random()*11)-5;
   distance=Math.max(45,Math.min(160,Math.round(pw*.8+acc*.6+qualityBonus+variation)));
 }
 if(distance>0){const hr=distance>=120;flight={start:performance.now(),targetX:hr?200+Math.random()*320:300+Math.random()*200,height:hr?Math.min(205,105+(distance-115)*2):Math.min(125,25+distance*.72),x:400,y:350};score=Math.max(score,distance);if(hr){hits++;resolve(label+' · HOME RUN! · '+distance+'m',1);}else{resolve(label+' · 타구 · '+distance+'m',0);}}
 else resolve(label,0);
 }
 function resolve(label,hr){result=label;const msg=v.querySelector('.hr-message');if(msg)msg.textContent=result;const board=v.querySelector('.hr-score');if(board)board.innerHTML='<span>홈런 <b>'+hits+'</b></span><span>타격 '+round+' / 10</span><span>최장 비거리 <b>'+score+'m</b></span>';timer=setTimeout(()=>{if(phase!=='play')return;if(round>=10){phase='end';if(!finished){finished=true;state.wallet+=hits*5;save();}stop();render();}else pitch();},1100);}
 stop();render();
}
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>({roster,train,shop,derby}[b.dataset.tab])());save();if(new URLSearchParams(location.search).get('tab')==='shop'){document.querySelector('[data-tab="shop"]')?.classList.add('active');setTimeout(()=>shop(),0);}else roster();
