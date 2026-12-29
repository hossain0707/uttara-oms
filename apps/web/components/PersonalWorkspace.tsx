"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { X, UserRound, NotebookPen, BarChart3, BookOpen, ShieldCheck, ChevronDown, ChevronRight, RefreshCw, Languages, Droplet, LogOut, House } from "lucide-react";
import SearchSelect from './SearchSelect';
import AddressFields from './AddressFields';
import catalogs from '@/data/catalogs.json';
import VerifiedBadge from './VerifiedBadge';
import VerificationNotice,{useVerification} from './VerificationNotice';
import ProfileCard from './ProfileCard';
import BrandLogo from './BrandLogo';
import {authClient} from '@/lib/supabase';
import BloodBank from './BloodBank';
import WorkspaceHome from './WorkspaceHome';
import {prepareProfilePhoto} from '@/lib/profile-photo';
import LibraryWorkspace from './LibraryWorkspace';
import {useDailyAutosave} from '@/lib/use-daily-autosave';
import ReportingBook from './ReportingBook';
import {reportMetrics,dailyReportFields,type Reflections, type PersonalReport as Report, type ReportEntry as Entry} from '@/lib/report-book';
import { api, downloadPersonalReport } from "@/lib/api";
export const metrics = reportMetrics;
type Book = { title: string; total_pages: number; completed_pages: number };
type Details = {
  blood_group: string;
  donor_listed: boolean;
  donor_area: string;
  donor_availability: string;
  photo: string;
  identity_type: "" | "NID";
  identity_number: string;
  directory_sharing: boolean;
  full_name: string;
  father_name: string;
  phone: string;
  current_address: string;
  permanent_address: string;
  occupation: string;
  position: string;
  requested_unit_id: string | null;
  category: string;
  joined_on: string | null;
  worker_since: string | null;
  candidate_since: string | null;
  oath_on: string | null;
  books: Book[];
  consent: boolean;
};
type Profile = {
  version: number;
  details: Partial<Details>;
  goals: { metric: string; target: number }[];
  reviewer_assigned: boolean;
};
type Node = {
  id: string;
  parent_id: string | null;
  kind: string;
  name: string;
};
const empty: Details = {
  blood_group: "",
  donor_listed: false,
  donor_area: "",
  donor_availability: "CONTACT_FIRST",
  photo: "",
  identity_type: "",
  identity_number: "",
  directory_sharing: false,
  full_name: "",
  father_name: "",
  phone: "",
  current_address: "",
  permanent_address: "",
  occupation: "",
  position: "",
  requested_unit_id: null,
  category: "",
  joined_on: null,
  worker_since: null,
  candidate_since: null,
  oath_on: null,
  books: [],
  consent: false,
};
const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export default function PersonalWorkspace() {
  const [accountEmail,setAccountEmail]=useState("");
  useEffect(()=>{let active=true;authClient().auth.getSession().then(({data})=>{if(active)setAccountEmail(data.session?.user?.email||"");}).catch(()=>{});return()=>{active=false;};},[]);
  async function drawerSignOut(){try{const {error}=await authClient().auth.signOut();if(error)throw error;window.location.assign("/");}catch{setNotice("Could not sign out. Please try again.");closeMenu();}}
  const [bloodRequest,setBloodRequest]=useState(false);
  const [bloodRequestAction,setBloodRequestAction]=useState(0);
  const [reportSection,setReportSection]=useState("daily");
  const [reportsExpanded,setReportsExpanded]=useState(true);
  const [menuOpen,setMenuOpen]=useState(false);
  const [homeReset,setHomeReset]=useState(0);
  const [libraryReset,setLibraryReset]=useState(0);
  const [homeLanguage,setHomeLanguage]=useState<'en'|'bn'>('en');
  const homePreference='oms-home:'+accountEmail;
  useEffect(()=>{if(!accountEmail)return;try{const v=localStorage.getItem(homePreference+'-language');setHomeLanguage(v==='bn'?'bn':'en');}catch{}},[accountEmail,homePreference]);
  function changeHomeLanguage(value:'en'|'bn'){setHomeLanguage(value);try{localStorage.setItem(homePreference+'-language',value);}catch{}}

  const menuRef=useRef<HTMLDialogElement>(null);
  const toolbarRef=useRef<HTMLDivElement>(null);
  const menuTriggerRef=useRef<HTMLButtonElement>(null);
  const touchStart=useRef<{x:number;y:number}|null>(null);
  const reportSections=[["daily","Daily report"],["monthly","Monthly report"],["evaluation","Evaluation"],["ledger","Daily history"]];
  const sectionLabels:Record<string,string>={home:"Home",blood:"Blood Bank",profile:"My profile",targets:"Targets & books",library:"Library & syllabus",access:"Request permissions"};
  function closeMenu() { if(menuRef.current?.open)menuRef.current.close(); setMenuOpen(false); }
  function openMenu() {
    const dialog=menuRef.current;
    if(!dialog || dialog.open) return;
    dialog.showModal();
    dialog.focus({preventScroll:true});
    setMenuOpen(true);
  }
  function navigateMobile(nextTab:string,section?:string) {
    if(nextTab==="home")setHomeReset(n=>n+1);
    if(nextTab==="library")setLibraryReset(n=>n+1);
    setBloodRequest(false);
    if(nextTab==="edit-profile"){setEditingProfile(true);setTab("profile");}else setTab(nextTab);
    if(section) setReportSection(section);
    setNotice("");
    closeMenu();
    requestAnimationFrame(()=>toolbarRef.current?.scrollIntoView?.({block:"start",behavior:"auto"}));
  }
  useEffect(()=>{
    if(!menuOpen) return;
    const previousOverflow=document.body.style.overflow;
    document.body.style.overflow="hidden";
    const query=window.matchMedia("(max-width: 600px)");
    const resize=()=>{if(!query.matches){menuRef.current?.close();setMenuOpen(false);}};
    query.addEventListener("change",resize);
    return ()=>{document.body.style.overflow=previousOverflow;query.removeEventListener("change",resize);};
  },[menuOpen]);
  const [editingProfile, setEditingProfile] = useState(false);
  const [tab, setTab] = useState("home"),
    [profile, setProfile] = useState<Profile | null>(null),
    [details, setDetails] = useState<Details>(empty),
    [reports, setReports] = useState<Report[]>([]),
    [nodes, setNodes] = useState<Node[]>([]),
    [requests, setRequests] = useState<
      { id: string; role: string; status: string }[]
    >([]);
  const [month, setMonth] = useState(today().slice(0, 7)),
    [entries, setEntries] = useState<Entry[]>([]),
    [summary, setSummary] = useState(""),
    [day, setDay] = useState(today()),
    [values, setValues] = useState<Record<string, string>>({}),
    [notes, setNotes] = useState("");
  const [reflection,setReflection]=useState<Reflections>({achievements:"",incomplete_work:"",next_plan:""});
  const ownDailySave=useRef(false);
  const currentReportMonth=useRef(month);currentReportMonth.current=month;
  const [dayClock,setDayClock]=useState(today());
  useEffect(()=>{let timer:ReturnType<typeof setTimeout>;const tick=()=>{setDayClock(today());const midnight=new Date(today()+"T00:00:00+06:00").getTime()+86400000;timer=setTimeout(tick,Math.max(100,midnight-Date.now()+20));};tick();const visible=()=>{if(!document.hidden){clearTimeout(timer);tick();}};document.addEventListener("visibilitychange",visible);return()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",visible);};},[]);
  const [entryDirty, setEntryDirty] = useState(false);
  const [role, setRole] = useState("UNIT_EDITOR"),
    [scope, setScope] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [consent, setConsent] = useState(false),
    [bookGroup, setBookGroup] = useState("");
  const selected = reports.find((r) => r.month === month + "-01"),
    editable = !selected || ["DRAFT", "RETURNED"].includes(selected.status);
  async function load() {
    try {
      const [p, r, n, a] = await Promise.all([
        api<Profile>("/self/profile"),
        api<{ items: Report[] }>("/self/reports"),
        api<{ items: Node[] }>("/self/organization"),
        api<{ items: { id: string; role: string; status: string }[] }>(
          "/access/my-requests",
        ),
      ]);
      setProfile(p);
      setEditingProfile(!p.details.full_name);
      setDetails({
        ...empty,
        ...Object.fromEntries(
          Object.entries(p.details).filter(([k]) => k in empty),
        ),
      });
      setReports(r.items);
      setNodes(n.items);
      setRequests(a.items);
    } catch (e) {
      setNotice(String(e));
    }
  }
  useEffect(() => {
    const openLibrary = () => { if (window.location.hash === "#library") setTab("library"); };
    openLibrary();
    window.addEventListener("hashchange", openLibrary);
    void load();
    return () => window.removeEventListener("hashchange", openLibrary);
  }, []);
  useEffect(() => {
    if(ownDailySave.current){ownDailySave.current=false;return;}
    const r = reports.find((r) => r.month === month + "-01");
    setEntries(r?.entries || []);
    setSummary(r?.summary || "");
    setReflection({achievements:r?.achievements||"",incomplete_work:r?.incomplete_work||"",next_plan:r?.next_plan||""});
    const selectedDay = month === today().slice(0, 7) ? today() : month + "-01";
    setDay(selectedDay);
    const existing = r?.entries.find(e=>e.day===selectedDay);
    setValues(Object.fromEntries(dailyReportFields.map(m=>[m.key,existing?.[m.key]==null?'':String(existing[m.key])])));
    setNotes(existing?.notes || "");
    setEntryDirty(false);
    setConsent(!!r?.entries.length);
  }, [reports, month]);
  const reportDirty = JSON.stringify(entries)!==JSON.stringify(selected?.entries||[]) || summary!==(selected?.summary||"") || entryDirty || Object.entries(reflection).some(([key,value])=>value!==(selected?.[key as keyof Reflections]||""));
  function chooseDay(value:string) {
    setDay(value);
    const old=entries.find(e=>e.day===value);
    setValues(Object.fromEntries(dailyReportFields.map(m=>[m.key,old?.[m.key]==null?"":String(old[m.key])])));
    setNotes(old?.notes||"");setEntryDirty(false);
  }
  useEffect(()=>{if(!reportDirty)return;const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[reportDirty]);
  async function act(work: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try {
      await work();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  async function saveProfile(reading = false) {
    await act(async () => {
      if (!reading && !details.full_name.trim()) throw new Error("Enter your full name.");
      if (!reading && details.phone) {
        const phone = details.phone.replace(/[\s()\-]/g, "").replace(/^\+?880/, "0");
        if (!/^01[3-9][0-9]{8}$/.test(phone)) throw new Error("Mobile number: use a valid Bangladeshi mobile number, such as 017XXXXXXXX or +88017XXXXXXXX.");
      }
      const books = reading ? details.books.filter((b) => b.title.trim() || b.total_pages || b.completed_pages) : (profile?.details.books || []);
      if (reading) {
        for (const [i, book] of books.entries()) {
          if (!book.title.trim()) throw new Error(`Book ${i + 1}: enter a title or remove the unfinished entry.`);
          if (![book.total_pages, book.completed_pages].every((n) => Number.isInteger(n) && n >= 0 && n <= 100000)) throw new Error(`Book ${i + 1}: page counts must be whole numbers from 0 to 100000.`);
          if (book.total_pages && book.completed_pages > book.total_pages) throw new Error(`Book ${i + 1}: completed pages cannot exceed total pages.`);
        }
      }
      const saved = await api<Profile>("/self/profile", {
          method: "PUT",
          body: JSON.stringify({
            section: reading ? "reading" : "profile",
            expected_version: profile?.version || 0,
            details: reading ? { ...empty, ...Object.fromEntries(Object.entries(profile?.details || {}).filter(([k]) => k in empty)), books: books.map((b) => ({...b, title: b.title.trim()})), consent: details.consent } : { ...details, books },
          }),
        });
      setProfile(saved);
      if (reading) setDetails((d) => ({ ...d, books: saved.details.books || [] }));
      else { setDetails(d=>({...empty,...saved.details,books:d.books}));setEditingProfile(false); }
      setNotice(reading ? "Reading progress saved." : "Profile saved.");
    });
  }
  async function saveReport(submit: boolean) {
    await act(async () => {
      if (entryDirty) throw new Error("Wait for daily auto-save or press Save Report before saving the monthly evaluation.");
      const r = await api<Report>("/self/reports", {
        method: "PUT",
        body: JSON.stringify({
          month: month + "-01",
          expected_version: selected?.version || 0,
          entries,
          summary,
          ...reflection,
          submit,
          consent,
        }),
      });
      setReports((old) => [r, ...old.filter((x) => x.id !== r.id)]);
      setNotice(
        submit ? "Report submitted to your assigned reviewer." : "Draft saved.",
      );
    });
  }
  const dailyEditable=editable&&day===dayClock;
  const dailySave=useDailyAutosave({active:tab==="reports",editable:dailyEditable,consent,profileConsented:!!profile?.details.consent,dirty:entryDirty,day,values,notes,report:selected,onSaved:r=>{ownDailySave.current=true;if(currentReportMonth.current+"-01"===r.month)setEntries(r.entries);setReports(old=>[r,...old.filter(x=>x.id!==r.id)]);},onClean:()=>setEntryDirty(false)});
  function addDay(e:FormEvent){e.preventDefault();void dailySave.save(true);}
  function reloadSaved() {
    if(window.confirm("Reload saved workspace data? Unsaved edits will be discarded.")) {setNotice(""); void load();}
  }
  const field = (key: keyof Details, label: string, type = "text") => key === "occupation" || key === "position" ? <SearchSelect key={key} label={label} placeholder={key === "occupation" ? "e.g. Teacher" : "e.g. Ward secretary"} value={String(details[key] || "")} maxLength={160} items={key === "occupation" ? catalogs.occupations : catalogs.positions} onChange={value=>setDetails(d=>({...d,[key]:value}))} /> : key === "current_address" || key === "permanent_address" ? <AddressFields key={key} label={label} value={String(details[key] || "")} onChange={value=>setDetails(d=>({...d,[key]:value}))} /> : (
    <div className="form-field" key={key}>
      <label htmlFor={key}>{label}</label>
      <input
        id={key}
        className="input"
        type={type}
        maxLength={key === "full_name" || key === "father_name" ? 200 : key === "phone" ? 40 : 1000}
        placeholder={key === "phone" ? "01XXXXXXXXX or +8801XXXXXXXXX" : undefined}
        value={String(details[key] || "")}
        onChange={(e) =>
          setDetails((d) => ({
            ...d,
            [key]: e.target.value || (type === "date" ? null : ""),
          }))
        }
      />
    </div>
  );
  const verification=useVerification();
  return (
    <section className="personal-workspace">
      <VerificationNotice value={verification.value} onRead={id=>{void api(`/verification/notices/${id}/read`,{method:"POST"}).then(()=>verification.setValue(v=>v?{...v,notices:v.notices.filter(n=>n.id!==id)}:v)).catch(()=>setNotice("Could not dismiss notification. Please retry."));}}/>
      <h1 className="workspace-desktop-intro">My workspace</h1>
      <p className="workspace-desktop-intro">
        Your private profile, reports and targets. Organizational records
        require a separately approved role.
      </p>
      <div className={"workspace-mobile-toolbar "+(tab==="home"?"workspace-home-toolbar":"")} ref={toolbarRef}>
        <div className="workspace-current-section">{tab==="home"?<div className="workspace-home-brand"><BrandLogo/><strong>Jamat Uttara Model</strong></div>:<strong>{tab==="reports"?(reportSections.find(([key])=>key===reportSection)?.[1]||"Reports"):sectionLabels[tab]}</strong>}</div>
        {tab==="home"?<label className="home-language-picker"><Languages size={17}/><span className="sr-only">Homepage language</span><select aria-label="Homepage language" value={homeLanguage} onChange={e=>changeHomeLanguage(e.target.value as 'en'|'bn')}><option value="en">English</option><option value="bn">বাংলা</option></select></label>:<button type="button" className="workspace-refresh" aria-label="Reload saved data" title="Reload saved data" disabled={busy} onClick={reloadSaved}><RefreshCw size={19}/><span>Reload saved data</span></button>}
      </div>
      <dialog id="workspace-menu" tabIndex={-1} autoFocus ref={menuRef} className="workspace-drawer" aria-labelledby="workspace-menu-title"
        onClose={()=>{setMenuOpen(false);if(window.matchMedia("(max-width: 600px)").matches)menuTriggerRef.current?.focus({preventScroll:true});}}
        onClick={event=>{if(event.target===event.currentTarget){const bounds=event.currentTarget.getBoundingClientRect();if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)closeMenu();}}}
        onTouchStart={event=>{const touch=event.touches[0];touchStart.current=touch?{x:touch.clientX,y:touch.clientY}:null;}}
        onTouchEnd={event=>{const start=touchStart.current,touch=event.changedTouches[0];touchStart.current=null;if(start&&touch&&start.x-touch.clientX>72&&Math.abs(start.y-touch.clientY)<48)closeMenu();}}
        onTouchCancel={()=>{touchStart.current=null;}}>
        <div className="workspace-drawer-header"><div className="workspace-drawer-brand"><BrandLogo/><h2 id="workspace-menu-title">Jamat Uttara Model</h2></div><button type="button" className="workspace-drawer-close" aria-label="Close workspace menu" onClick={closeMenu}><span aria-hidden="true"><BrandLogo/></span></button></div>
        <nav className="workspace-side-menu" aria-label="Workspace sections"><span className="workspace-nav-caption">Personal workspace</span><button type="button" aria-current={tab==="home"?"page":undefined} onClick={()=>navigateMobile("home")}><House size={20}/><span>Home</span></button>
          <button type="button" aria-current={tab==="profile"?"page":undefined} onClick={()=>navigateMobile("profile")}><UserRound size={20}/><span>My profile</span></button>
          <button type="button" className={tab==="reports"?"workspace-reports-active":undefined} aria-expanded={reportsExpanded} aria-controls="workspace-report-menu" onClick={()=>setReportsExpanded(v=>!v)}><NotebookPen size={20}/><span>Reports</span>{reportsExpanded?<ChevronDown size={18}/>:<ChevronRight size={18}/>}</button>
          <div id="workspace-report-menu" className="workspace-submenu" hidden={!reportsExpanded}>
            {reportSections.map(([key,label])=><button type="button" key={key} aria-current={tab==="reports"&&reportSection===key?"page":undefined} onClick={()=>navigateMobile("reports",key)}><span>{label}</span></button>)}
          </div>
          <button type="button" aria-current={tab==="targets"?"page":undefined} onClick={()=>navigateMobile("targets")}><BarChart3 size={20}/><span>Targets &amp; books</span></button>
          <button type="button" aria-current={tab==="library"?"page":undefined} onClick={()=>navigateMobile("library")}><BookOpen size={20}/><span>Library &amp; syllabus</span></button>
          <button type="button" aria-current={tab==="access"?"page":undefined} onClick={()=>navigateMobile("access")}><ShieldCheck size={20}/><span>Request permissions</span></button>
          <div className="workspace-community"><span className="workspace-nav-caption">Community services</span><button type="button" className="workspace-blood-link" aria-current={tab==="blood"?"page":undefined} onClick={()=>navigateMobile("blood")}><Droplet size={20}/><span>Blood Bank</span></button></div>
        </nav><div className="workspace-drawer-account"><div className="workspace-account-identity"><div className="workspace-account-avatar">{profile?.details.photo?<img src={profile.details.photo} alt="" width={44} height={44}/>:<UserRound size={24}/>}</div><div><strong>{profile?.details.full_name||"My account"}<VerifiedBadge verified={verification.value?.verified}/></strong><span>{accountEmail}</span></div></div><button type="button" className="secondary-btn" onClick={()=>void drawerSignOut()}><LogOut size={18}/>Sign out</button></div>
      </dialog>
      <div className="mobile-workspace-layout"><div className="workspace-selected-content">
      <div className="personal-tabs" role="tablist" aria-label="My workspace">
        {[
          ["home", "Home"],
          ["profile", "My profile"],
          ["reports", "Daily & monthly reports"],
          ["targets", "Targets & books"],
          ["library", "Library & syllabus"],
          ["access", "Request permissions"],
          ["blood", "Blood Bank"],
        ].map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => { setTab(id); setNotice(""); }}
          >
            {label}
          </button>
        ))}
      </div>
      {profile&&<WorkspaceHome language={homeLanguage} preferenceKey={homePreference} homeReset={homeReset} verified={verification.value?.verified} onMenu={openMenu} menuOpen={menuOpen} menuTriggerRef={menuTriggerRef} activeTab={tab} name={profile.details.full_name||""} photo={profile.details.photo} reports={reports} goals={profile.goals} onNavigate={navigateMobile} onRequestBlood={()=>{navigateMobile("blood");setBloodRequest(true);setBloodRequestAction(n=>n+1);}}/>}
      {tab === "blood" && <BloodBank requestAction={bloodRequest?bloodRequestAction:0} initialView={bloodRequest?"create":"home"} onProfile={()=>{setTab("profile");setEditingProfile(true);}}/>}
      {tab === "library" && <LibraryWorkspace resetKey={libraryReset} category={details.category} books={details.books} canAdd={!!profile?.details.consent && !busy} onAdd={book=>setDetails(d=>({...d,books:[...d.books,book]}))} onManage={()=>setTab("targets")} onSaved={()=>{void api<Profile>("/self/profile").then(p=>setProfile(p)).catch(()=>setNotice("Learning saved. Reload profile before saving other changes."));}}/>}
      {notice && (
        <div className={notice.includes("saved.") ? "success-msg" : "alert"} role="status">
          {notice}
        </div>
      )}
      {!profile ? (
        <div><p>{notice ? "Your workspace could not be loaded." : "Loading your workspace…"}</p>{notice && <button onClick={() => void load()}>Retry loading workspace</button>}</div>
      ) : (
        <>
          {tab === "profile" && !editingProfile && <ProfileCard privateView profile={{...profile.details,verified:verification.value?.verified,unit:nodes.find(n=>n.id===profile.details.requested_unit_id)?.name}} onEdit={()=>{setEditingProfile(true);setNotice("");}}/>}
          {tab === "profile" && editingProfile && (
            <form
              className="panel"
              onSubmit={(e) => {
                e.preventDefault();
                void saveProfile();
              }}
            >
              <h2>Personal profile</h2>
              <p>
                Self-reported details do not change your official category,
                counts or permissions.
              </p>
              <div className="photo-editor">
                {details.photo ? <img src={details.photo} alt="Profile photo preview"/> : <span>No photo added</span>}
                <div><label htmlFor="profile-photo">Profile photo</label><input id="profile-photo" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void act(async()=>{const photo=await prepareProfilePhoto(file);setDetails(d=>({...d,photo}));});}}/><p className="hint">JPG, PNG or WebP, up to 5 MB. Your photo is cropped to a square.</p>{details.photo&&<button type="button" disabled={busy} className="secondary-btn" onClick={()=>setDetails(d=>({...d,photo:""}))}>Remove photo</button>}</div>
              </div>
              <div className="form-grid">
                <h3 className="form-field full">1. Personal information</h3>
                {field("full_name", "Full name")}
                {field("father_name", "Father’s name")}
                {field("phone", "Mobile number", "tel")}
                <label className="form-field">Blood group<select className="select" value={details.blood_group} onChange={e=>setDetails(d=>({...d,blood_group:e.target.value}))}><option value="">Don’t know / not provided</option>{["A+","A-","B+","B-","AB+","AB-","O+","O-"].map(g=><option key={g}>{g}</option>)}</select></label>
                <fieldset className="address-fields"><legend>Blood donor directory</legend><label className="checkbox-row"><input type="checkbox" checked={details.donor_listed} onChange={e=>setDetails(d=>({...d,donor_listed:e.target.checked}))}/>List me as a blood donor and share my name, blood group, donor area and phone with signed-in users.</label><AddressFields blood required={details.donor_listed} label="Public donor area" value={details.donor_area} onChange={donor_area=>setDetails(d=>({...d,donor_area}))}/><label>Availability<select className="select" value={details.donor_availability} onChange={e=>setDetails(d=>({...d,donor_availability:e.target.value}))}><option value="CONTACT_FIRST">Contact first</option><option value="AVAILABLE">Available</option><option value="UNAVAILABLE">Temporarily unavailable</option></select></label><p className="hint">Save your profile to update the directory. Uncheck donor listing at any time to remove your contact listing.</p></fieldset>
                <div className="form-field full"><label htmlFor="identity_number">Bangladesh National ID (NID) number</label><input id="identity_number" className="input" inputMode="numeric" maxLength={17} placeholder="10, 13 or 17 digit NID number" value={details.identity_number || ""} onChange={e=>setDetails(d=>({...d,identity_type:e.target.value ? "NID" : "", identity_number:e.target.value.replace(/\\D/g,"")}))}/><p className="hint">Optional. Stored securely and visible only to you, the Master Admin and Thana Admin.</p></div>
                <h3 className="form-field full">2. Occupation & responsibility</h3>
                {field("occupation", "Occupation")}
                {field("position", "Responsibility / position")}
                {field("current_address", "Current address")}
                {field("permanent_address", "Permanent address")}
                <div className="form-field">
                  <label htmlFor="profile-unit">Requested unit</label>
                  <select
                    id="profile-unit"
                    className="select"
                    value={details.requested_unit_id || ""}
                    onChange={(e) =>
                      setDetails((d) => ({
                        ...d,
                        requested_unit_id: e.target.value || null,
                      }))
                    }
                  >
                    <option value="">Not assigned</option>
                    {nodes
                      .filter((n) => n.kind === "UNIT")
                      .map((n) => (
                        <option key={n.id} value={n.id}>
                          {nodes.find((w) => w.id === n.parent_id)?.name} /{" "}
                          {n.name}
                        </option>
                      ))}
                  </select>
                </div>
                {!nodes.some((n) => n.kind === "UNIT") && <p>No active units have been configured. You can save your profile without a unit; ask an administrator to create units under the wards.</p>}
                <div className="form-field">
                  <label htmlFor="profile-category">
                    Self-reported category
                  </label>
                  <select
                    id="profile-category"
                    className="select"
                    value={details.category}
                    onChange={(e) =>
                      setDetails((d) => ({ ...d, category: e.target.value }))
                    }
                  >
                    {[
                      ["", "Not specified"],
                      ["RUKON", "Rukon — রুকন"],
                      ["WORKER", "Worker — কর্মী"],
                      ["ASSOCIATE", "Associate — সহযোগী"],
                      ["SUPPORTER", "Supporter — সমর্থক"],
                    ].map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <h3 className="form-field full">3. Organizational dates</h3>
                {field("joined_on", "Joining date", "date")}
                {field("worker_since", "Worker enrollment date", "date")}
                {field("candidate_since", "Rukon candidate date", "date")}
                {field("oath_on", "Oath date", "date")}
              </div>
              <label className="consent">
                <input
                  type="checkbox"
                  required
                  checked={details.consent}
                  onChange={(e) =>
                    setDetails((d) => ({ ...d, consent: e.target.checked }))
                  }
                />{" "}
                I consent to storing my profile information, photo and voluntary prayer, study and
                organizational reports. Authorized Thana administrators may find my basic profile summary. My assigned responsible person may
                review submitted reports and profile details. Main
                administrators manage assignments.
              </label>
              <label className="consent"><input type="checkbox" checked={details.directory_sharing} onChange={e=>setDetails(d=>({...d,directory_sharing:e.target.checked}))}/> Show my photo in authorized people search. My personal reports stay private.</label>
              <div className="profile-form-actions"><button className="primary-btn" disabled={busy}>Save my profile</button>{profile.details.full_name&&<button type="button" className="secondary-btn" disabled={busy} onClick={()=>{setDetails(d=>({...empty,...profile.details,books:d.books}));setEditingProfile(false);setNotice("");}}>Cancel editing</button>}</div>
            </form>
          )}
          {tab === "reports" && <ReportingBook dailyEditable={dailyEditable} dailySaveState={dailySave.state} dailySaveError={dailySave.message} dailySavedAt={dailySave.lastSaved||selected?.daily_states?.[day]?.saved_at} onDailyRetry={()=>void dailySave.save(false)} mobileSection={reportSection} onMobileSectionChange={setReportSection} month={month} onMonth={setMonth} day={day} onDay={chooseDay} entries={entries} values={values}
              onValue={(key,value)=>{setValues(v=>({...v,[key]:value}));setEntryDirty(true);}} notes={notes} onNotes={value=>{setNotes(value);setEntryDirty(true);}}
              summary={summary} onSummary={setSummary} reflection={reflection} onReflection={(key,value)=>setReflection(old=>({...old,[key]:value}))} selected={selected} goals={selected?.goals ?? profile.goals}
              editable={editable} busy={busy} consent={consent} onConsent={setConsent} profileConsented={!!profile.details.consent}
              reviewerAssigned={profile.reviewer_assigned} entryDirty={entryDirty} dirty={reportDirty}
              onAdd={addDay} onRemove={date=>{if(date!==today())return;setEntries(old=>old.filter(e=>e.day!==date));if(day===date){setValues({});setNotes("");setEntryDirty(false);}}}
              onSave={submit=>void saveReport(submit)} onDownload={ext=>{if(selected)void act(()=>downloadPersonalReport(selected.id,ext));}}/>}
          {tab === "targets" && (
            <div className="panel">
              <h2>Monthly targets</h2>
              <label htmlFor="target-month">Target reporting month</label>
              <input id="target-month" className="input" type="month" max={today().slice(0,7)} value={month} onChange={(e) => {if(e.target.value && (!reportDirty || window.confirm("Discard unsaved report changes and switch month?"))) setMonth(e.target.value);}} />
              <p>
                Targets are assigned by the main administrator. Reaching them
                never automatically changes your category.
              </p>
              {profile.goals.length ? (
                <div className="form-grid">
                  {profile.goals.map((g) => {
                    const m = metrics.find((m) => m.key === g.metric),
                      actual = selected?.totals[g.metric] || 0;
                    return (
                      <div className="target-card" key={g.metric}>
                        <strong>{m?.label}</strong>
                        <p>
                          {actual} / {g.target} {m?.unit} ({month})
                        </p>
                        <progress
                          value={Math.min(actual, g.target)}
                          max={g.target}
                        />
                        <p>
                          {Math.max(0, g.target - actual)} remaining ·{" "}
                          {selected?.entered_days || 0} days reported
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p>No targets assigned yet.</p>
              )}
              <h2>My reading list</h2>
              <p>Save your profile and consent first. Reading progress is saved separately from profile edits. Completely empty new book rows are ignored.</p>
              <label htmlFor="book-topic">Book section</label>
              <select id="book-topic" className="select" value={bookGroup} onChange={e=>setBookGroup(e.target.value)}><option value="">All sections</option>{[...new Set(catalogs.books.map(b=>b.group))].map(g=><option key={g} value={g}>{g.split(' / ')[0]}</option>)}</select>
              <p className="hint">Titles transcribed from your supplied syllabus photos. Confirm the exact title and edition; a custom title is allowed. Reading a book does not automatically change membership category.</p>
              {details.books.map((b, i) => (
                <div className="book-row" key={i}>
                  <SearchSelect label={"Book title"} placeholder="e.g. Islam Porichiti" value={b.title} items={catalogs.books.filter(x=>!bookGroup||x.group===bookGroup)} onChange={value=>setDetails(d=>({...d,books:d.books.map((x,j)=>j===i?{...x,title:value}:x)}))} />
                  {(["total_pages", "completed_pages"] as const).map((k) => (
                    <label key={k}>
                      {k === "total_pages" ? "Total pages" : "Pages completed"}
                      <input
                        className="input"
                        type="number"
                        min={0}
                        max={100000}
                        value={b[k]}
                        onChange={(e) =>
                          setDetails((d) => ({
                            ...d,
                            books: d.books.map((x, j) =>
                              j === i
                                ? { ...x, [k]: Number(e.target.value) }
                                : x,
                            ),
                          }))
                        }
                      />
                    </label>
                  ))}
                  <button
                    onClick={() =>
                      setDetails((d) => ({
                        ...d,
                        books: d.books.filter((_, j) => j !== i),
                      }))
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
              <div className="form-actions">
                <button
                  disabled={details.books.length >= 100}
                  onClick={() =>
                    setDetails((d) => ({
                      ...d,
                      books: [
                        ...d.books,
                        { title: "", total_pages: 0, completed_pages: 0 },
                      ],
                    }))
                  }
                >
                  Add book
                </button>
                <button
                  disabled={busy || !profile.details.consent}
                  onClick={() => void saveProfile(true)}
                >
                  Save reading progress
                </button>
              </div>
            </div>
          )}
          {tab === "access" && (
            <div className="panel">
              <h2>Request a responsible-person role</h2>
              <p>
                Your personal workspace works without administrative permission.
                Organizational access requires main administrator approval and
                an authenticator.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void act(async () => {
                    await api("/access/apply", {
                      method: "POST",
                      body: JSON.stringify({
                        role,
                        scope_node_id: role === "THANA_VIEWER" ? null : scope,
                      }),
                    });
                    setRequests((await api<{items: {id:string;role:string;status:string}[]}>("/access/my-requests")).items);
                    setNotice("Request sent to the main administrator.");
                  });
                }}
              >
                <div className="form-grid">
                  <div className="form-field">
                    <label htmlFor="requested-role">Requested role</label>
                    <select
                      id="requested-role"
                      className="select"
                      value={role}
                      onChange={(e) => {
                        setRole(e.target.value);
                        setScope("");
                      }}
                    >
                      <option value="UNIT_EDITOR">
                        Unit responsible person
                      </option>
                      <option value="WARD_ADMIN">Ward administrator</option>
                      <option value="THANA_VIEWER">Thana report viewer</option>
                    </select>
                  </div>
                  {role !== "THANA_VIEWER" && (
                    <div className="form-field">
                      <label htmlFor="requested-scope">Ward / unit</label>
                      <select
                        id="requested-scope"
                        className="select"
                        required
                        value={scope}
                        onChange={(e) => setScope(e.target.value)}
                      >
                        <option value="">Select scope</option>
                        {nodes
                          .filter(
                            (n) =>
                              n.kind ===
                              (role === "WARD_ADMIN" ? "WARD" : "UNIT"),
                          )
                          .map((n) => (
                            <option key={n.id} value={n.id}>
                              {n.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}
                </div>
                <button className="primary-btn" disabled={busy}>
                  Request permission
                </button>
              </form>
              <h3>My requests</h3>
              {requests.map((r) => (
                <p key={r.id}>
                  {r.role.replaceAll("_", " ")} · {r.status}
                </p>
              ))}
              {!requests.length && <p>No permission requests yet.</p>}
            </div>
          )}
        </>
      )}
    </div></div></section>
  );
}
