/* Flowork – poradniki wideo (YouTube). Aby dodać nowy film, wpisz jego ID z YouTube w polu "yt". */
(function(){
var V=[
{k:"01_Panel_Poznaj_panel",g:"panel",t:"Poznaj panel – pierwsze kroki",d:"1:33",yt:"mEYM5gKVMdw",a:["panel","start"]},
{k:"02_Panel_Pulpit_i_foldery",g:"panel",t:"Pulpit i foldery",d:"1:15",yt:"3rsU--RRp0I",a:["pulpit"]},
{k:"03_Panel_Wysylanie_linku",g:"panel",t:"Wysyłanie ćwiczenia uczniom",d:"1:46",yt:"BR_JiSJh9MU",a:["link"]},
{k:"04_Panel_Klasy_i_wyniki",g:"panel",t:"Klasy i wyniki uczniów",d:"2:07",yt:"PrdgegfXwk4",a:["k-klasy","wyniki"]},
{k:"05_Panel_Biblioteka_kosz_ustawienia",g:"panel",t:"Biblioteka, kosz i ustawienia",d:"1:46",yt:"p_AdqljofDs",a:["biblioteka","ustawienia","k-kosz"]},
{k:"10_Cwiczenie_Tekst_z_lukami",g:"cw",t:"Tekst z lukami",d:"4:45",yt:"JEK2V2caTS4",a:["t-luki"]},
{k:"11_Cwiczenie_Quiz",g:"cw",t:"Quiz",d:"4:11",yt:"tKRxIijCjdA",a:["t-quiz"]},
{k:"12_Cwiczenie_Slowka",g:"cw",t:"Słówka",d:"2:44",yt:"Ri-NVvX7_NQ",a:["t-slowka"]},
{k:"13_Cwiczenie_Krzyzowka",g:"cw",t:"Krzyżówka",d:"1:59",yt:"_KykHOWY_Ao",a:["t-krzyzowka"]},
{k:"14_Cwiczenie_Dialogi",g:"cw",t:"Dialogi",d:"1:32",yt:"jb80iTuFKWs",a:["t-dialogi"]},
{k:"15_Cwiczenie_Rozsypanka",g:"cw",t:"Rozsypanka",d:"1:37",yt:"",a:["t-zdania"]},
{k:"16_Cwiczenie_Dopasuj",g:"cw",t:"Dopasuj",d:"1:46",yt:"",a:["t-dopasuj"]},
{k:"17_Cwiczenie_Prawda_Falsz",g:"cw",t:"Prawda / fałsz",d:"1:09",yt:"",a:["t-pf"]},
{k:"18_Cwiczenie_Test",g:"cw",t:"Test",d:"2:13",yt:"",a:["t-test"]},
{k:"19_Cwiczenie_Wykreslanka",g:"cw",t:"Wykreślanka",d:"1:56",yt:"",a:["t-wykreslanka"]},
{k:"20_Gry_Jak_przygotowac",g:"gra",t:"Jak przygotować grę",d:"1:42",yt:"",a:["g-wspolne"]},
{k:"21_Gra_Kosmos",g:"gra",t:"Kosmos",d:"0:55",yt:"",a:["g-kosmos"]},
{k:"22_Gra_Memory",g:"gra",t:"Memory",d:"1:06",yt:"",a:["g-memory"]},
{k:"23_Gra_Bloki",g:"gra",t:"Bloki",d:"1:09",yt:"",a:["g-bloki"]},
{k:"24_Gra_Noc_zombie",g:"gra",t:"Noc zombie",d:"1:10",yt:"",a:["g-zombie"]},
{k:"25_Gra_Skoczek",g:"gra",t:"Skoczek",d:"1:03",yt:"",a:["g-skoczek"]},
{k:"26_Gra_Plansza",g:"gra",t:"Plansza",d:"3:59",yt:"",a:[]},
{k:"30_Na_zywo_Quiz_live",g:"live",t:"Quiz live",d:"2:57",yt:"",a:["live-start"]},
{k:"31_Na_zywo_Wyscig",g:"live",t:"Wyścig",d:"2:04",yt:"",a:[]},
{k:"32_Na_zywo_Wieza",g:"live",t:"Wieża",d:"1:56",yt:"",a:[]},
{k:"33_Na_zywo_Druzyny",g:"live",t:"Drużyny",d:"2:06",yt:"",a:[]},
{k:"34_Na_zywo_Zloto",g:"live",t:"Złoto",d:"2:04",yt:"",a:[]},
{k:"Flowork_Kurs_Panel",g:"kurs",t:"Panel nauczyciela – cały poradnik",d:"8:28",yt:"",a:[]},
{k:"Flowork_Kurs_Cwiczenia_i_gry",g:"kurs",t:"Wszystkie ćwiczenia i gry",d:"46:13",yt:"",a:[]},
{k:"Flowork_Kurs_pelny",g:"kurs",t:"Cały kurs Flowork",d:"54:42",yt:"",a:[]}
];
var G=[["panel","Panel nauczyciela"],["cw","Ćwiczenia"],["gra","Gry"],["live","Na żywo w klasie"],["kurs","Całe kursy w jednym filmie"]];
var css=".fwv{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:18px}"+
".fwc{display:block;text-align:left;border:1px solid var(--line,#e7e4ee);background:var(--card,#fff);color:var(--ink,#16132b);border-radius:16px;overflow:hidden;cursor:pointer;padding:0;font:inherit;transition:transform .15s,box-shadow .15s;width:100%}"+
".fwc:hover{transform:translateY(-3px);box-shadow:0 12px 30px rgba(40,20,120,.18)}"+
".fwc .im{position:relative;aspect-ratio:16/9;background:#140a33}.fwc img{width:100%;height:100%;object-fit:cover;display:block}"+
".fwc .pl{position:absolute;inset:0;margin:auto;width:58px;height:58px;border-radius:50%;background:rgba(255,255,255,.92);display:grid;place-items:center;box-shadow:0 6px 20px rgba(0,0,0,.35)}"+
".fwc .pl:after{content:'';margin-left:5px;border-left:18px solid #6340ff;border-top:11px solid transparent;border-bottom:11px solid transparent}"+
".fwc .du{position:absolute;right:8px;bottom:8px;background:rgba(0,0,0,.78);color:#fff;font:700 12px/1 system-ui;padding:4px 7px;border-radius:6px}"+
".fwc .tx{padding:11px 14px 13px;font-weight:700;font-size:15px;line-height:1.3}"+
".fwc.soon{cursor:default;opacity:.55}.fwc.soon:hover{transform:none;box-shadow:none}.fwc.soon .pl{display:none}"+
".fwc.soon .du{background:#6340ff}"+
".fwin{display:flex;gap:14px;align-items:center;margin:10px 0 16px;padding:10px;border:1px solid var(--line,#e7e4ee);border-radius:14px;background:var(--soft,#f1eeff);cursor:pointer;width:100%;max-width:520px;font:inherit;color:var(--ink,#16132b);text-align:left}"+
".fwin img{width:150px;aspect-ratio:16/9;object-fit:cover;border-radius:9px;flex:none}.fwin b{display:block;font-size:15px}.fwin span{font-size:13px;color:var(--mut,#6b6880)}"+
".fwin:hover{border-color:var(--acc,#6340ff)}"+
".fwm{position:fixed;inset:0;z-index:999;background:rgba(8,5,25,.85);display:flex;align-items:center;justify-content:center;padding:16px}"+
".fwm .bx{width:min(1100px,100%);aspect-ratio:16/9;background:#000;border-radius:14px;overflow:hidden;position:relative}"+
".fwm iframe{width:100%;height:100%;border:0}.fwm .x{position:absolute;top:-46px;right:0;background:#fff;border:0;border-radius:99px;width:38px;height:38px;font-size:22px;cursor:pointer}"+
".fwm .bx{overflow:visible}.fwm iframe{border-radius:14px}"+
".fwh{font:700 22px/1.2 'Fraunces',Georgia,serif;margin:34px 0 14px}";
var st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
function esc(s){return s.replace(/[&<"]/g,function(c){return{"&":"&amp;","<":"&lt;",'"':"&quot;"}[c]})}
function open(v){if(!v.yt)return;var m=document.createElement("div");m.className="fwm";
m.innerHTML='<div class="bx"><button class="x" aria-label="Zamknij">×</button><iframe src="https://www.youtube-nocookie.com/embed/'+v.yt+'?autoplay=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="'+esc(v.t)+'"></iframe></div>';
function cl(){m.remove();document.removeEventListener("keydown",k)}function k(e){if(e.key=="Escape")cl()}
m.addEventListener("click",function(e){if(e.target==m||e.target.className=="x")cl()});document.addEventListener("keydown",k);document.body.appendChild(m)}
function card(v){var b=document.createElement("button");b.type="button";b.className="fwc"+(v.yt?"":" soon");
b.innerHTML='<div class="im"><img loading="lazy" src="/filmy-img/'+v.k+'.webp" alt=""><span class="pl"></span><span class="du">'+(v.yt?v.d:"Wkrótce")+'</span></div><div class="tx">'+esc(v.t)+'</div>';
b.onclick=function(){open(v)};return b}
window.FwFilmy={list:V,open:open};
function init(){
document.querySelectorAll("[data-filmy]").forEach(function(el){var w=el.getAttribute("data-filmy");
 if(w=="all"){G.forEach(function(g){var h=document.createElement("h2");h.className="fwh";h.id="f-"+g[0];h.textContent=g[1];el.appendChild(h);
  var d=document.createElement("div");d.className="fwv";V.filter(function(v){return v.g==g[0]}).forEach(function(v){d.appendChild(card(v))});el.appendChild(d)})}
 else{var d=document.createElement("div");d.className="fwv";w.split(",").forEach(function(k){V.forEach(function(v){if(v.k.indexOf(k)==0)d.appendChild(card(v))})});el.appendChild(d)}});
if(document.body.hasAttribute("data-filmy-inline")){V.forEach(function(v){if(!v.yt)return;v.a.forEach(function(id){var s=document.getElementById(id);if(!s)return;
 var h=/^H[1-4]$/.test(s.tagName)?s:s.querySelector("h2,h3");if(!h||h.nextElementSibling&&h.nextElementSibling.classList.contains("fwin"))return;
 var b=document.createElement("button");b.type="button";b.className="fwin";b.innerHTML='<img loading="lazy" src="/filmy-img/'+v.k+'.webp" alt=""><div><b>▶ Zobacz film: '+esc(v.t)+'</b><span>'+v.d+' • krok po kroku</span></div>';
 b.onclick=function(){open(v)};h.insertAdjacentElement("afterend",b)})})}}
if(document.readyState=="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
