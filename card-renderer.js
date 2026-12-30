// Team logo catalog: only files confirmed in /images are listed here.
const TEAM_LOGOS={
  Doosan:[[2002,"Logo_Doosan_2002_DA.png"],[2010,"Logo_Doosan_2010_DA.png"],[2025,"Logo_Doosan_2025_DA.png"]],
  OB:[[1982,"Logo_OB_1982_DA.png"]],
  Haitai:[[1982,"Logo_Haitai_1982_Home_DA.png"],[1996,"Logo_Haitai_1996_DA.png"]],
  Hanwha:[[1986,"Logo_Hanwha_1986_DA.png"],[1999,"Logo_Hanwha_1999_DA.png"],[2015,"Logo_Hanwha_2015_DA.png"],[2025,"Logo_Hanwha_2025_DA.png"]],
  Hyundai:[[1996,"Logo_Hyundai_1996_DA.png"]],
  KIA:[[2001,"Logo_Kia_2001_DA.png"],[2021,"Logo_KIA_2021_DA.png"]],
  Kiwoom:[[2009,"Logo_Kiwoom_2009_DA.png"],[2019,"Logo_Kiwoom_2019_DA.png"]],
  Kt:[[2014,"Logo_Kt_2014_DA.png"],[2020,"Logo_Kt_2020_DA.png"]],
  LG:[[1990,"Logo_LG_1990_DA.png"],[2008,"Logo_LG_2008_DA.png"],[2022,"Logo_LG_2022_DA.png"]],
  Lotte:[[1982,"Logo_Lotte_1982_DA.png"],[1996,"Logo_Lotte_1996_DA.png"],[2009,"Logo_Lotte_2009_DA.png"],[2023,"Logo_Lotte_2023_DA.png"]],
  NC:[[2011,"Logo_NC_2011_Home_DA.png"],[2012,"Logo_NC_2012_DA.png"],[2016,"Logo_NC_2016_DA.png"]],
  SBW:[[1990,"Logo_SBW_1990_DA.png"]],
  SSG:[[2006,"Logo_SSG_2006_DA.png"],[2024,"Logo_SSG_2024_DA.png"]],
  Sammi:[[1982,"Logo_Sammi_1982_DA.png"]],
  Samsung:[[1982,"Logo_Samsung_1982_DA.png"],[1984,"Logo_Samsung_1984_DA.png"],[2024,"Logo_Samsung_2024_DA.png"]]
};
function teamLogoFile(team,season){
  const aliases={
    "두산":"Doosan","OB":"OB",
    "삼성":"Samsung",
    "한화":"Hanwha","빙그레":"Hanwha",
    "해태":"Haitai","KIA":"KIA","기아":"KIA",
    "현대":"Hyundai","태평양":"Hyundai",
    "우리":"Kiwoom","히어로즈":"Kiwoom","넥센":"Kiwoom","키움":"Kiwoom",
    "KT":"Kt","kt":"Kt",
    "LG":"LG","엘지":"LG",
    "롯데":"Lotte",
    "NC":"NC",
    "쌍방울":"SBW",
    "SSG":"SSG","SK":"SSG",
    "삼미":"Sammi"
  };
  const key=aliases[String(team||"").trim()]||null;
  const entries=key?TEAM_LOGOS[key]:null;
  if(!entries)return "";
  let year=Number(season)||0;
  if(year>0&&year<100)year=year<=26?2000+year:1900+year;
  const eligible=entries.filter(x=>x[0]<=year);
  return (eligible.length?eligible[eligible.length-1]:entries[0])[1];
}
function renderPlayerCard(c,o={}){const s=values(c),g=String(c.grade||'3성'),t=String(c.type||''),n=String(c.name||''),y=String(c.year||'').slice(-2),team=String(c.team||''),star=String(c.star??c.stars??g.match(/[345]/)?.[0]??'3'),kind=t==='시즌'?'season':t==='시그니처'?'signature':t==='골든글러브'?'gold':t==='임팩트'?'impact':/시그니처/.test(g)?'signature':/골든글러브/.test(g)?'gold':/임팩트/.test(g)?'impact':'season',avg=s.reduce((a,b)=>a+b,0)/4,level=c.enhancement??c.level??0;const image=(path,cls)=>{const src='./images/'+encodeURIComponent(path);if(cls.includes('pc-player'))return '<img class="'+cls+'" src="'+src+'" alt="" loading="eager" decoding="async" onload="this.dataset.loaded=\'true\'" onerror="if(this.classList.contains(\'pc-front\')&&!this.dataset.fallback){this.dataset.fallback=\'1\';this.src=\'./images/0.png\';}else{if(this.classList.contains(\'pc-front\'))this.closest(\'.pcard\').classList.add(\'pc-image-error\');this.hidden=true;}">';return '<img class="'+cls+'" src="'+src+'" alt="" onerror="this.hidden=true">';};return '<div class="pcard '+kind+' s'+star+(o.spin?' spin':'')+'" aria-label="'+esc(n)+' OVR '+(kind==='season'?Math.round(avg):avg.toFixed(1))+'"><div class="pc-inner"><div class="pc-base"></div><div class="pc-art"></div><div class="pc-word">SEASON</div><div class="pc-year">'+esc(y)+'</div><div class="pc-fade"></div><div class="pc-stars">'+('★'.repeat(+star))+'</div><div class="pc-type">'+esc(kind==='season'?(c.position||''):kind.toUpperCase()+' · '+(c.position||''))+'</div><div class="pc-ovr">'+(kind==='season'?Math.round(avg):avg.toFixed(1))+'</div>'+(teamLogoFile(team,c.year)?image(teamLogoFile(team,c.year),'pc-logo'):'')+(kind==='signature'?image(n+'_'+y+'_배경.png','pc-player pc-back'):'')+image(n+'_'+y+'_전경.png','pc-player pc-front')+'<div class="pc-name"><strong>'+esc(kind==='season'?n+"'"+y:n)+'</strong></div>'+(level?'<div class="pc-level pc-level-'+Math.min(10,Math.max(1,Number(level)||1))+'">+'+level+'</div>':'')+'</div></div>'}