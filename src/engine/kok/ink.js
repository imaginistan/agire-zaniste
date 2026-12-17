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
/* ---------- ink: the Kök stroke model for the interface ----------
   A line is laid down the way the study lays a branch: thick where it starts, thinning toward the tip,
   never perfectly straight, with ink pooling where it began and where it turns.
   Everything below (icons, pictures, verb forms, signatures, dividers, progress twigs) is drawn through it. */
export const INK=(function(){
"use strict";
function h32(s){var h=2166136261;s=String(s);for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function rng(seed){var a=h32(seed)||1;return function(){a^=a<<13;a>>>=0;a^=a>>>17;a^=a<<5;a>>>=0;return a/4294967296}}
function f(n){return Math.round(n*100)/100}
/* smooth 1-D noise from a seed: a few sines, enough for a hand */
function wob(r){var p1=r()*6.28,p2=r()*6.28,p3=r()*6.28,k1=0.6+r()*0.5,k2=1.7+r()*0.8,k3=3.9+r();return function(t){return 0.55*Math.sin(t*k1+p1)+0.3*Math.sin(t*k2+p2)+0.15*Math.sin(t*k3+p3)}}

/* one stroke: points -> tapered outline (filled path) + pooled ink */
function stroke(pts,o){
 var n=pts.length;if(n<2)return {d:"",pool:""};
 var w0=o.w0,w1=o.w1===undefined?w0*0.45:o.w1,r=rng(o.seed||"s"),nz=wob(r),amp=o.wobble===undefined?0.35:o.wobble,closed=!!o.closed;
 var L=[0];for(var i=1;i<n;i++)L.push(L[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));var tot=L[n-1]||1;
 var lt=[],rt=[];
 for(var i=0;i<n;i++){
  var a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l,t=L[i]/tot;
  var w=closed?w0*(0.82+0.18*Math.sin(Math.PI*t)):(w0+(w1-w0)*Math.pow(t,0.9));
  w*=1+0.16*nz(L[i]*0.35+3);
  if(!closed&&t>0.92)w*=Math.max(0.35,1-(t-0.92)*7);
  var off=amp*nz(L[i]*0.22);var cx=pts[i][0]+nx*off,cy=pts[i][1]+ny*off;
  lt.push([cx+nx*w/2,cy+ny*w/2]);rt.push([cx-nx*w/2,cy-ny*w/2]);
 }
 var d="M"+f(lt[0][0])+" "+f(lt[0][1]);
 for(var i=1;i<n;i++)d+="L"+f(lt[i][0])+" "+f(lt[i][1]);
 var we=Math.max(0.2,Math.hypot(lt[n-1][0]-rt[n-1][0],lt[n-1][1]-rt[n-1][1])/2);
 d+="A"+f(we)+" "+f(we)+" 0 0 1 "+f(rt[n-1][0])+" "+f(rt[n-1][1]);
 for(var i=n-2;i>=0;i--)d+="L"+f(rt[i][0])+" "+f(rt[i][1]);
 var ws=Math.max(0.2,Math.hypot(lt[0][0]-rt[0][0],lt[0][1]-rt[0][1])/2);
 d+="A"+f(ws)+" "+f(ws)+" 0 0 1 "+f(lt[0][0])+" "+f(lt[0][1])+"Z";
 /* pools: at the start, and wherever the line turns sharply */
 var pool="";if(o.pool!==false){var pr=w0*0.78;pool+=circ(pts[0][0],pts[0][1],pr);
  for(var i=2;i<n-2;i++){var ax=pts[i][0]-pts[i-2][0],ay=pts[i][1]-pts[i-2][1],bx=pts[i+2][0]-pts[i][0],by=pts[i+2][1]-pts[i][1];var c=(ax*bx+ay*by)/((Math.hypot(ax,ay)*Math.hypot(bx,by))||1);if(c<0.35){pool+=circ(pts[i][0],pts[i][1],w0*0.62);i+=3}}}
 return {d:d,pool:pool};
}
function circ(x,y,r){return "M"+f(x-r)+" "+f(y)+"a"+f(r)+" "+f(r)+" 0 1 0 "+f(2*r)+" 0a"+f(r)+" "+f(r)+" 0 1 0 "+f(-2*r)+" 0Z"}
function poly(pts){return "M"+pts.map(function(p){return f(p[0])+" "+f(p[1])}).join("L")+"Z"}
function paths(parts){return parts.map(function(p){return '<path class="'+p.c+'" d="'+p.d+'"/>'}).join("")}
function inkParts(pts,o,cls){var s=stroke(pts,o),out=[{c:cls,d:s.d}];if(s.pool)out.push({c:cls+" pool",d:s.pool});return out}

/* curves -> points */
function qb(p0,p1,p2,n){var o=[];for(var i=0;i<=n;i++){var t=i/n,u=1-t;o.push([u*u*p0[0]+2*u*t*p1[0]+t*t*p2[0],u*u*p0[1]+2*u*t*p1[1]+t*t*p2[1]])}return o}
function cb(p0,p1,p2,p3,n){var o=[];for(var i=0;i<=n;i++){var t=i/n,u=1-t;o.push([u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0],u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]])}return o}
function tf(pts,x,y,a,s){var c=Math.cos(a),si=Math.sin(a);return pts.map(function(p){var px=(p[0]-12)*s,py=(p[1]-22)*s;return [x+px*c-py*si,y+px*si+py*c]})}

/* ---------- the forms: each verb grows its own thing at the end of its branch ----------
   Each form lives in a 24 box with its stem foot at (12,22). Parts: st = ink stem, bl = body (verb colour), ol = ink outline */
var FORMS={
 ogren:function(fill){ /* tomurcuk · a closed bud */
  var R=[].concat(cb([12,14],[17.5,11.5],[15.5,5],[12,2.2],10),cb([12,2.2],[8.5,5],[6.5,11.5],[12,14],10).slice(1));
  return [{k:"st",pts:qb([12,22],[11.2,18],[12,14],6),w0:1.9,w1:1.3},{k:"bl",fill:R,closed:true,w0:1.15,line:fill?0.6:1}];},
 yap:function(fill){ /* yaprak · a leaf */
  var A=cb([9,15],[9.5,8],[14.5,4],[20.5,3],12),B=cb([20.5,3],[20,9.5],[15.5,14.5],[9,15],12);
  return [{k:"st",pts:qb([12,22],[10.4,18.5],[9,15],6),w0:1.9,w1:1.4},{k:"bl",fill:A.concat(B.slice(1)),closed:true,w0:1.1,line:fill?0.6:1},{k:"vein",pts:qb([9.6,14.4],[14,9.5],[19,4.2],6),w0:0.8,w1:0.35}];},
 paylas:function(fill){ /* tohum · seeds leaving the pod */
  var seed=function(x,y,a,s){var o=[];for(var i=0;i<=14;i++){var t=i/14*Math.PI*2;o.push([x+Math.cos(t)*2.9*s*Math.cos(a)-Math.sin(t)*1.7*s*Math.sin(a),y+Math.cos(t)*2.9*s*Math.sin(a)+Math.sin(t)*1.7*s*Math.cos(a)])}return o};
  return [{k:"st",pts:qb([12,22],[11,17.5],[8.2,14],6),w0:1.9,w1:1.2},
   {k:"bl",fill:seed(8.6,10.5,-1.1,1.05),closed:true,w0:0.9,line:fill?0.6:1},{k:"bl",fill:seed(15,6.4,-0.6,1),closed:true,w0:0.9,line:fill?0.6:1},{k:"bl",fill:seed(17.8,13.6,0.2,0.9),closed:true,w0:0.9,line:fill?0.6:1},
   {k:"trail",pts:qb([9.8,12.8],[12.5,13.5],[15.2,13.8],4),w0:0.55,w1:0.25},{k:"trail",pts:qb([10.4,9.2],[11.8,7.6],[12.6,7],4),w0:0.55,w1:0.25}];},
 ogret:function(fill){ /* çiçek · a blossom with five petals */
  var out=[{k:"st",pts:qb([12,22],[12.8,17.5],[12,13.2],6),w0:1.9,w1:1.3}];
  for(var j=0;j<5;j++){var a=-Math.PI/2+j*Math.PI*2/5,cx=12+Math.cos(a)*4.3,cy=9.2+Math.sin(a)*4.3,P=[];
   for(var i=0;i<=12;i++){var t=i/12*Math.PI*2,rx=3.05,ry=2.05;P.push([cx+Math.cos(t)*rx*Math.cos(a)-Math.sin(t)*ry*Math.sin(a),cy+Math.cos(t)*rx*Math.sin(a)+Math.sin(t)*ry*Math.cos(a)])}
   out.push({k:"bl",fill:P,closed:true,w0:0.85,line:fill?0.55:1})}
  out.push({k:"eye",dot:[12,9.2,1.55]});return out;},
 gelistir:function(fill){ /* nar · the pomegranate, a fruit with a crown */
  var R=[];for(var i=0;i<=24;i++){var t=i/24*Math.PI*2;R.push([12+Math.cos(t)*6.6*(1+0.035*Math.sin(t*4)),12.6+Math.sin(t)*6.1])}
  var C=[[9.2,7.4],[9.6,4.2],[10.9,6.1],[12,3.2],[13.1,6.1],[14.4,4.2],[14.8,7.4]];
  return [{k:"st",pts:qb([12,22],[12.3,20.6],[12,18.6],3),w0:1.7,w1:1.3},{k:"bl",fill:R,closed:true,w0:1.1,line:fill?0.6:1},{k:"crown",fill:C.concat([[12,8.2]]),closed:true,w0:0.75,line:1}];},
 kok:function(fill){ /* kök · a root forking under the ground line */
  return [{k:"st",pts:qb([12,1.8],[12.6,5],[12,8.6],5),w0:1.3,w1:1.8},{k:"gr",pts:qb([3,8.8],[12,8.2],[21,9],8),w0:1.05,w1:0.8,wob:0.2},
   {k:"rt",pts:cb([12,9],[11,13],[7.5,15],[4.5,21.5],10),w0:fill?2.6:2.1,w1:0.5},{k:"rt",pts:cb([12,9],[13.5,13],[12,17],[12.8,22],10),w0:fill?2.3:1.9,w1:0.5},{k:"rt",pts:qb([12.6,13.2],[16.5,15],[19.8,19.8],7),w0:fill?1.6:1.3,w1:0.4},{k:"rt",pts:qb([8.4,15.2],[6.4,15.4],[4.2,14.6],5),w0:0.9,w1:0.3}];},
 fruit:function(fill){ /* meyve · a work given form */
  var R=[];for(var i=0;i<=22;i++){var t=i/22*Math.PI*2;R.push([12+Math.cos(t)*6.2*(1+0.04*Math.sin(t*3)),13.6+Math.sin(t)*5.8])}
  return [{k:"st",pts:qb([12,7.8],[12.4,5],[13.8,2.6],4),w0:1.5,w1:1},{k:"bl",fill:R,closed:true,w0:1.1,line:fill?0.6:1},{k:"lf",fill:cb([13.8,4],[15.5,1.6],[19,1.8],[20,3.2],6).concat(cb([20,3.2],[18,5.4],[15.6,5.6],[13.8,4],6).slice(1)),closed:true,w0:0.7,line:1}];}
};
function formParts(v,fill,place,seed){
 /* place = {x,y,a,s} puts the form's foot at x,y, rotated a, scaled s; default identity */
 var P=place||{x:12,y:22,a:0,s:1},T=function(pts){return tf(pts,P.x,P.y,P.a,P.s)},sw=P.s,out=[];
 FORMS[v](fill).forEach(function(q,i){var sd=(seed||v)+i;
  if(q.dot){var c=T([[q.dot[0],q.dot[1]]])[0];out.push({c:"st",d:circ(c[0],c[1],q.dot[2]*sw)});return}
  if(q.fill){var pts=T(q.fill);if(fill||q.k==="lf"||q.k==="crown")out.push({c:(q.k==="lf"?"lf":"bl")+" body",d:poly(pts)});
   inkParts(pts,{w0:q.w0*sw*q.line,closed:true,seed:sd,wobble:0.12*sw,pool:false},q.k==="lf"?"lfo":(fill?"blo":"ol")).forEach(function(x){out.push(x)});return}
  var cls=q.k==="st"?"st":q.k==="gr"?"gr":q.k==="rt"?"rt":q.k==="vein"?"vein":"st";
  inkParts(T(q.pts),{w0:q.w0*sw,w1:q.w1*sw,seed:sd,wobble:(q.wob||0.18)*sw},cls).forEach(function(x){out.push(x)});
 });
 return out;
}
var GC={};
function glyph(v,o){o=o||{};var key=v+(o.fill?1:0)+(o.cls||"");if(GC[key])return GC[key];
 var s='<svg class="gl gl-'+v+(o.fill?" on":"")+(o.cls?" "+o.cls:"")+'" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+paths(formParts(v,!!o.fill))+'</svg>';
 return GC[key]=s}

/* a verb's twig: the header motif. A branch from the lower left, a side shoot, the verb's form at each tip */
var TC={};
function twig(v,o){o=o||{};var key=v+(o.big?"b":"");if(TC[key])return TC[key];
 var r=rng("twig"+v),out=[],main=cb([2,54],[18,50],[30,34],[46,24],16),side=qb(main[9],[38,44],[56,42],8),side2=qb(main[5],[18,34],[22,24],7);
 inkParts(main,{w0:4.2,w1:1.6,seed:v+"m",wobble:0.4},"st").forEach(function(x){out.push(x)});
 inkParts(side,{w0:2.2,w1:1,seed:v+"s",wobble:0.3},"st").forEach(function(x){out.push(x)});
 inkParts(side2,{w0:1.8,w1:0.9,seed:v+"t",wobble:0.3},"st").forEach(function(x){out.push(x)});
 [{x:46,y:24,a:0.75,s:0.95},{x:56,y:42,a:1.5,s:0.72},{x:22,y:24,a:-0.25,s:0.66}].forEach(function(p,i){formParts(v,true,p,v+"f"+i).forEach(function(x){out.push(x)})});
 var s='<svg class="twig gl-'+v+'" viewBox="-6 -6 74 64" aria-hidden="true" focusable="false">'+paths(out)+'</svg>';return TC[key]=s}

/* progress as growth: the twig reaches the current node; done nodes carry a leaf, the current one a bud, later ones are not grown yet */
function grow(total,done,cur,v){
 v=v||"yap";var gap=total>7?22:28,W=16+gap*(total-1)+14,out=[],y=20,ptsAt=function(i){return [8+i*gap,y+1.6*Math.sin(i*1.9)]};
 var reach=Math.min(total-1,Math.max(cur,done-1));var pts=[];for(var i=0;i<=reach*4;i++){var t=i/4,x0=ptsAt(Math.floor(t)),x1=ptsAt(Math.min(total-1,Math.floor(t)+1)),u=t-Math.floor(t);pts.push([x0[0]+(x1[0]-x0[0])*u,x0[1]+(x1[1]-x0[1])*u])}
 if(pts.length<2)pts=[ptsAt(0),[ptsAt(0)[0]+5,y]];
 inkParts(pts,{w0:3.4,w1:1.8,seed:"g"+total,wobble:0.3},"st").forEach(function(x){out.push(x)});
 for(var i=0;i<total;i++){var p=ptsAt(i);
  if(i<done||(cur<0&&i<done)){var up=i%2?1:-1;formParts("yap",true,{x:p[0],y:p[1],a:up<0?0.5:Math.PI-0.5,s:0.62},"g"+i).forEach(function(x){x.c+=" vy";out.push(x)})}
  else if(i===cur){formParts("ogren",true,{x:p[0],y:p[1],a:0,s:0.6},"c").forEach(function(x){x.c+=" vc";out.push(x)});out.push({c:"st",d:circ(p[0],p[1],1.9)})}
  else out.push({c:"later",d:circ(p[0],p[1],1.6)});
 }
 return '<svg class="grow" viewBox="0 -4 '+W+' 40" width="'+W+'" height="40" aria-hidden="true" focusable="false">'+paths(out)+'</svg>';
}

/* the ground line used as a divider: a mask image, so it takes the rule colour of either theme */
function groundMask(){var r=rng("ground"),nz=wob(r),pts=[];for(var x=0;x<=600;x+=6)pts.push([x,5+1.3*nz(x*0.05)+0.5*nz(x*0.31+9)]);
 var s=stroke(pts,{w0:1.7,w1:1.5,seed:"gl",wobble:0.2,pool:false});
 var d=s.d;var dots="";for(var i=0;i<26;i++){var x=r()*600,y=7+r()*3;dots+=circ(x,y,0.35+r()*0.5)}
 var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 12" width="600" height="12"><path d="'+d+dots+'" fill="#000"/></svg>';
 return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")'}

/* a person's signature: a small sprig grown from their key (the same rule as the big tree, in miniature) */
var SC={};
function sig(name,cls){var key=name+"|"+(cls||"");if(SC[key])return SC[key];
 var r=rng("imza|"+name),out=[],lean=(r()-0.5)*6,top=[16+lean,5+r()*3],stem=cb([16,30],[15+lean*0.2,22],[16+lean*0.8,14],top,12);
 inkParts(stem,{w0:2.6,w1:1.1,seed:name,wobble:0.3},"st").forEach(function(x){out.push(x)});
 var vs=["ogren","yap","paylas","ogret","gelistir"],n=2+Math.floor(r()*3);
 for(var i=0;i<n;i++){var at=stem[3+Math.floor(r()*7)],side=i%2?1:-1,len=5+r()*5,end=[at[0]+side*len,at[1]-3-r()*5];
  inkParts(qb(at,[at[0]+side*len*0.5,at[1]-0.5],end,5),{w0:1.5,w1:0.7,seed:name+i,wobble:0.2},"st").forEach(function(x){out.push(x)});
  var v=vs[Math.floor(r()*5)];if(v==="gelistir")v="yap";
  formParts(v,true,{x:end[0],y:end[1],a:side*(0.6+r()*0.5),s:0.42},name+"f"+i).forEach(function(x){x.c+=" sv-"+v;out.push(x)})}
 var tv=vs[Math.floor(r()*4)];formParts(tv,true,{x:top[0],y:top[1]+0.5,a:lean*0.05,s:0.48},name+"top").forEach(function(x){x.c+=" sv-"+tv;out.push(x)});
 var s='<svg class="sig'+(cls?" "+cls:"")+'" viewBox="0 0 32 32" aria-hidden="true" focusable="false">'+paths(out)+'</svg>';return SC[key]=s}

/* ---------- converting line pictures into ink: parse each shape, re-lay it as strokes ----------
   A small SVG geometry reader (paths with lines, curves and arcs; circles, ellipses, rects) so no DOM measuring is needed. */
var PC={};
function arcPts(x1,y1,rx,ry,phi,fa,fs,x2,y2){
 if(!rx||!ry)return [[x2,y2]];phi=phi*Math.PI/180;var c=Math.cos(phi),s=Math.sin(phi),dx=(x1-x2)/2,dy=(y1-y2)/2,xp=c*dx+s*dy,yp=-s*dx+c*dy;
 rx=Math.abs(rx);ry=Math.abs(ry);var l=xp*xp/(rx*rx)+yp*yp/(ry*ry);if(l>1){rx*=Math.sqrt(l);ry*=Math.sqrt(l)}
 var num=rx*rx*ry*ry-rx*rx*yp*yp-ry*ry*xp*xp,den=rx*rx*yp*yp+ry*ry*xp*xp,k=(fa===fs?-1:1)*Math.sqrt(Math.max(0,num/den)),cxp=k*rx*yp/ry,cyp=-k*ry*xp/rx;
 var cx=c*cxp-s*cyp+(x1+x2)/2,cy=s*cxp+c*cyp+(y1+y2)/2,ang=function(ux,uy,vx,vy){var a=Math.atan2(ux*vy-uy*vx,ux*vx+uy*vy);return a};
 var t1=ang(1,0,(xp-cxp)/rx,(yp-cyp)/ry),dt=ang((xp-cxp)/rx,(yp-cyp)/ry,(-xp-cxp)/rx,(-yp-cyp)/ry);
 if(!fs&&dt>0)dt-=2*Math.PI;else if(fs&&dt<0)dt+=2*Math.PI;
 var n=Math.max(4,Math.ceil(Math.abs(dt)*Math.max(rx,ry)/1.5)),o=[];for(var i=1;i<=n;i++){var t=t1+dt*i/n;o.push([cx+rx*Math.cos(t)*c-ry*Math.sin(t)*s,cy+rx*Math.cos(t)*s+ry*Math.sin(t)*c])}return o}
function parsePath(d){
 var tk=d.match(/[a-zA-Z]|-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/g)||[],i=0,cmd="",x=0,y=0,sx=0,sy=0,px=0,py=0,runs=[],cur=null,last="";
 var num=function(){return parseFloat(tk[i++])},flag=function(){var t=tk[i];if(t.length>1&&/^[01]/.test(t)){tk[i]=t.slice(1);return +t[0]}i++;return +t};
 var start=function(){if(cur&&cur.pts.length>1)runs.push(cur);cur={pts:[[x,y]],closed:false}};
 var add=function(p){if(!cur)start();cur.pts.push(p)};
 while(i<tk.length){if(/[a-zA-Z]/.test(tk[i]))cmd=tk[i++];var rel=cmd===cmd.toLowerCase(),C=cmd.toUpperCase();
  if(C==="Z"){if(cur){cur.pts.push([sx,sy]);cur.closed=true;runs.push(cur);cur=null}x=sx;y=sy;last="Z";continue}
  if(C==="M"){var nx=num(),ny=num();x=rel?x+nx:nx;y=rel?y+ny:ny;sx=x;sy=y;start();cmd=rel?"l":"L";last="M";continue}
  if(C==="L"){var nx=num(),ny=num();x=rel?x+nx:nx;y=rel?y+ny:ny;add([x,y])}
  else if(C==="H"){var nx=num();x=rel?x+nx:nx;add([x,y])}
  else if(C==="V"){var ny=num();y=rel?y+ny:ny;add([x,y])}
  else if(C==="C"||C==="S"||C==="Q"||C==="T"){
   var p0=[x,y],c1,c2,e;
   if(C==="C"){c1=[num(),num()];c2=[num(),num()];e=[num(),num()];if(rel){c1=[x+c1[0],y+c1[1]];c2=[x+c2[0],y+c2[1]];e=[x+e[0],y+e[1]]}}
   else if(C==="S"){c1=/[CS]/.test(last)?[2*x-px,2*y-py]:[x,y];c2=[num(),num()];e=[num(),num()];if(rel){c2=[x+c2[0],y+c2[1]];e=[x+e[0],y+e[1]]}}
   else if(C==="Q"){c1=[num(),num()];e=[num(),num()];if(rel){c1=[x+c1[0],y+c1[1]];e=[x+e[0],y+e[1]]}c2=null}
   else {c1=/[QT]/.test(last)?[2*x-px,2*y-py]:[x,y];e=[num(),num()];if(rel)e=[x+e[0],y+e[1]];c2=null}
   var L=Math.hypot(e[0]-x,e[1]-y)+Math.hypot(c1[0]-x,c1[1]-y),n=Math.max(4,Math.ceil(L/1.5)),pts=c2?cb(p0,c1,c2,e,n):qb(p0,c1,e,n);pts.slice(1).forEach(add);
   px=c2?c2[0]:c1[0];py=c2?c2[1]:c1[1];x=e[0];y=e[1];last=C;continue}
  else if(C==="A"){var rx=num(),ry=num(),ph=num(),fa=flag(),fs=flag(),ex=num(),ey=num();if(rel){ex+=x;ey+=y}arcPts(x,y,rx,ry,ph,fa,fs,ex,ey).forEach(add);x=ex;y=ey}
  else{i++}
  last=C;px=x;py=y}
 if(cur&&cur.pts.length>1)runs.push(cur);return runs}
function attrs(s){var o={},re=/([\w-]+)="([^"]*)"/g,m;while((m=re.exec(s)))o[m[1]]=m[2];return o}
function ellipseRun(cx,cy,rx,ry){var n=Math.max(16,Math.ceil((rx+ry)*1.6)),o=[];for(var i=0;i<=n;i++){var t=i/n*Math.PI*2;o.push([cx+rx*Math.cos(t),cy+ry*Math.sin(t)])}return [{pts:o,closed:true}]}
function rectRun(x,y,w,h,r){r=Math.min(r||0,w/2,h/2);var d="M"+(x+r)+" "+y+"H"+(x+w-r)+(r?"A"+r+" "+r+" 0 0 1 "+(x+w)+" "+(y+r):"")+"V"+(y+h-r)+(r?"A"+r+" "+r+" 0 0 1 "+(x+w-r)+" "+(y+h):"")+"H"+(x+r)+(r?"A"+r+" "+r+" 0 0 1 "+x+" "+(y+h-r):"")+"V"+(y+r)+(r?"A"+r+" "+r+" 0 0 1 "+(x+r)+" "+y:"")+"Z";return parsePath(d)}
function xform(runs,t){if(!t)return runs;var m=t.match(/rotate\(([-\d.]+)\s*,?\s*([-\d.]+)?\s*,?\s*([-\d.]+)?\)/);if(!m)return runs;var a=+m[1]*Math.PI/180,ox=+(m[2]||0),oy=+(m[3]||0),c=Math.cos(a),s=Math.sin(a);
 runs.forEach(function(r){r.pts=r.pts.map(function(p){var dx=p[0]-ox,dy=p[1]-oy;return [ox+dx*c-dy*s,oy+dx*s+dy*c]})});return runs}
function resample(pts,step){var out=[pts[0]],acc=0;for(var i=1;i<pts.length;i++){var a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!l)continue;var t=step-acc;while(t<=l){out.push([a[0]+(b[0]-a[0])*t/l,a[1]+(b[1]-a[1])*t/l]);t+=step}acc=l-(t-step)}var e=pts[pts.length-1],q=out[out.length-1];if(Math.hypot(e[0]-q[0],e[1]-q[1])>step*0.3)out.push(e);return out.length<2?[pts[0],e]:out}
function dashSplit(run,dash){if(!dash)return [run];var pat=dash.split(/[ ,]+/).map(Number).filter(function(x){return x>=0});if(!pat.length)return [run];
 var out=[],cur=[],acc=0,k=0,on=true,lim=pat[0];for(var i=0;i<run.length;i++){if(i){acc+=Math.hypot(run[i][0]-run[i-1][0],run[i][1]-run[i-1][1])}
  while(acc>lim){acc-=lim;if(on&&cur.length){cur.push(run[i]);if(cur.length>1)out.push(cur)}cur=[];on=!on;k=(k+1)%pat.length;lim=pat[k]||0.5}
  if(on)cur.push(run[i])}if(on&&cur.length>1)out.push(cur);
 return out.map(function(r){return r.length<2?[r[0],[r[0][0]+0.3,r[0][1]]]:r})}
function inkify(src,o){
 var out="",seed=o.seed||"p",re=/<(path|circle|ellipse|rect|line|text)\b([^>]*?)(\/>|>([\s\S]*?)<\/text>)/g,m,ei=0;
 while((m=re.exec(src))){var tag=m[1],A=attrs(m[2]),cls=(A["class"]||"").split(/\s+/).filter(Boolean),c=cls.indexOf("a")>=0?"a":cls.indexOf("b")>=0?"b":cls.indexOf("g")>=0?"g":cls.indexOf("soft")>=0?"soft":"k";ei++;
  if(tag==="text"){out+=m[0].replace("<text",'<text class="ptx"');continue}
  if(cls.indexOf("shade")>=0){out+='<path class="shade" d="'+(A.d||"")+'"/>';continue}
  if(cls.indexOf("fa")>=0){var cx=+A.cx,cy=+A.cy,rr=+A.r,pts=[];for(var i=0;i<=12;i++){var t=i/12*6.283;pts.push([cx+Math.cos(t)*rr*(1+0.06*Math.sin(t*3+ei)),cy+Math.sin(t)*rr])}out+='<path class="fa" d="'+poly(pts)+'"/>';continue}
  var runs=tag==="path"?parsePath(A.d||""):tag==="circle"?ellipseRun(+A.cx,+A.cy,+A.r,+A.r):tag==="ellipse"?ellipseRun(+A.cx,+A.cy,+A.rx,+A.ry):tag==="rect"?rectRun(+(A.x||0),+(A.y||0),+A.width,+A.height,+(A.rx||0)):[{pts:[[+A.x1,+A.y1],[+A.x2,+A.y2]],closed:false}];
  runs=xform(runs,A.transform);
  var sw=+(A["stroke-width"]||0),scale=sw?sw/(o.base||2):1,w0=o.w0*(c==="soft"?0.62:1)*scale,dash=A["stroke-dasharray"];
  runs.forEach(function(r,ri){var run=resample(r.pts,o.step||1.6),closed=r.closed&&run.length>6;
   if(closed){run=run.concat(run.slice(1,Math.max(2,Math.round(run.length*0.06))))}
   dashSplit(run,dash).forEach(function(seg,si){
    var s=stroke(seg,{w0:w0,w1:closed||dash?w0*0.8:w0*0.42,closed:false,seed:seed+ei+"-"+ri+"-"+si,wobble:o.wobble,pool:!dash&&c!=="soft"});
    out+='<path class="'+c+'" d="'+s.d+'"/>';if(s.pool)out+='<path class="'+c+' pool" d="'+s.pool+'"/>';});
  });
 }
 return out;
}
function pic(name,src,cls){var key=name+"|pic";if(!PC[key])PC[key]=inkify(src,{w0:3.6,step:1.7,wobble:0.45,base:2,seed:name});
 return '<svg class="pic'+(cls?" "+cls:"")+'" viewBox="0 0 120 120" aria-hidden="true" focusable="false">'+PC[key]+'</svg>'}
function icon(name,src,cls){var key=name+"|ic";if(!PC[key])PC[key]=inkify(src,{w0:2.5,step:0.7,wobble:0.12,base:2,seed:name});
 return '<svg class="i'+(cls?" "+cls:"")+'" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+PC[key]+'</svg>'}
return {stroke:stroke,glyph:glyph,twig:twig,grow:grow,sig:sig,pic:pic,icon:icon,groundMask:groundMask,formParts:formParts,paths:paths,circ:circ,inkParts:inkParts,qb:qb,cb:cb,rng:rng,h32:h32};
})();
