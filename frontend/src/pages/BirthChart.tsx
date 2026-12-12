import { useState, useEffect, useRef, useCallback, type CSSProperties } from "react";
import { FEATURES } from "@/data/featureCatalog";
import { useFeatureTitle } from "@/hooks/useFeatureTitle";
import LocationPicker from "@/features/ratna/LocationPicker";
import { usePrefill } from "@/features/profile/usePrefill";
import { toPlaceResult } from "@/features/profile/profile";
import "@/features/ratna/ratna.css";
import { kundaliApi } from "@/features/kundali/api";
import type { AyanamsaMode } from "@/features/kundali/types";
import FullScreenLoader from "@/components/Loader/FullScreenLoader";
import { useBackOverride } from "../context/NavigationContext";
import BirthChartEducation from "@/components/BirthChartEducation";
import { requireSignIn } from "@/lib/authedFetch";
import { getLP, MONTHS } from "@/features/kundali/results/resultsData";
import KundaliResults from "@/features/kundali/results/KundaliResults";
import type { ChartData } from "@/features/kundali/results/types";
import { cleanNameInput, isValidName, NAME_FORMAT_MESSAGE } from "@/lib/inputRules";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";

// ── Google Fonts ─────────────────────────────────────────────────────────────

// ── CSS ───────────────────────────────────────────────────────────────────────
const css = `
:root {
  --void:#F5E9D6; --deep:#FBF5EC; --glass:rgba(89,34,9,0.05);
  --gb:rgba(89,34,9,0.05); --gold:#f5c518; --gold2:#ffaa00;
  --pur:#592209; --pink:#E58A45; --cyan:#461B07; --green:#2F6B3A;
  --fd:Cinzel, Georgia, serif; --fb:'DM Sans', system-ui, sans-serif; --fm:'DM Sans', system-ui, sans-serif;
}
*{box-sizing:border-box;margin:0;padding:0;}
.bc-app{min-height:100vh;background:var(--void);color:#301607;font-family:var(--fb);font-size:17px;overflow-x:hidden;position:relative;}

/* Stars */
.sf{position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden;}
.st{position:absolute;border-radius:50%;background:rgba(89,34,9,0.25);animation:twk var(--d) ease-in-out infinite;animation-delay:var(--dl);opacity:var(--op);}
@keyframes twk{0%,100%{opacity:var(--op);transform:scale(1);}50%{opacity:.05;transform:scale(.4);}}

/* Nebula */
.nb{position:fixed;border-radius:50%;filter:blur(90px);pointer-events:none;z-index:0;animation:drft var(--nd,20s) ease-in-out infinite alternate;}
@keyframes drft{from{transform:translate(0,0) scale(1);}to{transform:translate(30px,25px) scale(1.08);}}

.content{position:relative;z-index:1;}

/* ── FORM ── */
.form-wrap{max-width:600px;margin:0 auto;padding:60px 20px 80px;}
.form-head{text-align:center;margin-bottom:48px;}
.form-tag{font-family:var(--fm);font-size:10px;letter-spacing:6px;color:var(--cyan);text-transform:uppercase;margin-bottom:14px;}
.form-h1{font-family:var(--fd);font-size:clamp(20px,4vw,40px);font-weight:900;color:var(--gold);line-height:1.2;margin-bottom:10px;text-shadow:0 0 40px rgba(229,138,69,.4);}
.form-sub{color:#592209;font-style:italic;font-size:16px;}

.f-card{background:var(--glass);border:1px solid var(--gb);border-radius:20px;padding:32px 28px;backdrop-filter:blur(16px);}
.f-field{margin-bottom:20px;}
.f-label{font-family:var(--fm);font-size:10px;letter-spacing:3px;color:#592209;text-transform:uppercase;display:block;margin-bottom:8px;}
.f-input{width:100%;background:#FBF5EC;border:1px solid rgba(89,34,9,0.05);border-bottom:2px solid rgba(89,34,9,.5);border-radius:10px;padding:14px 18px;color:#301607;font-family:'DM Sans', system-ui, sans-serif;font-size:16px;outline:none;transition:border .3s,box-shadow .3s;}
.f-input:focus{border-color:#592209;box-shadow:0 0 0 3px rgba(89,34,9,.15);}
.f-input::placeholder{color:rgba(48,22,7,0.72);}
.f-input option{background:#FBF5EC;}
.drow{display:grid;grid-template-columns:2fr 2fr 3fr;gap:8px;}
.trow{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;}
.f-hint{font-size:13px;color:rgba(48,22,7,0.75);margin-top:5px;font-style:italic;}

/* Name input */
.name-row{display:grid;grid-template-columns:1fr 1fr;gap:12px;}
@media(max-width:500px){.name-row,.drow,.trow{grid-template-columns:1fr;}}

/* Place autocomplete */
.pl-wrap{position:relative;}
.pl-drop{position:absolute;top:calc(100% + 6px);left:0;right:0;background:#FBF5EC;border:1px solid rgba(89,34,9,.4);border-radius:10px;z-index:100;overflow:hidden;box-shadow:0 20px 60px rgba(89,34,9,0.2);}
.pl-item{padding:10px 14px;cursor:pointer;font-size:15px;transition:background .2s;border-bottom:1px solid rgba(89,34,9,0.2);}
.pl-item:hover{background:rgba(89,34,9,.2);}
.pl-item small{display:block;font-size:11px;color:#592209;margin-top:2px;font-family:var(--fm);}

/* Generate btn */
.gen-btn{width:100%;margin-top:8px;padding:18px;background:linear-gradient(135deg,var(--gold),var(--gold2));border:none;border-radius:12px;color:#F5E9D6;font-family:var(--fd);font-size:13px;letter-spacing:2px;font-weight:700;cursor:pointer;text-transform:uppercase;transition:transform .2s,box-shadow .3s;position:relative;overflow:hidden;}
.gen-btn:hover{transform:translateY(-2px);box-shadow:0 20px 60px rgba(229,138,69,.35);}
.gen-btn:active{transform:translateY(0);}
.err-box{background:rgba(89,34,9,.1);border:1px solid rgba(89,34,9,.3);border-radius:10px;padding:12px 16px;color:#592209;font-family:var(--fm);font-size:12px;letter-spacing:1px;margin-bottom:16px;text-align:center;}

/* ── LOADING ── */
.load-screen{position:fixed;inset:0;background:var(--void);z-index:300;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:36px;}
.load-cosmos{width:240px;height:240px;position:relative;}
.orb{position:absolute;border-radius:50%;border:1.5px solid transparent;animation:spin linear infinite;}
.orb:nth-child(1){inset:0;   border-color:rgba(89,34,9,.8); box-shadow:0 0 8px rgba(89,34,9,.55),0 0 18px rgba(89,34,9,.3);animation-duration:22s;}
.orb:nth-child(2){inset:28px;border-color:rgba(89,34,9,.7);  box-shadow:0 0 8px rgba(89,34,9,.55),0 0 18px rgba(89,34,9,.3);animation-duration:15s;animation-direction:reverse;}
.orb:nth-child(3){inset:62px;border-color:rgba(89,34,9,.75);  box-shadow:0 0 8px rgba(89,34,9,.6), 0 0 18px rgba(89,34,9,.32);animation-duration:9s;}
.orb:nth-child(4){inset:98px;border-color:rgba(229,138,69,.7);   box-shadow:0 0 8px rgba(229,138,69,.55),0 0 18px rgba(229,138,69,.3);animation-duration:5s;animation-direction:reverse;}
.orb-dot{position:absolute;width:9px;height:9px;border-radius:50%;top:-4.5px;left:50%;transform:translateX(-50%);box-shadow:0 0 6px currentColor,0 0 14px currentColor,0 0 26px currentColor;}
@keyframes spin{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}
.orb-core{position:absolute;inset:106px;border-radius:50%;background:radial-gradient(circle at 36% 34%,#ffffff 0%,#fff6d0 14%,#E58A45 42%,#E58A45 72%,#E58A45 100%);animation:pglow 2s ease-in-out infinite;z-index:2;}
.orb-core::after{content:'';position:absolute;inset:-90%;border-radius:50%;background:linear-gradient(to right,transparent 0%,rgba(255,246,208,.85) 49.3%,rgba(255,246,208,.85) 50.7%,transparent 100%),linear-gradient(to bottom,transparent 0%,rgba(255,246,208,.85) 49.3%,rgba(255,246,208,.85) 50.7%,transparent 100%);mix-blend-mode:screen;-webkit-mask-image:radial-gradient(circle,black 12%,transparent 62%);mask-image:radial-gradient(circle,black 12%,transparent 62%);pointer-events:none;animation:flare-spin 24s linear infinite;}
@keyframes flare-spin{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}
@keyframes pglow{0%,100%{box-shadow:0 0 8px 2px rgba(229,138,69,.6),0 0 20px 6px rgba(229,138,69,.35),0 0 44px 14px rgba(229,138,69,.18);opacity:.9;}50%{box-shadow:0 0 12px 3px rgba(229,138,69,.8),0 0 30px 10px rgba(229,138,69,.5),0 0 60px 20px rgba(229,138,69,.28);opacity:1;}}
.load-steps{display:flex;flex-direction:column;gap:10px;text-align:center;}
.load-step{font-family:var(--fm);font-size:11px;letter-spacing:2px;color:rgba(48,22,7,0.75);transition:color .5s;display:flex;align-items:center;gap:10px;justify-content:center;}
.load-step.active{color:var(--cyan);text-shadow:0 0 20px var(--cyan);}
.load-step.done{color:var(--gold);}
.ls-dot{width:5px;height:5px;border-radius:50%;background:currentColor;flex-shrink:0;}
.load-name{font-family:var(--fd);font-size:clamp(14px,3vw,24px);color:var(--gold);text-align:center;opacity:.7;letter-spacing:2px;}

/* Janma Kundali form: responsive type scale (Cinzel heading, DM Sans body), scoped to .bc-form */
.bc-form .bc-eyebrow{font-size:15px;}
@media (max-width:480px){.bc-form .bc-orn{display:none;}}
.bc-form .bc-h1{font-family:Cinzel,Georgia,serif;font-weight:600;font-size:clamp(24px,2.4vw,30px);line-height:1.2;letter-spacing:.03em;text-transform:uppercase;}
.bc-form .bc-sub{font-size:15px;line-height:1.5;}
.bc-form .bc-intro{font-size:14px;line-height:1.5;}
.bc-form .bc-input{font-size:16px;padding:10px 14px;min-height:46px;}
.bc-form .ratna-input{font-size:16px;min-height:46px;}
.bc-form .ratna-option{font-size:15.5px;}
.bc-form .bc-submit{font-size:15px;padding:13px;}
@media (min-width:1024px){
  .bc-form .bc-input{font-size:15px;padding:8px 12px;min-height:42px;}
  .bc-form .ratna-input{font-size:15px;min-height:42px;}
}
/* Short laptop screens (720-768px tall, or scaled displays): trim vertical space a little */
@media (min-width:640px) and (max-height:780px){
  .bc-form{padding-top:44px!important;padding-bottom:40px!important;}
  .bc-form .bc-h1{font-size:clamp(22px,2.1vw,26px);}
  .bc-form .bc-eyebrow{font-size:14px;}
  .bc-form .bc-input{padding:7px 12px;min-height:40px;}
  .bc-form .ratna-input{min-height:40px;}
  .bc-form .bc-submit{padding:11px;}
}
`;

const styleEl = document.createElement("style");
styleEl.textContent = css;
document.head.appendChild(styleEl);

// ── Data helpers ─────────────────────────────────────────────────────────────
const DAYS   = Array.from({length:31},(_,i)=>i+1);
const YEARS  = Array.from({length:120},(_,i)=>new Date().getFullYear()-i);
const HOURS  = Array.from({length:12},(_,i)=>String(i+1).padStart(2,"0"));
const MINS   = ["00","05","10","15","20","25","30","35","40","45","50","55"];

function getZodiac(d,m){
  const s=[["Capricorn",1,19],["Aquarius",2,18],["Pisces",3,20],["Aries",4,19],["Taurus",5,20],["Gemini",6,20],["Cancer",7,22],["Leo",8,22],["Virgo",9,22],["Libra",10,22],["Scorpio",11,21],["Sagittarius",12,21],["Capricorn",12,31]];
  for(const[z,mo,dy]of s)if(m<mo||(m===mo&&d<=dy))return z;
  return "Capricorn";
}
// Nominatim place search
async function searchPlaces(q){
  if(!q||q.length<2)return[];
  let d;
  try{
    const r=await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=4&addressdetails=1`,{headers:{"Accept-Language":"en"}});
    if(!r.ok)return[];
    d=await r.json();
  }catch{return[];}
  return d.map(x=>({display:x.display_name.split(",").slice(0,3).join(", "),city:x.address?.city||x.address?.town||x.address?.village||x.name,state:x.address?.state||"",country:x.address?.country||"",lat:parseFloat(x.lat),lon:parseFloat(x.lon)}));
}

// ── Starfield ─────────────────────────────────────────────────────────────────
function Starfield(){
  const stars=Array.from({length:140},(_,i)=>({id:i,x:Math.random()*100,y:Math.random()*100,sz:Math.random()*2+.4,d:(Math.random()*4+2).toFixed(1),dl:(Math.random()*6).toFixed(2),op:(Math.random()*.6+.2).toFixed(2)}));
  return <div className="sf">{stars.map(s=><div key={s.id} className="st" style={{left:`${s.x}%`,top:`${s.y}%`,width:s.sz,height:s.sz,"--d":`${s.d}s`,"--dl":`${s.dl}s`,"--op":s.op} as CSSProperties}/>)}</div>;
}

// ── Place input ───────────────────────────────────────────────────────────────
function PlaceInput({value,onChange}){
  const {t:tr}=useTranslation();
  const [q,setQ]=useState(value?.display||"");
  const [res,setRes]=useState([]);
  const [open,setOpen]=useState(false);
  const t=useRef(null);
  const handleChange=e=>{
    const v=e.target.value; setQ(v);
    clearTimeout(t.current);
    if(v.length<2){setRes([]);return;}
    t.current=setTimeout(async()=>{const r=await searchPlaces(v);setRes(r);setOpen(r.length>0);},400);
  };
  const pick=r=>{setQ(r.display);onChange(r);setOpen(false);};
  return(
    <div className="pl-wrap">
      <input id="bc-place" autoComplete="off" className="f-input" value={q} onChange={handleChange} onBlur={()=>setTimeout(()=>setOpen(false),200)} placeholder={tr("birthChart.form.cityPlaceholder")}/>
      {open&&<div className="pl-drop">{res.map((r,i)=><div key={i} className="pl-item" onMouseDown={()=>pick(r)}>{r.display}<small>{r.lat?.toFixed(4)}, {r.lon?.toFixed(4)}</small></div>)}</div>}
    </div>
  );
}

// ── Loading ───────────────────────────────────────────────────────────────────
function Loading({name}){
  const {t}=useTranslation();
  const LSTEPS=[t("birthChart.loading.step1"),t("birthChart.loading.step2"),t("birthChart.loading.step3")];
  return <FullScreenLoader title={name?t("birthChart.loading.titleNamed",{name}):t("birthChart.loading.title")} description={t("birthChart.loading.description")} steps={LSTEPS} testId="birthchart-loader" />;
}

// ── Form ──────────────────────────────────────────────────────────────────────
const emptyForm=()=>({firstName:"",lastName:"",day:"",month:"",year:"",hour:"",min:"",ampm:"AM",place:null,ayanamsa:"icrc" as AyanamsaMode});

const bcInputStyle={
  width:"100%", background:"#FBF5EC", border:"1px solid rgba(89,34,9,0.2)",
  borderBottom:"2px solid rgba(89,34,9,0.5)", borderRadius:10,
  color:"#301607", fontFamily:"'DM Sans', system-ui, sans-serif", outline:"none",
};

function BcDivider(){
  return (
    <div style={{display:"flex", alignItems:"center", gap:12, margin:"9px 0"}}>
      <div style={{flex:1, height:1, background:"rgba(89,34,9,0.3)"}}></div>
      <span style={{color:"#592209", fontSize:14}}>✦</span>
      <div style={{flex:1, height:1, background:"rgba(89,34,9,0.3)"}}></div>
    </div>
  );
}

export default function App(){
  const {t}=useTranslation();
  useFeatureTitle(FEATURES.birthChart);
  const [form,setForm]=useState(emptyForm());
  const [phase,setPhase]=useState("form");
  const [chartData,setChartData]=useState<ChartData | null>(null);
  const [error,setError]=useState("");
  const [placeError,setPlaceError]=useState(undefined);
  const runRef=useRef(0);

  // Scroll offset carries over across phase changes (nothing resets it), so
  // without this the loading/results views can open scrolled down wherever
  // the user had scrolled the (long) form to instead of at the top.
  useEffect(() => { window.scrollTo(0, 0); }, [phase]);

  // Back button returns to form from loading/results phases
  useBackOverride(
    phase !== "form" ? () => { runRef.current++; setPhase("form"); setChartData(null); setError(""); } : null,
    [phase],
  );
  const up=(k,v)=>setForm(f=>({...f,[k]:v}));

  // Saved details fill the EMPTY parts of the form (a draft or typed value is never replaced).
  // The saved 24-hour time is shown as 12-hour hour/minute/AM-PM, exactly, with no rounding.
  const {saveNew}=usePrefill(["name","dateOfBirth","birthTime","birthPlace"],(p)=>{
    setForm(f=>{
      const n={...f};
      if(!f.firstName&&p.firstName){n.firstName=p.firstName;if(!f.lastName&&p.lastName)n.lastName=p.lastName;}
      if(!f.day&&!f.month&&!f.year&&p.dateOfBirth){const[y,m,d]=p.dateOfBirth.split("-").map(Number);n.year=String(y);n.month=String(m);n.day=String(d);}
      if(!f.hour&&!f.min&&p.birthTime){const[hh,mm]=p.birthTime.split(":").map(Number);n.hour=String(hh%12||12).padStart(2,"0");n.min=String(mm).padStart(2,"0");n.ampm=hh>=12?"PM":"AM";}
      if(!f.place&&p.birthPlace)n.place=toPlaceResult(p.birthPlace);
      return n;
    });
  });

  const generate=useCallback(async()=>{
    if(phase!=="form")return; // ignore double submits
    setError("");
    const day=+form.day, month=+form.month, year=+form.year;
    if(!form.firstName.trim()||!form.day||!form.month||!form.year){
      setError(i18n.t("birthChart.form.errFirstName"));
      return;
    }
    if(!isValidName(form.firstName)||(form.lastName.trim()&&!isValidName(form.lastName))){
      setError(NAME_FORMAT_MESSAGE);
      return;
    }
    const dt=new Date(year,month-1,day);
    if(dt.getFullYear()!==year||dt.getMonth()!==month-1||dt.getDate()!==day){
      setError(i18n.t("birthChart.form.errDate"));
      return;
    }
    if(dt>new Date()){
      setError(i18n.t("birthChart.form.errFuture"));
      return;
    }
    if(!!form.hour!==!!form.min){
      setError(i18n.t("birthChart.form.errTime"));
      return;
    }
    if(!form.place){
      setPlaceError(i18n.t("birthChart.form.errPlaceLong"));
      setError(i18n.t("birthChart.form.errPlace"));
      return;
    }
    setPlaceError(undefined);
    // Sign-in is asked for only once the form is complete (signed out: keep the form, then run this once).
    if(!requireSignIn(()=>{void generate();}))return;
    saveNew({fullName:[form.firstName.trim(),form.lastName.trim()].filter(Boolean).join(" "),gender:"",dateOfBirth:`${form.year}-${String(form.month).padStart(2,"0")}-${String(form.day).padStart(2,"0")}`,birthTime:form.hour&&form.min?`${String((+form.hour%12)+(form.ampm==="PM"?12:0)).padStart(2,"0")}:${String(form.min).padStart(2,"0")}`:"",birthTimeUnknown:false,birthPlace:form.place});
    const run=++runRef.current;
    setPhase("loading");
    const name=[form.firstName.trim(),form.lastName.trim()].filter(Boolean).join(" ");
    const dob=`${form.year}-${String(form.month).padStart(2,"0")}-${String(form.day).padStart(2,"0")}`;
    const lifePath=getLP(dob);
    const time=form.hour&&form.min?`${form.hour}:${form.min} ${form.ampm}`:"";
    // 12-hour form input -> 24-hour HH:mm for the calculation (12 AM = 00, 12 PM = 12).
    const time24=form.hour&&form.min?`${String((+form.hour%12)+(form.ampm==="PM"?12:0)).padStart(2,"0")}:${String(form.min).padStart(2,"0")}`:null;
    const pl=form.place;
    let kundali;
    try{
      kundali=await kundaliApi.calculate({
        dateOfBirth:dob,timeOfBirth:time24,timeUnknown:time24===null,
        ayanamsa:form.ayanamsa,
        place:{name:pl.name,admin1:pl.admin1,country:pl.country,latitude:pl.latitude,longitude:pl.longitude,timezone:pl.timezone},
      });
    }catch(e){
      if(run!==runRef.current)return;
      setError(e?.message||i18n.t("birthChart.form.errCalc"));
      setPhase("form");
      return;
    }
    if(run!==runRef.current)return; // user went back while loading
    // The Vedic Surya Rashi (sidereal Sun sign) drives the sign text and artwork. On a Sankranti date with no
    // birth time it can be either of two signs; the first is shown and the result says so.
    const zodiac=(kundali.sun.rashi||kundali.sun.candidates[0]).sign;
    setChartData({name,zodiac,lifePath,dob,time,place:pl,kundali});
    setPhase("results");
  },[form,phase]);

  return(
    <div className="bc-app">
      <Starfield/>
      <div className="nb" style={{width:700,height:700,top:"-250px",left:"-200px",background:"radial-gradient(circle,rgba(229,138,69,.1),transparent 70%)","--nd":"20s"} as CSSProperties}/>
      <div className="nb" style={{width:500,height:500,bottom:"5%",right:"-100px",background:"radial-gradient(circle,rgba(89,34,9,.1),transparent 70%)","--nd":"25s"} as CSSProperties}/>
      <div className="nb" style={{width:400,height:400,top:"40%",left:"35%",background:"radial-gradient(circle,rgba(89,34,9,.06),transparent 70%)","--nd":"30s"} as CSSProperties}/>

      {phase==="loading"&&<Loading name={[form.firstName,form.lastName].filter(Boolean).join(" ")}/>}

      <div className="content" style={{display:phase==="loading"?"none":"block"}}>
        {phase==="form"&&(
          <div className="bc-form" style={{maxWidth:720, margin:"0 auto", padding:"56px 24px 56px", fontFamily:"'DM Sans', system-ui, sans-serif"}}>
            <div style={{textAlign:"center", marginBottom:16}}>
              <div style={{display:"flex", alignItems:"center", justifyContent:"center", gap:16, marginBottom:12}}>
                <div className="bc-orn" style={{width:80, height:1, background:"linear-gradient(90deg, transparent, rgba(89,34,9,0.6))"}}></div>
                <div className="bc-eyebrow" style={{color:"#301607", fontStyle:"italic", whiteSpace:"nowrap"}}>
                  <span style={{color:"#592209"}}>✦</span> {FEATURES.birthChart.name} <span style={{color:"#592209"}}>✦</span>
                </div>
                <div className="bc-orn" style={{width:80, height:1, background:"linear-gradient(90deg, rgba(89,34,9,0.6), transparent)"}}></div>
              </div>
              <h1 className="bc-h1" style={{color:"#301607", marginBottom:10}}>
                {t("birthChart.form.heading1")}<br/><span style={{color:"#592209"}}>{t("birthChart.form.heading2")}</span>
              </h1>
              <p className="bc-sub" style={{color:"#301607", fontStyle:"italic", maxWidth:620, margin:"0 auto 4px"}}>{FEATURES.birthChart.subtitle}</p>
              <p className="bc-intro" style={{color:"#301607", fontStyle:"italic"}}>{t("birthChart.form.intro")}</p>
            </div>

            {error&&<div role="alert" style={{background:"rgba(248,113,113,0.08)", border:"1px solid rgba(248,113,113,0.3)", borderRadius:10, padding:"10px 16px", color:"#9B2C1D", fontSize:14, marginBottom:14, textAlign:"center"}}>⚠ {error}</div>}

            <div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:4}}>
              <div>
                <label htmlFor="bc-first" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.firstName")}</label>
                <input id="bc-first" maxLength={60} autoComplete="given-name" className="bc-input" style={bcInputStyle} value={form.firstName} onChange={e=>up("firstName",cleanNameInput(e.target.value))} placeholder={t("birthChart.form.firstNamePh")}/>
              </div>
              <div>
                <label htmlFor="bc-last" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.lastName")} <span style={{opacity:0.6, fontWeight:400}}>{t("birthChart.form.optional")}</span></label>
                <input id="bc-last" maxLength={60} autoComplete="family-name" className="bc-input" style={bcInputStyle} value={form.lastName} onChange={e=>up("lastName", cleanNameInput(e.target.value))} placeholder={t("birthChart.form.lastNamePh")}/>
              </div>
            </div>

            <BcDivider/>

            <div className="grid grid-cols-3 gap-x-3 gap-y-3 sm:grid-cols-6 sm:gap-x-3" style={{marginBottom:4}}>
              <div>
                <label htmlFor="bc-day" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.day")}</label>
                <select id="bc-day" className="bc-input" style={bcInputStyle} value={form.day} onChange={e=>up("day",e.target.value)}>
                  <option value="">{t("birthChart.form.ddPh")}</option>{DAYS.map(d=><option key={d} value={d}>{String(d).padStart(2,"0")}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="bc-month" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.month")}</label>
                <select id="bc-month" className="bc-input" style={bcInputStyle} value={form.month} onChange={e=>up("month",e.target.value)}>
                  <option value="">{t("birthChart.form.mmPh")}</option>{MONTHS.map((m,i)=><option key={m} value={i+1}>{t(`birthChart.months.${i}`,{defaultValue:m})}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="bc-year" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.year")}</label>
                <select id="bc-year" className="bc-input" style={bcInputStyle} value={form.year} onChange={e=>up("year", e.target.value)}>
                  <option value="">{t("birthChart.form.yyyyPh")}</option>{YEARS.map(y=><option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            {/* time of birth: same grid row on sm+ (see wrapper below) */}
            <div className="contents">
              <div>
                <label htmlFor="bc-hour" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.hour")}</label>
                <select id="bc-hour" className="bc-input" style={bcInputStyle} value={form.hour} onChange={e=>up("hour",e.target.value)}>
                  <option value="">{t("birthChart.form.hhPh")}</option>{HOURS.map(h=><option key={h} value={h}>{h}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="bc-min" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.minute")}</label>
                <select id="bc-min" className="bc-input" style={bcInputStyle} value={form.min} onChange={e=>up("min",e.target.value)}>
                  <option value="">{t("birthChart.form.mmPh")}</option>{(form.min&&!MINS.includes(form.min)?[...MINS,form.min].sort():MINS).map(m=><option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="bc-ampm" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.period")}</label>
                <select id="bc-ampm" className="bc-input" style={bcInputStyle} value={form.ampm} onChange={e=>up("ampm",e.target.value)}>
                  <option value="AM">{t("birthChart.form.am")}</option><option value="PM">{t("birthChart.form.pm")}</option>
                </select>
              </div>
            </div>
            </div>
            <div style={{color:"#592209", fontStyle:"italic", fontSize:13, opacity:0.85, marginBottom:0, marginTop:8}}>{t("birthChart.form.timeHint")}</div>

            <BcDivider/>

            <div style={{marginBottom:14}}>
              <label htmlFor="bc-place" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.place")}</label>
              <LocationPicker value={form.place} onSelect={v=>up("place",v)} error={placeError} compactList hideChevron inputId="bc-place"/>
            </div>

            <details className="mb-5 rounded-xl border border-[#592209]/20 px-4 py-3 text-sm text-[#592209]">
              <summary className="cursor-pointer font-semibold">{t("birthChart.calculation.title")}</summary>
              <fieldset className="mt-3 space-y-3">
                <legend className="sr-only">{t("birthChart.calculation.ayanamsa")}</legend>
                {(["icrc", "sweph"] as const).map(mode => (
                  <div key={mode}>
                    <label className="flex items-center gap-2 font-medium">
                      <input type="radio" name="bc-ayanamsa" value={mode}
                        className="accent-[#592209]" checked={form.ayanamsa===mode}
                        aria-describedby={`bc-ayanamsa-${mode}`} onChange={()=>up("ayanamsa",mode)}/>
                      {t(`birthChart.calculation.${mode}`)}
                    </label>
                    <p id={`bc-ayanamsa-${mode}`} className="ml-5 mt-1 text-[#6B4A37]">
                      {t(`birthChart.calculation.${mode}Description`)}
                    </p>
                  </div>
                ))}
              </fieldset>
            </details>

            <button
              onClick={generate}
              className="bc-submit"
              style={{
                width:"100%", background:"#592209", border:"none", borderRadius:40,
                color:"#F5E9D6", fontWeight:700, letterSpacing:"0.05em", textTransform:"uppercase",
                cursor:"pointer", transition:"transform 0.2s ease, box-shadow 0.2s ease",
                boxShadow:"0 0 30px rgba(89,34,9,0.35)",
              }}
              onMouseOver={(e)=>{e.currentTarget.style.transform="translateY(-2px)"; e.currentTarget.style.boxShadow="0 0 40px rgba(255,126,71,0.5)";}}
              onMouseOut={(e)=>{e.currentTarget.style.transform="translateY(0)"; e.currentTarget.style.boxShadow="0 0 30px rgba(255,126,71,0.35)";}}
            >
              {t("birthChart.form.submit")}
            </button>
          </div>
        )}
        {phase==="results"&&chartData&&<KundaliResults data={chartData} onReset={()=>{setPhase("form");setChartData(null);setForm(emptyForm());}}/>}
        {(phase==="form"||phase==="results")&&<BirthChartEducation/>}
      </div>
    </div>
  );
}
