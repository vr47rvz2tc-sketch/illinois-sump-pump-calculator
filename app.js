window.CALC_CONFIG={"storms": {"light": {"name": "Light seepage / snowmelt", "value": 100}, "central": {"name": "Central Illinois — heavy spring rain", "value": 600}, "centralSevere": {"name": "Central Illinois — severe storm after saturated ground", "value": 1200}, "north": {"name": "Northern Illinois — heavy spring rain", "value": 900}, "northSevere": {"name": "Northern Illinois — severe storm / rapid thaw", "value": 1500}}, "pumps": {"third": {"name": "1/3 HP AC sump pump", "gph": 2400, "amps": 7, "volts": 120, "pf": 0.85, "shutoff": 25}, "half": {"name": "1/2 HP AC sump pump", "gph": 3600, "amps": 9.5, "volts": 120, "pf": 0.85, "shutoff": 30}, "threequarter": {"name": "3/4 HP AC sump pump", "gph": 4800, "amps": 12, "volts": 120, "pf": 0.85, "shutoff": 35}, "dc": {"name": "12V DC dedicated backup pump", "gph": 1200, "amps": 15, "volts": 12, "pf": 1, "shutoff": 20}}};

(function(){
"use strict";
const $=id=>document.getElementById(id);
const form=$("calc-form");
if(!form) return;
const cfg=window.CALC_CONFIG;
const n=(v,d=1)=>Number.isFinite(v)?v.toLocaleString("en-US",{maximumFractionDigits:d,minimumFractionDigits:0}):"—";
const money=v=>v.toLocaleString("en-US",{style:"currency",currency:"USD"});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function set(id,v){const el=$(id);if(el)el.value=String(v);}
function read(){
 const v={},errors=[];
 form.querySelectorAll("[data-input]").forEach(el=>{
   el.removeAttribute("aria-invalid");
   if(el.type==="checkbox"){v[el.id]=el.checked;return;}
   if(el.type!=="number"){v[el.id]=el.value;return;}
   const inactive=el.closest("[data-active]")?.getAttribute("data-active")==="false";
   const x=el.value.trim()===""?NaN:Number(el.value);
   const min=el.min===""?-Infinity:Number(el.min),max=el.max===""?Infinity:Number(el.max);
   let bad=!Number.isFinite(x)||x<min||x>max;
   if(!bad&&el.dataset.integer==="true"&&!Number.isInteger(x))bad=true;
   if(bad&&!inactive){
      const label=form.querySelector('label[for="'+el.id+'"]');
      errors.push((label?label.textContent.trim():el.id)+" must be "+(el.dataset.integer==="true"?"a whole number ":"a number ")+"from "+min+" to "+max+".");
      el.setAttribute("aria-invalid","true");
   }
   v[el.id]=x;
 });
 return {v,errors};
}
function table(headers,rows,selected=-1){
 return '<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+
 rows.map((r,i)=>'<tr'+(i===selected?' class="selected"':'')+'>'+r.map(c=>'<td>'+esc(c)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
}
function render(){
 if(window.syncVisibility)window.syncVisibility();
 const {v,errors}=read();
 if(!errors.length&&window.extraValidate)errors.push(...window.extraValidate(v));
 const err=$("errors");
 if(errors.length){
   err.hidden=false;err.innerHTML="<strong>Check your inputs</strong><ul>"+errors.map(e=>"<li>"+esc(e)+"</li>").join("")+"</ul>";
   $("result-body").hidden=true;window.lastResult=null;return;
 }
 err.hidden=true;err.innerHTML="";
 const r=window.calculate(v);
 window.lastResult=r;
 $("result-body").hidden=false;
 $("result-label").textContent=r.label;
 $("result-big").textContent=r.big;
 $("result-sub").textContent=r.sub;
 $("metrics").innerHTML=r.metrics.map(m=>'<div class="metric"><dt>'+esc(m[0])+'</dt><dd>'+esc(m[1])+'</dd></div>').join("");
 $("notices").innerHTML=(r.notices||[]).map(t=>'<p class="notice">'+esc(t)+'</p>').join("");
 $("comparison").innerHTML=r.comparisons||"";
}
window.startCalc=function(){
 form.addEventListener("input",e=>{if(window.onChange)window.onChange(e.target.id,e.type);render();});
 form.addEventListener("change",e=>{render();});
 form.addEventListener("submit",e=>{e.preventDefault();render();});
 form.addEventListener("reset",()=>setTimeout(()=>{if(window.onReset)window.onReset();render();},0));
 $("print")?.addEventListener("click",()=>window.print());
 render();
};
Object.assign(window,{ui:{$,set,n,money,esc,table,render,cfg}});
})();


(function(){
const {$,set,n,money,table}=ui,cfg=ui.cfg;
window.syncVisibility=()=>{
 const dc=$("pumpPower").value==="dc";
 for(const id of ["pf","inverter"]){$(id).closest(".field").hidden=dc;$(id).closest(".field").setAttribute("data-active",String(!dc));}
 $("preset-note").textContent="Storm and pump presets are example planning values. Replace them with measured inflow and the specifications on your pump's performance curve.";
};
window.onChange=id=>{
 if(id==="storm"&&cfg.storms[$("storm").value])set("inflow",cfg.storms[$("storm").value].value);
 if(id==="inflow")set("storm","custom");
 if(id==="pump"&&cfg.pumps[$("pump").value]){
   const p=cfg.pumps[$("pump").value];
   set("rated",p.gph);set("amps",p.amps);set("pf",p.pf);set("shutoff",p.shutoff);set("pumpPower",p.volts===12?"dc":"ac");
 }
 if(["rated","amps","pf","shutoff","pumpPower"].includes(id))set("pump","custom");
 if(id==="chemistry")set("dod",$("chemistry").value==="li"?85:50);
};
window.calculate=v=>{
 const dc=v.pumpPower==="dc";
 const flow=v.head>=v.shutoff?0:v.rated*(v.shutoff-v.head)/(v.shutoff-10);
 const pumpWatts=(dc?12:120)*v.amps*(dc?1:v.pf);
 const batteryPumpWatts=pumpWatts/(dc?1:v.inverter/100);
 const canKeepUp=v.inflow===0||(flow>0&&v.inflow<=flow);
 const duty=v.inflow===0?0:canKeepUp?v.inflow/flow:1;
 const avgWatts=duty*batteryPumpWatts+v.standby;
 const nominalWh=v.ah*v.count*12;
 const usableWh=nominalWh*v.dod/100;
 const runtime=avgWatts>0?usableWh/avgWatts:Infinity;
 const cycles=canKeepUp?(v.inflow===0?0:runtime*v.inflow/v.cycleGal):0;
 const requiredAh=avgWatts*v.target/(12*v.dod/100);
 const continuous=usableWh/(batteryPumpWatts+v.standby);
 const notices=[];
 if(!canKeepUp)notices.push(flow===0?"The total head is at or above the pump's shutoff head. This pump cannot discharge water.":"Water is entering the pit faster than this pump can remove it. The pit will overflow even while the pump runs continuously.");
 else if(duty>.8)notices.push("The pump would run more than 80% of the time. Allow extra capacity for heavier inflow or a partially blocked discharge.");
 if(canKeepUp&&runtime<v.target)notices.push("This battery bank does not cover your desired "+n(v.target,1)+"-hour outage. Add battery capacity or arrange another backup.");
 if(!dc)notices.push("Check inverter surge capacity: an AC sump pump can draw two to three times its running power when starting. The battery, fuse and cables must also support the starting current.");
 if(v.chemistry==="li")notices.push("Many LiFePO4 batteries cannot be charged below freezing unless they have built-in low-temperature protection or heating.");
 const wpAvailable=v.supply==="municipal"&&v.pressure>=40;
 const wpOk=wpAvailable&&v.wpFlow>=v.inflow;
 const cityPerHour=wpAvailable?v.inflow*v.ratio:0;
 let wpStatus=!wpAvailable?(v.supply==="well"?"Unavailable during an outage: a private well needs power to maintain pressure.":"Unavailable: this comparison assumes at least 40 psi of municipal pressure."):wpOk?"Can keep up while municipal pressure remains available.":"Municipal water is available, but this water-powered pump cannot keep up with the inflow.";
 const fmtTime=t=>Number.isFinite(t)?n(t,1)+" hours":"Unlimited";
 const liWh=nominalWh*.85,agmWh=nominalWh*.5;
 const chemTime=wh=>avgWatts>0?wh/avgWatts:Infinity;
 const batteryRows=[
 ["LiFePO4 at 85%",n(liWh,0)+" Wh",canKeepUp?fmtTime(chemTime(liWh)):"Cannot keep up"],
 ["AGM at 50%",n(agmWh,0)+" Wh",canKeepUp?fmtTime(chemTime(agmWh)):"Cannot keep up"]
 ];
 const wpRows=[
 ["Status",canKeepUp?"Can keep up":"Cannot keep up",wpStatus],
 ["Operating limit",canKeepUp?fmtTime(runtime):"Pump undersized",wpAvailable?"Limited by municipal supply":"Not available"],
 ["Municipal water used in 24 h","0 gal",wpOk?n(cityPerHour*24,0)+" gal":"—"],
 ["Municipal water used in 72 h","0 gal",wpOk?n(cityPerHour*72,0)+" gal":"—"],
 ["Water cost for 72 h",money(0),wpOk?money(cityPerHour*72/1000*v.waterPrice):"—"]
 ];
 return {
 label:canKeepUp?"Estimated battery backup runtime":"Pump capacity warning",
 big:canKeepUp?fmtTime(runtime):"Cannot keep up",
 sub:canKeepUp?(v.inflow===0?"No inflow; only standby power is being used.":"At "+n(v.inflow,0)+" gallons per hour entering the pit."):"Continuous battery operation would last about "+n(continuous,1)+" hours, but the pit would still gain water.",
 metrics:[
 ["Pump flow at selected head",n(flow,0)+" GPH"],
 ["Pump duty cycle",n(duty*100,1)+"%"],
 ["Estimated pumping cycles",canKeepUp?(Number.isFinite(cycles)?n(Math.floor(cycles+1e-9),0):"—"):"—"],
 ["Pump running power",n(pumpWatts,0)+" W"],
 ["Usable battery energy",n(usableWh,0)+" Wh"],
 ["Average battery draw",n(avgWatts,1)+" W"],
 ["Battery draw while pumping",n(batteryPumpWatts/12,1)+" A"],
 ["Battery needed for "+n(v.target,1)+" h",canKeepUp?n(requiredAh,1)+" Ah":"—"]
 ],
 notices,
 comparisons:'<h3>Battery comparison</h3>'+table(["Same Ah capacity","Usable energy","Runtime"],batteryRows)+'<h3>Battery vs. water-powered backup</h3>'+table(["Comparison","Selected battery","Water-powered"],wpRows),
 data:{flow,pumpWatts,batteryPumpWatts,canKeepUp,duty,avgWatts,usableWh,runtime,cycles,requiredAh,continuous,wpAvailable,wpOk,cityPerHour}
 };
};
startCalc();
})();
