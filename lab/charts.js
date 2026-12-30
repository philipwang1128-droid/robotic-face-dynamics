"use strict";
// Responsive plots, all coordinates in data units until the final SVG projection.
const Ink="#193c3d", Pine="#00786b", Flame="#ca5029", Slate="#5867a1", Amber="#ac7316";
const $=id=>document.getElementById(id), M=LabMath, R=window.RECORDING, S=window.STUDIES;
const fixed=(x,n=2)=>Number(x).toFixed(n), sign=(x,n=3)=>(x>0?"+":"")+fixed(x,n);
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const q=(x,n=2)=>String(Number(fixed(x,n)));
const series=(name,y,color=Pine,style="",x=null)=>({name,y,color,style,x});
const charts=new Map();
function plot(id,lines,opt={}){
  const node=$(id);
  if(!node || !node.clientWidth)return;
  const w=node.clientWidth, h=opt.h||205, small=w<425;
  const l=opt.l||44,r=w-16,top=12, base=h-33;
  const all=lines.flatMap(s=>s.y);
  const count=Math.max(...lines.map(s=>s.y.length));
  const xv=opt.x||M.range(count);
  const xl=opt.xdom||[xv[0],xv.at(-1)];
  const grid=opt.log?Math.log10:v=>v;
  const x=v=>l+(r-l)*(grid(v)-grid(xl[0]))/(grid(xl[1])-grid(xl[0]));
  let low=Math.min(...all),high=Math.max(...all);
  const pad=(high-low||.05)*.10;
  let [lo,hi]=opt.ydom||[low-pad,high+pad];
  if(opt.zero){lo=low>=0?0:lo;hi=high<=0?0:hi;}
  const y=v=>opt.flip?top+(base-top)*(v-lo)/(hi-lo):base-(base-top)*(v-lo)/(hi-lo);
  const xp=opt.xt||M.range(5).map(j=>xl[0]+(xl[1]-xl[0])*j/4);
  const yp=opt.yt||M.range(5).map(j=>lo+(hi-lo)*j/4);
  let svg=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${opt.title}" class="graph"><title>${opt.title}</title>`;
  if(opt.band){
    const [a,b]=opt.band;
    svg+=`<rect x="${x(a)}" y="${top}" width="${x(b)-x(a)}" height="${base-top}" fill="#ebf4ef"/>`;
  }
  const dash=(x1,y1,x2,y2,color,extra="")=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" ${extra}/>`;
  for(const v of yp){
    svg+=dash(l,y(v),r,y(v),Math.abs(v)<1e-7?"#acbfba":"#dfe7e3");
    svg+=`<text x="${l-9}" y="${y(v)+4}" text-anchor="end">${q(v,opt.dp??2)}</text>`;
  }
  let prev=-99;
  for(const v of xp){
    const pos=x(v);
    if(v!==xp.at(-1)&&(pos-prev<(small?41:37)||x(xp.at(-1))-pos<38))continue;
    svg+=`<text x="${pos}" text-anchor="${pos>r-5?'end':pos<l+5?'start':'middle'}" y="${h-10}">${q(v,2)}</text>`;
    prev=pos;
  }
  if(opt.vline!=null)svg+=dash(x(opt.vline),top,x(opt.vline),base,"#9aafa9",'stroke-dasharray="3 3"');
  for(const s of lines){
    const xs=s.x||xv;
    if(s.style==="dot"){
      svg+=s.y.map((v,i)=>`<circle cx="${x(xs[i])}" cy="${y(v)}" r="3.5" fill="${s.color}" stroke="white" stroke-width="1.2"/>`).join("");
    }else if(s.style==="bar"){
      const unit=(r-l)/(xs.length-1);
      svg+=s.y.map((v,i)=>`<rect x="${x(xs[i])-unit*.31}" y="${Math.min(y(v),y(0))}" width="${Math.max(unit*.62,1.2)}" height="${Math.abs(y(v)-y(0))}" fill="${s.color}" rx="1" opacity="${i>=(opt.fade??Infinity)?.23:.87}"/>`).join("");
    }else{
      const d=s.y.map((v,i)=>(i?"L":"M")+fixed(x(xs[i]),2)+" "+fixed(y(v),2)).join("");
      svg+=`<path d="${d}" stroke="${s.color}" stroke-width="${s.style==='thin'?1.3:2.2}" fill="none" stroke-linejoin="round" stroke-linecap="round" ${s.style==='dash'?'stroke-dasharray="5,4"':""}/>`;
    }
  }
  if(opt.mark!=null){
    const a=x(opt.mark);
    svg+=dash(a,top,a,base,Ink,'stroke-dasharray="2 2"');
    for(const line of lines){
      if(line.x)continue;
      const i=xv.indexOf(opt.mark);if(i<0)continue;
      svg+=`<circle cx="${a}" cy="${y(line.y[i])}" r="4.5" stroke="white" fill="${line.color}" stroke-width="1.5"/>`;
    }
  }
  const legend=lines.filter(s=>s.name).map(s=>`<span><i style="--series:${s.color}" class="${s.style}"></i>${s.name}</span>`).join("");
  node.innerHTML=`<div class="plot-title"><b>${opt.title}</b><span>${opt.xlabel||""}</span></div><div class="legend">${legend}</div><div class="drawing">${svg}<line class="guideline" x1="0" x2="0" y1="${top}" y2="${base}" stroke="#6e8880" visibility="hidden"/></svg><div class="tip" hidden></div></div>`;
  const surface=node.querySelector(".drawing");
  const valueAt=e=>{
    const pos=clamp(e.clientX-surface.getBoundingClientRect().left,l,r);
    const u=grid(xl[0])+(pos-l)/(r-l)*(grid(xl[1])-grid(xl[0]));
    return [pos,opt.log?10**u:u];
  };
  const closest=(xs,v)=>xs.reduce((a,b,i)=>Math.abs(grid(b)-grid(v))<Math.abs(grid(xs[a])-grid(v))?i:a,0);
  const guide=node.querySelector(".guideline"),tip=node.querySelector(".tip");
  surface.onpointermove=e=>{
    if(e.pointerType==="touch"&&opt.click)return;
    const [px,v]=valueAt(e);
    const index=closest(xv,v);
    const k=xv[index];
    const rows=lines.filter(s=>s.name&&(!s.x||s.x.includes(k))).map(s=>{
      const i=s.x?s.x.indexOf(k):index;
      return `<span>${s.name} <b>${fixed(s.y[i],opt.read??3)}</b></span>`;
    }).join("");
    guide.setAttribute("x1",x(k));guide.setAttribute("x2",x(k));guide.setAttribute("visibility","visible");
    tip.innerHTML=`<b>${opt.xlabel} · ${q(k,3)}</b>${rows}`;
    tip.hidden=false;tip.style.left=clamp(px+(px<w*.5?10:-10-tip.offsetWidth),0,Math.max(0,w-tip.offsetWidth))+"px";
  };
  surface.onpointerleave=()=>{tip.hidden=true;guide.setAttribute("visibility","hidden");};
  if(opt.click){
    surface.classList.add("pick");
    surface.onclick=e=>opt.click(xv[closest(xv,valueAt(e)[1])]);
  }
  charts.set(id,[lines,opt]);
}
// Each point in the cover represents a sample of the mean RGB intensity.
// A display-only silhouette clips the surrounding wall. The contour measurement
// and the photo shown on demand are both independent of this graphic.
function cover(){
  const canvas=$("portrait");
  if(!canvas)return;
  const g=canvas.getContext("2d"), pixels=atob(S.grid),m=7;
  const edge=[[0,127],[13,123],[31,116],[48,111],[58,105],[76,97],[88,93],[104,87],[112,80],[116,72],[118,62],[119,53]];
  const border=y=>{
    let i=1;while(i<edge.length-1&&edge[i][0]<y)i++;
    const [y0,x0]=edge[i-1],[y1,x1]=edge[i];return x0+(x1-x0)*(y-y0)/(y1-y0);
  };
  g.clearRect(0,0,896,896);
  for(let y=0;y<119;y+=1)for(let x=1;x<128;x+=1){
    const v=pixels.charCodeAt(y*128+x);
    if(x>border(y)||y>91+.77*x-.0056*x*x+((x>23)?1:0)||v<23)continue;
    const u=clamp((v-14)/165,0,1);
    const opacity=(.35+.65*u)*Math.min(1,x/32)*Math.min(1,(y+1)/14);
    g.fillStyle=`rgba(${Math.round(84+102*u)},${Math.round(178+68*u)},${Math.round(164+58*u)},${opacity})`;
    g.beginPath();g.arc((x+.5)*m,(y+.5)*m,.55+u*2.4,0,2*Math.PI);g.fill();
  }
}
