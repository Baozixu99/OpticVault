import{r as G,j as ot}from"./index-CGBGj5bB.js";import{W as Et}from"./three-renderer-D5qPSp2E.js";import{cg as At,ch as Le,P as Lt,V as Ot,m as H,ci as Rt,cj as it,ck as st,cl as Oe,aK as ct,cm as Wt,c0 as Xt,D as lt,cn as _t,co as Bt,cp as dt,i as ut,cq as ft,au as Ft,av as Re,C as jt,h as Yt,cr as We,bF as Gt,bB as Zt}from"./three-core-C-rBKRsS.js";import"./react-sGzX4_FS.js";const It=[{label:"Vox 01",track:"audio",strength:.9},{label:"Frame 02",track:"video",strength:.91},{label:"Pose 03",track:"spatial",strength:.84},{label:"Token 04",track:"text",strength:.82},{label:"Agent 05",track:"agent",strength:.97},{label:"Wave 06",track:"audio",strength:.56},{label:"Frame 07",track:"video",strength:.7},{label:"Map 08",track:"spatial",strength:.54},{label:"OCR 09",track:"text",strength:.65},{label:"Agent 10",track:"agent",strength:.72}];function Tt(u={}){const Xe=G.useRef(null),_e=G.useRef(null),d=G.useRef(u),W=G.useRef(()=>{});return G.useLayoutEffect(()=>{d.current=u,W.current()}),G.useLayoutEffect(()=>{const S=Xe.current,z=_e.current,l=document.createElement("canvas"),Be={alpha:!0,antialias:!0,preserveDrawingBuffer:!0},he=l.getContext("webgl2",Be);if(!he){const e=document.createElement("div");return e.setAttribute("role","status"),Object.assign(e.style,{height:"100%",display:"grid",placeItems:"center",textAlign:"center",padding:"0 16px",color:u.theme==="dark"?"#c7e0ff":"#2a4271"}),S.prepend(e),W.current=()=>{e.textContent=d.current.lang==="en"?"WebGL2 is unavailable. Enable graphics acceleration to use this instrument.":"WebGL2 不可用，请启用图形加速后重试。",e.style.color=d.current.theme==="dark"?"#c7e0ff":"#2a4271"},W.current(),d.current.onReady?.(),()=>{W.current=()=>{},e.remove()}}const Z=new Et({canvas:l,context:he,...Be});Object.assign(l.style,{display:"block",width:"100%",height:"100%",cursor:"grab",touchAction:"pan-y"}),S.prepend(l);const P=new At,C=new Le;P.add(C);const m=new Lt(30,1,.025,70),Fe=Math.PI*2,v=We.clamp,h=Ot,K={value:0},I={value:0},je={value:1},X=new Set;function Q(e,a,t={}){const r=new Ft({transparent:!0,side:lt,depthWrite:!1,uniforms:{time:K,dark:I,scale:je,...t},vertexShader:e,fragmentShader:a});return r.forceSinglePass=!0,X.add(r),r}function J(e,a,t,r){const o=new ut,i=new Re(new Float32Array(a*3),3),n=new Re(new Float32Array(a*3),3),s=new Re(new Float32Array(a),1);o.setAttribute("position",i),o.setAttribute("tint",n),o.setAttribute("diameter",s);const c=new ft(o,Q(`
        uniform float scale;
        attribute float diameter;
        attribute vec3 tint;
        varying vec3 ink;
        void main(){
          ink=tint;
          if(diameter<=0.){gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; return;}
          vec4 mv=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(diameter*scale/max(.01,-mv.z),1.,300.);
        }
      `,`uniform float dark; varying vec3 ink;
`+t));return c.frustumCulled=!1,c.renderOrder=r,e.add(c),{cloud:c,xyz:i,tint:n,diameter:s,update(){i.needsUpdate=n.needsUpdate=s.needsUpdate=!0}}}const $=`
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=length(p);
        if(r>1.)discard;
        float d=clamp(3.7*r,0.,1.);
        float surface=1.-smoothstep(.23,.285,r);
        float glint=exp(-260.*dot(p+vec2(.075,.09),p+vec2(.075,.09)));
        float halo=exp(-5.*r*r)*(.32+.34*dark);
        vec3 color=ink*(1.07-.44*d+.57*dark-.64*p.y)+vec3(.14,.17,.23)*(1.-d)+glint;
        color+=.62*smoothstep(.76,.98,d)*surface;
        gl_FragColor=vec4(mix(ink,color,surface),max(surface,halo));
      }
    `;let x=1,b=1,V=0,_=-1e3,N=-1e3,f=!1,ee=0,te=0,Ye=u.action??0;const ae=new h;function Ge(e){return ae.copy(e).project(m),{x:(ae.x+1)*x/2,y:(1-ae.y)*b/2,z:ae.z}}let y=-1,ne=-1,w=-1,re=[];function Ze(){let e=18,a=-1;for(let t=0;t<re.length;t++){const{x:r,y:o,z:i}=Ge(re[t]),n=Math.hypot(_-r,N-o);Math.abs(i)<1&&n<e&&(e=n,a=t)}return a}function Ie(e,a){if(re=e,y=!f&&_>=0&&(d.current.runState??"active")==="active"?Ze():-1,l.style.cursor=f?"grabbing":y>=0?"pointer":"grab",z.hidden=y<0,y<0)return;const{x:t,y:r}=Ge(re[y]),o=a(y);z.textContent!==o&&(z.textContent=o);const i=z.offsetWidth,n=z.offsetHeight;let s=v(t+i+20>x?t-i-13:t+13,5,Math.max(5,x-i-5)),c=v(r-n-7<5?r+11:r-n-7,5,Math.max(5,b-n-5));z.style.transform="translate("+s+"px,"+c+"px)"}function Ve(e,a){C.rotateOnWorldAxis(new h(0,1,0),e),C.rotateOnWorldAxis(new h(1,0,0),a)}let ge=0;function Ne(e){if(d.current.runState==="paused"||f&&w!==e.pointerId)return;const a=l.getBoundingClientRect(),t=e.clientX-a.left,r=e.clientY-a.top;if(f){const o=t-_,i=r-N;ge+=Math.hypot(o,i);const n=4/Math.min(x,b);Ve(o*n,i*n),ee=v(o*n*46,-6,6),te=v(i*n*46,-6,6)}_=t,N=r}function mt(e){f||e.button!==0||d.current.runState==="paused"||(Ne(e),w=e.pointerId,ne=Ze(),f=!0,ge=ee=te=0,l.setPointerCapture(e.pointerId))}function xe(e){w===e.pointerId&&(f&&e.type==="pointerup"&&ge<5&&Math.hypot(e.clientX-l.getBoundingClientRect().left-_,e.clientY-l.getBoundingClientRect().top-N)<5&&d.current.runState!=="paused"&&$e(ne),f=!1,w=ne=-1)}function be(){_=N=-1e3,z.hidden=!0}const De={pointermove:Ne,pointerdown:mt,pointerup:xe,pointercancel:xe,lostpointercapture:xe,pointerleave:be};for(const[e,a]of Object.entries(De))l.addEventListener(e,a);let E=u.zoom??1,D=E,Ue=E,Te=-1/0;function qe(e){!(e.ctrlKey||e.metaKey)||e.deltaY===0||(e.preventDefault(),!(e.timeStamp-Te<180||d.current.runState==="paused")&&(Te=e.timeStamp,E=v(E-Math.sign(e.deltaY),1,3),d.current.onZoomChange?.(E)))}l.addEventListener("wheel",qe,{passive:!1});const oe=e=>new jt().setStyle(e,Yt),A=["#00aca4","#175cff","#7938ef","#029bdc","#fa6324","#e23386","#4354e5","#00bd78"].map(oe),pt=["#13e5c3","#4293ff","#af68ff","#2ccafa","#ff7927","#fa4293","#808aff","#36ef8a"].map(oe),ye={value:1},ie={value:1};function vt(e,a,t){const r=new ct(Fe,.48,384,1),o=Q(`
        uniform float time,kind,radius,wave;
        varying vec2 polar;
        void main() {
          float a=position.x;
          float r=radius+position.y;
          float h=kind<.5?wave*.12*sin(32.*a-4.*time)*(.55+.45*sin(7.*a+time)):0.;
          polar=vec2(a,position.y);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(cos(a)*r,sin(a)*r,h,1.);
        }
      `,`
        uniform float time,kind,dark,wave,orbitOpacity;
        uniform vec3 hue;
        varying vec2 polar;
        float stroke(float d,float size) {
          float w=max(fwidth(d)*.65,.0001);
          return 1.-smoothstep(size-w,size+w,abs(d));
        }
        void main() {
          float a=polar.x, r=polar.y, u=a/6.2831853;
          float energy=.52+.48*cos(4.*a-time*1.7);
          float beam=pow(energy,18.);
          float alpha=stroke(r,.0075)*(.63+.36*beam);
          vec3 col=hue;
          if(kind<.5) {
            float y=wave*.132*sin(36.*a-time*5.)*(.52+.48*cos(6.*a+2.*time));
            alpha=alpha*.55+stroke(r-y,.010)+stroke(r+y*.68,.006)*.55;
            alpha+=.14*step(abs(r),abs(y));
          }else if(kind<1.5){
            float seam=abs(r)-.061;
            float x=abs(fract(u*108.)-.5);
            alpha=.86*stroke(seam,.008)+step(x,.09)*step(seam,0.)*.78;
            alpha+=(.09+.55*beam)*step(seam,0.);
          }else if(kind<2.5){
            float ticks=abs(fract(u*144.+.5)-.5);
            float len=abs(fract(u*12.+.5)-.5)<.035?.112:.058;
            alpha+=step(ticks,.083)*step(abs(r),len)*.75+.45*stroke(r+.035,.005);
          }else if(kind<3.5){
            float d=length(vec2((fract(128.*u-.7*time)-.5)*.119,r));
            alpha=alpha*.29+stroke(d,.018+.016*beam);
            alpha+=.7*stroke(length(vec2((fract(99.*u+.28*time)-.5)*.162,r+.067)),.012);
          }else{
            col=mix(hue,vec3(1.,.09,.41),smoothstep(-.7,.7,cos(3.*a)));
            float gate=step(.048,fract(u*7.+.44));
            float len=abs(fract(44.*u+.5)-.5)<.09?.129:.068;
            float tick=step(abs(fract(u*220.+.5)-.5),.105);
            alpha=alpha*.66+step(abs(r+.068),.017)*gate+.82*tick*step(0.,r)*step(r,len);
            alpha+=.43*stroke(r+.11,.005);
          }
          alpha+=exp(-r*r*116.)*(.05+.17*beam+.12*dark);
          gl_FragColor=vec4(col*(1.+.5*beam),orbitOpacity*min(1.,alpha));
        }
      `,{radius:{value:t},kind:{value:a},hue:{value:A[a]},wave:ye,orbitOpacity:ie}),i=new H(r,o);return i.frustumCulled=!1,e.add(i),i}const L=new Le;C.add(L);const we={value:oe("#346bff")},Me={value:.67},He=Q(`
      varying vec3 p,n;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        p=v.xyz; n=normalMatrix*normal;
        gl_Position=projectionMatrix*v;
      }
    `,`
      varying vec3 p,n;
      uniform vec3 tint;
      uniform float density,dark;
      void main(){
        vec3 v=normalize(p), N=faceforward(normalize(n),v,n);
        vec3 reflected=reflect(v,N), beam=refract(v,N,.682);
        float f=pow(1.-max(0.,dot(-v,N)),2.);
        float windowLight=pow(max(0.,dot(reflected,normalize(vec3(-.5,1.,.45)))),5.);
        float band=.5+.5*sin(7.2*beam.y-3.*beam.x+N.z*2.8);
        float sky=.5+.5*N.y;
        vec3 bounce=mix(vec3(.54,.18,1.),vec3(.09,.86,1.),sky);
        vec3 c=mix(tint,bounce,.76*band);
        c=mix(c,vec3(.88,.99,1.),min(.9,.63*sky*band+windowLight));
        float caustic=pow(.5+.5*cos(13.*beam.y-8.*beam.x+N.x),18.);
        c+=vec3(.24,.52,.8)*caustic*sky;
        c=mix(c,vec3(.015,.06,.35),f*(1.-dark));
        c+=dark*f*tint+vec3(.08,.085,.17)*sin(beam.x*34.+beam.y*19.);
        gl_FragColor=vec4(c,density*(.43+.45*f+.28*windowLight)*mix(1.,.58,dark));
      }
    `,{tint:we,density:Me});He.forceSinglePass=!1;const se=new H(new Rt(1.1),He);se.renderOrder=3,L.add(se);const U=new it(new st(se.geometry),new Oe({color:15925247,transparent:!0,depthWrite:!1}));U.renderOrder=4,L.add(U),X.add(U.material);const Ke=new H(new ct(6,6),Q(`
      varying vec2 uvPos;
      void main(){uvPos=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,`
      varying vec2 uvPos;
      uniform vec3 tint;
      uniform float dark, density;
      void main(){
        float d=length(uvPos);
        vec3 c=mix(tint,vec3(.12,.83,1.),.5+uvPos.y);
        gl_FragColor=vec4(c,density*(.5+.27*dark)*exp(-32.*d*d));
      }
    `,{tint:we,density:Me}));Ke.renderOrder=-2,P.add(Ke);let Qe="";function ht(e,a){Qe!==e&&(Qe=e,we.value=oe(e)),Me.value=a,U.material.opacity=Math.min(1,a*(I.value?.7:1.35)),se.visible=U.visible=a>.004}const B=J(P,96,$,8),gt=Array.from({length:3},(e,a)=>{const t=new H(new Wt(.96,1,96),new Xt({transparent:!0,depthWrite:!1,side:lt}));return t.renderOrder=9+a,P.add(t),X.add(t.material),t}),F=new _t,ce=new h;function xt(e,a,t,r,o){const i=r/.97;if(B.cloud.visible=i>=0&&i<1.84,B.cloud.visible){F.v0.copy(e),F.v1.lerpVectors(e,a,.5),F.v1.y+=o,F.v1.z+=o*.45,F.v2.copy(a);for(let n=0;n<96;n++){const s=n/96,c=i-.82*s;F.getPoint(v(c,0,1),ce);const k=.045*s*Math.sin(Math.PI*v(c,0,1));B.xyz.setXYZ(n,ce.x+Math.sin(n*21+r*9)*k,ce.y+Math.cos(n*14+r*11)*k,ce.z),B.diameter.setX(n,c<0||c>1?0:n===0?.49:.205*(1-s)),B.tint.setXYZ(n,t.r,t.g,t.b)}B.update()}gt.forEach((n,s)=>{const c=(r-.97-s*.18)/.96;n.visible=c>0&&c<1,n.visible&&(n.position.copy(a),n.material.color.copy(t).convertSRGBToLinear(),n.material.opacity=.94*(1-c),n.scale.setScalar(.095+.68*Math.sqrt(c)),n.rotation.set(s*.46,-s*.36,0))})}function bt(e,a){Ue!==(e.zoom??1)&&(E=Ue=e.zoom??1),D+=(v(E,1,3)-D)*(d.current.runState==="paused"?1:1-Math.exp(-6*a));const t=We.smoothstep(D,2,3),r=3.17-1.49*Math.min(1,D-1)-.79*t;return m.position.z=14.1-7.85*Math.min(1,D-1)-5.18*t,m.fov=2*Math.atan(r/(m.position.z*Math.min(m.aspect,1)))*180/Math.PI,m.updateProjectionMatrix(),m.updateMatrixWorld(),je.value=V*b*m.projectionMatrix.elements[5]/2,t}const g=u.data?.length?u.data:It,j=[1.51,1.89,2.21,2.51,2.93],yt=[.19,-.12,.14,.115,-.08],le=j.map((e,a)=>{const t=new Le;return t.rotation.set([.58,.74,1.17,.94,.79][a],0,[-.57,1.16,-.97,-.43,.37][a],"ZXY"),C.add(t),vt(t,a,e),t}),de=g.map((e,a)=>{const t=Math.max(0,["audio","video","spatial","text","agent"].indexOf(e.track)),r=new h,o=new h,i=a*2.002+[.78,1.04,.51,-.48,.62][t];return{track:t,local:r,world:o,phase:i}}),wt=de.map(e=>e.world),ke=["audio","video","spatial","text","agent"],Mt=["音频语音","视频理解","空间具身","图文理解","智能体"],Se=ke.map(e=>{const a=g.filter(r=>r.track===e);return{mean:a.reduce((r,o)=>r+o.strength,0)/Math.max(1,a.length),first:g.findIndex(r=>r.track===e)}}),ze=ke.map(()=>new h),ue=J(P,g.length,$,5),kt=Array.from({length:7},(e,a)=>{const t=new it(new st(new Bt(.096)),new Oe({color:8864493,transparent:!0,opacity:.94}));t.renderOrder=4,le[2].add(t),X.add(t.material);const r=a*Fe/7;return t.position.set(Math.cos(r)*j[2],Math.sin(r)*j[2],0),t}),M=J(L,240,$,2),fe=A.slice(0,5).map((e,a)=>new h(.48*Math.cos(2.4*a),.48*Math.sin(2.4*a),.2*Math.cos(a*4))),Je=new dt(new ut().setFromPoints([...fe,fe[0]]),new Oe({color:3578623,transparent:!0,opacity:.6}));L.add(Je),X.add(Je.material);for(let e=0;e<240;e++){const a=Math.floor(e/48),t=fe[a],r=A[a],o=e%48,i=o?.08+.23*(o/48):0;M.xyz.setXYZ(e,t.x+i*Math.cos(o*2.4),t.y+i*Math.sin(o*2.4),t.z+i*Math.sin(o*.62)),M.tint.setXYZ(e,r.r,r.g,r.b),M.diameter.setX(e,o?.047+.052*Math.cos(o)**2:.69)}M.update();const St=le.map((e,a)=>{const t=a<3?154:153,r=J(e,t,$,1);for(let o=0;o<t;o++){const i=a+o*5,n=i*2.399+.5*Math.sin(i*1.158),s=j[a]+.035+.24*Math.sin(i*82.70431+i*i*.83);r.xyz.setXYZ(o,s*Math.cos(n),s*Math.sin(n),.064*Math.sin(i*21)),r.tint.setXYZ(o,A[a].r,A[a].g,A[a].b),r.diameter.setX(o,.037+.054*Math.sin(i)**6)}return r.update(),r.cloud});let Y=!1,me=0,Pe=-20;function $e(e){const a=Y&&e>=0?Se[e].first:e;me=a>=0?a:(me+1)%g.length,Pe=K.value}const zt=new h;function Pt(e,a){const t=bt(e,a),r=K.value,o=I.value?pt:A;ht(e.coreColor??"#346bff",(e.facets??.67)*(1-t)),L.rotation.set(.62+r*.24,.27+r*.35,.17+r*.07),ye.value=e.amplitude??1,Y=t>.54,ie.value=1-We.smoothstep(t,.02,.87),f||C.rotateZ(a*(e.spin??.055)),le.forEach((n,s)=>{n.visible=ie.value>.003,St[s].visible=t<.35,n.rotation.y=.13*Math.sin(.35*r+s*2);const c=n.children[0];c.material.uniforms.hue.value=o[s]}),kt.forEach((n,s)=>n.rotation.set(s+r*.7,s*.47+r*.65,s*1.13)),C.updateMatrixWorld(!0),fe.forEach((n,s)=>{ze[s].copy(n).applyMatrix4(L.matrixWorld);const c=.9+.11*Math.sin(3.6*r+s),k=s===de[me].track?Math.exp(-((r-Pe-.97)**2)*60):0;M.diameter.setX(48*s,((.39+.38*Se[s].mean)*c+.35*k)*(Y&&s===y?1.24:1));const p=o[s];M.tint.setXYZ(48*s,p.r,p.g,p.b)}),M.tint.needsUpdate=M.diameter.needsUpdate=!0,de.forEach(({track:n,local:s,world:c,phase:k},p)=>{const ve=k+yt[n]*r,Ct=n===0?.12*ye.value*Math.sin(32*ve-4*r)*(.55+.45*Math.sin(7*ve+r)):0;s.set(j[n]*Math.cos(ve),j[n]*Math.sin(ve),Ct),c.copy(s).applyMatrix4(le[n].matrixWorld),ue.xyz.setXYZ(p,c.x,c.y,c.z);const Ae=o[n];ue.tint.setXYZ(p,Ae.r,Ae.g,Ae.b),ue.diameter.setX(p,ie.value*(.36+.49*g[p].strength)*(1+.06*Math.sin(r*3+p))*(p===y?1.35:1))}),ue.update(),Y?Ie(ze,n=>(e.lang==="en"?ke[n]:Mt[n])+" · "+Math.round(Se[n].mean*100)+"%"):Ie(wt,n=>g[n].label+" · "+Math.round(g[n].strength*100)+"%");const i=de[me];xt(zt,Y?ze[i.track]:i.world,o[i.track],r-Pe,Y?.12:.78)}let Ce=!1,et=!1,Ee=u.runState,T=0,O=0,q=0,R=0;function tt(e,a=!1){if(R=0,Ce)return;const t=d.current,r=t.runState==="ambient",o=t.runState==="paused";o||(R=requestAnimationFrame(tt));const i=r?1e3/30:0;if(!a&&i&&e-T<i-.8)return;const n=o||!T?0:v((e-T)*.001,0,.07)*(t.timeScale??1);T=e,K.value+=n;const s=Math.min(window.devicePixelRatio,Math.max(.5,t.maxDpr??2),r?1.25:2);(V!==s||x!==S.clientWidth||b!==S.clientHeight)&&(x=Math.max(1,S.clientWidth),b=Math.max(1,S.clientHeight),V=s,Z.setPixelRatio(V),Z.setSize(x,b,!1),m.aspect=x/b),I.value=t.theme==="dark"?1:0;const c=I.value?Gt:Zt;for(const k of X)k.blending=c;f||(Ve(ee*n,te*n),ee*=Math.exp(-4.3*n),te*=Math.exp(-4.3*n)),Pt(t,n),Ye!==(t.action??0)&&(Ye=t.action??0,$e(-1)),Z.render(P,m),!et&&!Z.getContext().isContextLost()&&(et=!0,t.onReady?.()),!o&&(O?q++:O=e,e-O>=500&&(t.onTelemetry?.({fps:Math.round(q*1e3/(e-O)),metric:g.length+" EVT · 5 ORB"}),q=0,O=e))}function pe(){cancelAnimationFrame(R),T=0,tt(performance.now(),!0)}W.current=()=>{Ee!==d.current.runState&&((Ee==="paused"||d.current.runState==="paused")&&(O=q=0),d.current.runState==="paused"&&(w>=0&&l.hasPointerCapture(w)&&l.releasePointerCapture(w),f=!1,w=ne=-1,be()),Ee=d.current.runState),(d.current.runState==="paused"||!R)&&pe()};function at(e){e.preventDefault(),Ce=!0,cancelAnimationFrame(R),R=O=q=0,be()}function nt(){Ce=!1,V=0,pe()}l.addEventListener("webglcontextlost",at),l.addEventListener("webglcontextrestored",nt);const rt=new ResizeObserver(pe);return rt.observe(S),pe(),()=>{W.current=()=>{},rt.disconnect(),l.removeEventListener("webglcontextlost",at),l.removeEventListener("webglcontextrestored",nt),cancelAnimationFrame(R);for(const[e,a]of Object.entries(De))l.removeEventListener(e,a);l.removeEventListener("wheel",qe),P.traverse(e=>{(e instanceof H||e instanceof dt||e instanceof ft)&&(e.geometry.dispose(),(Array.isArray(e.material)?e.material:[e.material]).forEach(t=>t.dispose()))}),Z.dispose(),he.getExtension("WEBGL_lose_context")?.loseContext(),l.remove()}},[u.data]),ot.jsx("div",{ref:Xe,style:{background:u.theme==="dark"?"var(--optic-surface, #0c1424)":"var(--optic-surface, #f6faff)",position:"relative",width:"100%",height:"100%",overflow:"hidden"},children:ot.jsx("div",{ref:_e,"data-ov-label":"",hidden:!0,style:{position:"absolute",top:0,left:0,zIndex:3,pointerEvents:"none",background:u.theme==="dark"?"#111e34ed":"#ffffffee",color:u.theme==="dark"?"#ecfaff":"#102952",padding:"6px 10px",borderRadius:8,boxShadow:"0 3px 16px rgba(20,67,150,.2)",font:"600 12px/1.4 system-ui",maxWidth:"94%",boxSizing:"border-box",whiteSpace:"nowrap",textOverflow:"ellipsis",overflow:"hidden",backdropFilter:"blur(12px)",border:"1px solid #99b8e440"}})})}export{Tt as default};
