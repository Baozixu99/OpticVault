import{r as A,j as g}from"./index-CGBGj5bB.js";import{W as vn}from"./three-renderer-D5qPSp2E.js";import{cg as hn,ch as It,P as xn,V as gn,m as J,aK as Xt,cj as Yt,ck as yn,cl as qt,cm as bn,c0 as wn,D as Gt,C as Dt,cs as Mn,g as Ut,cn as kn,ct as Sn,ci as zn,cu as Cn,i as et,av as ue,cv as jn,cp as An,cq as Nt,au as Pn,h as Rn,j as En,cr as tt,bF as Ln,bB as On}from"./three-core-C-rBKRsS.js";import"./react-sGzX4_FS.js";const Tt=[{label:"Audio",strength:.82},{label:"Vision",strength:.91},{label:"Spatial",strength:.69},{label:"Text",strength:.74},{label:"Agent",strength:.97},{label:"Motion",strength:.72},{label:"Reason",strength:.93},{label:"Sensor",strength:.73}],nt=["#00aca4","#175cff","#7938ef","#029bdc","#fa6324","#e23386","#4354e5","#00bd78"],at=["#13e5c3","#4293ff","#af68ff","#2ccafa","#ff7927","#fa4293","#808aff","#36ef8a"],Zt={Audio:"音频",Vision:"视觉",Spatial:"空间",Text:"文本",Agent:"智能体",Motion:"运动",Reason:"推理",Sensor:"传感"};function rt(d,$){return $==="en"||!Object.hasOwn(Zt,d)?d:Zt[d]}function _n(d={}){const $=A.useRef(null),Be=A.useRef(null),Y=A.useRef(()=>{}),q=d.theme==="dark",pe=d.lang==="en",me={font:"500 18px/1 system-ui",cursor:"pointer",background:"none",border:0,color:"inherit",padding:"4px 7px"},ot=A.useRef(null),it=A.useRef(null),u=A.useRef(d),G=A.useRef(()=>{});return A.useLayoutEffect(()=>{u.current=d,G.current()}),A.useLayoutEffect(()=>{const k=ot.current,y=it.current,f=document.createElement("canvas"),st={alpha:!0,antialias:!0,preserveDrawingBuffer:!0},ee=f.getContext("webgl2",st);if($.current.hidden=!ee,Be.current.hidden=!ee,!ee){const e=document.createElement("div");return e.setAttribute("role","status"),Object.assign(e.style,{height:"100%",display:"grid",placeItems:"center",textAlign:"center",padding:"0 16px",color:d.theme==="dark"?"#c7e0ff":"#2a4271"}),k.prepend(e),G.current=()=>{e.textContent=u.current.lang==="en"?"WebGL2 is unavailable. Enable graphics acceleration to use this instrument.":"WebGL2 不可用，请启用图形加速后重试。",e.style.color=u.current.theme==="dark"?"#c7e0ff":"#2a4271"},G.current(),u.current.onReady?.(),()=>{G.current=()=>{},e.remove()}}const te=new vn({canvas:f,context:ee,...st});Object.assign(f.style,{display:"block",width:"100%",height:"100%",cursor:"grab",touchAction:"pan-y"}),k.prepend(f);const P=new hn,D=new It;P.add(D);const h=new xn(30,1,.025,70),ve=Math.PI*2,S=tt.clamp,w=gn,O={value:0},z={value:0},ct={value:1},U=new Set;function N(e,r,n={}){const s=new Pn({transparent:!0,side:Gt,depthWrite:!1,uniforms:{time:O,dark:z,scale:ct,...n},vertexShader:e,fragmentShader:r});return s.forceSinglePass=!0,U.add(s),s}function lt(e,r,n,s){const o=new et,t=new ue(new Float32Array(r*3),3),i=new ue(new Float32Array(r*3),3),a=new ue(new Float32Array(r),1);o.setAttribute("position",t),o.setAttribute("tint",i),o.setAttribute("diameter",a);const c=new Nt(o,N(`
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
`+n));return c.frustumCulled=!1,c.renderOrder=s,e.add(c),{cloud:c,xyz:t,tint:i,diameter:a,update(){t.needsUpdate=i.needsUpdate=a.needsUpdate=!0}}}const dt=`
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=length(p);
        if(r>1.)discard;
        float d=clamp(3.7*r,0.,1.);
        float surface=1.-smoothstep(.23,.285,r);
        float glint=exp(-260.*dot(p+vec2(.075,.09),p+vec2(.075,.09)));
        float halo=exp(-5.*r*r)*(.28+.08*dark);
        vec3 color=ink*(1.07-.44*d+.18*dark-.64*p.y)+vec3(.14,.17,.23)*(1.-d)+glint;
        color+=.62*smoothstep(.76,.98,d)*surface;
        gl_FragColor=vec4(mix(ink,color,surface),max(surface,halo));
      }
    `;let v=1,p=1,ne=0,T=-1e3,ae=-1e3,M=!1,he=0,xe=0,ft=d.action??0;const ge=new w;function _e(e){return ge.copy(e).project(h),{x:(ge.x+1)*v/2,y:(1-ge.y)*p/2,z:ge.z}}let R=-1,ye=-1,E=-1,be=[];function ut(){let e=18,r=-1;for(let n=0;n<be.length;n++){const{x:s,y:o,z:t}=_e(be[n]),i=Math.hypot(T-s,ae-o);Math.abs(t)<1&&i<e&&(e=i,r=n)}return r}function Ht(e,r){if(be=e,R=!M&&T>=0&&(u.current.runState??"active")==="active"?ut():-1,f.style.cursor=M?"grabbing":R>=0?"pointer":"grab",y.hidden=R<0,Ee=void 0,R<0)return;const{x:n,y:s}=_e(be[R]),o=r(R);y.textContent!==o&&(y.textContent=o);const t=y.offsetWidth,i=y.offsetHeight;let a=S(n+t+20>v?n-t-13:n+13,5,Math.max(5,v-t-5)),c=S(s-i-7<5?s+11:s-i-7,5,Math.max(5,p-i-5));if(a+t+7>B&&c<_+7){const l=B-t-9;if(l>=5)a=l;else if(_+i+12<=p)c=_+8;else{y.hidden=!0;return}}Ee={left:a,top:c,w:t,h:i},y.style.transform="translate("+a+"px,"+c+"px)"}function pt(e,r){D.rotateOnWorldAxis(new w(0,1,0),e),D.rotateOnWorldAxis(new w(1,0,0),r)}let Ie=0;function mt(e){if(u.current.runState==="paused"||M&&E!==e.pointerId)return;const r=f.getBoundingClientRect(),n=e.clientX-r.left,s=e.clientY-r.top;if(M){const o=n-T,t=s-ae;Ie+=Math.hypot(o,t);const i=4/Math.min(v,p);pt(o*i,t*i),he=S(o*i*46,-6,6),xe=S(t*i*46,-6,6)}T=n,ae=s}function Kt(e){M||e.button!==0||u.current.runState==="paused"||(mt(e),E=e.pointerId,ye=ut(),M=!0,Ie=he=xe=0,f.setPointerCapture(e.pointerId))}function Xe(e){E===e.pointerId&&(M&&e.type==="pointerup"&&Ie<5&&Math.hypot(e.clientX-f.getBoundingClientRect().left-T,e.clientY-f.getBoundingClientRect().top-ae)<5&&u.current.runState!=="paused"&&ze(ye),M=!1,E=ye=-1)}function Ye(){T=ae=-1e3,y.hidden=!0}const vt={pointermove:mt,pointerdown:Kt,pointerup:Xe,pointercancel:Xe,lostpointercapture:Xe,pointerleave:Ye};for(const[e,r]of Object.entries(vt))f.addEventListener(e,r);let F=d.zoom??1,Z=F,ht=F,xt=-1/0;function gt(e){!(e.ctrlKey||e.metaKey)||e.deltaY===0||(e.preventDefault(),!(e.timeStamp-xt<180||u.current.runState==="paused")&&(xt=e.timeStamp,F=S(F-Math.sign(e.deltaY),1,3),u.current.onZoomChange?.(F)))}f.addEventListener("wheel",gt,{passive:!1});const we=e=>new Dt().setStyle(e,Rn),qe=nt.map(we),yt=at.map(we),bt={value:1},wt={value:0},Mt={value:0},Ge=new J(new Xt(6.1,6.1),N(`
      varying vec2 coord;
      void main(){
        coord=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,`
      varying vec2 coord;
      uniform float time,fade,dark,selectedDomain,activity;
      uniform vec3 palette[8];
      float line(float d,float size){
        float aa=max(fwidth(d)*.65,.0005);
        return 1.-smoothstep(size-aa,size+aa,abs(d));
      }
      void main(){
        float r=length(coord);
        if(r<1.88 || r>3.)discard;
        float a=fract(atan(coord.y,coord.x)/6.2831853+.04)*8.;
        int k=int(floor(a));
        float v=fract(a);
        float selected=float(k==int(selectedDomain));
        float fadeEnd=smoothstep(.009,.03,v)*smoothstep(.009,.03,1.-v);
        float scanning=selected*exp(-120.*(v-activity)*(v-activity));
        float alpha=line(r-2.01,.004)*.43+line(r-2.95,.006)*.31;
        float rail=line(r-2.68,.023)+.66*line(r-2.73,.006);
        float pattern=0.;
        float gap=abs(fract(v*32.)-.5);
        if(k==0||k==5){
          float wave=.13*sin(54.*v-4.*time)*(.57+.41*cos(22.*v-1.8*time));
          pattern=line(r-2.37-wave,.011)+.51*line(r-2.37+wave,.008);
          pattern+=.16*step(abs(r-2.37),abs(wave));
        }else if(k==1||k==4){
          float d=abs(r-2.37);
          pattern=line(d-.104,.008)+step(d,.103)*(.19+.7*step(gap,.105));
        }else if(k==3||k==6){
          vec2 p=vec2((fract(v*18.-time*.9)-.5)*.098,r-2.41);
          vec2 q=vec2((fract(v*12.+time*.51)-.5)*.136,r-2.31);
          pattern=line(length(p),.024)+.67*line(length(q),.017);
        }else{
          float height=.08+.24*pow(.5+.5*cos(v*13.+time*1.7),3.);
          pattern=step(gap,.22)*step(abs(r-2.37),.5*height)+.42*line(r-2.37,.006);
        }
        float h=mod(v*32.,8.)<1.?.112:.058;
        float ticks=step(gap,.095)*line(r-2.8,h*.5);
        float accent=rail+ticks*.86+pattern;
        alpha+=fadeEnd*(accent*(.84+.16*selected)+line(r-2.13,.011)*.45);
        alpha+=(.06+.24*scanning)*exp(-14.*pow(abs(r-2.58),2.));
        gl_FragColor=vec4(palette[k]*(1.+scanning*.69),fade*min(1.,alpha));
      }
    `,{palette:{value:qe},fade:bt,selectedDomain:wt,activity:Mt}));Ge.renderOrder=-1,P.add(Ge);function Qt(){const e=new et,r=[[-1.88,.04],[-.87,1.18],[-.23,1.72],[.2,1.83],[1.14,1.19],[1.66,.63]],n=[];function s(o,t){const[i,a]=r[o],c=(t+.5*(o%2))*ve/8;return[a*Math.cos(c),i,a*Math.sin(c)]}for(let o=0;o<r.length-1;o++)for(let t=0;t<8;t++){const i=s(o,t),a=s(o,t+1),c=s(o+1,t),l=s(o+1,t+1);o%2===0?n.push(...i,...c,...a,...c,...l,...a):n.push(...i,...c,...l,...i,...l,...a)}for(let o=0;o<8;o++)n.push(0,1.66,0,...s(5,o+1),...s(5,o)),n.push(0,-1.88,0,...s(0,o),...s(0,o+1));return e.setAttribute("position",new En(n,3)),e.computeVertexNormals(),e}const L=new It;D.add(L);const De={value:we("#346bff")},Ue={value:.67},kt=N(`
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
        vec3 c=mix(tint,bounce,.94*band);
        c=mix(c,vec3(.88,.99,1.),.63*sky*band+windowLight);
        c=mix(c,vec3(.06,.24,.83),f*(1.-dark));
        c+=dark*f*tint+vec3(.14,.09,.26)*cos(8.1*beam.y-18.8*beam.x)+vec3(.08,.085,.17)*sin(beam.x*34.+beam.y*19.);
        gl_FragColor=vec4(c,density*(.61+.34*f+.28*windowLight)*mix(1.,.58,dark));
      }
    `,{tint:De,density:Ue});kt.forceSinglePass=!1;const Me=new J(Qt(),kt);Me.renderOrder=3,L.add(Me);const re=new Yt(new yn(Me.geometry),new qt({color:15925247,transparent:!0,depthWrite:!1}));re.renderOrder=4,L.add(re),U.add(re.material);const St=new J(new Xt(6,6),N(`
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
    `,{tint:De,density:Ue}));St.renderOrder=-2,P.add(St);let zt="";function Jt(e,r){zt!==e&&(zt=e,De.value=we(e)),Ue.value=r,re.material.opacity=Math.min(1,r*(z.value?.7:1.35)),Me.visible=re.visible=r>.004}const H=lt(P,96,dt,8),$t=Array.from({length:3},(e,r)=>{const n=new J(new bn(.96,1,96),new wn({transparent:!0,depthWrite:!1,side:Gt}));return n.renderOrder=9+r,P.add(n),U.add(n.material),n}),Ct={value:new Dt},jt={value:0},W=new J(new Mn(1,48,28),N("varying vec3 norm,eye;void main(){vec4 p=modelViewMatrix*vec4(position,1.);norm=normalMatrix*normal;eye=-p.xyz;gl_Position=projectionMatrix*p;}","varying vec3 norm,eye;uniform vec3 impact;uniform float energy;void main(){float rim=pow(1.-abs(dot(normalize(norm),normalize(eye))),2.5);gl_FragColor=vec4(mix(impact,vec3(1.),.58*rim),energy*(.064+rim));}",{impact:Ct,energy:jt}));W.material.side=Ut,W.renderOrder=12,P.add(W);const At=new w,en=new w(0,0,1),V=new kn,ke=new w;function tn(e,r,n,s,o){const t=s/.97;if(H.cloud.visible=t>=0&&t<1.84,H.cloud.visible){V.v0.copy(e),V.v1.lerpVectors(e,r,.5),V.v1.y+=o,V.v1.z+=o*.45,V.v2.copy(r);for(let a=0;a<96;a++){const c=a/96,l=t-.82*c;V.getPoint(S(l,0,1),ke);const m=.045*c*Math.sin(Math.PI*S(l,0,1));H.xyz.setXYZ(a,ke.x+Math.sin(a*21+s*9)*m,ke.y+Math.cos(a*14+s*11)*m,ke.z),H.diameter.setX(a,l<0||l>1?0:a===0?.49:.205*(1-c)),H.tint.setXYZ(a,n.r,n.g,n.b)}H.update()}const i=s-.97;if(W.visible=i>=0&&i<.91,W.visible){const a=i/.91;Ct.value.copy(n),jt.value=(1-a)**1.4,W.position.copy(r),W.scale.setScalar(.1+.83*Math.sqrt(a))}$t.forEach((a,c)=>{const l=(s-.97-c*.18)/.96;a.visible=l>0&&l<1,a.visible&&(a.position.copy(r),a.material.color.copy(n).convertSRGBToLinear(),a.material.opacity=.94*(1-l),a.scale.setScalar(.095+.68*Math.sqrt(l)),At.subVectors(r,V.v1).normalize(),a.quaternion.setFromUnitVectors(en,At),a.rotateX((c-1)*.72),a.rotateY((c-1)*.38))})}function nn(e,r){ht!==(e.zoom??1)&&(F=ht=e.zoom??1),Z+=(S(F,1,3)-Z)*(u.current.runState==="paused"?1:1-Math.exp(-6*r));const n=tt.smoothstep(Z,2,3),s=3.17-1.15*Math.min(1,Z-1)-.35*n;h.position.z=11-5.18*Math.min(1,Z-1)-4.25*n;const o=Math.max(0,B-v/2-12),t=p/2-_-9,i=.472*Math.min(v,p),a=o<i?Math.max(0,Math.sqrt(i**2-o**2)-t):0,c=Math.min(p*.42,_+9,1.14*a)*(1-tt.smoothstep(Z,1,2));return h.fov=2*Math.atan(s/(h.position.z*Math.min(h.aspect,1-c/p)))*180/Math.PI,h.setViewOffset(v,p,0,-c/2,v,p),h.updateProjectionMatrix(),h.updateMatrixWorld(),ct.value=ne*p*h.projectionMatrix.elements[5]/2,n}const oe=d.data?.length===8?d.data:Tt,an=Array.from(Be.current.children),C=$.current,rn=C.querySelector("strong"),on=C.querySelector("small"),sn=C.querySelector("i");let x=0,Se=-10,ie=0,Pt="",K=.16,Ne=!1;function ze(e){e>=0&&(x=e),ie=x,Se=O.value,K=0,Ne=!0}Y.current=e=>{u.current.runState!=="paused"&&(e===0?ze(x):(x=(x+e+8)%8,K=0,Ne=!1))};const Rt=[.46,-.52,.57,-.4,.54,-.56,.45,-.44],Ce=Rt.map((e,r)=>new w(.77*Math.cos(r*ve/8),e,.77*Math.sin(r*ve/8))),je=Ce.map(()=>new w),Ae=lt(L,8,dt,4),cn=192,Te=N(`
      varying vec3 ink,n;
      void main(){
        n=normalize(normalMatrix*mat3(instanceMatrix)*normal);
        ink=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,`
      varying vec3 ink,n;
      uniform float dark;
      void main(){
        float spec=pow(max(0.,dot(n,normalize(vec3(-.37,.58,.72)))),4.);
        gl_FragColor=vec4(ink*(.75+.35*n.y)+.44*spec,.92-.17*dark);
      }
    `);Te.side=Ut;const j=new Sn(new zn(1),Te,cn);j.frustumCulled=!1,j.instanceMatrix.setUsage(Cn),j.renderOrder=2,L.add(j),U.add(Te);const Ze=new et,se=28,He=new ue(new Float32Array(96*se),3),Ke=new ue(new Float32Array(96*se),3);Ze.setAttribute("position",He),Ze.setAttribute("color",Ke);const Pe=new Yt(Ze,new qt({vertexColors:!0,transparent:!0,opacity:.44,depthWrite:!1}));Pe.frustumCulled=!1,U.add(Pe.material),Pe.renderOrder=2,L.add(Pe);const ce=new jn,Re=new w,Et=new w;function ln(e,r){const n=O.value,s=z.value?yt:qe,o=1+.06*e;for(let t=0;t<8;t++){const i=Math.max(0,n-Se-.97),a=t===ie?.23*Math.sin(i*13)*Math.exp(-i*4):0,c=Ce[t],l=s[t],m=t*ve/8,b=.07*Math.sin(n*1.8+t),fe=(.77+b)*o;c.set(fe*Math.cos(m),Rt[t]+b,fe*Math.sin(m));const Fe=t===ie?Math.exp(-((O.value-Se-.97)**2)*80):0,un=(t===R||t===x?.24:0)+Fe*.34;Ae.xyz.setXYZ(t,c.x,c.y,c.z),Ae.diameter.setX(t,(.84+.32*oe[t].strength+un+b)*(1-.13*z.value)),Ae.tint.setXYZ(t,l.r+.65*Fe,l.g+.65*Fe,l.b+.65*Fe),je[t].copy(c).applyMatrix4(L.matrixWorld);const pn=l;for(let Q=0;Q<24;Q++){const We=t*24+Q,$e=2.399*Q+n*.31+m,Ve=1-(Q+.5)/12,_t=Math.sqrt(1-Ve*Ve),mn=(.17+.24*(.5+.5*Math.cos(We*47.1)))*(1+r*e)+a;ce.position.set(_t*Math.cos($e),Ve,_t*Math.sin($e)).multiplyScalar(mn).add(c),ce.rotation.set($e,Q*.24,Ve),ce.scale.setScalar((.017+.026*Math.sin(2.9*We+n)**2)*(1-.18*e)),ce.updateMatrix(),j.setMatrixAt(We,ce.matrix),j.setColorAt(We,pn)}}j.instanceMatrix.needsUpdate=!0,j.instanceColor.needsUpdate=!0,Ae.update();for(let t=0;t<16;t++){const i=Ce[t%8],a=Ce[(t+(t<8?1:3))%8],c=s[t%8];Et.crossVectors(i,a).normalize();for(let l=0;l<se*2;l++){const m=Math.floor((l+1)/2)/se,b=Math.sin(Math.PI*m)*(.11+.047*Math.sin(n*3-m*17+t));Re.lerpVectors(i,a,m).addScaledVector(Et,b);const fe=t*se*2+l;He.setXYZ(fe,Re.x,Re.y,Re.z),Ke.setXYZ(fe,c.r,c.g,c.b)}}He.needsUpdate=Ke.needsUpdate=!0}let Ee,B=0,_=0,Lt=0;function dn(e){const r=[{left:B-5,top:0,w:v-B+5,h:_}];Ee&&r.push(Ee);const n=98,s=24;an.forEach((o,t)=>{const{x:i,y:a,z:c}=_e(je[t]);if(e<.42||t===R||Math.abs(c)>1||i<0||i>v||a<0||a>p){o.hidden=!0;return}for(const[l,m]of[[i+15,a-43],[i-n-15,a-43],[i+15,a+15],[i-n-15,a+15]])if(!(l<6||l+n>v-6||m<6||m+s>p-6)&&!r.some(b=>l<b.left+b.w+6&&l+n+6>b.left&&m<b.top+b.h+6&&m+s+6>b.top)){o.hidden=!1,o.style.transform="translate("+l+"px,"+m+"px)",r.push({left:l,top:m,w:n,h:s});return}o.hidden=!0})}const Le=new w;function fn(e,r){B=C.offsetLeft,_=C.offsetTop+C.offsetHeight,Lt=C.offsetTop+C.offsetHeight*.5;const n=nn(e,r);M||D.rotateY((e.spin??.23)*r),L.rotation.set(.21*Math.sin(O.value*.51)+.1,.23,-.17),D.updateMatrixWorld(!0);const s=z.value?yt:qe;Ge.material.uniforms.palette.value=s,bt.value=1-n,Jt(e.coreColor??"#456eff",(e.facets??.47)*(1-n)),ln(n,e.spread??1.32),Ht(je,t=>rt(oe[t].label,e.lang)+" · "+Math.round(oe[t].strength*100)+"%"),dn(n),(e.autoScan??!0)&&(K+=r/(e.scanTime??3.8),K>=1&&(Ne&&(x=(x+1)%8),ze(x))),wt.value=x,Mt.value=K;const o=x+"-"+z.value+"-"+e.lang;Pt!==o&&(Pt=o,rn.textContent=rt(oe[x].label,e.lang),on.textContent="0"+(x+1)+" / 08   ·   "+Math.round(oe[x].strength*100)+"%",C.style.setProperty("--signal",(z.value?at:nt)[x])),sn.style.transform="scaleX("+K+")",Le.set(B/v*2-1,1-Lt/p*2,0).unproject(h),Le.sub(h.position).multiplyScalar(h.position.z/-Le.z).add(h.position),tn(Le,je[ie],s[ie],O.value-Se,.08)}let Qe=!1,Ot=!1,Je=d.runState,le=0,I=0,de=0,X=0;function Ft(e,r=!1){if(X=0,Qe)return;const n=u.current,s=n.runState==="ambient",o=n.runState==="paused";o||(X=requestAnimationFrame(Ft));const t=s?1e3/30:0;if(!r&&t&&e-le<t-.8)return;const i=o||!le?0:S((e-le)*.001,0,.07)*(n.timeScale??1);le=e,O.value+=i;const a=Math.min(window.devicePixelRatio,Math.max(.5,n.maxDpr??2),s?1.25:2);(ne!==a||v!==k.clientWidth||p!==k.clientHeight)&&(v=Math.max(1,k.clientWidth),p=Math.max(1,k.clientHeight),ne=a,te.setPixelRatio(ne),te.setSize(v,p,!1),h.aspect=v/p),z.value=n.theme==="dark"?1:0;const c=z.value?Ln:On;for(const l of U)l.blending=c;M||(pt(he*i,xe*i),he*=Math.exp(-4.3*i),xe*=Math.exp(-4.3*i)),fn(n,i),ft!==(n.action??0)&&(ft=n.action??0,ze(-1)),te.render(P,h),!Ot&&!te.getContext().isContextLost()&&(Ot=!0,n.onReady?.()),!o&&(I?de++:I=e,e-I>=500&&(n.onTelemetry?.({fps:Math.round(de*1e3/(e-I)),metric:"8 HUB · 192 EVT"}),de=0,I=e))}function Oe(){cancelAnimationFrame(X),le=0,Ft(performance.now(),!0)}G.current=()=>{Je!==u.current.runState&&((Je==="paused"||u.current.runState==="paused")&&(I=de=0),u.current.runState==="paused"&&(E>=0&&f.hasPointerCapture(E)&&f.releasePointerCapture(E),M=!1,E=ye=-1,Ye()),Je=u.current.runState),(u.current.runState==="paused"||!X)&&Oe()};function Wt(e){e.preventDefault(),Qe=!0,cancelAnimationFrame(X),X=I=de=0,Ye()}function Vt(){Qe=!1,ne=0,Oe()}f.addEventListener("webglcontextlost",Wt),f.addEventListener("webglcontextrestored",Vt);const Bt=new ResizeObserver(Oe);return Bt.observe(k),Oe(),()=>{G.current=()=>{},Bt.disconnect(),f.removeEventListener("webglcontextlost",Wt),f.removeEventListener("webglcontextrestored",Vt),cancelAnimationFrame(X);for(const[e,r]of Object.entries(vt))f.removeEventListener(e,r);f.removeEventListener("wheel",gt),j.dispose(),Y.current=()=>{},P.traverse(e=>{(e instanceof J||e instanceof An||e instanceof Nt)&&(e.geometry.dispose(),(Array.isArray(e.material)?e.material:[e.material]).forEach(n=>n.dispose()))}),te.dispose(),ee.getExtension("WEBGL_lose_context")?.loseContext(),f.remove()}},[d.data]),g.jsxs("div",{ref:ot,style:{background:d.theme==="dark"?"var(--optic-surface, #0c1424)":"var(--optic-surface, #f6faff)",position:"relative",width:"100%",height:"100%",overflow:"hidden"},children:[g.jsx("div",{ref:it,"data-ov-label":"",hidden:!0,style:{position:"absolute",top:0,left:0,zIndex:3,pointerEvents:"none",background:d.theme==="dark"?"#111e34ed":"#ffffffee",color:d.theme==="dark"?"#ecfaff":"#102952",padding:"6px 10px",borderRadius:8,boxShadow:"0 3px 16px rgba(20,67,150,.2)",font:"600 12px/1.4 system-ui",maxWidth:"94%",boxSizing:"border-box",whiteSpace:"nowrap",textOverflow:"ellipsis",overflow:"hidden",backdropFilter:"blur(12px)",border:"1px solid #99b8e440"}}),g.jsx("div",{ref:Be,style:{position:"absolute",inset:0,pointerEvents:"none"},children:(d.data?.length===8?d.data:Tt).map((k,y)=>g.jsxs("div",{"data-ov-label":"",hidden:!0,style:{position:"absolute",left:0,top:0,maxWidth:98,boxSizing:"border-box",backdropFilter:"blur(9px)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",font:"600 11px/1.4 system-ui",color:q?"#ecfaff":"#15284c",background:q?"#0e1934dd":"#ffffffec",borderRadius:6,padding:"4px 8px",borderLeft:"2px solid "+(q?at:nt)[y]},children:[rt(k.label,d.lang)," · ",String(y*24+1).padStart(3,"0")]},y))}),g.jsxs("div",{ref:$,"data-scanner":"",style:{position:"absolute",right:12,top:8,width:"min(calc(100% - 24px),clamp(138px,25%,156px))",zIndex:4,padding:"5px 8px 9px",borderRadius:15,background:q?"#0e1e39d6":"#ffffffd6",boxShadow:"0 7px 19px rgba(10,59,133,.14),inset 0 0 0 1px "+(q?"#5b88be4d":"#fff"),backdropFilter:"blur(13px)",color:q?"#edf5ff":"#163060",textAlign:"center",boxSizing:"border-box"},children:[g.jsx("div",{style:{position:"absolute",top:"50%",left:0,transform:"translate(-50%,-50%)",width:7,height:7,borderRadius:9,background:"var(--signal)",boxShadow:"0 0 12px var(--signal)",pointerEvents:"none"}}),g.jsxs("div",{style:{display:"flex",alignItems:"center",gap:1},children:[g.jsx("button",{type:"button",style:me,"aria-label":pe?"Previous domain":"上一领域",onClick:()=>Y.current(-1),children:"‹"}),g.jsx("button",{type:"button",style:{...me,flex:"1 1 0%",minWidth:0,padding:"3px 0"},"aria-label":pe?"Fire beam":"发射光束",onClick:()=>Y.current(0),children:g.jsx("strong",{style:{display:"block",overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis",font:"650 13px/1.4 system-ui"}})}),g.jsx("button",{type:"button",style:me,"aria-label":pe?"Next domain":"下一领域",onClick:()=>Y.current(1),children:"›"})]}),g.jsxs("button",{style:{...me,width:"100%",padding:0,display:"block"},type:"button","aria-label":pe?"Inject selected signal":"注入选定信号",onClick:()=>Y.current(0),children:[g.jsx("small",{style:{display:"block",font:"600 10px/1.5 monospace",whiteSpace:"nowrap",opacity:.74}}),g.jsx("span",{style:{display:"block",margin:"6px 5px 0",height:3,borderRadius:8,background:"#89a6c638"},children:g.jsx("i",{style:{display:"block",height:"100%",borderRadius:8,background:"var(--signal)",boxShadow:"0 0 7px var(--signal)",transformOrigin:"left"}})})]})]})]})}export{_n as default};
