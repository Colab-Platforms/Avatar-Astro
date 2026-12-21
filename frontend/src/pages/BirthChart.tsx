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
import { KundaliIntro } from "@/features/kundali/KundaliLanding";
import KundaliLearn from "@/features/kundali/KundaliLearn";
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
  --void:#FCEAE1; --deep:#FFF8F3; --glass:rgba(84, 32, 46,0.05);
  --gb:rgba(84, 32, 46,0.05); --gold:#f5c518; --gold2:#ffaa00;
  --pur:#54202e; --pink:#B96F58; --cyan:#722E40; --green:#2F6B3A;
  --fd:Cinzel, Georgia, serif; --fb:'DM Sans', system-ui, sans-serif; --fm:'DM Sans', system-ui, sans-serif;
}
*{box-sizing:border-box;margin:0;padding:0;}
.bc-app{min-height:100vh;background:var(--void);color:#45232a;font-family:var(--fb);font-size:17px;overflow-x:hidden;position:relative;}

/* Stars */
.sf{position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden;}
.st{position:absolute;border-radius:50%;background:rgba(84, 32, 46,0.25);animation:twk var(--d) ease-in-out infinite;animation-delay:var(--dl);opacity:var(--op);}
@keyframes twk{0%,100%{opacity:var(--op);transform:scale(1);}50%{opacity:.05;transform:scale(.4);}}

/* Nebula */
.nb{position:fixed;border-radius:50%;filter:blur(90px);pointer-events:none;z-index:0;animation:drft var(--nd,20s) ease-in-out infinite alternate;}
@keyframes drft{from{transform:translate(0,0) scale(1);}to{transform:translate(30px,25px) scale(1.08);}}

.content{position:relative;z-index:1;}

/* ── FORM ── */
.form-wrap{max-width:600px;margin:0 auto;padding:60px 20px 80px;}
.form-head{text-align:center;margin-bottom:48px;}
.form-tag{font-family:var(--fm);font-size:10px;letter-spacing:6px;color:var(--cyan);text-transform:uppercase;margin-bottom:14px;}
.form-h1{font-family:var(--fd);font-size:clamp(20px,4vw,40px);font-weight:900;color:var(--gold);line-height:1.2;margin-bottom:10px;text-shadow:0 0 40px rgba(185, 111, 88,.4);}
.form-sub{color:#54202e;font-style:italic;font-size:16px;}

.f-card{background:var(--glass);border:1px solid var(--gb);border-radius:20px;padding:32px 28px;backdrop-filter:blur(16px);}
.f-field{margin-bottom:20px;}
.f-label{font-family:var(--fm);font-size:10px;letter-spacing:3px;color:#54202e;text-transform:uppercase;display:block;margin-bottom:8px;}
.f-input{width:100%;background:#FFF8F3;border:1px solid rgba(84, 32, 46,0.05);border-bottom:2px solid rgba(84, 32, 46,.5);border-radius:10px;padding:14px 18px;color:#45232a;font-family:'DM Sans', system-ui, sans-serif;font-size:16px;outline:none;transition:border .3s,box-shadow .3s;}
.f-input:focus{border-color:#54202e;box-shadow:0 0 0 3px rgba(84, 32, 46,.15);}
.f-input::placeholder{color:rgba(69, 35, 42,0.72);}
.f-input option{background:#FFF8F3;}
.drow{display:grid;grid-template-columns:2fr 2fr 3fr;gap:8px;}
.trow{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;}
.f-hint{font-size:13px;color:rgba(69, 35, 42,0.75);margin-top:5px;font-style:italic;}

/* Name input */
.name-row{display:grid;grid-template-columns:1fr 1fr;gap:12px;}
@media(max-width:500px){.name-row,.drow,.trow{grid-template-columns:1fr;}}

/* Place autocomplete */
.pl-wrap{position:relative;}
.pl-drop{position:absolute;top:calc(100% + 6px);left:0;right:0;background:#FFF8F3;border:1px solid rgba(84, 32, 46,.4);border-radius:10px;z-index:100;overflow:hidden;box-shadow:0 20px 60px rgba(84, 32, 46,0.2);}
.pl-item{padding:10px 14px;cursor:pointer;font-size:15px;transition:background .2s;border-bottom:1px solid rgba(84, 32, 46,0.2);}
.pl-item:hover{background:rgba(84, 32, 46,.2);}
.pl-item small{display:block;font-size:11px;color:#54202e;margin-top:2px;font-family:var(--fm);}

/* Generate btn */
.gen-btn{width:100%;margin-top:8px;padding:18px;background:linear-gradient(135deg,var(--gold),var(--gold2));border:none;border-radius:12px;color:#FCEAE1;font-family:var(--fd);font-size:13px;letter-spacing:2px;font-weight:700;cursor:pointer;text-transform:uppercase;transition:transform .2s,box-shadow .3s;position:relative;overflow:hidden;}
.gen-btn:hover{transform:translateY(-2px);box-shadow:0 20px 60px rgba(185, 111, 88,.35);}
.gen-btn:active{transform:translateY(0);}
.err-box{background:rgba(84, 32, 46,.1);border:1px solid rgba(84, 32, 46,.3);border-radius:10px;padding:12px 16px;color:#54202e;font-family:var(--fm);font-size:12px;letter-spacing:1px;margin-bottom:16px;text-align:center;}

/* ── LOADING ── */
.load-screen{position:fixed;inset:0;background:var(--void);z-index:300;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:36px;}
.load-cosmos{width:240px;height:240px;position:relative;}
.orb{position:absolute;border-radius:50%;border:1.5px solid transparent;animation:spin linear infinite;}
.orb:nth-child(1){inset:0;   border-color:rgba(84, 32, 46,.8); box-shadow:0 0 8px rgba(84, 32, 46,.55),0 0 18px rgba(84, 32, 46,.3);animation-duration:22s;}
.orb:nth-child(2){inset:28px;border-color:rgba(84, 32, 46,.7);  box-shadow:0 0 8px rgba(84, 32, 46,.55),0 0 18px rgba(84, 32, 46,.3);animation-duration:15s;animation-direction:reverse;}
.orb:nth-child(3){inset:62px;border-color:rgba(84, 32, 46,.75);  box-shadow:0 0 8px rgba(84, 32, 46,.6), 0 0 18px rgba(84, 32, 46,.32);animation-duration:9s;}
.orb:nth-child(4){inset:98px;border-color:rgba(185, 111, 88,.7);   box-shadow:0 0 8px rgba(185, 111, 88,.55),0 0 18px rgba(185, 111, 88,.3);animation-duration:5s;animation-direction:reverse;}
.orb-dot{position:absolute;width:9px;height:9px;border-radius:50%;top:-4.5px;left:50%;transform:translateX(-50%);box-shadow:0 0 6px currentColor,0 0 14px currentColor,0 0 26px currentColor;}
@keyframes spin{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}
.orb-core{position:absolute;inset:106px;border-radius:50%;background:radial-gradient(circle at 36% 34%,#ffffff 0%,#fff6d0 14%,#B96F58 42%,#B96F58 72%,#B96F58 100%);animation:pglow 2s ease-in-out infinite;z-index:2;}
.orb-core::after{content:'';position:absolute;inset:-90%;border-radius:50%;background:linear-gradient(to right,transparent 0%,rgba(255,246,208,.85) 49.3%,rgba(255,246,208,.85) 50.7%,transparent 100%),linear-gradient(to bottom,transparent 0%,rgba(255,246,208,.85) 49.3%,rgba(255,246,208,.85) 50.7%,transparent 100%);mix-blend-mode:screen;-webkit-mask-image:radial-gradient(circle,black 12%,transparent 62%);mask-image:radial-gradient(circle,black 12%,transparent 62%);pointer-events:none;animation:flare-spin 24s linear infinite;}
@keyframes flare-spin{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}
@keyframes pglow{0%,100%{box-shadow:0 0 8px 2px rgba(185, 111, 88,.6),0 0 20px 6px rgba(185, 111, 88,.35),0 0 44px 14px rgba(185, 111, 88,.18);opacity:.9;}50%{box-shadow:0 0 12px 3px rgba(185, 111, 88,.8),0 0 30px 10px rgba(185, 111, 88,.5),0 0 60px 20px rgba(185, 111, 88,.28);opacity:1;}}
.load-steps{display:flex;flex-direction:column;gap:10px;text-align:center;}
.load-step{font-family:var(--fm);font-size:11px;letter-spacing:2px;color:rgba(69, 35, 42,0.75);transition:color .5s;display:flex;align-items:center;gap:10px;justify-content:center;}
.load-step.active{color:var(--cyan);text-shadow:0 0 20px var(--cyan);}
.load-step.done{color:var(--gold);}
.ls-dot{width:5px;height:5px;border-radius:50%;background:currentColor;flex-shrink:0;}
.load-name{font-family:var(--fd);font-size:clamp(14px,3vw,24px);color:var(--gold);text-align:center;opacity:.7;letter-spacing:2px;}

/* Janma Kundali form: 48px controls, DM Sans, clear hover / focus / error / disabled states (scoped to .bc-form) */
.bc-form .bc-input{font-size:15px;padding:10px 14px;min-height:48px;transition:border-color .15s,box-shadow .15s,background-color .15s;}
.bc-form .ratna-input{font-size:15px;min-height:48px;}
.bc-form .ratna-option{font-size:15px;}
.bc-form .bc-input:hover:not(:disabled){border-color:rgba(84,32,46,.55)!important;background:#FFFAF6!important;}
.bc-form .bc-input:focus-visible{outline:none;border-color:#54202e!important;box-shadow:0 0 0 3px rgba(185,111,88,.4);}
.bc-form .bc-input[aria-invalid="true"]{border-color:#9B2C1D!important;background:#FFF6F1!important;}
.bc-form .bc-input[aria-invalid="true"]:focus-visible{box-shadow:0 0 0 3px rgba(155,44,29,.25);}
.bc-form .bc-submit{font-size:15px;min-height:52px;padding:12px;}
.bc-form .bc-submit:hover:not(:disabled){background:#722E40!important;}
.bc-form .bc-submit:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(185,111,88,.55);}
.bc-form .bc-submit:disabled{opacity:.65;cursor:not-allowed;}
@media (max-width:480px){.bc-form .bc-input{font-size:16px;}.bc-form .ratna-input{font-size:16px;}}
`;

const styleEl = document.createElement("style");
styleEl.textContent = css;
document.head.appendChild(styleEl);

// ── Data helpers ─────────────────────────────────────────────────────────────
const DAYS   = Array.from({length:31},(_,i)=>i+1);
const YEARS  = Array.from({length:120},(_,i)=>new Date().getFullYear()-i);
const HOURS  = Array.from({length:12},(_,i)=>String(i+1).padStart(2,"0"));
const MINS   = ["00","05","10","15","20","25","30","35","40","45","50","55"];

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
  width:"100%", background:"#FFF8F3", border:"1px solid rgba(84, 32, 46,0.2)",
  borderBottom:"2px solid rgba(84, 32, 46,0.5)", borderRadius:10,
  color:"#45232a", fontFamily:"'DM Sans', system-ui, sans-serif", outline:"none",
};

function BcDivider(){
  return (
    <div style={{display:"flex", alignItems:"center", gap:12, margin:"9px 0"}}>
      <div style={{flex:1, height:1, background:"rgba(84, 32, 46,0.3)"}}></div>
      
      <div style={{flex:1, height:1, background:"rgba(84, 32, 46,0.3)"}}></div>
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
    // The Janma Rashi (Chandra Rashi: the sidereal Moon sign) drives the sign text and artwork. With no exact birth time
    // the Moon can be in more than one sign; the first is shown and the result says so.
    const zodiac=(kundali.moon.rashi||kundali.moon.candidates[0]||kundali.sun.rashi||kundali.sun.candidates[0]).sign;
    setChartData({name,zodiac,lifePath,dob,time,place:pl,kundali});
    setPhase("results");
  },[form,phase]);

  return(
    <div className="bc-app">
      <Starfield/>
      <div className="nb" style={{width:700,height:700,top:"-250px",left:"-200px",background:"radial-gradient(circle,rgba(185, 111, 88,.1),transparent 70%)","--nd":"20s"} as CSSProperties}/>
      <div className="nb" style={{width:500,height:500,bottom:"5%",right:"-100px",background:"radial-gradient(circle,rgba(84, 32, 46,.1),transparent 70%)","--nd":"25s"} as CSSProperties}/>
      <div className="nb" style={{width:400,height:400,top:"40%",left:"35%",background:"radial-gradient(circle,rgba(84, 32, 46,.06),transparent 70%)","--nd":"30s"} as CSSProperties}/>

      {phase==="loading"&&<Loading name={[form.firstName,form.lastName].filter(Boolean).join(" ")}/>}

      <div className="content" style={{display:phase==="loading"?"none":"block"}}>
        {phase==="form"&&(
          <>
          <div className="bc-form" style={{maxWidth:1280, margin:"0 auto", padding:"56px 24px 16px", fontFamily:"'DM Sans', system-ui, sans-serif"}}>
            <div className="grid items-start gap-x-12 gap-y-6 lg:grid-cols-[45fr_55fr]">
              {/* left: eyebrow, heading, one short description, then the artwork (below the form on tablets, hidden on phones) */}
              <div className="lg:col-start-1 lg:row-start-1"><KundaliIntro/></div>
              <figure className="order-3 mx-auto hidden w-full max-w-[22rem] sm:block lg:order-none lg:col-start-1 lg:row-start-2 lg:max-w-[28rem]" style={{margin:0}}>
                <img
                  src="/images/kundali/janma-kundali-hero.webp"
                  srcSet="/images/kundali/janma-kundali-hero-640.webp 640w, /images/kundali/janma-kundali-hero.webp 1200w"
                  sizes="(min-width: 1024px) 28rem, 22rem"
                  alt="A hand-drawn Janma Kundali on aged paper, with a brass diya, old astrology books and burgundy flowers"
                  width={1200}
                  height={900}
                  loading="eager"
                  decoding="async"
                  style={{display:"block",width:"100%",height:"auto",aspectRatio:"4 / 3",objectFit:"cover",WebkitMaskImage:"linear-gradient(to right,transparent,#000 9%,#000 91%,transparent),linear-gradient(to bottom,transparent,#000 9%,#000 91%,transparent)",maskImage:"linear-gradient(to right,transparent,#000 9%,#000 91%,transparent),linear-gradient(to bottom,transparent,#000 9%,#000 91%,transparent)",WebkitMaskComposite:"source-in",maskComposite:"intersect"}}
                />
              </figure>

              {/* right: the existing birth-details form */}
              <div className="bc-card order-2 lg:order-none lg:col-start-2 lg:row-start-1 lg:row-span-2" style={{background:"#FFF4EC", border:"1px solid rgba(84, 32, 46,0.2)", borderRadius:20, padding:"22px 28px", boxShadow:"0 16px 44px rgba(84, 32, 46,0.1), 0 2px 6px rgba(84, 32, 46,0.05)"}}>
                <h2 style={{fontFamily:"Cinzel, Georgia, serif", fontWeight:600, fontSize:22, lineHeight:1.25, letterSpacing:".02em", color:"#54202e", marginBottom:4}}>{t("birthChart.form.cardTitle")}</h2>
                <p style={{color:"#722E40", fontSize:14.5, lineHeight:1.5, marginBottom:16}}>{t("birthChart.form.cardIntro")}</p>

                {error&&<div role="alert" style={{background:"rgba(248,113,113,0.08)", border:"1px solid rgba(155,44,29,0.35)", borderRadius:10, padding:"10px 14px", color:"#9B2C1D", fontSize:14, marginBottom:14}}>⚠ {error}</div>}

                <fieldset style={{border:0, padding:0, margin:"0 0 13px"}}>
                  <legend style={{fontFamily:"'DM Sans', system-ui, sans-serif", fontSize:11.5, fontWeight:700, letterSpacing:".14em", textTransform:"uppercase", color:"#8E4F43", marginBottom:8}}>{t("birthChart.form.groupName")}</legend>
                  <div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:12}}>
                    <div>
                      <label htmlFor="bc-first" style={{display:"block", color:"#54202e", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.firstName")}</label>
                      <input id="bc-first" maxLength={60} autoComplete="given-name" aria-invalid={!!error&&!form.firstName.trim()} className="bc-input" style={bcInputStyle} value={form.firstName} onChange={e=>up("firstName",cleanNameInput(e.target.value))} placeholder={t("birthChart.form.firstNamePh")}/>
                    </div>
                    <div>
                      <label htmlFor="bc-last" style={{display:"block", color:"#54202e", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.lastName")} <span style={{opacity:0.6, fontWeight:400}}>{t("birthChart.form.optional")}</span></label>
                      <input id="bc-last" maxLength={60} autoComplete="family-name" className="bc-input" style={bcInputStyle} value={form.lastName} onChange={e=>up("lastName", cleanNameInput(e.target.value))} placeholder={t("birthChart.form.lastNamePh")}/>
                    </div>
                  </div>
                </fieldset>

                <fieldset style={{border:0, padding:0, margin:"0 0 13px"}}>
                  <legend style={{fontFamily:"'DM Sans', system-ui, sans-serif", fontSize:11.5, fontWeight:700, letterSpacing:".14em", textTransform:"uppercase", color:"#8E4F43", marginBottom:8}}>{t("birthChart.form.groupDob")}</legend>
                  <div style={{display:"grid", gridTemplateColumns:"1fr 1.2fr 1.3fr", gap:12}}>
                    <div>
                      <label htmlFor="bc-day" style={{display:"block", color:"#54202e", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.day")}</label>
                      <select id="bc-day" aria-invalid={!!error&&!form.day} className="bc-input" style={bcInputStyle} value={form.day} onChange={e=>up("day",e.target.value)}>
                        <option value="">{t("birthChart.form.ddPh")}</option>{DAYS.map(d=><option key={d} value={d}>{String(d).padStart(2,"0")}</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="bc-month" style={{display:"block", color:"#54202e", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.month")}</label>
                      <select id="bc-month" aria-invalid={!!error&&!form.month} className="bc-input" style={bcInputStyle} value={form.month} onChange={e=>up("month",e.target.value)}>
                        <option value="">{t("birthChart.form.mmPh")}</option>{MONTHS.map((m,i)=><option key={m} value={i+1}>{t(`birthChart.months.${i}`,{defaultValue:m})}</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="bc-year" style={{display:"block", color:"#54202e", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.year")}</label>
                      <select id="bc-year" aria-invalid={!!error&&!form.year} className="bc-input" style={bcInputStyle} value={form.year} onChange={e=>up("year", e.target.value)}>
                        <option value="">{t("birthChart.form.yyyyPh")}</option>{YEARS.map(y=><option key={y} value={y}>{y}</option>)}
                      </select>
                    </div>
                  </div>
                </fieldset>

                <fieldset style={{border:0, padding:0, margin:"0 0 13px"}}>
                  <legend style={{fontFamily:"'DM Sans', system-ui, sans-serif", fontSize:11.5, fontWeight:700, letterSpacing:".14em", textTransform:"uppercase", color:"#8E4F43", marginBottom:8}}>{t("birthChart.form.groupTime")}</legend>
                  <div style={{display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:12}}>
                    <div>
                      <label htmlFor="bc-hour" style={{display:"block", color:"#54202e", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.hour")}</label>
                      <select id="bc-hour" aria-invalid={!!error&&!!form.min&&!form.hour} className="bc-input" style={bcInputStyle} value={form.hour} onChange={e=>up("hour",e.target.value)}>
                        <option value="">{t("birthChart.form.hhPh")}</option>{HOURS.map(h=><option key={h} value={h}>{h}</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="bc-min" style={{display:"block", color:"#54202e", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.minute")}</label>
                      <select id="bc-min" aria-invalid={!!error&&!!form.hour&&!form.min} className="bc-input" style={bcInputStyle} value={form.min} onChange={e=>up("min",e.target.value)}>
                        <option value="">{t("birthChart.form.mmPh")}</option>{(form.min&&!MINS.includes(form.min)?[...MINS,form.min].sort():MINS).map(m=><option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="bc-ampm" style={{display:"block", color:"#54202e", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.period")}</label>
                      <select id="bc-ampm" className="bc-input" style={bcInputStyle} value={form.ampm} onChange={e=>up("ampm",e.target.value)}>
                        <option value="AM">{t("birthChart.form.am")}</option><option value="PM">{t("birthChart.form.pm")}</option>
                      </select>
                    </div>
                  </div>
                  <p style={{color:"#805B58", fontSize:12.5, lineHeight:1.45, marginTop:8}}>{t("birthChart.form.timeHint")}</p>
                </fieldset>

                <div style={{marginBottom:18}}>
                  <label htmlFor="bc-place" style={{display:"block", color:"#54202e", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.place")}</label>
                  <LocationPicker value={form.place} onSelect={v=>up("place",v)} error={placeError} compactList hideChevron inputId="bc-place"/>
                </div>

                <button
                  onClick={generate}
                  disabled={phase!=="form"}
                  aria-busy={phase!=="form"}
                  className="bc-submit"
                  style={{
                    width:"100%", background:"#54202e", border:"none", borderRadius:40,
                    color:"#FCEAE1", fontWeight:700, letterSpacing:"0.05em", textTransform:"uppercase",
                    cursor:"pointer", transition:"background-color 0.2s ease, transform 0.2s ease",
                    boxShadow:"0 8px 22px rgba(84, 32, 46,0.28)",
                  }}
                >
                  {t("birthChart.form.submit")}
                </button>
              </div>
            </div>
          </div>
          <KundaliLearn/>
          </>
        )}
        {phase==="results"&&chartData&&<KundaliResults data={chartData} onReset={()=>{setPhase("form");setChartData(null);setForm(emptyForm());}}/>}
        {(phase==="form"||phase==="results")&&<BirthChartEducation/>}
      </div>
    </div>
  );
}
