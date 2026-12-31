/* Program engine, ported from the V1 app (Sébastien's rules, Dec 5–11, 2026). Kept close to the original on purpose so the
   rules stay exactly as agreed. Works on the athlete file (V1 shape) with plan = {picked}. Catalog passed in with setCatalog(). */
/* eslint-disable */
let EX=[]; export function setCatalog(c){EX=c;} export const getCatalog=()=>EX;

const TESTS=[
 {sec:"Mobility",note:"1 try",tests:[
  {id:"dorsi",name:"Ankle dorsiflexion",unit:"cm from wall",sides:true,img:"dorsi",steps:["Knee to the wall in a lunge.","Measure the distance between the wall and the toes without lifting the heel."]},
  {id:"ankflex",name:"Ankle flexion",type:"score",img:"ankflex",steps:["Sit back on your ankles."],scale:["Painful","Hard","Medium","Easy"]},
  {id:"hipint",name:"Internal hip rotation",type:"score",sides:true,img:"hipint",steps:["Lying on your back, 90° at hip and knee. Don't move the knee.","Can you reach a 45° angle?"],scale:["Painful","0° to 25°","25° to 45°","Over 45°"]},
  {id:"hipext",name:"External hip rotation",type:"score",sides:true,img:"hipext",steps:["Lying on your back, 90° at hip and knee. Don't move the knee.","Can you reach a 45° angle?"],scale:["Painful","0° to 25°","25° to 45°","Over 45°"]},
  {id:"hams",name:"Hamstrings",type:"score",sides:true,img:"hams",steps:["From the floor, lift the leg keeping it straight the whole time.","How high can it go?"],scale:["Painful","45° or less","45° to 80°","More than 80°"]},
  {id:"lowback",name:"Lower back",type:"score",img:"lowback",steps:["Lying face down, push up onto your elbows without lifting the hips.","If you can, push up onto your hands without lifting the hips."],scale:["Painful","Elbows: difficult","Hands: difficult","Hands: easy"]},
  {id:"adduct",name:"Adductors",type:"score",img:"adduct",steps:["Bottom against the wall, legs straight, open as wide as you can. Hold 30 sec.","Can you get past 110° between the legs?"],scale:["Painful","45° to 90°","90° to 110°","Over 110°"]},
  {id:"rot",name:"Upper body rotation",type:"score",sides:true,img:"rot",steps:["Seated, feet and knees together, stick held across the front of the shoulders.","Turn as far as you can and hold 20 sec."],scale:["Painful","25° to 45°","45° to 70°","70° to 90°"]},
  {id:"shoulders",name:"Shoulders",type:"score",sides:true,img:"shoulders",steps:["One hand over the shoulder, the other behind the back.","Can you touch your fingers? Right = right shoulder up."],scale:["Painful","Can't touch","Fingers touch","Fingers grab"]},
  {id:"cuff",name:"Rotator cuffs",type:"score",sides:true,img:"cuff",steps:["Lying on your side, rotate the forearm toward the floor without lifting the shoulder.","Can your fingers touch the floor?"],scale:["Painful","0° to 45°","45° and under","Touch the floor"]},
  {id:"lats",name:"Lat muscles",type:"score",img:"lats",steps:["Back and head against the wall, raise your hands, hold 15 sec.","Can your thumbs touch the wall, arms straight, lower back on the wall?"],scale:["Painful","Can't touch, compensating","Touch with compensations","Touch, no compensations"]},
  {id:"post",name:"Posterior chain",type:"score",img:"post",steps:["Feet together, legs straight, bend forward and hold 15 sec.","How far down can you go?"],scale:["Painful / knees","Half shin","Ankles / feet","Floor"]},
  {id:"squat_heel",name:"Squat: heels",type:"score",img:"squat",steps:["Stick overhead, feet shoulder-width, go down slowly into a deep squat.","Can you go down without lifting the heels?"],scale:["Painful","Fall back after half squat","Fall back near full squat","Don't fall back"]},
  {id:"squat_stick",name:"Squat: stick alignment",type:"score",img:"squat",steps:["Same deep squat.","Can you keep the stick in line with your back?"],scale:["Painful","Shoulders forward quickly","Shoulders forward near the bottom","Perfect all the way"]}]},
 {sec:"Balance",note:"3 tries, in socks. Keep the best.",tests:[
  {id:"balopen",name:"1 leg, eyes open",unit:"sec (max 120)",max:120,sides:true,img:"balopen",steps:["Stand on one leg as long as you can, hands around your pockets.","Stop at 2 minutes. Keep the best of 3 tries."]},
  {id:"balclosed",name:"1 leg, eyes closed",unit:"sec (max 120)",max:120,sides:true,img:"balclosed",steps:["Same, eyes closed.","Stop at 2 minutes. Keep the best of 3 tries."]}]},
 {sec:"Power",note:"Warm up first: run 5 min, skipping rope 2 min, a few jumps.",tests:[
  {id:"jump1",name:"Standing long jump",unit:"cm",img:"jump1",steps:["Hold the half squat for 2 sec.","Jump as far as you can, arms allowed. Measure start line to heels. Best of 3."]},
  {id:"jump3",name:"Triple jump",unit:"cm",img:"jump3",steps:["Both feet on the line: right, left, land on both feet.","Measure start line to heels. Best of 3."]},
  {id:"legext",name:"Leg extension",unit:"kg × 10 reps",gym:1,img:"legext",steps:["Warm-up: 20 reps, rest 30 sec, a load for 15, rest 1 min.","Note the weight you can lift 10 times with good technique."]},
  {id:"legcurl",name:"Leg curl",unit:"kg × 10 reps",gym:1,img:"legcurl",steps:["Seated or lying machine.","Note the weight you can lift 10 times with good technique."]},
  {id:"legpress",name:"Horizontal leg press",unit:"kg × 10 reps",gym:1,img:"legpress",steps:["Down to a half squat (90°).","Note the weight you can press 10 times."]},
  {id:"chair",name:"Wall sit (chair)",unit:"sec (max 240)",max:240,img:"chair",steps:["90° angle, back and head on the wall. Nothing moves.","Stop when you can't hold it, or at 4 minutes."]},
  {id:"plank",name:"Plank",unit:"sec (max 240)",max:240,img:"plank",steps:["Shoulders, trunk, knees and ankles in line.","Stop when you can't hold it, or at 4 minutes."]},
  {id:"rowing",name:"Seated row",unit:"kg × 10 reps",gym:1,img:"rowing",steps:["Note the weight you can pull 10 times with good technique."]},
  {id:"bench",name:"Bench press (or seated press)",unit:"kg × 10 reps",gym:1,img:"bench",steps:["Barbell bench or seated chest press machine.","Note the weight you can push 10 times."]}]},
 {sec:"Speed",note:"On court. 3 tries, keep the best.",tests:[
  {id:"shuttle",name:"Shuttle",unit:"sec",lowBest:1,court:1,img:"shuttle",steps:["Start when you decide, from the alley.","5 sprints alley to service line, facing the net. The 5th is a straight sprint."]},
  {id:"star",name:"Star",unit:"sec",lowBest:1,court:1,img:"star",steps:["Start in the middle of the court.","Corner 1 and back, 2 and back, 3 and back running backwards, 4 and back, 5 and sprint to the middle."]}]},
 {sec:"Cardio",note:"Pick the one you can do. Both is best.",tests:[
  {id:"interval",name:"Court interval",unit:"reps held",court:1,img:"interval",steps:["Baseline to baseline: 4 lengths in 20 sec, then 20 sec rest.","Count the reps you complete at this pace."]},
  {id:"tread_speed",name:"Treadmill: last stage",unit:"km/h",gym:1,img:"treadmill",steps:["2% incline. Start at 8 km/h, add 1 km/h every minute, 30 sec rest between stages.","Enter the last speed you completed."]}]}
];
const ALLT=TESTS.flatMap(s=>s.tests.map(t=>Object.assign({sec:s.sec},t)));
/* What each weak test points the program toward: [quality, body area, movement]. */
const TARGET={dorsi:["Mobility","Ankle","Lunge"],ankflex:["Mobility","Ankle","Stretch"],hipint:["Mobility","Hip","Rotation"],hipext:["Mobility","Hip","Rotation"],
 hams:["Mobility","Hamstring","Stretch"],lowback:["Mobility","Lower back","Stretch"],adduct:["Mobility","Groin or adductors","Stretch"],rot:["Mobility","Upper back","Rotation"],
 shoulders:["Mobility","Shoulder","Stretch"],cuff:["Prehab","Shoulder","Rotation"],lats:["Mobility","Upper back","Stretch"],post:["Mobility","Hamstring","Hinge"],
 squat_heel:["Mobility","Ankle","Squat"],squat_stick:["Mobility","Upper back","Squat"],balopen:["Balance","Ankle","Hold / isometric"],balclosed:["Balance","Ankle","Hold / isometric"],
 jump1:["Power","Full body","Jump"],jump3:["Power","Full body","Jump"],legext:["Strength","Quad","Squat"],legcurl:["Strength","Hamstring","Hinge"],legpress:["Strength","Quad","Squat"],
 chair:["Strength","Quad","Hold / isometric"],plank:["Strength","Abs or obliques","Anti-rotation"],rowing:["Strength","Upper back","Pull"],bench:["Strength","Shoulder","Pull"],
 shuttle:["Speed","Full body","Lateral move"],star:["Speed","Full body","Run / sprint"],interval:["Speed","Full body","Run / sprint"],tread_speed:["Speed","Full body","Run / sprint"]};
/* DRAFT cut-offs, adults. [work-on-it below, strength at or above]. Men / women.
   Sébastien to set the real numbers. Juniors and 50+ are scaled (see factor()). */
const NORMS={dorsi:{M:[8,12],F:[8,12]},balopen:{M:[30,90],F:[30,90]},balclosed:{M:[10,30],F:[10,30]},
 jump1:{M:[200,240],F:[160,195]},jump3:{M:[600,700],F:[480,570]},legext:{M:[40,60],F:[25,40]},legcurl:{M:[30,45],F:[20,32]},
 legpress:{M:[100,160],F:[70,110]},chair:{M:[60,120],F:[60,120]},plank:{M:[60,120],F:[60,120]},rowing:{M:[45,65],F:[30,45]},bench:{M:[45,70],F:[25,40]},
 shuttle:{M:[9.0,8.0],F:[10.0,9.0]},star:{M:[17,15],F:[19,17]},interval:{M:[10,20],F:[10,20]},tread_speed:{M:[13,16],F:[11,14]}};
const SCALED=new Set(["jump1","jump3","legext","legcurl","legpress","rowing","bench","shuttle","star","interval","tread_speed"]);
const ymd=x=>x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0");
const today=()=>ymd(new Date());
const addDays=(d,n)=>{const x=new Date(d+"T12:00:00");x.setDate(x.getDate()+n);return ymd(x);};
const daysBetween=(a,b)=>Math.round((new Date(b+"T12:00:00")-new Date(a+"T12:00:00"))/864e5);
const DOW=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"], WEEK=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const dow=d=>DOW[new Date(d+"T12:00:00").getDay()];
const hoursAgo=iso=>iso?Math.max(0,(Date.now()-new Date(iso).getTime())/36e5):null;
const sexOf=a=>(a.growth&&a.growth.sexForGrowth)||(a.profile.gender==="Female"?"F":"M");
const ageOf=a=>+a.profile.age||25;
const bioAge=a=>a.growth&&a.growth.biologicalAge?+a.growth.biologicalAge:ageOf(a);
function factor(a){const g=bioAge(a);
  if(g<18)return Math.max(.55,Math.min(1,.55+(g-10)*.056));
  const age=ageOf(a); if(age>=60)return .7; if(age>=50)return .8; if(age>=40)return .9; return 1;}
const isPHV=a=>a.growth&&/Circa|around|during/i.test(a.growth.stage||"");
function surfaceMain(a){const s=normSurfaces((a.onboarding||{}).surfaces);let best=null,v=0;for(const k in s)if(+s[k]>v){v=+s[k];best=k;}return best;}
function nextTourney(a,from){from=from||today();const l=((a.onboarding||{}).tournaments||[]).filter(t=>t.date&&t.date>=from).sort((x,y)=>x.date.localeCompare(y.date));return l[0]||null;}
function injuredParts(a){
  const ob=a.onboarding||{}, inj=ob.injuryNow||{};
  if(!inj.status||/gone|no|none|nothing/i.test(inj.status))return [];
  const parts=((a.injury||{}).parts||[]).map(x=>x.part);
  (inj.parts||[]).forEach(p=>parts.push(p)); if(inj.part)parts.push(inj.part);
  return parts;
}
/* ---------- ratings ---------- */
function bestVal(r){if(!r)return null;const v=[r.x,r.R,r.L].map(Number).filter(n=>!isNaN(n)&&n!=="");return v.length?v:null;}
function rateOne(t,v,a){
  if(v===""||v==null||isNaN(+v))return null; v=+v;
  if(t.type==="score")return v===0?"pain":v===1?"weak":v===2?"ok":"strong";
  const n=NORMS[t.id]; if(!n)return null;
  let [lo,hi]=n[sexOf(a)==="F"?"F":"M"]; let f=SCALED.has(t.id)?factor(a):1; if(t.lowBest||t.id==="tread_speed")f=Math.sqrt(f);
  if(t.lowBest){lo=lo/f;hi=hi/f;return v>lo?"weak":v<=hi?"strong":"ok";}
  lo=lo*f;hi=hi*f; return v<lo?"weak":v>=hi?"strong":"ok";
}
const RANK={pain:0,weak:1,ok:2,strong:3};
const RLABEL={pain:"Painful",weak:"Work on it",ok:"OK",strong:"Strength"};
function rateTest(t,a){
  const r=(a.baseline.results||{})[t.id]; if(!r)return null;
  const sides=t.sides?["R","L"]:["x"]; const per={};
  sides.forEach(s=>{const q=rateOne(t,r[s],a); if(q)per[s]=q;});
  const ks=Object.keys(per); if(!ks.length)return null;
  const worst=ks.reduce((w,k)=>RANK[per[k]]<RANK[per[w]]?k:w,ks[0]);
  let asym=null;
  if(t.sides&&r.R!==undefined&&r.L!==undefined&&r.R!==""&&r.L!==""){
    const R=+r.R,L=+r.L;
    if(t.type==="score"){if(Math.abs(R-L)>=1)asym=(R<L?"Right":"Left")+" side weaker";}
    else{const m=Math.max(R,L); if(m>0&&Math.abs(R-L)/m>=.15)asym=(R<L?"Right":"Left")+" side "+Math.round(Math.abs(R-L)/m*100)+"% lower";}
  }
  return {rating:per[worst],per,asym};
}
function summary(a){
  const out=[];
  ALLT.forEach(t=>{const r=rateTest(t,a); if(r)out.push(Object.assign({t},r));});
  return {all:out,
    weak:out.filter(x=>x.rating==="weak"||x.rating==="pain"||x.asym).sort((x,y)=>RANK[x.rating]-RANK[y.rating]),
    strong:out.filter(x=>x.rating==="strong"&&!x.asym)};
}
/* Conditions: surface + indoor/outdoor + altitude → pace and bounce dials (0 slow/low … 3 fast/high). */
const SURF=["Hard · Outdoor","Hard · Indoor","Clay · Outdoor","Clay · Indoor","Grass"];
const SURF_OLD={"Hard":"Hard · Outdoor","Indoor hard":"Hard · Indoor","Carpet":"Hard · Indoor","Clay":"Clay · Outdoor"};
const SURF_DIAL={"Hard · Indoor":[3,0],"Grass":[3,0],"Hard · Outdoor":[2,1],"Clay · Indoor":[1,2],"Clay · Outdoor":[0,3]};
const ALT=["Under 500 m (sea level)","500 to 1,200 m","1,200 m and up (e.g. Reno, Denver)","Not sure"];
const ALT_KEY=v=>v===ALT[1]?1:v===ALT[2]?2:0;
const isClay=s=>/^Clay/.test(s||"");
function normSurfaces(o){const out={};for(const k in (o||{}))out[SURF_OLD[k]||k]=o[k];return out;}
function dials(surfaces,alt){
  let tot=0,p=0,b=0,clay=0;
  for(const k in surfaces){const w=+surfaces[k]||0,d=SURF_DIAL[k]||[2,1];tot+=w;p+=d[0]*w;b+=d[1]*w;if(isClay(k))clay+=w;}
  if(!tot)return {pace:2,bounce:1,clay:0};
  p/=tot;b/=tot;clay/=tot;
  const a=ALT_KEY(alt);
  if(a===1){p=Math.min(3,p+1);b=Math.min(3,b+1);}
  if(a===2){p=Math.max(p,3);b=Math.max(b,3);}
  return {pace:p,bounce:b,clay};
}
/* Conditions for a given day: the next tournament's conditions take over 3 weeks out. */
function conditions(a,date){
  const ob=a.onboarding||{}, t=nextTourney(a,date);
  const home=dials(normSurfaces(ob.surfaces),ob.altitude);
  const gap=t?daysBetween(date,t.date):99;
  if(t&&gap<=21&&t.surface){const tt=dials({[SURF_OLD[t.surface]||t.surface]:1},t.altitude||ob.altitude);
    return Object.assign(tt,{source:"tournament",t,gap,home});}
  return Object.assign(home,{source:"home",t,gap,home});
}
const paceWord=p=>p>=2.5?"fast":p>=1.5?"medium":"slow";
const bounceWord=b=>b>=2.5?"high":b>=1.5?"medium":"low";
const BAND_HEIGHT=b=>b>=2.5?"at shoulder height":b>=1.5?"between hip and shoulder":b>=0.75?"at hip height":"between knee and hip";

/* Growth stage for juniors: before / during / after the growth spurt. */
function phvStage(a){
  const g=a.growth; if(!g||!g.inWindow)return null;
  const s=String(g.stage||"");
  if(/pre|before/i.test(s))return "pre"; if(/post|after/i.test(s))return "post"; if(s)return "circa"; return null;
}
/* Transition before a tournament on a different surface family, or a big altitude change. */
function transition(a,date){
  const ob=a.onboarding||{}, t=nextTourney(a,date); if(!t||!t.surface)return null;
  const gap=daysBetween(date,t.date); if(gap<0)return null;
  const home=normSurfaces(ob.surfaces); let clayW=0,tot=0; for(const k in home){tot+=+home[k];if(isClay(k))clayW+=+home[k];}
  const homeClay=tot?clayW/tot>=.5:false, tClay=isClay(SURF_OLD[t.surface]||t.surface);
  const altJump=Math.abs(ALT_KEY(t.altitude||ob.altitude)-ALT_KEY(ob.altitude))>=2;
  const slow=ob.slide==="No"||ob.clayExp==="Rarely";
  const len=slow?14:7;
  if(gap>len)return null;
  const half=gap>len/2?1:2;
  if(!homeClay&&tClay)return {kind:"toClay",len,gap,half,slide:ob.slide};
  if(homeClay&&!tClay)return {kind:"toHard",len,gap,half};
  if(altJump)return {kind:"altitude",len:7,gap,half};
  return null;
}
/* Load absorption (Sébastien, memo 1): soreness at 24 h and 48 h after each session. */
/* ---------- Body zones (soreness, pain, medical restrictions) ---------- */
const ZONES=["Neck","Shoulders","Upper back","Chest","Arms","Elbows / wrists","Abs / core","Lower back","Glutes / hips","Adductors","Hamstrings","Quads","Knees","Calves","Ankles / feet"];
const SORE_AREAS=ZONES;
const SORE_MAP={"Neck":{area:["Neck"],mus:[],av:["Neck"]},"Shoulders":{area:["Shoulder"],mus:["Shoulders","Rotator cuff"],av:["Shoulder"]},"Upper back":{area:["Upper back"],mus:["Lats/upper back"],av:["Upper back"]},
  "Chest":{area:["Chest"],mus:["Chest"],av:[]},"Arms":{area:["Elbow","Wrist"],mus:["Arms","Forearms/grip"],av:["Elbow","Wrist"]},"Elbows / wrists":{area:["Elbow","Wrist"],mus:["Forearms/grip"],av:["Elbow","Wrist"]},
  "Abs / core":{area:["Abs or obliques"],mus:["Core","Obliques"],av:[]},"Lower back":{area:["Lower back"],mus:["Lower back"],av:["Lower back"]},
  "Glutes / hips":{area:["Hip"],mus:["Glutes"],av:["Hip"]},"Adductors":{area:["Groin or adductors"],mus:["Adductors"],av:["Groin or adductors"]},"Hamstrings":{area:["Hamstring"],mus:["Hamstrings"],av:["Hamstring"]},
  "Quads":{area:["Quad"],mus:["Quads"],av:[]},"Knees":{area:["Knee"],mus:[],av:["Knee"]},"Calves":{area:["Calf"],mus:["Calves"],av:["Calf"]},"Ankles / feet":{area:["Ankle"],mus:[],av:["Ankle"]}};
const JOINT_ZONES=new Set(["Knees","Ankles / feet","Lower back","Neck","Elbows / wrists"]);
const hitsZone=(e,z)=>{const m=SORE_MAP[z];if(!m)return false;return m.area.includes(e.area)||m.mus.includes(e.mus)||m.av.includes(e.av1)||m.av.includes(e.av2);};
const lvlOf=v=>v==null?null:v<15?"None":v<55?"Light":"Heavy";

/* Morning check → soreness for the session 24 h / 48 h before (Sébastien: soreness peaks 24–48 h, should drop by day 3). */
function soreFromChecks(a){
  const ck=a.checkins||{};
  Object.keys(a.sessions||{}).forEach(d=>{const s=a.sessions[d]; if(!s.done)return;
    [[1,"sore24"],[2,"sore48"],[3,"sore72"]].forEach(([n,k])=>{const c=ck[addDays(d,n)]; if(c&&c.sore!=null&&!s[k])s[k]={level:lvlOf(c.sore),v:c.sore,areas:c.soreAreas||[],joint:false,auto:true};});});
}
function lastSessions(a,before,n){return Object.keys(a.sessions||{}).filter(d=>d<before&&a.sessions[d].done).sort().slice(-n||-3);}
function loadState(a,date){
  const rest=new Set(); let joint=false;
  /* Heavy soreness in an area: rest it. Still heavy on day 3: keep resting it until it's light or gone. */
  const ck=a.checkins||{}, recent=[0,1,2,3].map(n=>ck[addDays(date,-n)]).filter(Boolean);
  const latest=recent[0];
  if(latest&&lvlOf(latest.sore)==="Heavy")(latest.soreAreas||[]).forEach(x=>rest.add(x));
  Object.keys(a.sessions||{}).forEach(d=>{const s=a.sessions[d], age=daysBetween(d,date); if(!s.done||age<1||age>3)return;
    [s.sore24,s.sore48,s.sore72].forEach(r=>{if(!r||r.auto)return; if(r.level==="Heavy")(r.areas||[]).forEach(x=>rest.add(x)); if(r.joint)joint=true;});});
  /* Open pain or a medical restriction: no load on that zone. */
  /* Sébastien (memo 41): light pain (under 3/10) that isn't getting worse, no night pain or swelling, less than 2 days → train carefully.
     Anything more → that zone is off and we recommend a doctor or physio. */
  const op=openPains(a), mild=op.filter(p=>mildPain(p,date)).map(p=>p.area);
  const pain=op.filter(p=>!mildPain(p,date)).map(p=>p.area), restr=activeRestrictions(a,date).map(r=>r.area);
  pain.concat(restr).forEach(x=>rest.add(x));
  /* Set-up "Something hurts" (Phil, Dec 31): that zone is off, like pain in the morning check, until the player updates it. */
  /* Injuries "hurts" arrive as open pains (see program.ts engineView); "recovering" → light, controlled work only. */
  const hurt=a.injHurt||[];
  hurt.forEach(x=>{if(!pain.includes(x))rest.add(x);});
  if(pain.some(x=>JOINT_ZONES.has(x)))joint=true;
  const ret=returnPhase(a,date);
  const recov=a.injRecov||[], old=[];
  return {rest,joint,pain,restr,ret,mild,hurt,recov,old,absorbed:[]};
}
function soreDue(){return [];}
const openPains=a=>(a.pains||[]).filter(p=>p.status!=="gone");
const mildPain=(p,date)=>p.lv!=null&&(+p.maxLv||0)<30&&!(p.flags||[]).length&&!p.rising&&daysBetween(p.start,date)<2;
const activeRestrictions=(a,date)=>(a.restrictions||[]).filter(r=>r.until>=date);
/* After a medical restriction ends: 2 weeks back in at 30–40% less load on that zone. */
const returnPhase=(a,date)=>(a.restrictions||[]).filter(r=>r.until<date&&daysBetween(r.until,date)<=14).map(r=>r.area);

/* Period (optional, Sébastien memo): lighter week, no impact, no core work with cramps. */
function cycleState(a,date){
  const c=a.cycle; if(!c||!c.optIn)return null;
  const starts=(c.starts||[]).slice().sort(); if(!starts.length)return {active:false};
  const last=starts[starts.length-1], ended=(c.ended||{})[last], age=daysBetween(last,date);
  const active=age>=0&&age<=6&&!(ended&&ended<=date);
  let len=28; if(starts.length>1){const g=[];for(let i=1;i<starts.length;i++)g.push(daysBetween(starts[i-1],starts[i]));const ok=g.filter(x=>x>=20&&x<=40);if(ok.length)len=Math.round(ok.reduce((x,y)=>x+y,0)/ok.length);}
  return {active,last,symptoms:(c.symptoms||{})[last]||[],next:addDays(last,len)};
}

/* Likes and dislikes (Sébastien: never put what they hate; it can change anytime). */
const DISLIKES={"Running on a treadmill":e=>e.eq==="Treadmill","Sprints and running":e=>e.mv==="Run / sprint",
  "Jumping":e=>e.mv==="Jump","Shoulder exercises":e=>e.area==="Shoulder","Upper-body gym work":e=>["Shoulder","Chest","Upper back"].includes(e.area)&&["Gym machine","Barbell","Dumbbells"].includes(e.eq),
  "Machines":e=>e.eq==="Gym machine","Planks and core":e=>e.area==="Abs or obliques","Floor stretching":e=>e.mv==="Stretch"};
const LIKES={"Court drills":e=>["Tennis court","Cones or agility ladder","Mini hurdles"].includes(e.eq),"Gym strength":e=>e.q1==="Strength"&&["Gym machine","Barbell","Dumbbells","Kettlebell"].includes(e.eq),
  "Bodyweight":e=>e.eq==="None (bodyweight)","Bands":e=>e.eq==="Resistance bands","Speed and agility":e=>e.q1==="Speed","Mobility and stretching":e=>e.q1==="Mobility","Balance work":e=>e.q1==="Balance"};

function have(a){
  const p=a.profile||{}, ob=a.onboarding||{};
  if(p.setup==="Full gym access")return null;
  const s=new Set(["None (bodyweight)","Tennis court","Stick or broom","Towel"]);
  (p.equipment||[]).forEach(x=>s.add(x)); (ob.equipment||[]).forEach(x=>s.add(x));
  if(s.has("Mini hurdles"))s.add("Cones or agility ladder");
  if(s.has("Treadmill or bike")){s.add("Bike");s.add("Treadmill");} // older answers (one item before Dec 31)
  (ob.noGear||[]).forEach(x=>{s.delete(x); if(x==="Treadmill or bike"){s.delete("Bike");s.delete("Treadmill");}}); // today-only: things the player said they don't have (incl. "Tennis court", "Stick or broom")
  return s;
}
function levelCap(a){const lv=String((a.level||{}).summary||"");if(ageOf(a)<12)return 1;if(/beginner|NTRP [12]|UTR [1-3]\b/i.test(lv))return 2;return 3;}
function candidates(a,date,ctx){
  const h=have(a), inj=injuredParts(a).map(x=>x.toLowerCase()), age=ageOf(a), cap=levelCap(a), stage=phvStage(a);
  const ban=new Set([].concat((a.coach||{}).ban||[],a.dislikedEx||[]));
  const dis=((a.onboarding||{}).dislikes||[]).map(k=>DISLIKES[k]).filter(Boolean);
  const cyc=ctx.cycle;
  return EX.filter(e=>{
    if(ban.has(e.id))return false;
    if(h&&!h.has(e.eq))return false;
    if(h&&e.also&&e.also!=="None (bodyweight)"&&!h.has(e.also))return false;
    if(age<18&&(!e.jr||(e.age&&age<e.age)))return false;
    if(age>=50&&e.s50===false)return false;
    if(age>=50&&e.imp==="High")return false;
    if(ctx.ut&&e.q1==="Strength"&&loaded(e)){if(ctx.ut.lower&&LOWER_AREAS.includes(e.area))return false; if(ctx.ut.upper&&UPPER_AREAS.includes(e.area))return false;}
    if((e.lvl||2)>cap)return false;
    if(e.phase==="Off-season"&&ctx.gap<=28)return false;
    if(dis.some(f=>f(e)))return false;
    if(stage==="pre"&&(e.eq==="Barbell"||e.eq==="Gym machine"||e.int==="Hard"||e.sore==="High"))return false;
    if(stage==="circa"&&(e.imp==="High"||e.eq==="Barbell"||e.sore==="High"||(e.int==="Hard"&&(e.q1==="Power"||e.q1==="Strength"))))return false;
    if(ctx.load.joint&&(e.imp==="High"||e.imp==="Medium"))return false;
    if(cyc&&cyc.active&&(e.imp==="High"||e.imp==="Medium"))return false;
    if(cyc&&cyc.active&&cyc.symptoms.includes("Cramps")&&(hitsZone(e,"Abs / core")||hitsZone(e,"Lower back")))return false;
    if(ctx.trans&&ctx.trans.kind==="toHard"&&ctx.trans.half===1&&e.imp&&e.imp!=="None"&&e.imp!=="Low")return false;
    for(const z of ctx.load.rest)if(hitsZone(e,z))return false;
    for(const z of ctx.load.recov||[])if(hitsZone(e,z)&&(loaded(e)||e.int==="Hard"||e.imp==="High"||e.imp==="Medium"))return false;
    if(ctx.eve&&!e.eve)return false;
    const av=[e.av1,e.av2].filter(Boolean).map(x=>x.toLowerCase());
    if(av.some(x=>inj.some(p=>p.includes(x)||x.includes(p))))return false;
    return true;
  });
}

/* Weak tests → catalog "Linked tests" and areas. */
const TEST_LINK={dorsi:["Mobility test – calf","Balance test – ankle"],ankflex:["Balance test – ankle"],hipint:["Mobility test – hip"],hipext:["Mobility test – hip"],
 hams:["Mobility test – hamstring"],lowback:["Mobility test – abs or obliques"],adduct:["Mobility test – groin or adductors"],rot:["Mobility test – upper back"],
 shoulders:["Mobility test – shoulder"],cuff:["Mobility test – shoulder","Balance test – shoulder"],lats:["Mobility test – upper back"],post:["Mobility test – hamstring","Mobility test – full body"],
 squat_heel:["Mobility test – full body"],squat_stick:["Mobility test – full body"],balopen:["Balance test – ankle"],balclosed:["Balance test – ankle","Balance test – full body"],
 jump1:["Power test"],jump3:["Power test"],legext:["Power test"],legcurl:["Power test"],legpress:["Power test"],chair:["Power test"],plank:["Balance test – abs or obliques"],
 rowing:["Power test"],bench:["Power test"],shuttle:["Speed test"],star:["Speed test"],interval:["Cardio test"],tread_speed:["Cardio test"]};
function scoreEx(e,a,weak,ctx){
  let s=0;
  weak.forEach(w=>{const T=TARGET[w.t.id]; const k=w.rating==="pain"?.5:w.rating==="weak"?1.2:.8;
    if((TEST_LINK[w.t.id]||[]).includes(e.test))s+=2*k;
    if(T){if(e.area===T[1])s+=2*k; if(e.q1===T[0]||e.q2===T[0])s+=1*k; if(e.mv===T[2])s+=.5*k;}});
  const c=ctx.cond;
  /* Clay: adductors + hamstrings (eccentric, long range), adductor proprioception in lateral lunge. */
  if(c.clay>=.5){ if(e.area==="Groin or adductors"||e.mus==="Adductors"||e.area==="Hamstring"||e.mus==="Hamstrings"||e.pur==="MOB-ADDUCTOR")s+=2.5;
    if((e.mv==="Lunge"||e.mv==="Lateral move")&&e.q1==="Balance")s+=1.5; }
  /* Hard: hip rotators, knee–hip control. */
  if(c.clay<.5){ if(e.pur==="MOB-HIP"||e.pur==="BAL-HIP"||e.pur==="BAL-KNEE"||(e.area==="Hip"&&e.mv==="Rotation"))s+=2.5; if(e.mus==="Glutes"&&e.q1==="Balance")s+=1; }
  /* Fast pace (indoor, grass, altitude): low stances, isometric quads, short reactive speed. */
  if(c.pace>=2.5){ if(e.mv==="Hold / isometric"&&(e.mus==="Quads"||e.area==="Quad"))s+=2; if(e.pur==="SPD-REACTION"||e.pur==="SPD-FOOTWORK")s+=1.5; }
  if(c.pace<1.5){ if(e.pur==="SPD-RUN"||e.pur==="CAR-RUN")s+=1.5; }
  /* High bounce (clay, altitude): shoulder-height upper body: posterior delts, back, rotator cuff. */
  if(c.bounce>=2.5){ if(e.mus==="Rotator cuff"||e.pur==="PRE-CUFF"||e.pur==="STR-PULL"||e.area==="Upper back")s+=2; }
  /* Transition phases (memo 1). */
  const tr=ctx.trans;
  if(tr&&tr.kind==="toClay"){ if(tr.half===1&&(e.mus==="Adductors"||e.mus==="Hamstrings"||e.area==="Groin or adductors"||e.area==="Hamstring"||e.mus==="Rotator cuff"))s+=3;
    if(tr.half===2&&(e.pur==="PWR-LATERAL"||e.pur==="SPD-FOOTWORK"||e.mv==="Lateral move"))s+=3; }
  if(tr&&tr.kind==="toHard"){ if(e.pur==="BAL-ANKLE"||e.pur==="BAL-KNEE"||e.pur==="BAL-HIP"||e.pur==="BAL-CORE")s+=3; }
  /* Juniors before / during the spurt: coordination and discovery. */
  const st=ctx.stage;
  if(st==="pre"&&(e.q1==="Speed"||e.q1==="Balance"||e.pur==="SPD-FOOTWORK"))s+=1.5;
  if(st==="circa"&&(e.q1==="Balance"||e.pur==="SPD-FOOTWORK"||e.load==="Band tension"))s+=1.5;
  if(e.link&&e.link!=="General")s+=.5;
  /* What the player wants to improve is honored even if tests say it's a strength (memo 20). */
  const wants=((a.onboarding||{}).wants||[]);
  if(wants.some(w=>(WANT_Q[w]||[]).some(q=>e.q1===q||String(e.types||"").split(", ").includes(q))))s+=1.5;
  /* 40+: more mobility and balance (memo 37). */
  if(ageOf(a)>=40&&(e.q1==="Mobility"||e.q1==="Balance"))s+=.8;
  if(((a.coach||{}).pin||[]).includes(e.id))s+=50;
  return s;
}
const TYPES={
  S:{name:"Strength and prehab",fit:["Strength"],warm:["Mobility"],cool:true},
  P:{name:"Speed and power",fit:["Speed","Power","Conditioning"],warm:["Mobility","Match-day warm-up"],cool:false,intervals:true},
  M:{name:"Mobility and balance",fit:["Mobility","Recovery"],warm:[],cool:true},
  K:{name:"Tournament maintenance",fit:["Mobility","Strength","Recovery"],warm:["Mobility"],cool:true}};
function weekPlan(a,date){
  const ob=a.onboarding||{}, wk=ob.week||{};
  let days=WEEK.filter(d=>wk[d]&&wk[d].fitness);
  if(!days.length){const n=parseInt((a.goals||{}).fitnessDaysAvailable)||3; days=["Mon","Wed","Fri","Tue","Thu","Sat"].slice(0,Math.min(n,6));}
  days=WEEK.filter(d=>days.includes(d));
  /* Build-up (Phil, Dec 31): new to regular fitness: fewer sessions at first, spread over the recommended days. */
  const rs=date&&ob.weekMode!=="custom"?rampStage(a,date):null;
  if(rs&&rs.n<days.length){const L=days.length; days=[...new Set([...Array(rs.n)].map((_,i)=>days[Math.min(L-1,Math.round(i*L/rs.n))]))];}
  const order=["S","P","M","S","P","M"]; const map={};
  days.forEach((d,i)=>map[d]=order[i]);
  return map;
}
/* Build-up stages by how much fitness the player did before joining (set-up "Before joining"). [weeks, sessions a week (capped by the
   recommendation), load level (-2 = about half), fewer sets]. Draft for Sébastien (his rules: progressive start, validate before loading). */
const RAMP={0:[[2,2,-2,1],[2,3,-1,1],[2,3,-1,0],[2,4,0,0]],1:[[2,2,-1,1],[2,3,-1,0],[2,4,0,0]],2:[[2,3,-1,0]],3:[]};
function rampStage(a,date){
  const r=a.ramp; if(!r||!r.start||date<r.start)return null;
  const st=RAMP[r.level]||[], total=st.reduce((x,y)=>x+y[0],0), wk=Math.floor(daysBetween(r.start,date)/7);
  let acc=0; for(const [w,n,lv,vol] of st){ if(wk<acc+w)return {week:wk+1,total,n,lv,vol}; acc+=w; }
  return null;
}
function intervalBlock(a,c,taper){
  const fast=c.pace>=2.5, slow=c.pace<1.5, good=levelCap(a)>=3;
  let rx;
  if(fast)rx=taper?"2 sets of 6 × 10 s on / 30 s off":"2–3 sets of 8 × 15 s on / 20–30 s off (build from 10/10 to 15/30)";
  else if(slow)rx=taper?"2 sets of 6 × 15 s on / 30 s off":good?"6–8 × 30–45 s on, starting every minute (e.g. 40/20, 45/15)":"6–8 × 20–30 s on / 30 s off";
  else rx=taper?"2 sets of 6 × 15 s on / 30 s off":"2 sets of 6–8 × 20 s on / 30 s off";
  return {interval:true,name:"Court intervals (tennis-specific)",rx,
    cue:fast?"Short, explosive efforts like indoor or fast-court points: react, stop, restart.":"Longer efforts like outdoor and clay rallies. Keep the 30 s rest passive, like between points.",
    where:"On court: baseline to baseline, or around cones. No court? Use a bike or a run with the same timing."};
}
/* Sessions shift when one is missed (Sébastien): the next planned day gets the next session in the sequence, nothing is skipped. */
/* The day the program is released always has a workout, even if it's not one of the player's usual days (Phil). */
const releaseDay=a=>{const t=a&&a.baseline&&a.baseline.status==="approved"&&a.baseline.approvedAt;return t?ymd(new Date(t)):null;};
function seqFor(a,date){
  const S=a.sessions||{}, done=Object.keys(S).filter(d=>S[d].done).sort();
  if(S[date]&&S[date].done)return S[date].seq!=null?S[date].seq:done.indexOf(date);
  if(date<today())return null;
  const rel=releaseDay(a), d1=!done.length&&rel; let k=done.length, d=today();
  while(d<=date){ if((weekPlan(a,d)[dow(d)]||(d1&&d===rel))&&!(S[d]&&S[d].done)){ if(d===date)return k; k++; } d=addDays(d,1); }
  return null;
}
const ROT=["S","P","M"];
/* Load level per session type, from how the last ones were rated and absorbed (memos: too hard, too easy, absorption). */
/* A logged session counts as this type by its code (its shown name can vary, e.g. "Upper body and core"). */
const sameType=(s,name)=>s.type===name||(!!s.code&&!!TYPES[s.code]&&TYPES[s.code].name===name);
function loadLevel(a,typeName,before){
  const S=a.sessions||{}; let lv=0, easy=0, absorbed=0, why="";
  Object.keys(S).filter(d=>S[d].done&&sameType(S[d],typeName)&&d<before).sort().forEach(d=>{const s=S[d], r=s.rpe;
    const heavy=[s.sore24,s.sore48].some(x=>x&&x.level==="Heavy");
    if((r!=null&&r>=85)||heavy){lv--;easy=0;absorbed=0;why=heavy?"heavy soreness after the last one":"the last one felt very hard";}
    else if(r!=null&&r<=30){easy++;absorbed=0;if(easy>=2){lv++;easy=0;why="rated easy twice in a row";}}
    else{easy=0; if(s.sore48&&s.sore48.level==="None"){absorbed++; if(absorbed>=2){lv++;absorbed=0;why="absorbed well twice (no soreness at 48 h)";}} else absorbed=0;}
    lv=Math.max(-2,Math.min(2,lv));});
  return {lv,why,plus10:easy===1};
}
/* ===== Sébastien's memos 13–58 (Dec 11, 2026): see project doc "sebastien-coaching-rules-part4". ===== */
const TZ_OPTS=["1–2 h","3–5 h","6–9 h","10 h +"], TZ_ZONES={"1–2 h":2,"3–5 h":4,"6–9 h":8,"10 h +":11};
/* Jet lag (memo 16): about 1 day per hour of time change. 1–2 h: 1 easy day. 3 h+: 3–4 easy days (toning, posterior chain,
   mobility, easy cardio 50–60%); explosive work only from day 3–4 and after two good mornings in a row. */
function jetLag(a,date){
  const ck=a.checkins||{};
  for(let n=0;n<=12;n++){const c=ck[addDays(date,-n)]; if(c&&c.tz&&TZ_ZONES[c.tz]){const z=TZ_ZONES[c.tz], easyDays=z<=2?1:4;
      if(n>=z)return null;
      const green=[0,1].every(k=>{const x=ck[addDays(date,-k)];return x&&x.at&&readiness(x)>=60&&x.tzOk!==false;});
      return {zones:z,day:n+1,easy:n<easyDays||(z>2&&!green)};}}
  return null;
}
function lastIll(a,date){for(let n=1;n<=2;n++){const c=(a.checkins||{})[addDays(date,-n)];if(c&&c.ill)return n;}return 0;}
function lastDone(a,before){return Object.keys(a.sessions||{}).filter(d=>d<before&&a.sessions[d].done).sort().pop()||null;}
/* 3-1 (memo 15): 3 weeks of training, then 1 easier week; about every 2 months the easy week is lighter still. */
function cycleWeek(a,date){const st=((a.onboarding||{}).completedAt||"").slice(0,10); if(!st)return null; const w=Math.floor(daysBetween(st,date)/7); if(w<3)return null; return {w,easy:w%4===3,offish:w%8===7};}
/* Two weeks of low morning checks → this week lighter (memo 15). */
function fatigueAlert(a,date){const ck=a.checkins||{},v=[];for(let n=0;n<14;n++){const c=ck[addDays(date,-n)];if(c&&c.at)v.push(readiness(c));} return v.length>=6&&v.reduce((x,y)=>x+y,0)/v.length<50;}
/* Long break (memos 29, 57): 3+ weeks without a session → 3-week restart at ~50%, then re-test. No re-test straight away. */
function restartBlock(a,date){const r=a.restart; if(r&&r.start<=date&&daysBetween(r.start,date)<21)return {week:Math.floor(daysBetween(r.start,date)/7)+1,start:r.start}; return null;}
function needRestart(a,date){const ld=lastDone(a,date); if(!ld)return false; if(a.restart&&a.restart.start>ld)return false; return daysBetween(ld,date)>=21;}
/* After a tournament (memos 26, 27): the next morning's check decides. Several tournaments close together: 2–3 days of relative rest until the green light. */
function afterTourney(a,date){
  const all=((a.onboarding||{}).tournaments||[]).filter(t=>t.date);
  const T=all.map(t=>({t,end:addDays(t.date,(+t.days||3)-1)})).filter(x=>x.end<date&&daysBetween(x.end,date)<=3).sort((x,y)=>y.end.localeCompare(x.end));
  if(!T.length)return null; const last=T[0], since=daysBetween(last.end,date);
  const recent=all.filter(t=>t.date<=last.end&&daysBetween(t.date,last.end)<=28).length;
  const ck=a.checkins||{}, c=ck[date], c1=ck[addDays(date,-1)];
  const green=x=>x&&x.at&&readiness(x)>=60&&lvlOf(x.sore)!=="Heavy"&&!x.pain;
  if(recent>=2&&!(green(c)&&green(c1)))return {kind:"series",since,count:recent};
  if(since<=2&&c&&c.at&&!green(c))return {kind:"recover",since};
  return null;
}
/* Taper (memos 22, 42): keep the intensity, cut the volume. Day before: big warm-up only. 2 days: speed. 3: upper body. 4: cardio. 5–6: lower-body strength. */
function taperFocus(gap){return gap===1?"eve":gap===2?"speed":gap===3?"upper":gap===4?"cardio":gap>=5&&gap<=6?"lower":null;}
const UPPER_AREAS=["Shoulder","Upper back","Chest","Elbow","Wrist","Abs or obliques","Neck"], LOWER_AREAS=["Hip","Groin or adductors","Hamstring","Quad","Knee","Calf","Ankle","Lower back"];
/* Missing tests (memo 18): no loaded strength for an area until its strength tests are in; bodyweight meanwhile. */
function untested(a){const R=(a.baseline||{}).results||{}, sk=(a.baseline||{}).skipped||{}, has=id=>{const r=R[id]||{};return [r.x,r.R,r.L].some(v=>v!==undefined&&v!==""&&v!==null);};
  return {lower:!["legext","legcurl","legpress"].some(has), upper:!["bench","rowing"].some(has)};}
const loaded=e=>["Barbell","Gym machine"].includes(e.eq)||(["Dumbbells","Kettlebell"].includes(e.eq)&&e.q1==="Strength");
/* Re-test interval (memos 31, 32): 2 to 6 months, from training volume; 2 months only for under-30s training 5+ times a week; 40+ at most every 3 months. */
function retestWeeks(a){const spw=Object.keys(weekPlan(a)).length, age=ageOf(a);
  let w=spw>=5?8:spw>=3?12:spw===2?16:26; if(age>=30&&w<12)w=12; return Math.min(26,w);}
function retestDue(a){const b=a.baseline||{}; if(!(b.status==="submitted"||b.status==="approved"))return null; const from=(b.submittedAt||"").slice(0,10); if(!from)return null; return addDays(from,retestWeeks(a)*7);}
/* What the player wants to improve most comes back most often (memos 20, 35, 55). */
const WANTS=["Speed","Power","Endurance","Strength","Mobility","Balance"];
const WANT_Q={"Speed":["Speed"],"Power":["Power"],"Endurance":["Cardio","Conditioning"],"Strength":["Strength"],"Mobility":["Mobility"],"Balance":["Balance"]};
function rotFor(a){const w=((a.onboarding||{}).wants||[])[0];
  if(w==="Speed"||w==="Power"||w==="Endurance")return ["P","S","P","M"];
  if(w==="Strength")return ["S","P","S","M"];
  if(w==="Mobility"||w==="Balance")return ["M","S","M","P"];
  return ROT;}
/* Return phase after pain (memos 8, 13): 50% if the pain was strong, otherwise 60–70%. */
function retPct(a,z){const p=(a.pains||[]).filter(x=>x.area===z).map(x=>+x.maxLv||0); return p.length&&Math.max(...p)>=50?"about 50%":"60–70%";}
function sessionFor(a,date){
  const seq=seqFor(a,date); if(seq==null)return null;
  const S=(a.sessions||{})[date], rot=rotFor(a), ob=a.onboarding||{};
  let type=S&&S.done&&S.code?S.code:rot[seq%rot.length], notes=[], taper=0, focus=null, keepInt=false, volCut=0, forceLv=null;
  /* Never start a program with a recovery day: session 1 is always a real workout. */
  if(seq===0&&type==="M")type=rot.find(x=>x!=="M")||"S";
  const cond=conditions(a,date), t=cond.t, gap=cond.gap, trans=transition(a,date), stage=phvStage(a), load=loadState(a,date), cycle=cycleState(a,date);
  const ci=(a.checkins||{})[date];
  /* Fever (memo 49): no training at all. */
  if(ci&&ci.ill&&ci.fever)return {date,seq,type:"M",code:"M",name:"Rest day: fever",rest:true,notes:["Fever (38 °C / 100.4 °F or more): no training at all today. Rest, drink plenty, eat well, sleep, and see a doctor if you need to. This session moves to your next training day."],warm:[],main:[],cool:[],min:0,lv:0};
  if(t&&gap>=0&&gap<=6){
    const short=t.addedAt&&daysBetween(t.addedAt,t.date)<=2;
    if(gap===0)return {date,seq,type:"M",code:"M",name:"Match day",rest:true,notes:["Match day: no fitness session. Open Tournament mode on the Today page for your MTB warm-up, match routine and match-day checklist."],warm:[],main:[],cool:[],min:0,lv:0};
    else if(short&&gap<=2){type="M";taper=2;notes.push("Tournament added at short notice: no fitness before it, just stay loose with light mobility.");}
    else{focus=taperFocus(gap); keepInt=true; volCut=1;
      if(focus==="eve"){type="M";taper=2;notes.push("Match tomorrow: optional \"big warm-up\" only. 10–15 min of mobility, wake up your core, light bodyweight work and a bit of reactivity. Nothing new.");}
      else{type=focus==="speed"||focus==="cardio"?"P":"S";
        notes.push("Tournament in "+gap+" days: same intensity, less volume. "+({speed:"Today: speed, short and sharp.",upper:"Today: upper body and core.",cardio:"Today: cardio.",lower:"Today: lower-body strength, the last one before the tournament."})[focus]+" This week leans on your strengths and what you enjoy.");}}
  }
  const live=activeTourney(a,date);
  if(live&&daysBetween(live.date,date)>0){type="K";taper=2;focus=null;keepInt=false;notes.push("Tournament on: 15–20 min maintenance, 2 sets, small equipment. Match today? Skip this and follow your match routine in Tournament mode (MTB warm-up, post-match protocol, light stretch).");}
  const at=!live&&afterTourney(a,date);
  if(at&&at.kind==="series"){type="M";taper=2;focus=null;notes.push(at.count+" tournaments close together: 2–3 days of relative rest (easy bike or swim, walks, naps, a physio if you can). Training comes back once your morning check is green two days in a row: no heavy soreness, stress down, motivation back.");}
  else if(at&&at.kind==="recover"){type="M";taper=2;focus=null;notes.push("After your tournament your morning check says you're not recovered yet, so recovery only today. An easy bike or swim helps, and so does finishing your shower with 2 min of cold water on your legs.");}
  if(ci&&ci.ill&&!ci.fever){type="K";taper=2;focus=null;notes.push("Under the weather, no fever: no cardio today. A light 15–20 min circuit keeps your muscle tone; nothing hard. Drink, eat well and sleep.");}
  else if(ci&&canA(a,"adapt")&&readiness(ci)<50){taper=Math.max(taper,1);notes.push("Low readiness this morning: lighter today.");}
  const li=!(ci&&ci.ill)&&lastIll(a,date);
  if(li){volCut=Math.max(volCut,li===1?2:1);notes.push(li===1?"Back from being sick: about half your usual volume today.":"Still coming back from being sick: about three quarters of your usual volume.");}
  const jl=jetLag(a,date);
  if(jl&&jl.easy){if(type==="P")type="M"; taper=Math.max(taper,1); focus=null; notes.push("Time change (day "+jl.day+", about "+jl.zones+" h): toning, especially the back of your legs and your feet, mobility, and easy cardio at 50–60%. Explosive work comes back from day 3–4, once you've slept well two mornings in a row.");}
  else if(jl)notes.push("Still adjusting to the time change (about 1 day per hour of difference). Your morning check guides the load.");
  /* Legs wrecked after yesterday: never the same area two days in a row (memo 13). */
  const LEGS=["Glutes / hips","Adductors","Hamstrings","Quads","Calves","Knees"];
  if(type==="P"&&!focus&&ci&&lvlOf(ci.sore)==="Heavy"&&(ci.soreAreas||[]).some(z=>LEGS.includes(z))){type="S";focus="upper";notes.push("Legs still very sore: no speed today. Upper body and core instead, plus an easy 15–20 min bike if you can. Speed comes back next time.");}
  const rb=restartBlock(a,date);
  if(rb){forceLv=-2;volCut=Math.max(volCut,1);notes.push("Welcome back! Week "+rb.week+" of 3 of your restart, at about half your previous load. After these 3 weeks, re-test to see where you are.");}
  const rs=!rb?rampStage(a,date):null;
  if(rs&&(rs.lv<0||rs.vol)){forceLv=forceLv!=null?Math.min(forceLv,rs.lv):rs.lv;volCut=Math.max(volCut,rs.vol);notes.push("Building up: week "+rs.week+" of "+rs.total+". We start gently so your body gets used to it, then add sessions and load. 💪");}
  /* Never done this kind of work before: a lighter start for that quality, first 4 weeks. */
  const kinds=((a.onboarding||{}).before||{}).kinds, kq=type==="S"?"Strength":type==="P"?"Speed":null;
  if(a.ramp&&kinds&&kinds.length&&kq&&!kinds.includes(kq)&&date>=a.ramp.start&&daysBetween(a.ramp.start,date)<28){forceLv=Math.min(forceLv!=null?forceLv:0,-1);if(!rs)notes.push("New to "+kq.toLowerCase()+" work: a lighter start for the first weeks.");}
  const cw=cycleWeek(a,date);
  if(!rb&&!live&&!(t&&gap<=7)){
    if(cw&&cw.easy){volCut=Math.max(volCut,2);taper=Math.max(taper,1);notes.push(cw.offish?"Easy week, lighter than usual: you've earned it. Keep moving (bike, swim, other sports) and take plenty of days off.":"Easy week (3 weeks of training, then 1 easier): less volume, more variety, recovery first. Full training again next week.");}
    else if(fatigueAlert(a,date)){volCut=Math.max(volCut,2);notes.push("Your morning checks have been low for 2 weeks: this week is lighter, about half the volume. We build back up when you're fresher.");}
  }
  if(load.pain.length)notes.push("Pain in "+load.pain.join(", ").toLowerCase()+": we don't load that area. Pain doesn't stop everything: today we work on the rest of your body.");
  if(load.mild.length)notes.push("Light pain in "+load.mild.join(", ").toLowerCase()+": you can train it, carefully. Stop any exercise that makes it worse, and tell us tomorrow in your morning check.");
  if((load.hurt||[]).length)notes.push("You told us your "+load.hurt.join(", ").toLowerCase()+" hurt"+(load.hurt.length>1||/s$/.test(load.hurt[0])?"":"s")+": no load on that area, we train everything else. If it's sharp or getting worse, see a doctor or physio. Update My info → Edit my set-up when it's better.");
  if((load.recov||[]).length)notes.push("Recovering "+load.recov.join(", ").toLowerCase()+": only light, controlled work there (no heavy weights, no jumps). Stop anything that hurts.");
  if((load.old||[]).length)notes.push("Old "+load.old.join(", ").toLowerCase()+" injury: we skip the exercises known to stress it.");
  if(load.restr.length)notes.push("Medical advice: no "+load.restr.join(", ").toLowerCase()+" work for now. We use this time to improve everything else.");
  const soreOnly=[...load.rest].filter(x=>!load.pain.includes(x)&&!load.restr.includes(x)&&!(load.hurt||[]).includes(x));
  if(soreOnly.length)notes.push("Very sore in "+soreOnly.join(", ").toLowerCase()+": that's your body adapting, which is good. We leave that area alone until it eases. An easy 20 min bike or swim helps it recover.");
  if(load.ret.length)notes.push("Coming back after time off "+load.ret.join(", ").toLowerCase()+": use "+load.ret.map(z=>retPct(a,z)).join(" / ")+" of your usual load on that area for 2 weeks.");
  if(load.joint)notes.push("Joint pain recently: no jumping or impact for now.");
  if(cycle&&cycle.active){taper=Math.max(taper,1);notes.push("Period week: lighter volume, no jumps, impact or long runs"+(cycle.symptoms.includes("Cramps")?", no core work":"")+". Cardio on a bike or in the pool.");}
  if(trans){
    if(trans.kind==="toClay")notes.push(trans.half===1?"Switching to clay: first, adductors, hamstrings and shoulder-height work.":"Switching to clay: now more changes of direction"+(trans.slide&&trans.slide!=="No"?" and a few slides on court (3–5 each side, controlled).":"."));
    if(trans.kind==="toHard")notes.push(trans.half===1?"Back to hard courts: impacts come back slowly. Ankle, knee and hip stability first. Keep your first hard-court sessions short.":"Back to hard courts: light jumps and rope are back in, keep building the stability work.");
    if(trans.kind==="altitude")notes.push("Big altitude change for your tournament: the ball will play "+(ALT_KEY(t.altitude)>ALT_KEY(ob.altitude)?"faster and bounce higher":"slower and lower")+". Sessions are tuned to it.");
  }
  if(stage==="pre")notes.push("Before the growth spurt: lots of coordination and variety, no heavy loads.");
  if(stage==="circa")notes.push("Growth spurt: strength work that supports the body, lots of coordination, no heavy loads or big jumps.");
  const ut=untested(a);
  if(type==="S"&&(ut.lower||ut.upper))notes.push("No loaded "+(ut.lower&&ut.upper?"strength":ut.lower?"leg strength":"upper-body strength")+" until those strength tests are in: bodyweight versions for now.");
  const wkd=(ob.week||{})[dow(date)];
  if(wkd&&wkd.tennis&&wkd.tennis!=="None"&&type!=="K"&&!(t&&gap===0))notes.push(type==="P"?"Tennis today: do this after tennis, or use it as a big warm-up just before you play.":"Tennis today: do this after tennis (right after or later in the day), not before.");
  const T=TYPES[type];
  const LL=loadLevel(a,T.name,date); let lv=forceLv!=null?forceLv:(taper||keepInt)?Math.min(LL.lv,0):LL.lv;
  if(lv>0)notes.push("Stepping it up: "+LL.why+". Great work.");
  if(lv<0&&forceLv==null)notes.push("Easing off: "+LL.why+". We build back up once it's absorbed.");
  if(type!=="M")notes.push(`Built for ${cond.source==="tournament"?"your tournament: ":""}${paceWord(cond.pace)} pace, ${bounceWord(cond.bounce)} bounce.`);
  /* Zones that were (very) sore after the last session of this type: cut only the exercises that hit them (memo 13). */
  const prevSore=(()=>{const SS=a.sessions||{};const d=Object.keys(SS).filter(k=>SS[k].done&&sameType(SS[k],T.name)&&k<date).sort().pop();if(!d)return {};const out={};
    [SS[d].sore24,SS[d].sore48].filter(Boolean).forEach(x=>{const l=x.v!=null?(x.v>=80?"very":x.v>=55?"heavy":null):(x.level==="Heavy"?"heavy":null);if(l)(x.areas||[]).forEach(z=>{if(out[z]!=="very")out[z]=l;});});return out;})();
  const ctx={cond,trans,stage,load,gap,eve:gap===1,cycle,ut};
  const pool=candidates(a,date,ctx), weak=summary(a).weak;
  const dayMin=parseInt(((ob.week||{})[dow(date)]||{}).min)||0;
  const len=type==="K"?20:(dayMin||+(ob.sessionMin||45)), likes=(ob.likes||[]).map(k=>LIKES[k]).filter(Boolean);
  let nMain=({20:2,30:3,45:4,60:5,75:6,90:7}[len]||4)+(lv>=2&&len>=60?1:0)-(lv<=-2?1:0)-(volCut>=2?2:volCut);
  if(focus)nMain=Math.max(nMain,3);
  nMain=Math.max(2,nMain);
  const nWarm=len<=20?1:2, nCool=T.cool&&len>=30?1:0;
  const wkno=Math.floor(daysBetween("2026-01-05",date)/7);
  const noBulk=(ob.dislikes||[]).includes("Getting bulky");
  const areaOk=e=>e.blk!=="Main work"||!focus||(focus==="upper"?UPPER_AREAS.includes(e.area):focus==="lower"?LOWER_AREAS.includes(e.area)||e.area==="Full body":true);
  const pick=(blk,fits,n,used,groups)=>{
    const c=pool.filter(e=>!used.has(e.id)&&!used.has('n:'+e.n)&&(!e.grp||!groups.has(e.grp))&&(!blk||e.blk===blk)&&(!fits||String(e.types||"").split(", ").some(x=>fits.includes(x)))&&!(taper&&e.int==="Hard")&&areaOk(e)&&!(type==="K"&&(e.imp==="High"||e.imp==="Medium"||["Barbell","Gym machine","Bench"].includes(e.eq))))
      .map(e=>({e,s:scoreEx(e,a,weak,ctx)+(likes.some(f=>f(e))?(keepInt?3:1.5):0)+((parseInt(e.id.slice(3))*7+wkno*13+seq*5)%11)*.15})).sort((x,y)=>y.s-x.s);
    const out=[]; for(const x of c){ if(out.length>=n)break; if(x.e.grp&&groups.has(x.e.grp))continue; if(used.has('n:'+x.e.n))continue; out.push(x.e); used.add(x.e.id); used.add('n:'+x.e.n); if(x.e.grp)groups.add(x.e.grp);} return out;};
  const used=new Set(), groups=new Set();
  const warm=T.warm.length?pick("Warm-up",T.warm,nWarm,used,groups):[];
  const fits=focus==="cardio"?["Conditioning"]:focus==="speed"?["Speed"]:T.fit;
  let main;
  /* Long session (memo 55): two sessions in one, never 90 minutes of the same thing. */
  const T2=len>=75&&type!=="K"?TYPES[rot[(seq+1)%rot.length]===type?rot[(seq+2)%rot.length]:rot[(seq+1)%rot.length]]:null;
  if(T2&&T2!==T){const n1=Math.ceil(nMain/2);main=pick("Main work",fits,n1,used,groups).concat(pick("Main work",T2.fit,nMain-n1,used,groups));notes.push("Long session: two sessions in one ("+T.name.toLowerCase()+", then "+T2.name.toLowerCase()+"), never 90 minutes of the same thing.");}
  else main=pick("Main work",fits,type==="M"?nMain+1:nMain,used,groups);
  if(main.length<nMain&&fits!==T.fit)main=main.concat(pick("Main work",T.fit,nMain-main.length,used,groups));
  if(type==="M"&&main.length<nMain)main=main.concat(pick("Cool-down",T.fit,nMain-main.length,used,groups));
  let cool=nCool?pick("Cool-down",["Mobility","Recovery"],nCool,used,groups):[];
  /* Exercises Sébastien or Phil replaced for this player in Coach view. */
  const RP=(a.coach||{}).repl||{}, swapE=e=>RP[e.id]&&EX.some(x=>x.id===RP[e.id])?exById(RP[e.id]):e;
  main=main.map(swapE); cool=cool.map(swapE); for(let i=0;i<warm.length;i++)warm[i]=swapE(warm[i]);
  const bandCue=BAND_HEIGHT(cond.bounce);
  /* Sets: always 2, 3 or 4 (Sébastien). 2 = tournament weeks, activation, easy weeks; 3 = normal; 4 = strength only when stepping up. Never more reps (memo 14). */
  const fmt=e=>{
    let sets=3;
    if(taper||e.blk==="Warm-up"||e.blk==="Cool-down")sets=2;
    else if(volCut>=2||lv<=-1)sets=2;
    else if(lv>=1&&e.q1==="Strength"&&!noBulk&&!keepInt)sets=4;
    const extra=[];
    if((e.eq==="Resistance bands"||/cable|band/i.test(e.n))&&["Shoulder","Upper back","Chest","Full body","Abs or obliques"].includes(e.area))extra.push("Anchor the band or cable "+bandCue+": that's where you hit most balls on your courts.");
    if(e.q1==="Speed"&&e.mv!=="Hold / isometric")extra.push(cond.pace>=2.5?"Short distances (2–4 m): react, stop, restart.":"Use longer distances (5–10 m): your rallies are longer.");
    if(lv>=1&&e.blk==="Main work")extra.push(e.hard?"Spice it up: "+e.hard+".":"Spice it up: add load, instability, height or speed.");
    else if(lv===0&&LL.plus10&&!taper&&!keepInt&&e.blk==="Main work"&&e.q1!=="Mobility")extra.push("Felt easy last time: about 10% more load today.");
    if(lv<=-1&&e.blk==="Main work")extra.push(e.easy?"Make it easier: "+e.easy+".":"Lighter load and a simpler version today.");
    const sz=e.blk==="Main work"&&Object.keys(prevSore).find(z=>hitsZone(e,z));
    if(sz)extra.push(prevSore[sz]==="very"?"You were very sore here after this session last time: about 50% of your load on this one.":"You were quite sore here last time: 30–40% less load on this one. The rest of the session stays as it is.");
    if(load.mild.some(z=>hitsZone(e,z)))extra.push("Light pain here: go easy, and stop if it gets worse.");
    const rz=load.ret.find(z=>hitsZone(e,z)); if(rz)extra.push("Return phase: "+retPct(a,rz)+" of your usual load.");
    return {id:e.id,sets,dose:e.reps?e.reps+" reps":e.t?e.t+" sec":"1 run",perSide:e.sides==="One side at a time",rest:e.rest,extra};};
  const s={date,seq,type,code:type,name:focus==="upper"?"Upper body and core":focus==="lower"?T.name+" (lower body)":T.name,notes,warm:warm.map(fmt),main:main.map(fmt),cool:cool.map(fmt),min:len,lv};
  if(T.intervals&&taper<2&&len>=30&&!(stage==="circa"&&taper)){s.intervals=intervalBlock(a,cond,taper||keepInt); if(cycle&&cycle.active)s.intervals.where="On a bike or in the pool this week: no impact.";}
  if(trans&&trans.kind==="toHard")s.extraBlock={name:"Impact re-entry",rx:trans.half===1?"5–8 min easy jog + 2 × 1 min easy rope":"3 × 1 min rope + 3 × 5 small two-foot hops",cue:"Soft landings, quiet feet. Stop if a joint hurts."};
  else if(len<=20&&type!=="K")s.extraBlock={name:"20-minute circuit",rx:"3–4 min of mobility, then 3 rounds of the main exercises: 30 s on / 15 s off",cue:"20 minutes is much better than nothing. Keep moving, short rests."};
  return s;
}
/* Tournament mode: match-day warm-up and between-match recovery from the catalog. */
function matchDay(a){
  const ctx={cond:conditions(a,today()),trans:null,stage:phvStage(a),load:loadState(a,today()),gap:0,eve:true,cycle:cycleState(a,today())};
  const pool=candidates(a,today(),ctx);
  const pick=(f,n)=>{const g=new Set();return pool.filter(e=>String(e.types||"").includes(f)&&e.imp!=="High").filter(e=>{if(e.grp&&g.has(e.grp))return false;if(e.grp)g.add(e.grp);return true;}).slice(0,n);};
  return {warm:pick("Match-day warm-up",6),recover:pick("Recovery",5)};
}
/* Memo 12 (Sébastien): physical management in tournaments, and year-round maintenance.
   MTB warm-up = (Roll) · Mobilize · Tone · Bounce, 15–30 min, never skipped.
   Right after the match: 10–15 min preventive protocol (easy bike + band shoulder/back, reset the shoulder blades).
   After the shower: light stretch, focused on the player's watch zones.
   Days without a match, and tennis days without a fitness session: 15–20 min maintenance, 2 sets.
   Two matches in a day: recovery + light stretch, calm, optional 20–30 min nap, warm up again, shoulder protocol at the end of the day. */
function activeTourney(a,date){date=date||today();return ((a.onboarding||{}).tournaments||[]).find(t=>t.date&&t.date<=date&&daysBetween(t.date,date)<(+t.days||3))||null;}
/* Readiness from the morning check (sliders 0–100). Old 1–5 check-ins still work. */
function readiness(ci){
  if(ci.fatigue!=null||ci.sleepQ!=null){
    const parts=[ci.sleepQ,ci.stress!=null?100-ci.stress:null,ci.fatigue!=null?100-ci.fatigue:null,ci.sore!=null?100-ci.sore:null].filter(x=>x!=null);
    let r=parts.length?parts.reduce((x,y)=>x+y,0)/parts.length:70; if(ci.pain)r=Math.min(r,45); if(ci.ill)r=0; return Math.round(r);}
  const sl=+ci.sleep||0; const sp=sl>=8?25:sl>=7?18:sl>=6?10:0;
  return Math.round(sp+((+ci.energy||3)-1)*8.75+(5-(+ci.soreness||3))*6.25+(+ci.pain?0:15));
}

/* ---------- membership access ---------- */
const PLAN_RANK={baseline:0,rally:1,match:2,tour:3};
const FEAT={program:1,checkin:1,retest:2,tips:2,adapt:3,video:3};
const FEAT_PLAN={1:"Rally",2:"Match Play",3:"Tour"};
const tierOf=a=>(a&&a.plan&&a.plan.picked&&PLAN_RANK[a.plan.picked]!=null)?a.plan.picked:"baseline";
const canA=(a,f)=>PLAN_RANK[tierOf(a)]>=(FEAT[f]||0);
const exById=id=>EX.find(e=>e.id===id)||{id,n:"Exercise",c1:"",c2:""};
export { sessionFor, weekPlan, rampStage, TYPES, soreFromChecks, exById, today, addDays, dow, daysBetween, WEEK, summary, ZONES, readiness, canA, conditions, paceWord, bounceWord };