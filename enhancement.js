/* Enhancement system: material rates and rules confirmed in planning. */
const enhancementRates = {
  season3: {
    0:{'3성':20,'4성':30,'5성':45}, 1:{'3성':19,'4성':28.5,'5성':42.75},
    2:{'3성':14,'4성':21,'5성':31.5}, 3:{'3성':10.8,'4성':16.2,'5성':24.3},
    4:{'3성':7.5,'4성':11.25,'5성':16.88}, 5:{'3성':4.4,'4성':6.6,'5성':9.9},
    6:{'3성':2.4,'4성':3.6,'5성':5.4}, 7:{'3성':1.3,'4성':1.95,'5성':2.93},
    8:{'3성':0.8,'4성':1.2,'5성':1.8}, 9:{'3성':0.4,'4성':0.6,'5성':0.9}
  },
  season4: {
    0:{'3성':10,'4성':20,'5성':30}, 1:{'3성':9.5,'4성':19,'5성':28.5},
    2:{'3성':7,'4성':14,'5성':21}, 3:{'3성':5.4,'4성':10.8,'5성':16.2},
    4:{'3성':3.75,'4성':7.5,'5성':11.25}, 5:{'3성':2.2,'4성':4.4,'5성':6.6},
    6:{'3성':1.2,'4성':2.4,'5성':3.6}, 7:{'3성':0.65,'4성':1.3,'5성':1.95},
    8:{'3성':0.4,'4성':0.8,'5성':1.2}, 9:{'3성':0.2,'4성':0.4,'5성':0.6}
  },
  season5: {
    0:{'3성':5,'4성':10,'5성':20}, 1:{'3성':4.75,'4성':9.5,'5성':19},
    2:{'3성':3.5,'4성':7,'5성':14}, 3:{'3성':2.7,'4성':5.4,'5성':10.8},
    4:{'3성':1.88,'4성':3.75,'5성':7.5}, 5:{'3성':1.1,'4성':2.2,'5성':4.4},
    6:{'3성':0.6,'4성':1.2,'5성':2.4}, 7:{'3성':0.33,'4성':0.65,'5성':1.3},
    8:{'3성':0.2,'4성':0.4,'5성':0.8}, 9:{'3성':0.1,'4성':0.2,'5성':0.4}
  }
};
const enhancementDowngradeImmune = {season:10,live:10,national:10,impact:7,signature:5,gold:3};
function enhancementLevel(c){return Number.isInteger(c.enhancement)?c.enhancement:(Number.isInteger(c.level)?c.level:0)}
function failureBonus(c){return Math.min(10,Math.max(0,Number(c.enhancementBonus)||0))}
function cardStar(c){
  const n=Number(c.star??c.stars??String(c.grade||'').match(/[345]/)?.[0]);
  return Number.isFinite(n)&&n>=3&&n<=5?n:null;
}
function enhancementGroup(c){
  const type=String(c.type||'').toLowerCase(), grade=String(c.grade||'');
  if(type.includes('임팩트')||grade.includes('임팩트'))return 'season4';
  if(type.includes('시그니처')||grade.includes('시그니처')||type.includes('국가대표')||grade.includes('국가대표'))return 'season5';
  if(type.includes('골든글러브')||grade.includes('골든글러브')){
    return cardStar(c)===4?'season4':'season5';
  }
  if(type.includes('라이브')||grade.includes('라이브'))return cardStar(c)===5?'season5':'season3';
  if(type.includes('시즌')||['3성','4성','5성'].includes(grade)){
    return cardStar(c)===3?'season3':cardStar(c)===4?'season4':'season5';
  }
  return null;
}
function materialGrade(c){
  const g=String(c.grade||'');
  if(g.includes('3성'))return '3성';
  if(g.includes('4성'))return '4성';
  if(g.includes('5성'))return '5성';
  const n=cardStar(c);
  return n? n+'성':null;
}
function enhancementBase(target,material){
  const group=enhancementGroup(target),level=enhancementLevel(target),grade=materialGrade(material);
  if(!group||level<0||level>=10||!grade)return null;
  return enhancementRates[group][level]?.[grade]??null;
}
function enhancementChance(target,materials){
  const base=materials.reduce((sum,m)=>sum+(enhancementBase(target,m)??0),0);
  return Math.min(100,base+failureBonus(target));
}
function enhancementKind(c){
  const type=String(c.type||'').toLowerCase(),grade=String(c.grade||'');
  if(type.includes('임팩트')||grade.includes('임팩트'))return 'impact';
  if(type.includes('시그니처')||grade.includes('시그니처'))return 'signature';
  if(type.includes('골든글러브')||grade.includes('골든글러브'))return 'gold';
  if(type.includes('국가대표')||grade.includes('국가대표'))return 'national';
  if(type.includes('라이브')||grade.includes('라이브'))return 'live';
  return 'season';
}
function canDowngrade(c){
  const level=enhancementLevel(c),kind=enhancementKind(c),immune=enhancementDowngradeImmune[kind]??10;
  return level>=5&&level>immune;
}
function downgradeRateFor(c){
  // The only numeric downgrade rate established so far is approximately 50% at +9 -> +10.
  return enhancementLevel(c)===9?50:null;
}
function attemptEnhancement(target,materials,options={},random=Math.random){
  if(!Array.isArray(materials)||materials.length<1||materials.length>5)return null;
  if(materials.includes(target)||materials.some(m=>enhancementBase(target,m)===null))return null;
  const old=enhancementLevel(target),chance=enhancementChance(target,materials);
  const risk=canDowngrade(target),protectedCard=!!options.protection;
  const downgradeRate=downgradeRateFor(target);
  if(risk&&!protectedCard&&downgradeRate===null)return null;
  const success=random()*100<chance;
  let outcome='failure';
  if(success){
    target.enhancement=Math.min(10,old+(options.critical?2:1));
    target.level=target.enhancement;
    target.enhancementBonus=0;
    outcome=options.critical?'critical':'success';
  }else{
    target.enhancementBonus=Math.min(10,failureBonus(target)+Math.min(chance,50)*0.05);
    if(risk&&!protectedCard&&random()*100<downgradeRate){
      target.enhancement=old-1;target.level=target.enhancement;outcome='downgrade';
    }
  }
  const result={outcome,chance,from:old,level:enhancementLevel(target),bonus:failureBonus(target),materials:materials.length};
  target.enhancementHistory=[result,...(target.enhancementHistory||[])].slice(0,10);
  return result;
}
function enhanceView(message='',spin=false){
  const target=state.cards.find(c=>c.id===state.selected);
  const choices=target?state.cards.filter(c=>c!==target&&enhancementBase(target,c)!==null):[];
  const protections=Number(state.testProtection)||0;
  const selectedIds=new Set(state.enhancementMaterials||[]);
  const history=target?.enhancementHistory||[];
  v.innerHTML='<style>@keyframes cardSpin{from{transform:rotateY(0deg)}to{transform:rotateY(360deg)}}.enh-card{perspective:900px;text-align:center}.enh-card-face{display:inline-flex;min-width:150px;min-height:190px;flex-direction:column;justify-content:center;gap:12px;padding:18px;border:2px solid #b8a478;border-radius:16px;background:linear-gradient(145deg,#182943,#344963);color:white}.enh-material-list{display:grid;gap:7px}.enh-material{display:flex;align-items:center;gap:8px;padding:9px;border:1px solid #38506a;border-radius:8px}.enh-material input{width:auto!important}.enh-material span{flex:1}.enh-small{opacity:.75;font-size:.88em}.enh-card-stage{scroll-margin-top:12px;text-align:center;padding:12px 0 18px;animation:enhStageIn .45s ease-out}.enh-card-stage .pcard{margin:0 auto}.enh-card-stage .pcard.spin{animation:enhCardReveal .9s cubic-bezier(.2,.8,.2,1) both}.enh-flash{font-weight:900;letter-spacing:.18em;color:#f5d47c;text-shadow:0 0 12px #e9b94c;margin-top:8px;animation:enhFlash .9s ease-out both}@keyframes enhStageIn{from{transform:translateY(24px);opacity:.2}to{transform:translateY(0);opacity:1}}@keyframes enhCardReveal{0%{transform:perspective(900px) rotateY(0) scale(.88);filter:brightness(1)}45%{transform:perspective(900px) rotateY(180deg) scale(1.08);filter:brightness(1.5)}100%{transform:perspective(900px) rotateY(360deg) scale(1);filter:brightness(1)}}@keyframes enhFlash{0%,100%{opacity:0;transform:scale(.8)}35%,70%{opacity:1;transform:scale(1)}}.player-stat-grid{display:grid;gap:8px}.player-stat-row{display:grid;grid-template-columns:1fr auto;gap:3px 12px;padding:10px;border-bottom:1px solid #ffffff22}.player-stat-row small{grid-column:1/-1;opacity:.72}.detail-actions{display:flex;gap:8px}.detail-actions button{flex:1}</style><div class="panel"><h2>카드 강화</h2><p>재료 1~5장 · 등급 혼합 가능 · 확률 합산</p><label>강화 대상 <select id="enh-target">'+state.cards.map(c=>'<option value="'+esc(c.id)+'" '+(c===target?'selected':'')+'>'+esc(c.year)+' '+esc(c.name)+' · '+esc(c.grade)+' +'+enhancementLevel(c)+'</option>').join('')+'</select></label>'+(target?'<div id="enh-result" class="enh-card-stage"><div class="card-preview">'+renderPlayerCard(target,{spin})+'</div>'+(spin?'<div class="enh-flash">강화 결과</div>':'')+'</div><p>현재 강화 +'+enhancementLevel(target)+' / 10</p><p>누적 실패 보너스 +'+failureBonus(target).toFixed(3)+'%p / 최대 10%p</p><h3>재료 카드 선택 (최대 5장)</h3><div class="enh-material-list">'+choices.map(c=>'<label class="enh-material"><input type="checkbox" data-material="'+esc(c.id)+'" '+(selectedIds.has(c.id)?'checked':'')+'><span>'+esc(c.year)+' '+esc(c.name)+' · '+esc(materialGrade(c))+'</span><b>+'+enhancementBase(target,c)+'%p</b></label>').join('')+'</div><p id="enh-chance" aria-live="polite">재료를 선택하세요.</p><p>하락 여부: '+(canDowngrade(target)?'하락 가능 (현재 단계의 하락 확률 확인 필요)':'하락 면역')+'</p><p>시험용 하락 방지권: '+protections+'장</p><button id="grant-protection">시험용 방지권 지급 (+1)</button><label><input type="checkbox" id="enh-protect" '+(protections?'':'disabled')+'> 하락 방지권 사용</label><p class="enh-small">크리티컬은 성공 시 +2강. 발동 확률은 아직 미설정.</p><button id="enh-attempt" disabled>강화하기</button>':'<p>먼저 선수단에서 카드를 등록하세요.</p>')+'<p aria-live="polite">'+esc(message)+'</p><h3>최근 강화 기록</h3>'+history.map(h=>'<p>'+esc(h.outcome)+' · +'+h.from+' → +'+h.level+' · '+h.chance.toFixed(3)+'% ('+h.materials+'장)</p>').join('')+'</div>';
  document.getElementById('enh-target').onchange=e=>{state.selected=e.target.value;state.enhancementMaterials=[];save();enhanceView()};
  if(!target)return;
  document.getElementById('grant-protection').onclick=()=>{state.testProtection=protections+1;save();enhanceView('시험용 방지권 1장 지급')};
  const checks=[...document.querySelectorAll('[data-material]')],button=document.getElementById('enh-attempt'),label=document.getElementById('enh-chance'),protect=document.getElementById('enh-protect');
  function selectedMaterials(){return checks.filter(x=>x.checked).map(x=>choices.find(c=>c.id===x.dataset.material)).filter(Boolean)}
  function refresh(){
    const materials=selectedMaterials();
    state.enhancementMaterials=materials.map(c=>c.id);
    const tooMany=materials.length>5;
    const base=materials.reduce((sum,m)=>sum+enhancementBase(target,m),0);
    const chance=enhancementChance(target,materials);
    label.textContent=materials.length+'장 선택 · 재료 확률 합계 '+base.toFixed(3)+'%p + 실패 보너스 '+failureBonus(target).toFixed(3)+'%p = 최종 '+chance.toFixed(3)+'%'+(chance>=100?' (확정 성공)':'');
    const riskBlocked=canDowngrade(target)&&!protect.checked&&downgradeRateFor(target)===null;
    button.disabled=materials.length<1||tooMany||riskBlocked;
    checks.forEach(x=>{x.disabled=!x.checked&&materials.length>=5});
  }
  checks.forEach(x=>x.onchange=refresh);protect.onchange=refresh;refresh();
  button.onclick=()=>{
    const materials=selectedMaterials();
    if(materials.length<1||materials.length>5)return;
    const result=attemptEnhancement(target,materials,{protection:protect.checked});
    if(!result)return;
    if(protect.checked)state.testProtection=protections-1;
    const consumed=new Set(materials.map(c=>c.id));
    state.cards=state.cards.filter(c=>!consumed.has(c.id));
    state.enhancementMaterials=[];
    save();
    enhanceView(({success:'강화 성공!',critical:'크리티컬 성공!',failure:'강화 실패 · 단계 유지',downgrade:'강화 하락'}[result.outcome])+' +'+result.from+' → +'+result.level+' (성공률 '+result.chance.toFixed(3)+'%)',true);
  };
  if(spin){requestAnimationFrame(()=>{window.scrollTo({top:0,behavior:'smooth'});document.getElementById('enh-result')?.scrollIntoView({behavior:'smooth',block:'start'});});}
}
document.getElementById('enhancement-tab').onclick=()=>{
  document.querySelectorAll('.training-tabs button').forEach(b=>b.classList.toggle('active',b.id==='enhancement-tab'));
  enhanceView();
};
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>document.getElementById('enhancement-tab').classList.remove('active')));
