/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
/* eslint-disable */
// @ts-nocheck
/*
 * Carried over unchanged from the Kök study so that what it draws stays identical to the study,
 * stroke for stroke (docs/DECISIONS.md #68). It keeps the study's working keys (season and verb
 * names in Turkish); src/engine/kok/index.ts translates them at the edge. It contains no text
 * that a person reads.
 */
import { INK } from "./ink";
import * as T from "./tokens";

const SEASON_KEY = { ilkbahar: "spring", yaz: "summer", guz: "autumn", kis: "winter" };
const KT = {
  clamp: T.clamp,
  lerp: T.lerp,
  smooth: T.smooth,
  mix: T.mix,
  css: T.cssColour,
  withL: T.withLightness,
  lum: T.luminance,
  contrast: T.contrast,
  studyPalette(season, dark) {
    const p = T.studyPalette(SEASON_KEY[season] || "autumn", dark);
    return { ...p, season, ink: dark ? p.bone : p.inkDark };
  },
};

/* ---------- Kök: the entrance ----------
   The study's growth rule, unchanged in spirit: light points, space colonisation, pipe-model ink,
   earth at the trunk, the season further out, ember at the tips; roots that meet the neighbours'.
   What changes for the interface: the five gates sit on a safe layout (never overlapping each other or the trunk)
   and the branches grow to them; growth is sliced into small pieces so input is never blocked. */
export const KOK=(function(){
"use strict";
var clamp=KT.clamp,lerp=KT.lerp,smooth=KT.smooth,mix=KT.mix,css=KT.css,withL=KT.withL,lum=KT.lum,contrast=KT.contrast,TAU=Math.PI*2;
function hashStr(s){var h1=1779033703,h2=3144134277,h3=1013904242,h4=2773480762;for(var i=0;i<s.length;i++){var k=s.charCodeAt(i);h1=h2^Math.imul(h1^k,597399067);h2=h3^Math.imul(h2^k,2869860233);h3=h4^Math.imul(h3^k,951274213);h4=h1^Math.imul(h4^k,2716044179)}h1=Math.imul(h3^(h1>>>18),597399067);h2=Math.imul(h4^(h2>>>22),2869860233);h3=Math.imul(h1^(h3>>>17),951274213);h4=Math.imul(h2^(h4>>>19),2716044179);return [(h1^h2^h3^h4)>>>0,(h2^h1)>>>0,(h3^h1)>>>0,(h4^h1)>>>0]}
function makeRng(str){var h=hashStr(str),a=h[0],b=h[1],c=h[2],d=h[3];var r=function(){a>>>=0;b>>>=0;c>>>=0;d>>>=0;var t=(a+b)|0;a=b^b>>>9;b=c+(c<<3)|0;c=(c<<21|c>>>11);d=d+1|0;t=t+d|0;c=c+t|0;return (t>>>0)/4294967296};for(var i=0;i<15;i++)r();
 var f=function(){return r()};f.range=function(x,y){return x+(y-x)*r()};f.pick=function(arr){return arr[Math.floor(r()*arr.length)]};f.gauss=function(){var u=0;while(!u)u=r();return Math.sqrt(-2*Math.log(u))*Math.cos(6.283185307*r())};return f}
function makeNoise(rng){var perm=[];for(var i=0;i<256;i++)perm[i]=i;for(var i=255;i>0;i--){var j=Math.floor(rng()*(i+1)),t=perm[i];perm[i]=perm[j];perm[j]=t}var p=new Uint8Array(512);for(var i=0;i<512;i++)p[i]=perm[i&255];
 var fade=function(t){return t*t*t*(t*(t*6-15)+10)},lp=function(a,b,t){return a+t*(b-a)};
 var grad=function(h,x,y,z){var u=h<8?x:y,v=h<4?y:(h===12||h===14?x:z);return ((h&1)?-u:u)+((h&2)?-v:v)};
 function n3(x,y,z){var X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);x-=X;y-=Y;z-=Z;X&=255;Y&=255;Z&=255;var u=fade(x),v=fade(y),w=fade(z);var A=p[X]+Y,AA=p[A]+Z,AB=p[A+1]+Z,B=p[X+1]+Y,BA=p[B]+Z,BB=p[B+1]+Z;
  return lp(lp(lp(grad(p[AA]&15,x,y,z),grad(p[BA]&15,x-1,y,z),u),lp(grad(p[AB]&15,x,y-1,z),grad(p[BB]&15,x-1,y-1,z),u),v),lp(lp(grad(p[AA+1]&15,x,y,z-1),grad(p[BA+1]&15,x-1,y,z-1),u),lp(grad(p[AB+1]&15,x,y-1,z-1),grad(p[BB+1]&15,x-1,y-1,z-1),u),v),w)}
 function fbm(x,y,z,oct){var s=0,a=1,f=1,n=0;for(var i=0;i<oct;i++){s+=a*n3(x*f,y*f,z*f);n+=a;a*=0.5;f*=2.03}return s/n}
 return {n3:n3,fbm:fbm}}
function ramp(stops,pos,t){var i=0;while(i<pos.length-2&&t>pos[i+1])i++;return mix(stops[i],stops[i+1],clamp((t-pos[i])/(pos[i+1]-pos[i]),0,1))}

/* paper grain and dry brush, as in the study */
var grainTile=null,dryTile=null,grainDpr=0;
function makeTiles(dpr){if(grainTile&&grainDpr===dpr)return;grainDpr=dpr;var rng=makeRng("papier"),n=Math.round(200*dpr);
 grainTile=document.createElement("canvas");grainTile.width=grainTile.height=n;var g=grainTile.getContext("2d"),id=g.createImageData(n,n);
 for(var i=0;i<n*n;i++){var v=128+(rng()-0.5)*46+(rng()<0.012?(rng()-0.5)*120:0);id.data[i*4]=id.data[i*4+1]=id.data[i*4+2]=v;id.data[i*4+3]=255}g.putImageData(id,0,0);g.lineCap="round";
 for(var i=0;i<150;i++){var x=rng()*n,y=rng()*n,a=rng()*TAU,l=(6+rng()*26)*dpr;g.strokeStyle=rng()<0.5?"rgba(80,80,80,.30)":"rgba(190,190,190,.30)";g.lineWidth=(0.4+rng()*0.7)*dpr;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+Math.cos(a+0.5)*l*0.5,y+Math.sin(a+0.5)*l*0.5,x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke()}
 dryTile=document.createElement("canvas");dryTile.width=dryTile.height=n;var d=dryTile.getContext("2d");
 for(var i=0;i<n*n*0.05;i++){d.fillStyle="rgba(0,0,0,"+(0.35+rng()*0.65).toFixed(2)+")";var s=(0.6+rng()*1.3)*dpr;d.fillRect(rng()*n,rng()*n,s,s*(0.6+rng()*0.8))}
 for(var i=0;i<60;i++){d.strokeStyle="rgba(0,0,0,.55)";d.lineWidth=(0.5+rng()*0.8)*dpr;var x=rng()*n,y=rng()*n,a=rng()*TAU,l=(4+rng()*20)*dpr;d.beginPath();d.moveTo(x,y);d.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);d.stroke()}}
function clearCtx(ctx){ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);ctx.restore()}
function dryBrush(ctx,alpha){ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation="destination-out";ctx.globalAlpha=alpha;ctx.fillStyle=ctx.createPattern(dryTile,"repeat");ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);ctx.restore()}
function skyAt(st,f){var pos=[0,.3,.6,.85,1];f=clamp(f,0,1);var i=0;while(i<3&&f>pos[i+1])i++;return mix(st[i],st[i+1],(f-pos[i])/(pos[i+1]-pos[i]))}

function paintGround(env){
 var ctx=env.bg,W=env.W,H=env.H,dpr=env.dpr,pal=env.pal,st=pal.stops,G=env.G,B=env.B;makeTiles(dpr);var rng=makeRng(env.seed+"|wash"),nz=makeNoise(rng);
 ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);
 var gr=ctx.createLinearGradient(0,0,0,G);[0,.3,.6,.85,1].forEach(function(p,i){gr.addColorStop(p,css(st[i]))});ctx.fillStyle=gr;ctx.fillRect(0,0,W,H);
 /* the zenith deepens behind the name, as the study does behind its motto: light text keeps 7:1 */
 (function(){var Tt=env.T,top=env.topInk,worst=[0.2,0.6,0.95].map(function(f){return skyAt(st,Tt*f/G)}).reduce(function(a,b){return lum(a)>lum(b)?a:b});
  var d=0;while(d<0.5&&contrast(top,mix(worst,withL(worst,-d),0.85))<7.2)d+=0.02;
  if(d>0){var zc=withL(worst,-d),zt=ctx.createLinearGradient(0,0,0,Tt+50);zt.addColorStop(0,css(zc,0.88));zt.addColorStop(Tt/(Tt+50),css(zc,0.85));zt.addColorStop(1,css(zc,0));ctx.fillStyle=zt;ctx.fillRect(0,0,W,Tt+50)}})();
 if(pal.dark){var rg=ctx.createRadialGradient(env.Sx,G-env.Ry*0.4,10,env.Sx,G-env.Ry*0.4,env.Ry*1.1),hc=mix(pal.ember,st[2],.55);rg.addColorStop(0,css(hc,.16));rg.addColorStop(.55,css(hc,.05));rg.addColorStop(1,css(hc,0));ctx.fillStyle=rg;ctx.fillRect(0,0,W,H)}
 /* soil, strata, dry-brush earth along the horizon */
 ctx.beginPath();ctx.moveTo(0,H);ctx.lineTo(0,G);for(var x=0;x<=W+8;x+=8){ctx.lineTo(x,G+3.2*nz.n3(x/46,0.5,1.3)+1.4*nz.n3(x/9,2.5,1.3))}ctx.lineTo(W,H);ctx.closePath();
 var sg=ctx.createLinearGradient(0,G-6,0,B+20);sg.addColorStop(0,css(pal.soil,0));sg.addColorStop(0.05,css(mix(pal.soil,pal.live[0],.10),0.95));sg.addColorStop(0.5,css(pal.soil,0.98));sg.addColorStop(1,css(env.band,1));ctx.fillStyle=sg;ctx.fill();
 (function(){var sr=makeRng(env.seed+"|soil"),y=G+12,k=0;while(y<B-4&&k++<10){ctx.strokeStyle=css(mix(pal.soil,k%2?st[4]:pal.live[0],pal.dark?0.12:0.22),0.35);ctx.lineWidth=0.6+sr()*1.4;ctx.beginPath();
  for(var x=-10;x<=W+10;x+=12){var yy=y+5*nz.n3(x/90,k*0.7,4.4);x<0?ctx.moveTo(x,yy):ctx.lineTo(x,yy)}ctx.stroke();y+=10+sr()*sr()*34}})();
 ctx.lineCap="round";for(var i=0;i<Math.round(W/9);i++){var x=rng()*W,y=G+Math.pow(rng(),2)*22-2,l=8+rng()*60;ctx.strokeStyle=css(rng()<0.5?pal.soil:mix(pal.soil,st[4],.25),0.22+rng()*0.3);ctx.lineWidth=0.6+rng()*1.6;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+l/2,y+(rng()-0.5)*3,x+l,y+(rng()-0.5)*2);ctx.stroke()}
 /* wash: water colour drying unevenly */
 var cw=Math.ceil(W/18)+2,ch=Math.ceil(H/18)+2,wc=document.createElement("canvas");wc.width=cw;wc.height=ch;var wx=wc.getContext("2d"),id=wx.createImageData(cw,ch);
 for(var y=0;y<ch;y++)for(var x=0;x<cw;x++){var v=nz.fbm(x*0.09,y*0.09,3.1,3)+0.35*nz.n3(x*0.31,y*0.31,7.7),g=clamp(128+v*110,0,255),o=(y*cw+x)*4;id.data[o]=id.data[o+1]=id.data[o+2]=g;id.data[o+3]=255}
 wx.putImageData(id,0,0);ctx.imageSmoothingEnabled=true;ctx.globalAlpha=pal.dark?0.34:0.5;ctx.globalCompositeOperation="soft-light";ctx.drawImage(wc,-18,-18,cw*18,ch*18);
 ctx.save();ctx.beginPath();ctx.rect(0,G+4,W,B-G);ctx.clip();ctx.globalCompositeOperation="overlay";ctx.globalAlpha=0.4;ctx.drawImage(wc,-30,-30,cw*24,ch*24);ctx.restore();
 ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";
 if(pal.dark){var sr=makeRng(env.seed+"|stars"),n=Math.round(W*G/2600);for(var i=0;i<n;i++){var x=sr()*W,y=sr()*G*0.92,big=sr()<0.06,a=(0.25+0.6*sr())*(1-y/(G*1.05));ctx.fillStyle=css(mix(pal.bone,sr()<0.3?pal.ember:"#cfd8e6",.35),a);ctx.beginPath();ctx.arc(x,y,big?1.15:0.45+sr()*0.4,0,TAU);ctx.fill()}}
 ctx.setTransform(1,0,0,1,0,0);ctx.beginPath();ctx.rect(0,0,W*dpr,B*dpr);ctx.clip();ctx.globalCompositeOperation="soft-light";ctx.globalAlpha=pal.dark?0.38:0.5;ctx.fillStyle=ctx.createPattern(grainTile,"repeat");ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
 ctx.restore();
}

/* ---------- gate layout: a safe arch, the seed only nudges it ---------- */
var ORDER=["ogren","yap","paylas","ogret","gelistir"];
function layoutGates(o){
 /* o: W,H,T,G,B, sizes:[{w,h}], rng. Returns fruit points and tag rectangles that never overlap. */
 var W=o.W,T=o.T,G=o.G,r=o.rng,portrait=o.H>o.W*1.05,th=o.sizes[0].h,top=T+th+16,Ry=G-top,cx=W/2+r.range(-0.02,0.02)*Math.min(W,700);
 var fr;
 if(portrait){fr=[[0.13,0.62],[0.27,0.30],[0.5,0.0],[0.73,0.31],[0.87,0.60]].map(function(q,i){return [W*q[0]+(i===2?cx-W/2:r.range(-0.015,0.015)*W),top+Ry*(q[1]+(i===2?0:r.range(-0.035,0.035)))]})}
 else{var Rx=Math.min(W*0.36,Ry*1.25),sp=r.range(70,76)*Math.PI/180;
  fr=[0,1,2,3,4].map(function(i){var a=(i-2)/2*sp+(i===2?0:r.range(-0.03,0.03)),rr=i===2?1:1-r.range(0.02,0.07);return [cx+Math.sin(a)*Rx*rr,G-Math.cos(a)*Ry*rr*(i===2?1:0.98)]});
  fr[0][1]=Math.min(fr[0][1],G-Ry*0.34);fr[4][1]=Math.min(fr[4][1],G-Ry*0.34)}
 var rects=[];
 for(var i=0;i<5;i++){var s=o.sizes[i],x=fr[i][0],y=fr[i][1];
  var L=clamp(x-s.w/2,8,W-8-s.w),Tp=y-12-s.h;
  /* keep the fruit under its own tag even when the tag is pushed in from the edge */
  x=clamp(x,L+14,L+s.w-14);fr[i][0]=x;
  var R={l:L,t:Tp,w:s.w,h:s.h};
  for(var k=0;k<8;k++){var hit=rects.filter(function(q){return R.l<q.l+q.w+6&&R.l+R.w+6>q.l&&R.t<q.t+q.h+6&&R.t+R.h+6>q.t})[0];if(!hit)break;var dy=hit.t+hit.h+8-R.t;R.t+=dy;fr[i][1]+=dy}
  rects.push(R)}
 /* never over the trunk: the trunk runs from the ground to the fork */
 var trunk={l:cx-14,t:G-Ry*0.3,w:28,h:Ry*0.3};
 rects.forEach(function(R,i){if(R.l<trunk.l+trunk.w&&R.l+R.w>trunk.l&&R.t<trunk.t+trunk.h&&R.t+R.h>trunk.t){var dy=trunk.t-6-(R.t+R.h);R.t+=dy;fr[i][1]+=dy}});
 return {fruit:fr.map(function(p,i){return {x:p[0],y:p[1],v:ORDER[i]}}),rects:rects,cx:cx,top:top,Ry:Ry};
}

function createKok(env){
 var W=env.W,H=env.H,T=env.T,G=env.G,B=env.B,rng=makeRng(env.seed+"|kok"),nz=makeNoise(makeRng(env.seed+"|kok-n")),portrait=H>W*1.05,L=env.layout;
 var Sx=L.cx,D=clamp(Math.min(W,H)/140,3,6)*(env.mode==="sade"?1.55:env.mode==="derin"?0.88:1);
 var Ry=G-L.top+6,Rx=Math.max.apply(null,L.fruit.map(function(g){return Math.abs(g.x-Sx)}))*1.02+D*2;
 var lean=rng.range(-0.1,0.1),gates=L.fruit.map(function(f){return {x:f.x,y:f.y,v:f.v,reached:false}});
 var tagR=L.rects.map(function(q){return {x0:q.l-6,x1:q.l+q.w+6,y0:q.t-6,y1:q.t+q.h+4}});
 var inTag=function(x,y){for(var i=0;i<tagR.length;i++){var q=tagR[i];if(x>q.x0&&x<q.x1&&y>q.y0&&y<q.y1)return true}return false};
 var att=[],S={x:Sx,y:G};
 var envW=function(v){return 1.16*Math.pow(Math.sin(Math.PI*Math.min(1,(v+0.04)/1.06)),v<0.45?0.42+1.1*(0.45-v):0.42)*(1-0.16*v)};
 var dens=env.mode==="sade"?0.024:env.mode==="derin"?0.05:0.042,nC=Math.round(clamp(Rx*Ry*dens,500,5200)),guard=0,got=0;
 while(got<nC&&guard++<nC*40){var u=rng.range(-1.3,1.3),v=rng.range(0.2,1.03),uu=u-lean*v*v,wb=1+0.16*nz.n3(u*2.2,v*2.6,0.5);if(Math.abs(uu)>envW(v)*wb)continue;
  var x=Sx+u*Rx,y=G-v*Ry;if(y<T+4||x<4||x>W-4||inTag(x,y))continue;att.push({x:x,y:y,k:0,alive:true});got++}
 var F={x:Sx+lean*Ry*0.05,y:G-Ry*rng.range(0.22,0.3)};
 for(var y=G-D*2;y>F.y;y-=D*2.2)att.push({x:Sx+(F.x-Sx)*(G-y)/(G-F.y)+rng.gauss()*D*0.4,y:y,k:0,alive:true});
 gates.forEach(function(g){var cx=lerp(Sx,g.x,0.18)+rng.range(-0.08,0.08)*Rx,cy=lerp(F.y,g.y,0.62),n=22;
  for(var j=6;j<=n;j+=2){var t=j/n,it=1-t,x=it*it*F.x+2*it*t*cx+t*t*g.x,y=it*it*F.y+2*it*t*cy+t*t*g.y;att.push({x:x+rng.gauss()*D*1.2,y:y+rng.gauss()*D*1.2,k:0,alive:true})}
  for(var j=0;j<12;j++){var a=rng()*TAU,rr=Math.sqrt(rng())*D*3.4;att.push({x:g.x+Math.cos(a)*rr,y:g.y+Math.abs(Math.sin(a))*rr*0.9,k:0,alive:true})}});
 /* neighbours at the edges, joined underground */
 var seeds=[{x:Sx,y:G,main:true}],nn=portrait?2:4;
 for(var i=0;i<nn;i++){var side=i%2?1:-1,far=Math.floor(i/2),x=side<0?rng.range(0.0,0.08)*W+far*W*0.1:W-rng.range(0.0,0.08)*W-far*W*0.1;seeds.push({x:x,y:G+rng.range(1,5),main:false})}
 seeds.forEach(function(s,si){if(s.main)return;var hh=Ry*rng.range(0.08,0.14),ww=Rx*rng.range(0.08,0.13);
  for(var j=0;j<40;j++){var v=rng.range(0.1,1),u=rng.range(-1,1)*Math.pow(Math.sin(Math.PI*Math.min(1,v+0.05)),0.5),x=s.x+u*ww,y=s.y-v*hh;if(inTag(x,y))continue;att.push({x:x,y:y,k:0,alive:true,own:si})}});
 var nR=Math.round(nC*0.55),depth=B-G-10;
 for(var j=0;j<nR;j++){var s=rng()<0.7?seeds[0]:rng.pick(seeds),x=clamp(s.x+rng.gauss()*W*(s.main?0.26:0.12),2,W-2),y=G+5+depth*Math.pow(rng(),1.3);att.push({x:x,y:y,k:1,alive:true})}

 var nodes=[],cellC=D*5.2,cellR=D*7,gridC=new Map(),gridR=new Map(),fresh=[],time=0;
 var key=function(x,y,c){return ((Math.floor(x/c)+512)<<12)|(Math.floor(y/c)+512)};
 function addNode(x,y,p,k,tree){var n={x:x,y:y,p:p,k:k,tree:tree,kids:[],d:p<0?0:nodes[p].d+1,w:0};nodes.push(n);var id=nodes.length-1;if(p>=0)nodes[p].kids.push(id);
  var g=k?gridR:gridC,c=k?cellR:cellC,kk=key(x,y,c),a=g.get(kk);if(!a){a=[];g.set(kk,a)}a.push(id);fresh.push(id);return id}
 seeds.forEach(function(s,si){var p=addNode(s.x,s.y,-1,0,si);for(var j=1;j<=(s.main?3:1);j++)p=addNode(s.x+rng.range(-0.3,0.3),s.y-j*D,p,0,si);
  var q=addNode(s.x,s.y+1,-1,1,si);for(var j=1;j<=2;j++)q=addNode(s.x+rng.range(-0.5,0.5),s.y+1+j*D,q,1,si)});
 var bridges=[],joined=new Set();
 var crownFull=1.32*Math.max.apply(null,gates.map(function(g){return Math.hypot(g.x-S.x,g.y-S.y)}))/D,rootFull=1.2*Math.hypot(W*0.42,B-G)/D;
 var level=0,capC=0,capR=0,capN=0;function setLevel(w){level=Math.pow(clamp(w,0,40)/40,0.85);capC=9+level*crownFull;capR=4+level*rootFull;capN=2+level*Ry*0.2/D}
 setLevel(env.works);
 function nearest(x,y,k,R,own){var g=k?gridR:gridC,c=k?cellR:cellC,cx=Math.floor(x/c),cy=Math.floor(y/c),best=-1,bd=R*R;
  for(var i=-1;i<=1;i++)for(var j=-1;j<=1;j++){var a=g.get(((cx+i+512)<<12)|(cy+j+512));if(!a)continue;for(var q=0;q<a.length;q++){var n=nodes[a[q]];if(own!==undefined&&n.tree!==own)continue;if(own===undefined&&k===0&&n.tree!==0)continue;
   var dx=n.x-x,dy=n.y-y,d=dx*dx+dy*dy;if(d<bd){bd=d;best=a[q]}}}return [best,Math.sqrt(bd)]}
 function iterate(){
  var acc=new Map();
  for(var ai=0;ai<att.length;ai++){var a=att[ai];if(!a.alive)continue;var R=a.k?D*7:D*5.2,res=nearest(a.x,a.y,a.k,R,a.own),ni=res[0],d=res[1];if(ni<0)continue;
   if(d<(a.k?D*1.7:D*1.35)){a.alive=false;continue}var s=acc.get(ni);if(!s){s=[0,0,0];acc.set(ni,s)}s[0]+=(a.x-nodes[ni].x)/d;s[1]+=(a.y-nodes[ni].y)/d;s[2]++}
  var added=0;
  acc.forEach(function(s,ni){var n=nodes[ni];if(n.d>=(n.k?capR:n.tree===0?capC:capN))return;var dx=s[0]/s[2],dy=s[1]/s[2];
   if(n.k===0){dy-=0.12;dx+=0.22*nz.n3(n.x*0.03,n.y*0.03,1.7);dy+=0.12*nz.n3(n.x*0.03,n.y*0.03,5.3)}else{dy+=0.09;dx+=0.32*nz.n3(n.x*0.05,n.y*0.05,4.2);dy+=0.22*nz.n3(n.x*0.05,n.y*0.05,9.1)}
   var l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;var x=n.x+dx*D,y=n.y+dy*D;
   for(var q=0;q<n.kids.length;q++){var c=nodes[n.kids[q]];if((c.x-x)*(c.x-x)+(c.y-y)*(c.y-y)<(D*0.3)*(D*0.3))return}
   if(n.k===0&&y>G+2)return;if(n.k===1&&y>B-6)return;
   addNode(x,y,ni,n.k,n.tree);added++});
  time++;
  if(time%4===0){for(var fi=0;fi<fresh.length;fi++){var n=nodes[fresh[fi]];if(n.k!==1)continue;var c=cellR,cx=Math.floor(n.x/c),cy=Math.floor(n.y/c);
   for(var i=-1;i<=1;i++)for(var j=-1;j<=1;j++){var a=gridR.get(((cx+i+512)<<12)|(cy+j+512));if(!a)continue;for(var q=0;q<a.length;q++){var m=nodes[a[q]];if(m.tree===n.tree)continue;
    var d=Math.hypot(m.x-n.x,m.y-n.y),pk=Math.min(n.tree,m.tree)+"-"+Math.max(n.tree,m.tree)+"-"+Math.round(n.x/30);if(d<D*2.4&&!joined.has(pk)){joined.add(pk);bridges.push([n.x,n.y,m.x,m.y])}}}}}
  return added;
 }
 function widths(){for(var i=nodes.length-1;i>=0;i--){var n=nodes[i],p=n.k?2.4:2.05;if(!n.kids.length){n.w=1;n.h=0}else{var s=0,h=0;for(var q=0;q<n.kids.length;q++){var k=nodes[n.kids[q]];s+=Math.pow(k.w,p);if(k.h+1>h)h=k.h+1}n.w=Math.pow(s,1/p);n.h=h}}
  for(var i=0;i<nodes.length;i++){var n=nodes[i];n.pr=n.p>=0&&(nodes[n.p].pr||(nodes[n.p].kids.length>1&&n.h<=1&&nodes[n.p].d>2))}}
 var maxD=1,art=env.art,fx=env.fx,pal,ramps,vc;
 function setPal(p){pal=p;var Lv=p.live;ramps={crown:[p.ink,mix(p.ink,Lv[0],.62),Lv[0],Lv[2],p.ember],root:p.dark?mix(p.bone,p.ember,.12):mix("#e9e1cf",Lv[1],.12)};vc=env.verbColours()}
 setPal(env.pal);
 function colorBin(n){var ht=clamp((G-n.y)/Ry,0,1),pt=n.d/maxD;return Math.round(clamp(0.5*ht+0.5*pt*pt,0,1)*8)}
 var sw=env.mode==="sade"?1.35:1;
 function drawForm(c,g){
  var s=env.mode==="sade"?1.5:1.25,parts=INK.formParts(g.v,g.reached,{x:g.x,y:g.y+11*s,a:0,s:s},"gate"+g.v);
  c.save();if(!g.reached){c.globalAlpha=0.9}
  parts.forEach(function(p){var path=new Path2D(p.d),cl=p.c;
   if(/body/.test(cl)){c.fillStyle=cl.indexOf("lf")===0?vc.yap:vc[g.v];c.globalAlpha=g.reached?0.92:0.0;c.fill(path);c.globalAlpha=1}
   else if(/pool/.test(cl)){c.fillStyle=css(pal.ink,0.28);c.fill(path)}
      else if(/^blo/.test(cl)){c.fillStyle=css(mix(vc[g.v],pal.ink,0.35),0.9);c.fill(path)}
   else{c.fillStyle=css(pal.ink,g.reached?0.92:0.7);c.fill(path)}});
  c.restore();
 }
 function render(){
  widths();maxD=1;for(var i=0;i<nodes.length;i++){var n=nodes[i];if(n.k===0&&n.tree===0&&n.d>maxD)maxD=n.d}
  clearCtx(art);var c=art;c.save();c.setTransform(env.dpr,0,0,env.dpr,0,0);c.lineCap="round";c.lineJoin="round";
  var scale=Math.min(1,D/4.2)*sw;
  c.save();c.beginPath();c.rect(0,0,W,B-2);c.clip();
  var rb=new Map();
  for(var i=0;i<nodes.length;i++){var n=nodes[i];if(n.k!==1||n.p<0)continue;var p=nodes[n.p],w=Math.min(0.30*Math.pow(n.w,0.85)*scale+0.22,6),wb=Math.round(w*4)/4,path=rb.get(wb);if(!path){path=new Path2D();rb.set(wb,path)}path.moveTo(p.x,p.y);path.lineTo(n.x,n.y)}
  rb.forEach(function(path,w){c.strokeStyle=css(ramps.root,clamp(0.22+w*0.2,0.22,0.85));c.lineWidth=w;c.stroke(path)});
  c.strokeStyle=css(ramps.root,0.55);c.lineWidth=0.5;c.beginPath();bridges.forEach(function(b){c.moveTo(b[0],b[1]);c.quadraticCurveTo((b[0]+b[2])/2,(b[1]+b[3])/2+3,b[2],b[3])});c.stroke();
  c.restore();
  var cb=new Map(),bleed=new Map(),cw=function(n){return Math.min((0.42*n.w*scale*(n.tree===0?1:0.75)+0.3)*(0.8+0.4*(0.5+0.5*nz.n3(n.x*0.035,n.y*0.035,7.3))),Rx*0.07)};
  for(var i=0;i<nodes.length;i++){var n=nodes[i];if(n.k!==0||n.p<0||n.pr)continue;var p=nodes[n.p],w=cw(n),wb=w<2?Math.round(w*5)/5:w<6?Math.round(w*2)/2:Math.round(w),ci=colorBin(n),k=ci*1000+Math.round(wb*10),e=cb.get(k);
   if(!e){e={ci:ci,w:wb,p:new Path2D()};cb.set(k,e)}e.p.moveTo(p.x,p.y);e.p.lineTo(n.x,n.y);
   if(wb>=1.4){var b=bleed.get(wb);if(!b){b=new Path2D();bleed.set(wb,b)}b.moveTo(p.x,p.y);b.lineTo(n.x,n.y)}}
  bleed.forEach(function(path,w){c.strokeStyle=css(pal.ink,0.06);c.lineWidth=w*2.1+1.6;c.stroke(path)});
  Array.from(cb.values()).sort(function(a,b){return b.w-a.w}).forEach(function(e){c.strokeStyle=css(ramp(ramps.crown,[0,.3,.55,.8,1],e.ci/8),e.w<0.8?0.8:0.94);c.lineWidth=e.w;c.stroke(e.p)});
  (function(){var dk=new Path2D(),lt=new Path2D();for(var i=0;i<nodes.length;i++){var n=nodes[i];if(n.k!==0||n.p<0||n.pr)continue;var w=cw(n);if(w<1.9)continue;var p=nodes[n.p],nx=-(n.y-p.y),ny=n.x-p.x,l=Math.hypot(nx,ny)||1;nx/=l;ny/=l;
   [-0.3,0.18].forEach(function(o){dk.moveTo(p.x+nx*w*o,p.y+ny*w*o);dk.lineTo(n.x+nx*w*o,n.y+ny*w*o)});lt.moveTo(p.x-nx*w*0.05,p.y-ny*w*0.05);lt.lineTo(n.x-nx*w*0.05,n.y-ny*w*0.05)}
   c.strokeStyle=css(pal.dark?mix(pal.ink,pal.stops[1],.45):mix(pal.ink,"#000000",.4),0.55);c.lineWidth=0.7;c.stroke(dk);c.strokeStyle=css(pal.dark?pal.stops[1]:pal.stops[3],0.32);c.lineWidth=0.6;c.stroke(lt)})();
  for(var i=0;i<nodes.length;i++){var n=nodes[i];if(n.k!==0||n.kids.length<2||n.pr)continue;var w=cw(n);if(w<2.2)continue;c.fillStyle=css(ramp(ramps.crown,[0,.3,.55,.8,1],colorBin(n)/8),0.25);c.beginPath();c.arc(n.x,n.y,w*0.72,0,TAU);c.fill()}
  var se=pal.season,Lv=pal.live,fr=makeRng(env.seed+"|leaf"),per=se==="yaz"?8:se==="ilkbahar"?6:se==="guz"?3:0;
  if(per){var dots=[0,1,2,3,4,5].map(function(){return new Path2D()}),cols=se==="ilkbahar"?[Lv[2],Lv[1],Lv[0]]:[Lv[0],Lv[1],Lv[2]],wts=se==="yaz"?[0.6,0.33,0.07]:se==="ilkbahar"?[0.55,0.35,0.1]:[0.5,0.3,0.2];
   for(var i=0;i<nodes.length;i++){var n=nodes[i];if(n.k!==0||n.kids.length||n.pr)continue;var ht=clamp((G-n.y)/Ry,0,1);if(ht<0.08)continue;var cx0=n.x+fr.gauss()*2,cy0=n.y+fr.gauss()*2;
    for(var j=0;j<per;j++){if(fr()>0.3+0.7*ht)continue;var u=fr(),ci=(u<wts[0]?0:u<wts[0]+wts[1]?1:2)+(fr()<0.3?3:0),r=(0.7+fr()*fr()*2.4)*(n.tree?0.7:1)*sw,x=cx0+fr.gauss()*3.6,y=cy0+fr.gauss()*3+(se==="guz"?fr()*5:0);
     if(inTag(x,y))continue;dots[ci].moveTo(x+r,y);dots[ci].ellipse(x,y,r,r*(0.45+fr()*0.4),fr()*Math.PI,0,TAU)}}
   dots.forEach(function(d,i){var col=i<3?cols[i]:mix(cols[i-3],pal.ink,pal.dark?.15:.38);c.fillStyle=css(col,pal.dark?0.6:(i<3?0.8:0.7));c.fill(d)})}
  else{var sn=new Path2D();for(var i=0;i<nodes.length;i++){var n=nodes[i];if(n.k!==0||n.p<0||n.pr)continue;var p=nodes[n.p],dx=n.x-p.x,dy=n.y-p.y;if(Math.abs(dy)>Math.abs(dx)*0.9)continue;var w=cw(n);if(w<0.9)continue;var off=w/2+0.5;sn.moveTo(p.x,p.y-off);sn.lineTo(n.x,n.y-off)}
   c.strokeStyle=css(pal.dark?"#f3f6f8":"#fbfcfd",0.9);c.lineWidth=1.3;c.stroke(sn)}
  c.restore();dryBrush(art,pal.dark?0.28:0.36);
  c.save();c.setTransform(env.dpr,0,0,env.dpr,0,0);
  (function(){var sx=Sx,sy=G+7,gl=c.createRadialGradient(sx,sy,0,sx,sy,16);gl.addColorStop(0,css(pal.ember,0.45));gl.addColorStop(1,css(pal.ember,0));c.fillStyle=gl;c.beginPath();c.arc(sx,sy,16,0,TAU);c.fill();
   c.fillStyle=css(pal.ember,0.95);c.beginPath();c.ellipse(sx,sy,4.2,2.8,-0.3,0,TAU);c.fill();c.strokeStyle=css(ramps.root,0.5);c.lineWidth=0.6;c.beginPath();c.ellipse(sx,sy,8,5.5,-0.3,0,TAU);c.stroke()})();
  gates.forEach(function(g){var r=nearest(g.x,g.y,0,D*4);g.reached=r[0]>=0&&r[1]<D*2.6;drawForm(c,g)});
  c.restore();
 }
 function drawFresh(){var c=art;c.save();c.setTransform(env.dpr,0,0,env.dpr,0,0);c.lineCap="round";
  for(var i=0;i<fresh.length;i++){var n=nodes[fresh[i]];if(n.p<0)continue;var p=nodes[n.p];c.strokeStyle=n.k?css(ramps.root,0.5):css(pal.ember,0.85);c.lineWidth=n.k?0.5:0.9*sw;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(n.x,n.y);c.stroke()}
  c.restore();fresh=[]}
 /* breath: pollen by day, embers by night, ash in autumn, snow in winter */
 var motes=[],moteClock=0,maxMotes=Math.round(clamp(W*G/11000,12,44));
 function spawnMote(){var tips=[];for(var i=nodes.length-1;i>=0&&tips.length<40;i-=7){var n=nodes[i];if(n.k===0&&!n.kids.length&&n.tree===0)tips.push(n)}
  var winterDay=pal.season==="kis"&&!pal.dark,fall=!pal.dark&&(pal.season==="guz"||pal.season==="kis"),x,y;
  if(winterDay){x=rng()*W;y=T+rng()*Ry*0.3}else{if(!tips.length)return;var n=rng.pick(tips);x=n.x;y=n.y}
  motes.push({x:x,y:y,vx:rng.range(-3,3),vy:fall?rng.range(5,10):-rng.range(4,9),life:rng.range(7,13),age:0,r:rng.range(0.6,1.5),fall:fall,c:css(pal.dark?pal.ember:fall?mix(pal.live[0],pal.ink,.3):pal.season==="ilkbahar"?pal.live[2]:pal.live[0])})}
 function breathe(dt){moteClock-=dt;if(moteClock<=0&&motes.length<maxMotes){spawnMote();moteClock=rng.range(0.3,0.9)}
  clearCtx(fx);if(!motes.length)return;var c=fx;c.save();c.setTransform(env.dpr,0,0,env.dpr,0,0);
  for(var i=motes.length-1;i>=0;i--){var m=motes[i];m.age+=dt;if(m.age>m.life||m.y>G){motes.splice(i,1);continue}
   var a=nz.n3(m.x*0.01,m.y*0.01,m.age*0.15);m.vx+=a*6*dt;m.x+=m.vx*dt;m.y+=m.vy*dt+(m.fall?Math.sin(m.age*1.7)*0.3:0);
   c.globalAlpha=Math.sin(Math.PI*m.age/m.life)*0.85;c.fillStyle=m.c;c.beginPath();c.arc(m.x,m.y,m.r,0,TAU);c.fill()}
  c.restore()}
 var settled=false,idle=0,sinceRender=0;
 return {gates:gates,
  get settled(){return settled},
  setPalette:function(p){setPal(p);render()},
  /* grow for at most `budget` ms; returns true once the tree has settled */
  grow:function(budget,dt){if(settled)return true;var t0=performance.now(),n=0;
   while(n<1||performance.now()-t0<budget){var a=iterate();n++;if(a===0){idle++;if(idle>=3){settled=true;break}}else idle=0;if(n>40)break}
   drawFresh();sinceRender+=dt||0;if(settled){render()}return settled},
  settle:function(){var guard=0;while(guard++<1200){if(iterate()===0){idle++;if(idle>=3)break}else idle=0}fresh=[];settled=true;render()},
  breathe:breathe,still:function(){motes.length=0;clearCtx(fx)},
  stats:function(){return {nodes:nodes.length,attractors:att.length,bridges:bridges.length,reached:gates.filter(function(g){return g.reached}).length}}};
}

/* ---------- under the ground: the language entrance ----------
   The same soil, strata and pale roots the study draws below its ground line, seen from inside.
   One seed (the tree's ember), one root per language. The names sit on a safe layout first
   (rectangles that never overlap or leave the screen); then each root is routed to its name:
   down a shared taproot under the seed, out along the gap above its row, and down onto the name,
   so no root ever runs behind another name. */
function layoutRoots(o){
 /* o: W,H,top (first free y under the bar),bottom (last free y),sizes:[{w,h}],rng.
    Narrow screens: a taproot with two columns of names hanging off it. Wide screens: a fan, deeper names nearer the middle. */
 var W=o.W,H=o.H,r=o.rng,n=o.sizes.length,portrait=H>W*1.05,M=12;
 var rh=Math.max.apply(null,o.sizes.map(function(s){return s.h}));
 var sx=Math.round(W/2+r.range(-0.012,0.012)*Math.min(W,700)),sy=Math.round(Math.max(o.top+104,H*0.25));
 var lane=20,rects=[];
 for(var i=0;i<n;i++){var s=o.sizes[i],side=i%2?1:-1,k=Math.floor(i/2),cx,t;
  if(portrait){var rows=Math.ceil(n/2),y0=sy+46,y1=o.bottom-rh-12,pitch=(y1-y0)/(rows-1);
   cx=sx+side*W*(0.235+r.range(-0.035,0.035));t=y0+pitch*k+r.range(-0.1,0.1)*Math.min(pitch,90)+(side>0?Math.min(26,pitch*0.22):0)}
  else{var Rx=Math.min(W*0.41,560),Ry=o.bottom-rh/2-sy-4,A=[73,54,35,15],an=(A[k]+r.range(-2.5,2.5))*Math.PI/180;
   cx=sx+side*Rx*Math.sin(an)*(1+r.range(-0.02,0.02));t=sy+Ry*Math.cos(an)*(k===0?1.06:1)-s.h/2}
  var l=cx-s.w/2;
  if(side<0)l=Math.min(l,sx-lane-s.w);else l=Math.max(l,sx+lane);
  l=clamp(l,M,W-M-s.w);t=clamp(t,sy+30,o.bottom-s.h);
  var R={l:l,t:t,w:s.w,h:s.h},ov=function(q){return R.l<q.l+q.w+8&&R.l+R.w+8>q.l&&R.t<q.t+q.h+10&&R.t+R.h+10>q.t};
  for(var j=0;j<10;j++){var hit=rects.filter(ov)[0];if(!hit)break;R.t=hit.t+hit.h+12}
  if(R.t+R.h>o.bottom){R.t=o.bottom-R.h;for(var j2=0;j2<10;j2++){var hit2=rects.filter(ov)[0];if(!hit2)break;R.l=side<0?Math.max(M,hit2.l-R.w-12):Math.min(W-M-R.w,hit2.l+hit2.w+12)}}
  rects.push(R)}
 return {sx:sx,sy:sy,rects:rects,portrait:portrait,lane:lane};
}
function cubicPts(p0,p1,p2,p3,step){var L=Math.hypot(p1[0]-p0[0],p1[1]-p0[1])+Math.hypot(p2[0]-p1[0],p2[1]-p1[1])+Math.hypot(p3[0]-p2[0],p3[1]-p2[1]);return INK.cb(p0,p1,p2,p3,Math.max(6,Math.ceil(L/step)))}
/* route every root: point lists from the seed (index 0) to the name (last). A root never runs behind another name. */
function routeRoots(L,items,rng,nz){
 var sx=L.sx,sy=L.sy,R=L.rects;
 var hits=function(pts,me){for(var k=0;k<pts.length;k++){var p=pts[k];for(var j=0;j<R.length;j++){var q=R[j],pad=j===me?-2:7;if(j===me&&k>pts.length-10)continue;if(p[0]>q.l-pad&&p[0]<q.l+q.w+pad&&p[1]>q.t-pad&&p[1]<q.t+q.h+pad)return true}}return false};
 var info=R.map(function(q,i){var ex=q.l+q.w/2;return {i:i,ex:ex,side:ex<sx?-1:1,tip:q.t+(items[i].state==="bud"?-1:7),row:Math.floor(i/2)}});
 var out;
 if(L.portrait){
  /* one taproot, swaying a little; each root runs inside it and leaves at the gap above its own row */
  var sw=4+rng()*5,tap=function(y){return sx+(sw*nz.n3((y-sy)*0.007,7.7,0.3)+3*nz.n3((y-sy)*0.021,2.1,0.6))*smooth(0,46,y-sy)};
  info.forEach(function(a){var above=sy+14;R.forEach(function(q,j){if(Math.floor(j/2)===a.row-1)above=Math.max(above,q.t+q.h+6)});a.y0=Math.min(above,a.tip-26)});
  [-1,1].forEach(function(side){info.filter(function(a){return a.side===side}).sort(function(a,b){return b.y0-a.y0}).forEach(function(a,k){a.off=side*(0.8+k*1.5)})});
  out=info.map(function(a){var pts=[];for(var y=sy+3;y<a.y0;y+=3)pts.push([tap(y)+a.off*smooth(0,30,y-sy),y]);
   var x0=tap(a.y0)+a.off,dx=a.ex-x0,dyl=a.tip-a.y0,best=null;
   var jr=[rng.range(-0.14,0.14),rng.range(-0.06,0.1),rng.range(-0.12,0.12)];[[0.5+jr[0],0.1+jr[1],0.55+jr[2]],[0.5,0.1,0.55],[0.35,0.2,0.5],[0.65,0.05,0.6],[0.25,0.35,0.4]].some(function(c){var lat=cubicPts([x0,a.y0],[x0+dx*c[0],a.y0+dyl*c[1]],[a.ex-dx*0.06,a.tip-dyl*c[2]],[a.ex,a.tip],3);if(!best)best=lat;if(!hits(lat,a.i)){best=lat;return true}return false});
   return {pts:pts.concat(best),bend:pts.length,ex:a.ex,tip:a.tip}});
 }else{
  /* a fan: every root leaves the seed in its own direction, sags a little, and comes down onto its name */
  out=info.map(function(a){var dx=a.ex-sx,dy=a.tip-sy,best=null;
   var j0=rng.range(-0.06,0.06);[[0.2,0.42,0.22],[0.3,0.3,0.3],[0.12,0.5,0.2],[0.42,0.12,0.32],[0.55,0.02,0.4]].some(function(c){var p=cubicPts([sx,sy+3],[sx+dx*(c[0]+j0),sy+3+dy*c[1]+14],[a.ex-dx*(0.16+j0),a.tip-Math.max(26,dy*c[2])],[a.ex,a.tip],3);if(!best)best=p;if(!hits(p.slice(4),a.i)){best=p;return true}return false});
   return {pts:best,bend:2,ex:a.ex,tip:a.tip}});
 }
 /* a hand: a small perpendicular wander, only where the root runs on its own */
 out.forEach(function(rt,ri){var pts=rt.pts,n=pts.length,b0=rt.bend,ph=rng()*50,tot=0;
  for(var k=Math.max(1,b0);k<n-1;k++){var p=pts[k],a0=pts[k-1],b=pts[k+1],tx=b[0]-a0[0],ty=b[1]-a0[1],l=Math.hypot(tx,ty)||1,u=(k-b0)/Math.max(1,n-1-b0),e=smooth(0,0.15,u)*(u>0.85?(1-u)/0.15:1);
   tot+=l/2;var w=(L.portrait?2.6:4.2)*nz.n3(tot*0.022,ph,1.9)*e;p[0]+=-ty/l*w;p[1]+=tx/l*w}});
 return out;
}
function rootScene(env){
 /* env: bg,art (canvases), W,H,ext (extra soil above the screen, for the climb), dpr, pal, soil (rgb), seed, layout, items:[{state}], reduce */
 var W=env.W,H=env.H,ext=env.ext,dpr=env.dpr,pal=env.pal,L=env.layout,R=L.rects,items=env.items,rng=makeRng(env.seed+"|ent"),nz=makeNoise(makeRng(env.seed+"|ent-n"));
 var roots=routeRoots(L,items,rng,nz);
 var rootC=pal.dark?mix(pal.bone,pal.ember,.12):mix("#e9e1cf",pal.live[1],.12),hot=mix(rootC,pal.dark?pal.ember:mix(pal.ember,"#f3c58f",.45),.55);
 var W0={full:[6.4,1.9],grow:[2.5,0.95],bud:[1.7,0.8]},AL={full:0.95,grow:0.72,bud:0.6};
 var inRect=function(x,y,pad){for(var i=0;i<R.length;i++){var q=R[i];if(x>q.l-pad&&x<q.l+q.w+pad&&y>q.t-pad&&y<q.t+q.h+pad)return true}return false};
 /* rootlets on the living roots only */
 roots.forEach(function(rt,i){rt.lets=[];if(items[i].state!=="full")return;var n=rt.pts.length;
  var b0=rt.bend||1;for(var k=0;k<16&&rt.lets.length<7;k++){var j=Math.floor(b0+(n-b0)*(0.12+rng()*0.78)),u=j/n;j=clamp(j,1,n-2);var p=rt.pts[j],a=rt.pts[j-1],b=rt.pts[j+1],dx=b[0]-a[0],dy=b[1]-a[1],an=Math.atan2(dy,dx)+(rng()<0.5?-1:1)*(0.55+rng()*0.6),len=7+rng()*11;
   var e=[p[0]+Math.cos(an)*len,p[1]+Math.sin(an)*len];if(inRect(e[0],e[1],5)||Math.abs(e[0]-L.sx)<L.lane+4)continue;
   rt.lets.push({u:u,pts:INK.qb(p,[p[0]+Math.cos(an-0.25)*len*0.55,p[1]+Math.sin(an-0.25)*len*0.55],e,5),w:1.3+rng()*0.6})}});
 var cache=roots.map(function(){return {k:-1,path:null}}),hi=-1,hv=0,born=0,raf=0,done=false;
 var bx=env.bg.getContext("2d"),ax=env.art.getContext("2d");
 function paint(){
  makeTiles(1);var c=bx,Hh=H+ext,soil=env.soil,st=pal.stops,lr=makeRng(env.seed+"|ent-soil");
  c.save();c.setTransform(1,0,0,1,0,0);
  /* deeper is darker; up toward the surface the soil warms a little */
  var g=c.createLinearGradient(0,0,0,Hh);g.addColorStop(0,css(mix(soil,pal.dark?st[2]:mix(pal.soil,st[4],.2),pal.dark?.10:.16)));g.addColorStop(ext/Hh,css(mix(soil,pal.dark?st[2]:pal.soil,pal.dark?.05:.08)));g.addColorStop(1,css(mix(soil,"#000000",pal.dark?.18:.14)));c.fillStyle=g;c.fillRect(0,0,W,Hh);
  /* strata */
  var y=18,k=0;while(y<Hh&&k++<60){c.strokeStyle=css(mix(soil,k%2?st[4]:pal.live[0],pal.dark?0.16:0.22),0.16+lr()*0.16);c.lineWidth=0.5+lr()*1.2;c.beginPath();var on=false;
   for(var x=-10;x<=W+10;x+=10){var yy=y+9*nz.n3(x/140,k*0.7,4.4)+2*nz.n3(x/23,k,1.1),vis=nz.n3(x/90,k*1.3,8.8)>-0.12;if(vis&&!on){c.moveTo(x,yy);on=true}else if(vis)c.lineTo(x,yy);else on=false}c.stroke();y+=22+lr()*lr()*60}
  /* old hair roots from far above, very quiet */
  c.lineCap="round";for(var i=0;i<Math.round(W/34)+6;i++){var x0=lr()*W,y0=lr()*Hh*0.9,a=Math.PI/2+(lr()-0.5)*1.4,px=x0,py=y0;c.strokeStyle=css(mix(soil,st[4],.3),0.10+lr()*0.08);c.lineWidth=0.5+lr()*0.7;c.beginPath();c.moveTo(px,py);
   for(var j=0;j<18+lr()*30;j++){a+=nz.n3(px*0.02,py*0.02,i)*0.5;px+=Math.cos(a)*5;py+=Math.sin(a)*5;c.lineTo(px,py)}c.stroke()}
  /* small stones */
  for(var i=0;i<Math.round(W*Hh/26000);i++){var x=lr()*W,y=lr()*Hh,rr=0.8+lr()*lr()*3.2;c.fillStyle=css(lr()<0.5?mix(soil,"#000000",.3):mix(soil,st[4],.22),0.35);c.beginPath();c.ellipse(x,y,rr*1.3,rr,lr()*3,0,TAU);c.fill()}
  /* wash and grain, as in the study */
  var cw=Math.ceil(W/18)+2,ch=Math.ceil(Hh/18)+2,wc=document.createElement("canvas");wc.width=cw;wc.height=ch;var wx=wc.getContext("2d"),id=wx.createImageData(cw,ch);
  for(var yy=0;yy<ch;yy++)for(var xx=0;xx<cw;xx++){var v=nz.fbm(xx*0.09,yy*0.09,3.1,3)+0.35*nz.n3(xx*0.31,yy*0.31,7.7),gg=clamp(128+v*110,0,255),o=(yy*cw+xx)*4;id.data[o]=id.data[o+1]=id.data[o+2]=gg;id.data[o+3]=255}
  wx.putImageData(id,0,0);c.imageSmoothingEnabled=true;c.globalCompositeOperation="overlay";c.globalAlpha=0.32;c.drawImage(wc,-18,-18,cw*18,ch*18);
  c.globalCompositeOperation="soft-light";c.globalAlpha=pal.dark?0.3:0.42;c.fillStyle=c.createPattern(grainTile,"repeat");c.fillRect(0,0,W,Hh);
  c.globalCompositeOperation="source-over";c.globalAlpha=1;
  /* a quiet clearing under every name, so the text always sits on plain earth */
  c.save();c.filter="blur(9px)";c.fillStyle=css(soil,0.72);R.forEach(function(q){c.fillRect(q.l-4,q.t+ext-2,q.w+8,q.h+4)});c.restore();
  /* the seed's warmth */
  var hg=c.createRadialGradient(L.sx,L.sy+ext,4,L.sx,L.sy+ext,Math.min(W,H)*0.32);hg.addColorStop(0,css(pal.ember,pal.dark?0.22:0.2));hg.addColorStop(0.4,css(pal.ember,0.06));hg.addColorStop(1,css(pal.ember,0));c.fillStyle=hg;c.fillRect(0,0,W,Hh);
  c.restore();
 }
 function grownAt(i,t){if(env.reduce)return 1;var d=i*55,u=clamp((t-d)/820,0,1);return 1-Math.pow(1-u,2.4)}
 function seedDraw(c,glow){var sx=L.sx,sy=L.sy,gl=c.createRadialGradient(sx,sy,0,sx,sy,16+glow*14);gl.addColorStop(0,css(pal.ember,0.5+glow*0.3));gl.addColorStop(1,css(pal.ember,0));c.fillStyle=gl;c.beginPath();c.arc(sx,sy,16+glow*14,0,TAU);c.fill();
  c.fillStyle=css(withL(pal.ember,glow*0.08),0.97);c.beginPath();c.ellipse(sx,sy,4.6,3,-0.3,0,TAU);c.fill();c.strokeStyle=css(rootC,0.5);c.lineWidth=0.6;c.beginPath();c.ellipse(sx,sy,8.5,5.8,-0.3,0,TAU);c.stroke()}
 function draw(t){
  var c=ax;clearCtx(c);c.save();c.setTransform(dpr,0,0,dpr,0,0);c.lineCap="round";var all=true;
  roots.forEach(function(rt,i){var s=items[i].state,g=grownAt(i,t);if(g<1)all=false;var n=rt.pts.length,k=Math.max(2,Math.round(g*(n-1))+1),wv=W0[s];
   var me=i===hi,fade=hi>=0&&!me?1-0.86*hv:1,col=me?mix(rootC,hot,hv):rootC,al=AL[s]*fade+(me?(1-AL[s])*hv:0);
   if(cache[i].k!==k){var pre=rt.pts.slice(0,k),fr=k/n;cache[i].k=k;cache[i].path=new Path2D(INK.stroke(pre,{w0:wv[0],w1:wv[0]+(wv[1]-wv[0])*fr,seed:"ent"+i,wobble:0.25,pool:false}).d)}
   if(me&&hv>0){c.strokeStyle=css(pal.ember,0.2*hv);c.lineWidth=5;c.lineJoin="round";c.stroke(cache[i].path)}
   c.fillStyle=css(col,al);c.fill(cache[i].path);
   rt.lets.forEach(function(lt){if(g<lt.u+0.04)return;var p=lt.path||(lt.path=new Path2D(INK.stroke(lt.pts,{w0:lt.w,w1:0.35,seed:"l"+i+lt.u,wobble:0.15,pool:false}).d));c.fillStyle=css(col,al*0.85);c.fill(p)});
   if(s==="bud"&&g>=1){if(!rt.bud){var x=rt.ex,t0=rt.tip+7,t1=rt.tip+48,bw=14,side=function(k){return INK.cb([x,t0],[x+k*bw*1.2,t0+1],[x+k*bw*1.15,t1-9],[x,t1],14)},Lp=side(-1),Rp=side(1),ring=Lp.concat(Rp.slice().reverse().slice(1));
     rt.bud={fill:new Path2D("M"+ring.map(function(q){return q[0].toFixed(1)+" "+q[1].toFixed(1)}).join("L")+"Z"),ring:new Path2D(INK.stroke(ring.concat(ring.slice(1,4)),{w0:1.6,w1:1.3,closed:false,seed:"bud",wobble:0.2,pool:false}).d),
      stem:new Path2D(INK.stroke([[x,rt.tip-1],[x+0.4,rt.tip+3],[x,t0+1]],{w0:1.8,w1:1.4,seed:"bs",wobble:0.1,pool:false}).d)}}
    c.fillStyle=css(env.soil,0.97);c.fill(rt.bud.fill);c.fillStyle=css(col,al);c.fill(rt.bud.ring);c.fill(rt.bud.stem)}
  });
  seedDraw(c,hi>=0?hv:0);
  c.restore();return all}
 function loop(){var t=performance.now()-born;var all=draw(t);if(all){raf=0;done=true;if(env.onGrown)env.onGrown();return}raf=requestAnimationFrame(loop)}
 return {roots:roots,
  paint:paint,
  start:function(){born=performance.now();if(env.reduce){draw(1e9);done=true;return}raf=requestAnimationFrame(loop)},
  get grown(){return done},
  /* brighten one root, fade the rest (h from 0 to 1) */
  highlight:function(i,h){hi=i;hv=h;if(raf){return}draw(1e9)},
  finish:function(){if(raf){cancelAnimationFrame(raf);raf=0}done=true;draw(1e9)},
  stop:function(){if(raf)cancelAnimationFrame(raf);raf=0},
  /* a point on root i: u=0 at the name, u=1 at the seed */
  along:function(i,u){var p=roots[i].pts,n=p.length,f=(1-clamp(u,0,1))*(n-1),j=Math.floor(f),q=f-j,a=p[j],b=p[Math.min(n-1,j+1)];return [a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q]}};
}

/* ---------- controller ---------- */
var st={token:0,el:null,c:null,env:null,tree:null,raf:0,last:0,key:"",visible:false,perf:[],intervals:[],firstFrameAt:0,builtAt:0,settledAt:0,growStart:0};
var reduce=window.matchMedia?window.matchMedia("(prefers-reduced-motion: reduce)"):{matches:false};
function init(o){stop();st.token++;st.key=null;st.tree=null;st.env=null;st.o=o;st.el=o.stage;st.c=o.canvases;st.ctx=st.c.map(function(c){return c.getContext("2d")})}
function dims(){var r=st.el.getBoundingClientRect();return {W:Math.round(r.width),H:Math.round(r.height)}}
function build(force){
 var o=st.o,p=o.params(),d=dims();if(!d.W||!d.H)return;
 var k=[d.W,d.H,p.seed,p.works,p.mode,p.season,p.dark].join("|");
 if(!force&&k===st.key&&st.tree)return;
 var pk=[d.W,d.H,p.seed,p.works,p.mode].join("|"),onlyPal=st.tree&&st.key&&st.key.split("|").slice(0,5).join("|")===pk;
 st.key=k;var pal=KT.studyPalette(p.season,p.dark);
 if(onlyPal&&st.tree.settled){st.env.pal=pal;st.env.band=o.band();st.env.topInk=o.topInk();paintGround(Object.assign({},st.env,{dpr:1}));st.tree.setPalette(pal);if(!reduce.matches)start();return}
 stop();var dpr=Math.min(2,window.devicePixelRatio||1);
 /* the sky and soil are soft textures: one pixel per CSS pixel is enough and four times cheaper */
 st.c.forEach(function(c,i){var r=i===0?1:dpr;c.width=Math.round(d.W*r);c.height=Math.round(d.H*r)});
 var m=o.measure(),rng=makeRng(p.seed+"|gates");
 var G=Math.round(m.T+(m.B-m.T)*(d.H>d.W*1.05?0.84:0.8));
 var layout=layoutGates({W:d.W,H:d.H,T:m.T,G:G,B:m.B,sizes:m.sizes,rng:rng});
 o.placeGates(layout.rects);
 var env={W:d.W,H:d.H,T:m.T,G:G,B:m.B,dpr:dpr,seed:p.seed,works:p.works,mode:p.mode,pal:pal,bg:st.ctx[0],art:st.ctx[1],fx:st.ctx[2],layout:layout,Sx:layout.cx,Ry:layout.Ry,band:o.band(),topInk:o.topInk(),verbColours:o.verbColours};
 st.env=env;st.tree=null;clearCtx(env.art);clearCtx(env.fx);clearCtx(env.bg);
 /* the gates and the band are usable now; the drawing starts after the browser has shown them */
 var token=++st.token;st.builtAt=performance.now();
 requestAnimationFrame(function(){setTimeout(function(){if(token!==st.token)return;
  var t0=performance.now();paintGround(Object.assign({},env,{dpr:1}));var tp=performance.now();
  st.tree=createKok(env);st.settledAt=0;st.times={paint:tp-t0,create:performance.now()-tp,firstUsable:st.builtAt};
  if(reduce.matches){st.tree.settle();st.settledAt=performance.now();st.tree.still()}
  else{st.growStart=performance.now();start()}},0)});
}
function frame(now){st.raf=requestAnimationFrame(frame);var settled=st.tree.settled,interval=settled?1000/15:0;if(now-st.last<interval-3)return;
 var dt=Math.min(0.1,(now-st.last)/1000||1/30);st.intervals.push(now-st.last);if(st.intervals.length>600)st.intervals.shift();st.last=now;
 var t0=performance.now();
 if(!settled){if(st.tree.grow(5,dt)&&!st.settledAt){st.settledAt=performance.now()}}
 else st.tree.breathe(dt);
 st.perf.push({ms:performance.now()-t0,s:settled});if(st.perf.length>900)st.perf.shift()}
function start(){if(st.raf||!st.visible||document.hidden||!st.tree)return;if(reduce.matches&&st.tree.settled)return;st.last=performance.now();st.raf=requestAnimationFrame(frame)}
function stop(){if(st.raf)cancelAnimationFrame(st.raf);st.raf=0}
function finish(){if(st.tree&&!st.tree.settled&&!reduce.matches){st.tree.settle();st.settledAt=performance.now()}}
function show(){st.visible=true;build(false);start()}
function hide(){st.visible=false;stop()}
document.addEventListener("visibilitychange",function(){if(document.hidden)stop();else if(st.visible)start()});
var rsz=0,lastSize="";
window.addEventListener("resize",function(){clearTimeout(rsz);rsz=setTimeout(function(){if(!st.visible)return;var d=dims(),s=d.W+"x"+d.H;if(s===lastSize)return;lastSize=s;var was=st.tree&&st.tree.settled;build(true);if(was)finish()},200)});
if(reduce.addEventListener)reduce.addEventListener("change",function(){if(st.visible)build(true)});
function perf(){var s=st.perf.filter(function(x){return x.s}).map(function(x){return x.ms}).sort(function(a,b){return a-b}),g=st.perf.filter(function(x){return !x.s}).map(function(x){return x.ms}).sort(function(a,b){return a-b});
 var q=function(a,p){return a.length?a[Math.min(a.length-1,Math.floor(a.length*p))]:0};
 return {settledFrames:s.length,settledAvg:s.reduce(function(a,b){return a+b},0)/(s.length||1),settledP95:q(s,0.95),settledMax:s[s.length-1]||0,growFrames:g.length,growP95:q(g,0.95),growMax:g[g.length-1]||0,
  times:st.times,growMs:st.settledAt&&st.growStart?st.settledAt-st.growStart:null,stats:st.tree?st.tree.stats():null,settled:st.tree?st.tree.settled:false}}
return {init:init,place:function(){if(st.o&&st.env&&st.env.layout)st.o.placeGates(st.env.layout.rects)},show:show,hide:hide,build:build,finish:finish,perf:perf,resetPerf:function(){st.perf=[];st.intervals=[]},
 info:function(){return st.env?{cx:st.env.layout.cx,Ry:st.env.layout.Ry,top:st.env.layout.top,T:st.env.T,G:st.env.G,B:st.env.B,W:st.env.W,H:st.env.H,gates:(st.tree?st.tree.gates:st.env.layout.fruit).map(function(g){return {x:g.x,y:g.y,v:g.v,reached:!!g.reached}})}:null},
 get settled(){return !!(st.tree&&st.tree.settled)},layoutGates:layoutGates,makeRng:makeRng,layoutRoots:layoutRoots,rootScene:rootScene};
})();
