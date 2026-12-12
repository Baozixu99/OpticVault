import{r as O,j as ht}from"./index-CGBGj5bB.js";import{W as St}from"./three-renderer-D5qPSp2E.js";import{cg as zt,ch as Ie,P as Pt,V as At,cw as Ct,ad as Et,g as Ft,m as Be,cs as Lt,i as ve,av as F,cq as Ve,cj as jt,cl as Rt,o as Xt,cp as _t,au as Tt,D as Wt,C as Yt,h as It,bF as Bt,bB as Vt,cr as Ot,cn as Zt}from"./three-core-C-rBKRsS.js";import"./react-sGzX4_FS.js";const Gt=[{city:"London",lat:51.51,lon:-.13,load:82},{city:"New York",lat:40.71,lon:-74.01,load:70},{city:"Paris",lat:48.86,lon:2.35,load:92},{city:"São Paulo",lat:-23.55,lon:-46.63,load:66},{city:"Lagos",lat:6.45,lon:3.39,load:89},{city:"Istanbul",lat:41.01,lon:28.98,load:62},{city:"Singapore",lat:1.35,lon:103.82,load:95},{city:"Cape Town",lat:-33.92,lon:18.42,load:45},{city:"Sydney",lat:-33.87,lon:151.21,load:56},{city:"Shanghai",lat:31.23,lon:121.47,load:98},{city:"Seattle",lat:47.61,lon:-122.32,load:73},{city:"Tokyo",lat:35.68,lon:139.69,load:64},{city:"Dubai",lat:25.2,lon:55.27,load:47},{city:"Reykjavík",lat:64.15,lon:-21.94,load:54}],vt=[[-17,15,-13,27,-8,32,-6,36,11,37,10,33,19,31,23,33,32,31,35,22,43,12,51,11,47,3,42,-1,38,-7,40,-16,35,-21,33,-26,27,-33,18,-35,12,-24,10,-18,13,-9,8,4,2,6,-4,5,-9,4,-16,11],[49,-12,51,-16,48,-25,44,-25,43,-20,46,-15],[-9,36,-10,43,-2,44,-5,48,5,53,9,54,11,57,14,54,22,55,28,60,22,60,25,66,20,64,17,57,12,55,10,60,6,58,4,62,13,67,28,71,40,69,39,66,34,67,38,64,50,69,59,69,67,73,72,69,80,73,92,77,106,77,115,73,127,74,139,72,147,72,159,70,175,69,180,68,180,63,163,60,161,54,156,51,157,58,151,60,136,54,140,48,132,43,129,39,129,35,126,34,124,40,119,39,122,37,120,35,122,31,119,26,115,22,108,21,106,15,109,11,105,9,102,13,100,13,100,8,104,2,101,3,97,12,94,17,92,22,86,21,81,16,79,9,76,8,72,19,67,24,60,25,56,27,50,30,48,29,52,24,57,24,60,21,54,16,45,12,43,14,40,20,35,29,35,33,29,36,27,40,37,41,41,42,35,45,30,46,28,42,23,40,23,36,19,40,13,45,18,41,16,38,11,43,9,44,4,43,-1,38],[-8,50,-5,54,-7,58,-3,59,0,55,2,52,-1,50],[-11,51,-10,55,-6,55,-6,51],[-25,63,-20,67,-14,66,-14,63],[128,31,131,34,137,36,141,41,142,44,146,44,144,41,141,38,140,34,134,33,131,30],[119,21,121,26,123,25,122,22],[120,19,123,18,126,9,125,6,121,9,119,15],[95,6,101,4,106,-6,102,-5,97,1],[106,-6,115,-7,114,-9,106,-8],[109,2,117,7,119,0,116,-4,110,-3],[120,1,124,2,123,-5,119,-6],[130,0,142,-2,150,-5,152,-11,141,-9,139,-5],[80,10,82,9,81,5,79,6],[-168,65,-166,70,-152,71,-138,69,-129,70,-117,68,-108,72,-95,73,-88,69,-85,64,-94,60,-93,56,-81,52,-78,57,-80,62,-70,61,-64,57,-56,52,-61,48,-70,46,-67,44,-71,42,-74,40,-75,35,-81,31,-80,25,-83,26,-84,30,-90,29,-95,29,-98,24,-96,19,-91,18,-87,22,-86,18,-89,16,-83,15,-82,9,-78,8,-78,6,-85,10,-88,13,-95,16,-104,19,-109,23,-114,29,-116,32,-122,38,-125,47,-129,52,-136,57,-143,60,-151,60,-160,56,-165,55,-160,59,-166,61],[-85,74,-79,79,-69,79,-61,68,-69,64,-77,70],[-73,79,-62,82,-35,84,-13,81,-19,73,-25,68,-42,60,-49,61,-56,68,-57,74],[-85,22,-78,22,-73,19,-81,20],[-74,20,-68,19,-70,17,-74,18],[-80,8,-74,12,-66,10,-60,8,-53,4,-49,-1,-43,-3,-35,-6,-38,-15,-41,-21,-47,-24,-53,-33,-57,-37,-62,-41,-66,-50,-65,-55,-70,-56,-75,-50,-74,-41,-71,-30,-70,-18,-77,-12,-81,-5,-79,1],[113,-22,122,-18,128,-14,132,-12,136,-13,139,-18,142,-11,147,-18,153,-25,151,-31,149,-37,143,-39,136,-35,130,-32,125,-33,117,-35,114,-30],[144,-40,149,-41,147,-44,145,-43],[173,-34,179,-38,174,-42,166,-47,167,-44,174,-40]];function Dt(u,S){return S<-71+4*Math.sin(u*.1)?!0:u>47&&u<53&&S>37&&S<46?!1:vt.some(M=>{let d=!1;for(let p=0,v=M.length-2;p<M.length;v=p,p+=2){const g=M[p+1],l=M[v+1];g>S!=l>S&&u<M[p]+(M[v]-M[p])*(S-g)/(l-g)&&(d=!d)}return d})}function Qt(u={}){const S=O.useRef(null),M=O.useRef(null),d=O.useRef(u),p=O.useRef(()=>{});return O.useLayoutEffect(()=>{d.current=u,p.current()}),O.useLayoutEffect(()=>{const v=S.current,g=M.current,l=document.createElement("canvas"),Oe={alpha:!0,antialias:!0,preserveDrawingBuffer:!0},ge=l.getContext("webgl2",Oe);if(!ge){const e=document.createElement("div");return e.setAttribute("role","status"),Object.assign(e.style,{height:"100%",display:"grid",placeItems:"center",textAlign:"center",padding:"0 16px",color:u.theme==="dark"?"#c7e0ff":"#2a4271"}),v.prepend(e),p.current=()=>{e.textContent=d.current.lang==="en"?"WebGL2 is unavailable. Enable graphics acceleration to use this instrument.":"WebGL2 不可用，请启用图形加速后重试。",e.style.color=d.current.theme==="dark"?"#c7e0ff":"#2a4271"},p.current(),d.current.onReady?.(),()=>{p.current=()=>{},e.remove()}}const Z=new St({canvas:l,context:ge,...Oe});Object.assign(l.style,{display:"block",width:"100%",height:"100%",cursor:"grab",touchAction:"pan-y"}),v.prepend(l);const G=new zt,I=new Ie;G.add(I);const x=new Pt(30,1,.025,70),X=Math.PI*2,D=Ot.clamp,m=At,Q={value:0},xe={value:0},Ze={value:1},J=new Set;function K(e,t,n={}){const i=new Tt({transparent:!0,side:Wt,depthWrite:!1,uniforms:{time:Q,dark:xe,scale:Ze,...n},vertexShader:e,fragmentShader:t});return i.forceSinglePass=!0,J.add(i),i}function $(e,t,n,i){const a=new ve,o=new F(new Float32Array(t*3),3),r=new F(new Float32Array(t*3),3),s=new F(new Float32Array(t),1);a.setAttribute("position",o),a.setAttribute("tint",r),a.setAttribute("diameter",s);const f=new Ve(a,K(`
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
`+n));return f.frustumCulled=!1,f.renderOrder=i,e.add(f),{cloud:f,xyz:o,tint:r,diameter:s,update(){o.needsUpdate=r.needsUpdate=s.needsUpdate=!0}}}const ye=`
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
    `;let z=1,P=1,q=0,B=-1e3,U=-1e3,y=!1,ee=0,te=0,Ge=u.action??0;const ne=new m;function De(e){return ne.copy(e).project(x),{x:(ne.x+1)*z/2,y:(1-ne.y)*P/2,z:ne.z}}let _=-1,ae=-1,L=-1,oe=[];function qe(){let e=18,t=-1;for(let n=0;n<oe.length;n++){const{x:i,y:a,z:o}=De(oe[n]),r=Math.hypot(B-i,U-a);Math.abs(o)<1&&r<e&&(e=r,t=n)}return t}function gt(e,t){if(oe=e,_=!y&&B>=0&&(d.current.runState??"active")==="active"?qe():-1,l.style.cursor=y?"grabbing":_>=0?"pointer":"grab",g.hidden=_<0,_<0)return;const{x:n,y:i}=De(oe[_]),a=t(_);g.textContent!==a&&(g.textContent=a);const o=g.offsetWidth,r=g.offsetHeight;let s=D(n+o+20>z?n-o-13:n+13,5,Math.max(5,z-o-5)),f=D(i-r-7<5?i+11:i-r-7,5,Math.max(5,P-r-5));g.style.transform="translate("+s+"px,"+f+"px)"}function Ue(e,t){I.rotateOnWorldAxis(new m(0,1,0),e),I.rotateOnWorldAxis(new m(1,0,0),t)}let we=0;function He(e){if(d.current.runState==="paused"||y&&L!==e.pointerId)return;const t=l.getBoundingClientRect(),n=e.clientX-t.left,i=e.clientY-t.top;if(y){const a=n-B,o=i-U;we+=Math.hypot(a,o);const r=4/Math.min(z,P);Ue(a*r,o*r),ee=D(a*r*46,-6,6),te=D(o*r*46,-6,6)}B=n,U=i}function xt(e){y||e.button!==0||d.current.runState==="paused"||(He(e),L=e.pointerId,ae=qe(),y=!0,we=ee=te=0,l.setPointerCapture(e.pointerId))}function be(e){L===e.pointerId&&(y&&e.type==="pointerup"&&we<5&&Math.hypot(e.clientX-l.getBoundingClientRect().left-B,e.clientY-l.getBoundingClientRect().top-U)<5&&d.current.runState!=="paused"&&ct(ae),y=!1,L=ae=-1)}function Me(){B=U=-1e3,g.hidden=!0}const Ne={pointermove:He,pointerdown:xt,pointerup:be,pointercancel:be,lostpointercapture:be,pointerleave:Me};for(const[e,t]of Object.entries(Ne))l.addEventListener(e,t);const ke=e=>new Yt().setStyle(e,It),V=u.data?.length?u.data:Gt,w=1.83,re=4608,A=new Ie;I.add(A),I.rotation.set(.53,-.49,-.13,"ZXY");const Se={value:ke("#1855d8")},Qe={value:1},ze={value:new m},Pe={value:10},j=document.createElement("canvas");j.width=1024,j.height=512;const h=j.getContext("2d");h.setTransform(j.width/360,0,0,-j.height/180,j.width/2,j.height/2),h.fillStyle="white";for(const e of vt){h.beginPath();for(let t=0;t<e.length;t+=2)h.lineTo(e[t],e[t+1]);h.closePath(),h.fill("evenodd")}h.beginPath(),h.moveTo(-180,-90);for(let e=-180;e<=180;e++)h.lineTo(e,-71+4*Math.sin(e*.1));h.lineTo(180,-90),h.fill(),h.clearRect(47,37,6,9);const Ae=new Ct(j);Ae.wrapS=Et;const ie=K(`
      varying vec3 normalEye,axis,eye;
      void main(){
        vec4 pos=modelViewMatrix*vec4(position,1.);
        eye=normalize(-pos.xyz);
        normalEye=normalMatrix*normal;
        axis=normal;
        gl_Position=projectionMatrix*pos;
      }
    `,`
      varying vec3 normalEye,axis,eye;
      uniform float dark,grid,pulse;
      uniform sampler2D coastline;
      uniform vec3 source,land;
      void main(){
        vec3 n=normalize(normalEye);
        float rim=pow(1.-clamp(dot(n,normalize(eye)),0.,1.),2.);
        float light=.5+.5*dot(n,normalize(vec3(-.45,.86,.37)));
        vec3 p=normalize(axis);
        vec2 degrees=vec2(atan(p.x,p.z),asin(clamp(p.y,-1.,1.)));
        vec2 coord=degrees*2.86479;
        float mask=texture2D(coastline,degrees*vec2(.15915494,.31830989)+.5).a;
        vec2 lines=abs(fract(coord+.5)-.5)/max(fwidth(coord),vec2(.0001));
        float meridian=grid*(1.-smoothstep(.1,.83,min(lines.x,lines.y)));
        vec3 refracted=mix(land,vec3(.07,.85,1.),light);
        vec3 base=mix(vec3(.85,.95,1.),vec3(.01,.065,.18),dark);
        vec3 tint=mix(base,refracted,.105*(1.-light)+.16*meridian+.68*rim);
        tint=mix(tint,mix(land,vec3(.06,.68,.92),light*.42),mask*mix(.24,.35,dark));
        float angle=acos(clamp(dot(p,source),-1.,1.));
        float band=angle-pulse;
        tint+=vec3(1.,.18,.39)*(.76*exp(-140.*band*band));
        gl_FragColor=vec4(tint,.7+.26*rim);
      }
    `,{grid:Qe,source:ze,pulse:Pe,land:Se,coastline:{value:Ae}});ie.side=Ft,ie.depthWrite=!0,J.delete(ie);const Je=new Be(new Lt(w*.989,80,52),ie);Je.renderOrder=-5,A.add(Je);const yt=Math.PI*(3-Math.sqrt(5)),se=new Float32Array(re*3),Ke=new Float32Array(re);for(let e=0;e<re;e++){const t=1-2*(e+.5)/re,n=Math.sqrt(1-t*t),i=yt*e%X-Math.PI;se[e*3]=w*n*Math.sin(i),se[e*3+1]=w*t,se[e*3+2]=w*n*Math.cos(i),Ke[e]=Number(Dt(i*360/X,Math.asin(t)*360/X))}const Ce=new ve;Ce.setAttribute("position",new F(se,3)),Ce.setAttribute("solid",new F(Ke,1));const $e=K(`
      attribute float solid;
      uniform float scale;
      varying float continental,shade,front;
      void main(){
        continental=solid;
        vec4 pos=modelViewMatrix*vec4(position,1.);
        vec3 n=normalize(normalMatrix*position);
        shade=clamp(.5+.55*dot(n,normalize(vec3(.65,.8,.2))),0.,1.);
        gl_Position=projectionMatrix*pos;
        front=dot(n,normalize(-pos.xyz));gl_PointSize=max(1.,scale*(.029+.046*solid)*(.46+.54*smoothstep(.0,.67,front))/-pos.z);
      }
    `,`
      varying float continental,shade,front;
      uniform vec3 land;
      uniform float dark;
      void main(){
        float d=length(gl_PointCoord-.5);
        if(d>.5 || front<-.055)discard;
        vec3 city=mix(land,vec3(.08,.89,.84),shade*shade*.73);
        float a=.21+.79*continental;
        gl_FragColor=vec4(city+dark*vec3(.08,.14,.21),a*(1.-smoothstep(.29,.52,d)));
      }
    `,{land:Se});$e.depthTest=!1,A.add(new Ve(Ce,$e));const le=$(G,2,ye,7),wt=[2.35,2.59].map((e,t)=>{const n=new Ie;n.rotation.set(t===0?1.12:1.32,0,t===0?-.42:.58,"ZXY"),G.add(n);const i=[];function a(r,s){return new m(Math.cos(r)*s,Math.sin(r)*s,0)}for(let r=0;r<240;r++){const s=X*r/240;i.push(a(s,e),a(s+X/240,e)),r%2===0&&i.push(a(s,e+.02),a(s,e+(r%10===0?.115:.066)))}const o=new jt(new ve().setFromPoints(i),new Rt({color:t===0?3174399:308681,transparent:!0,opacity:.62}));return n.add(o),J.add(o.material),{group:n,r:e,polar:a}}),ce=["#ff4f24","#ec2a83","#8230fa"].map(ke),Ee=$(A,V.length,ye,6),Fe=$(A,V.length,`
      void main(){
        float d=length(gl_PointCoord-.5);
        if(d>.5)discard;
        float wave=1.-smoothstep(.006,.045,abs(d-.445));
        float core=1.-smoothstep(.002,.039,abs(d-.25));
        gl_FragColor=vec4(ink,.9*wave+.47*core+.12*exp(-18.*d*d));
      }
    `,5),k=V.map((e,t)=>{const n=e.lon*X/360,i=e.lat*X/360,a=new m(Math.sin(n)*Math.cos(i),Math.sin(i),Math.cos(n)*Math.cos(i)),o=ce[t%3];for(const r of[Ee,Fe])r.xyz.setXYZ(t,a.x*(w+.022),a.y*(w+.022),a.z*(w+.022)),r.tint.setXYZ(t,o.r,o.g,o.b);return a}),et=k.map(()=>new m),b=64,de=24,T=new ve,ue=2*(b+1)*k.length,Le=new F(new Float32Array(ue*3),3),je=new F(new Float32Array(ue*3),3),tt=new F(new Float32Array(ue*3),3),nt=new F(new Float32Array(ue*3),3),at=[],Re=k.map((e,t)=>(t*.61803399+.17)%1);for(let e=0;e<k.length;e++)for(let t=0;t<=b;t++){const n=2*(e*(b+1)+t),i=ce[e%ce.length];for(let a=0;a<2;a++)nt.setXYZ(n+a,i.r,i.g,i.b),tt.setXYZ(n+a,t/b,Re[e],a*2-1);t<b&&at.push(n,n+1,n+2,n+1,n+2,n+3)}T.setIndex(at),T.setAttribute("position",Le),T.setAttribute("direction",je),T.setAttribute("lane",tt),T.setAttribute("routeInk",nt);const ot={value:new Xt},rt={value:0},it=new Be(T,K(`
      attribute vec3 direction,lane,routeInk;
      varying vec3 along,ink;
      uniform vec2 resolution;
      void main(){
        vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
        vec4 v=projectionMatrix*modelViewMatrix*vec4(direction,0.);
        vec2 tangent=(v.xy*p.w-p.xy*v.w)*resolution;
        vec2 normal=vec2(-tangent.y,tangent.x)/max(.00001,length(tangent));
        p.xy+=lane.z*normal*(2.95+resolution.y*.004)*p.w/resolution;
        along=lane;
        ink=routeInk;
        gl_Position=p;
      }
    `,`
      uniform float dark,transit;
      varying vec3 along,ink;
      void main(){
        float head=fract(transit+along.y);
        float d=head-along.x;
        float activeTrail=smoothstep(-.005,.006,d)*(1.-smoothstep(.05,.65,d));
        float core=1.-smoothstep(.14,.49,abs(along.z));
        float halo=.29*exp(-3.*along.z*along.z);
        float light=exp(-2600.*d*d);
        float a=core*(.095+.83*activeTrail)+(activeTrail+light)*halo;
        gl_FragColor=vec4(mix(ink,vec3(1.),light*.45*dark),min(1.,a));
      }
    `,{resolution:ot,transit:rt}));it.renderOrder=2,A.add(it);const fe=$(A,k.length*de,ye,4);let st=-1;function bt(e,t,n){const i=e.angleTo(t),a=new m().crossVectors(e,t);a.lengthSq()<1e-10&&a.crossVectors(e,Math.abs(e.y)<.9?new m(0,1,0):new m(1,0,0)),a.normalize();function o(c){return e.clone().applyAxisAngle(a,i*c).multiplyScalar(w+.025+n*Math.sin(Math.PI*c)*Math.sin(i*.5))}function r(c){const C=o(c),E=o(c+.5),he=o(c+.25).multiplyScalar(2).addScaledVector(C,-.5).addScaledVector(E,-.5);return new Zt(C,he,E)}const s=r(0),f=r(.5);return(c,C)=>c<.5?s.getPoint(c*2,C):f.getPoint(c*2-1,C)}let Xe=[];const R=new m;function Mt(e){st=e,Xe=k.map((i,a)=>bt(i,k[(a+1)%k.length],e));const t=new m,n=new m;Xe.forEach((i,a)=>{for(let o=0;o<=b;o++){const r=2*(a*(b+1)+o);i(o/b,R),i(Math.max(0,o-1)/b,n),i(Math.min(b,o+1)/b,t).sub(n).normalize();for(let s=r;s<=r+1;s++)Le.setXYZ(s,R.x,R.y,R.z),je.setXYZ(s,t.x,t.y,t.z)}}),Le.needsUpdate=je.needsUpdate=!0,T.computeBoundingSphere()}let lt=-100,pe=0;function ct(e){ze.value.copy(k[e<0?0:e]),lt=Q.value}let _e="";function kt(e,t){const n=Q.value;_e!==(e.landColor??"#1855d8")&&(_e=e.landColor??"#1855d8",Se.value=ke(_e)),Pe.value=(n-lt)*1.8,x.position.z=11.8;const i=2.25+.35*(e.altitude??.65);x.fov=2*Math.atan(i/(x.position.z*Math.min(x.aspect*i/2.78,1)))*180/Math.PI,x.updateProjectionMatrix(),x.updateMatrixWorld(),Ze.value=q*P*x.projectionMatrix.elements[5]/2,Qe.value=e.graticule===!1?0:1,y||A.rotateY(-(e.spin??.088)*t),I.updateMatrixWorld(!0),wt.forEach(({group:a,r:o,polar:r},s)=>{const f=n*(s===0?.35:-.28)+s*2.9,c=r(f,o).applyQuaternion(a.quaternion);le.xyz.setXYZ(s,c.x,c.y,c.z),le.diameter.setX(s,.51),le.tint.setXYZ(s,.12,.56+.24*s,1)}),le.update(),st!==(e.altitude??.65)&&Mt(e.altitude??.65),pe=(pe+t*(e.packetSpeed??.35))%1,rt.value=pe,ot.value.set(z,P),k.forEach((a,o)=>{const r=et[o];r.copy(a).multiplyScalar(w).applyMatrix4(A.matrixWorld),r.z<w*w/x.position.z&&r.set(1e4,1e4,1e4);const s=(1+Math.sin(3.8*n+o))*.5,f=ze.value.angleTo(a)-Pe.value,c=12*Math.exp(-9*f*f);Ee.diameter.setX(o,(.28+V[o].load*.0019+.08*s)*(_===o?1.5:1)+c*.015),Fe.diameter.setX(o,.225+.21*((n*.63+Re[o])%1)+.043*c);const C=ce[o%3];for(let E=0;E<de;E++){const he=(Re[o]+pe)%1-E*.0034;Xe[o](Math.max(0,he),R);const Ye=o*de+E;fe.xyz.setXYZ(Ye,R.x,R.y,R.z),fe.tint.setXYZ(Ye,C.r,C.g,C.b),fe.diameter.setX(Ye,he<0?0:E===0?.31:.132*(1-E/de))}}),fe.update(),Ee.update(),Fe.update(),gt(et,a=>V[a].city+" · "+V[a].load+"%")}let Te=!1,dt=!1,We=u.runState,H=0,W=0,N=0,Y=0;function ut(e,t=!1){if(Y=0,Te)return;const n=d.current,i=n.runState==="ambient",a=n.runState==="paused";a||(Y=requestAnimationFrame(ut));const o=i?1e3/30:0;if(!t&&o&&e-H<o-.8)return;const r=a||!H?0:D((e-H)*.001,0,.07)*(n.timeScale??1);H=e,Q.value+=r;const s=Math.min(window.devicePixelRatio,Math.max(.5,n.maxDpr??2),i?1.25:2);(q!==s||z!==v.clientWidth||P!==v.clientHeight)&&(z=Math.max(1,v.clientWidth),P=Math.max(1,v.clientHeight),q=s,Z.setPixelRatio(q),Z.setSize(z,P,!1),x.aspect=z/P),xe.value=n.theme==="dark"?1:0;const f=xe.value?Bt:Vt;for(const c of J)c.blending=f;y||(Ue(ee*r,te*r),ee*=Math.exp(-4.3*r),te*=Math.exp(-4.3*r)),kt(n,r),Ge!==(n.action??0)&&(Ge=n.action??0,ct(-1)),Z.render(G,x),!dt&&!Z.getContext().isContextLost()&&(dt=!0,n.onReady?.()),!a&&(W?N++:W=e,e-W>=500&&(n.onTelemetry?.({fps:Math.round(N*1e3/(e-W)),metric:"4.6k PTS"}),N=0,W=e))}function me(){cancelAnimationFrame(Y),H=0,ut(performance.now(),!0)}p.current=()=>{We!==d.current.runState&&((We==="paused"||d.current.runState==="paused")&&(W=N=0),d.current.runState==="paused"&&(L>=0&&l.hasPointerCapture(L)&&l.releasePointerCapture(L),y=!1,L=ae=-1,Me()),We=d.current.runState),(d.current.runState==="paused"||!Y)&&me()};function ft(e){e.preventDefault(),Te=!0,cancelAnimationFrame(Y),Y=W=N=0,Me()}function pt(){Te=!1,q=0,me()}l.addEventListener("webglcontextlost",ft),l.addEventListener("webglcontextrestored",pt);const mt=new ResizeObserver(me);return mt.observe(v),me(),()=>{p.current=()=>{},mt.disconnect(),l.removeEventListener("webglcontextlost",ft),l.removeEventListener("webglcontextrestored",pt),cancelAnimationFrame(Y);for(const[e,t]of Object.entries(Ne))l.removeEventListener(e,t);G.traverse(e=>{(e instanceof Be||e instanceof _t||e instanceof Ve)&&(e.geometry.dispose(),(Array.isArray(e.material)?e.material:[e.material]).forEach(n=>n.dispose()))}),Ae.dispose(),Z.dispose(),ge.getExtension("WEBGL_lose_context")?.loseContext(),l.remove()}},[u.data]),ht.jsx("div",{ref:S,style:{background:u.theme==="dark"?"var(--optic-surface, #0c1424)":"var(--optic-surface, #f6faff)",position:"relative",width:"100%",height:"100%",overflow:"hidden"},children:ht.jsx("div",{ref:M,"data-ov-label":"",hidden:!0,style:{position:"absolute",top:0,left:0,zIndex:3,pointerEvents:"none",background:u.theme==="dark"?"#111e34ed":"#ffffffee",color:u.theme==="dark"?"#ecfaff":"#102952",padding:"6px 10px",borderRadius:8,boxShadow:"0 3px 16px rgba(20,67,150,.2)",font:"600 12px/1.4 system-ui",maxWidth:"94%",boxSizing:"border-box",whiteSpace:"nowrap",textOverflow:"ellipsis",overflow:"hidden",backdropFilter:"blur(12px)",border:"1px solid #99b8e440"}})})}export{Qt as default};
