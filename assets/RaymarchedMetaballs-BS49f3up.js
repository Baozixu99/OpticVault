import{r as _,j as X}from"./index-CGBGj5bB.js";import"./react-sGzX4_FS.js";const O=`#version 300 es
void main(){
  vec2 corners = vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(2.*corners-1.,0.,1.);
}`,Y=`#version 300 es
precision highp float;
uniform vec4 spheres[8];
uniform bool dark;
uniform float fusion,ior,dispersion;
uniform vec3 tint;
uniform vec2 resolution;
out vec4 frag;

float smin(float a,float b,float k){
  float h=max(k-abs(a-b),0.)/k;
  return min(a,b)-h*h*k*.25;
}
float field(vec3 p){
  float d=length(p-spheres[0].xyz)-spheres[0].w;
  for(int i=1;i<5;i++){
    d=smin(d,length(p-spheres[i].xyz)-spheres[i].w,fusion);
  }
  for(int i=5;i<8;i++){
    d=smin(d,length(p-spheres[i].xyz)-spheres[i].w,.07);
  }
  return d;
}

vec3 normal(vec3 p){
  const vec2 e=vec2(1.,-1.)*.0009;
  return normalize(e.xyy*field(p+e.xyy)+e.yyx*field(p+e.yyx)
                  +e.yxy*field(p+e.yxy)+e.xxx*field(p+e.xxx));
}

// Rectangular softboxes in a directional environment. A black flag just below
// the horizon defines a fine contrast edge even on the light studio backdrop.
float panel(vec2 q,vec2 size,float blur){
  vec2 d=abs(q)-size;
  return 1.-smoothstep(-blur,blur,max(d.x,d.y));
}
vec3 studio(vec3 d){
  float h=d.y+.28*d.x-.24*d.z;
  vec3 ice=mix(vec3(.005,.07,.32),tint,.62);
  vec3 violet=vec3(.5,.19,1.);
  vec3 foil=mix(ice,violet,smoothstep(-.6,.9,d.x));
  vec3 c;
  if(dark){
    c=mix(vec3(.009,.017,.055),foil*.65,smoothstep(-.2,.8,h));
    c+=vec3(.05,.85,1.)*exp(-13.*abs(h+.36))*smoothstep(-.5,.8,-d.x);
    c+=vec3(1.,.09,.55)*exp(-9.*abs(h-.45))*smoothstep(.05,.75,d.x);
    c+=foil*exp(-8.*abs(h+.72));
  }else{
    c=mix(vec3(.95,.97,1.),foil*.92,smoothstep(-.82,-.15,h));
    c=mix(c,vec3(.04,.08,.24),smoothstep(-.22,-.065,h));
    c=mix(c,vec3(.99,1.,1.),smoothstep(-.07,.28,h));
    c=mix(c,vec3(.29,.48,.93),smoothstep(.53,1.,h));
    c+=vec3(.09,.44,.52)*exp(-8.*abs(h+.33))*smoothstep(-.6,.85,-d.x);
    c+=vec3(.56,.22,.11)*exp(-11.*abs(h-.02))*smoothstep(-.3,.7,d.x);
  }
  vec2 left=vec2(.78*d.x+.63*d.y,.63*d.x-.78*d.y);
  float key=panel(left-vec2(-.05,-.78),vec2(.42,.08),.048);
  float strip=panel(left-vec2(-.05,-.63),vec2(.415,.017),.019);
  float rim=panel(vec2(d.z+.015,d.y+.09*d.x),vec2(.11,.59),.024)*smoothstep(.25,.68,d.x);
  float sheen=panel(vec2(d.x+.2,d.y+.86),vec2(.34,.029),.024);
  // The barn doors cut dark lines into the broad key. A pair of opposing
  // gel lights creates cyan and violet catchlights across the curved edges.
  float door=panel(left-vec2(-.05,-.675),vec2(.43,.022),.018);
  float edge=panel(vec2(d.z-.17,d.y+.09*d.x),vec2(.025,.58),.014)*smoothstep(.25,.68,d.x);
  float rail=panel(vec2(d.z+.27,d.y-.18*d.x),vec2(.095,.37),.035)*smoothstep(.3,.72,-d.x);
  c=mix(c,vec3(.009,.024,.13),door*.93);
  c+=vec3(.88,.96,1.)*(2.65*key+.96*strip+1.95*rim+1.15*sheen);
  c+=vec3(.27,.07,1.2)*edge+vec3(.04,.92,1.15)*rail;
  return c;
}

// Trace to the air interface along this specific wavelength. The signed
// distance inside is negative; use its magnitude as a conservative step.
float exitSurface(vec3 p,vec3 rd) {
  float distanceInside=.003;
  for(int i=0;i<22;i++){
    float d=-field(p+distanceInside*rd);
    if(d<.0004)break;
    distanceInside+=d;
  }
  return distanceInside;
}
vec3 transmit(vec3 ray,vec3 p,vec3 n,float index){
  vec3 inside=refract(ray,n,1./index);
  float travel=exitSurface(p,inside);
  vec3 exitP=p+inside*travel;
  vec3 exitN=normal(exitP);
  vec3 outside=refract(inside,-exitN,index);
  // Follow one total internal reflection to a second exit point. The tint
  // depends on the total optical path, including the reflected leg.
  if(dot(outside,outside)<.001) {
    inside=reflect(inside,exitN);
    float second=exitSurface(exitP,inside);
    travel+=second;
    exitN=normal(exitP+second*inside);
    outside=refract(inside,-exitN,index);
    if(dot(outside,outside)<.001)outside=reflect(inside,exitN);
  }
  return min(studio(outside),vec3(1.55))*exp(-travel*(1.-tint)*.55);
}

vec3 surface(vec3 ray,vec3 p,vec3 n){
  float facing=clamp(dot(n,-ray),0.,1.);
  float f0=(ior-1.)/(ior+1.);
  float fresnel=f0*f0+(1.-f0*f0)*pow(1.-facing,5.);
  vec3 reflected=reflect(ray,n);
  vec3 light=studio(reflected);
  if(dark){
    vec3 phase=vec3(0.,2.1,4.2);
    vec3 interference=.5+.5*cos((4.+180.*dispersion)*facing+2.*n.x+phase);
    vec3 coat=mix(tint,interference,.74);
    vec3 c=light*mix(coat,vec3(1.),.58+fresnel*.42);
    c+=coat*pow(1.-facing,2.)*1.2+tint*.075;
    return c;
  }
  // Separate Snell paths (red to blue) resolve curved entry and exit faces.
  vec3 body = transmit(ray,p,n,ior);
  if(dispersion>0.){
    body.r=transmit(ray,p,n,max(1.001,ior-dispersion)).r;
    body.b=transmit(ray,p,n,ior+dispersion).b;
  }
  body+=.11*vec3(.36,.94,1.)*smoothstep(.1,.8,-n.y);
  vec3 c=mix(body,light,.18+.82*fresnel);
  c+=max(light-1.,0.)*.42;
  c*=smoothstep(-.08,.38,facing)*.74+.26;
  c+=vec3(.06,.23,.43)*exp(-43.*abs(.32-facing));
  return c;
}

vec3 backdrop(vec2 q){
  float shadow=0., halo=0.;
  for(int i=0;i<5;i++){
    vec4 ball=spheres[i];
    vec2 d=q-ball.xy;
    float r=length(d)/ball.w;
    halo+=exp(-4.*abs(r-1.));
    shadow+=exp(-2.3*dot(d+vec2(-.04,.16),d+vec2(-.04,.16))/(ball.w*ball.w));
  }
  if(dark)return vec3(.047,.078,.141)+.13*tint*halo;
  return mix(vec3(.965,.98,1.),tint,.24*min(1.,shadow)+.08*halo);
}

void main(){
  vec2 q=(gl_FragCoord.xy*2.-resolution)/min(resolution.x,resolution.y);
  vec3 o=vec3(q,1.3),ray=vec3(0.,0.,-1.);
  float t=0.,closest=1.,nearest=0.;
  float unit=max(.00055,2.45/min(resolution.x,resolution.y));
  for(int i=0;i<58;i++){
    float d=field(o+ray*t);
    if(d<closest){closest=d;nearest=t;}
    if(d<.0004||t>2.5) break;
    t+=d;
  }
  vec3 c=backdrop(q);
  if(closest<unit){
    vec3 p=o+nearest*ray;
    vec3 n=normal(p);
    if(closest>.0004) n=normalize(vec3(n.xy,.022));
    c=mix(c,surface(ray,p,n),1.-smoothstep(.0004,unit,closest));
  }
  frag=vec4(c,1.);
}`;function K(e){const p=e.createProgram();for(const[n,t]of[[e.VERTEX_SHADER,O],[e.FRAGMENT_SHADER,Y]]){const i=e.createShader(n);if(e.shaderSource(i,t),e.compileShader(i),!e.getShaderParameter(i,e.COMPILE_STATUS)){const o=e.getShaderInfoLog(i);throw e.deleteShader(i),e.deleteProgram(p),Error(o||"Crystal shader compilation failed")}e.attachShader(p,i),e.deleteShader(i)}if(e.linkProgram(p),!e.getProgramParameter(p,e.LINK_STATUS)){const n=e.getProgramInfoLog(p);throw e.deleteProgram(p),Error(n||"Crystal program link failed")}e.useProgram(p);const l=n=>e.getUniformLocation(p,n),h={spheres:l("spheres[0]"),dark:l("dark"),resolution:l("resolution"),fusion:l("fusion"),ior:l("ior"),dispersion:l("dispersion"),tint:l("tint")};return{draw(n,t){const i=e.drawingBufferWidth,o=e.drawingBufferHeight,c=parseInt((t.tint??"#3978ff").slice(1),16);e.viewport(0,0,i,o),e.uniform2f(h.resolution,i,o),e.uniform4fv(h.spheres,n),e.uniform1i(h.dark,t.theme==="dark"?1:0),e.uniform1f(h.fusion,Math.max(.001,t.fusion??.3)),e.uniform1f(h.ior,Math.max(1.01,t.ior??1.38)),e.uniform1f(h.dispersion,t.dispersion??.019),e.uniform3f(h.tint,(c>>16)/255,(c>>8&255)/255,(c&255)/255),e.drawArrays(e.TRIANGLES,0,3)},dispose(){e.useProgram(null),e.deleteProgram(p)}}}function J(e){e.dataset.storage="cpu";const p=e.getContext("2d"),l=document.createElement("canvas"),h=l.getContext("2d");let n;const{sqrt:t,max:i,min:o,abs:c,exp:V}=Math;function G(d,u,A,w,L,M){const P=.72*d+.69*u,E=.72*u-.69*d,v=u+.28*d-.24*A;return c(P)<.47&&(c(E-.81)<.09||c(E-.63)<.023)||c(A+.05)<.11&&d>.45?1.95:L?M*(.25+V(-7*c(v+.4)))+(w===1?.16:.8)*V(-11*c(v-.4)):v<-.13?.26+M*.6:v<.015?.05+M*.18:v>.66?.35+M*.8:.96}return{draw(d,u){const A=o(1,110/o(e.width,e.height),255/i(e.width,e.height)),w=i(1,Math.round(e.width*A)),L=i(1,Math.round(e.height*A)),M=o(w,L);(!n||w!==l.width||L!==l.height)&&(l.width=w,l.height=L,n=h.createImageData(w,L));const P=parseInt((u.tint??"#3978ff").slice(1),16),E=[P>>16&255,P>>8&255,P&255].map(y=>y/255),v=u.theme==="dark",C=i(.001,u.fusion??.3),N=v?[12,20,36]:[246,250,255];function S(y,r,g){let m=10;for(let b=0;b<32;b+=4){const x=t((y-d[b])**2+(r-d[b+1])**2+(g-d[b+2])**2)-d[b+3],I=b<20?C:.07;m=o(m,x)-i(0,I-c(m-x))**2/(4*I)}return m}const z=n.data;for(let y=0;y<L;y++)for(let r=0;r<w;r++){const g=(2*r-w)/M,m=(L-2*y)/M,b=4*(r+y*w);let x=1.3,I=1;for(let a=0;a<30&&x>-.85&&(I=S(g,m,x),!(I<.002));a++)x-=I;if(z[b+3]=255,I>.003){for(let a=0;a<3;a++)z[b+a]=N[a];continue}const j=S(g+.003,m,x)-S(g-.003,m,x),s=S(g,m+.003,x)-S(g,m-.003,x),f=S(g,m,x+.003)-S(g,m,x-.003),R=i(1e-5,t(j*j+s*s+f*f)),q=j/R,H=s/R,k=i(0,f/R),B=.13+.87*(1-k)**5;for(let a=0;a<3;a++){const D=i(1.01,(u.ior??1.38)+(u.dispersion??.019)*(a-1)),U=k/D-t(1-(1-k*k)/(D*D)),T=G(q*U,H*U,k*U-1/D,a,v,E[a])*(.67+.33*E[a]),W=G(2*q*k,2*H*k,2*k*k-1,a,v,E[a]);z[b+a]=255*(v?.78*W+B*E[a]:(T*(1-B)+W*B+i(0,W-1)*.5)*o(1,.28+k*1.8))}}h.putImageData(n,0,0),p.drawImage(l,0,0,e.width,e.height)},dispose(){l.width=l.height=0}}}function $(e={}){const p=_.useRef(null),l=_.useRef(e),h=_.useRef(()=>{});return _.useLayoutEffect(()=>{l.current=e}),_.useLayoutEffect(()=>{const n=p.current,t=document.createElement("canvas");t.style.cssText="width:100%;height:100%;display:block;cursor:crosshair;touch-action:pan-y",n.append(t);const i=t.getContext("webgl2",{alpha:!1,antialias:!1,depth:!1,preserveDrawingBuffer:!0});let o=t,c;function V(){if(i&&!i.isContextLost())try{c=K(i),o!==t&&(o.replaceWith(t),o=t);return}catch{}const s=document.createElement("canvas");s.style.cssText=t.style.cssText,o.replaceWith(s),o=s,c=J(o)}const G=new Float32Array(32),{sin:d,cos:u}=Math;let A=.35,w=.1,L=0,M=0,P=!1,E=0,v=0,C=0,N=0,S=0,z=0,y=0,r=0;function g(s){const f=n.getBoundingClientRect(),R=Math.min(f.width,f.height);L=(2*(s.clientX-f.left)-f.width)/R,M=(f.height-2*(s.clientY-f.top))/R,P=!0}const m=()=>{P=!1};function b(s){if(C=0,!E||!v)return;const f=l.current,R=f.runState==="paused",q=f.runState==="ambient";R||(C=requestAnimationFrame(b));const H=q||o!==t;if(H&&s+.5<S)return;S=H?Math.max(s+16,S+1e3/30):0;const k=Math.min(window.devicePixelRatio,f.maxDpr??(q?1.25:2)),B=Math.max(1,Math.round(E*k)),a=Math.max(1,Math.round(v*k)),D=!c;D&&V(),(o.width!==B||o.height!==a)&&(o.width=B,o.height=a);const U=R||!N?0:Math.min(.05,(s-N)*.001)*Math.max(0,Math.min(4,f.timeScale??1));N=s,r+=U;const T=f.excursion??1,W=1-Math.exp(-U*10);A+=((P&&!q?L:.33+.22*T*d(r*1.37))-A)*W,w+=((P&&!q?M:.02+.26*T*u(r*.95))-w)*W;const F=Math.min(1.08,Math.max(.72,(E/v-.46)/.94));G.set([-.23*F,.025+.1*d(r*1.3),.06*u(r),.49,A,w,.23,.385,(-.56+.24*T*u(1.1*r+1.8))*F,.33+.19*T*d(.96*r+.7),-.09,.26,(.7+.18*T*d(r*.93+.1))*F,-.3+.23*T*u(r*1.2+2.1),-.08,.245,(-.51+.26*T*d(1.42*r))*F,-.34+.2*T*d(r*1.26+3.9),-.025,.215,(-.98+.15*d(.91*r))*F,-.16+.27*d(1.27*r),.08,.079,(.67+.32*u(r*.84))*F,.4+.23*d(r*.85),.11,.115,(.025+.15*d(1.14*r))*F,.7+.07*u(1.41*r),-.05,.053]),c.draw(G,f),D&&f.onReady?.(),R?y=z=0:!z||D?(z=performance.now(),y=0):(y++,s-z>=500&&(f.onTelemetry?.({fps:Math.round(y*1e3/(s-z)),metric:o===t?"8 SDF":"CPU 8 SDF"}),y=0,z=s))}h.current=()=>{cancelAnimationFrame(C),N=S=0,C=requestAnimationFrame(b)};const x=new ResizeObserver(([{contentRect:s}])=>{E=s.width,v=s.height,h.current()});x.observe(n);const I=s=>{s.preventDefault(),o===t&&(c=void 0),h.current()},j=()=>{c?.dispose(),c=void 0,h.current()};return t.addEventListener("webglcontextlost",I),t.addEventListener("webglcontextrestored",j),n.addEventListener("pointermove",g),n.addEventListener("pointerdown",g),n.addEventListener("pointerleave",m),n.addEventListener("pointercancel",m),()=>{cancelAnimationFrame(C),x.disconnect(),t.removeEventListener("webglcontextlost",I),t.removeEventListener("webglcontextrestored",j),n.removeEventListener("pointermove",g),n.removeEventListener("pointerdown",g),n.removeEventListener("pointerleave",m),n.removeEventListener("pointercancel",m),h.current=()=>{},c?.dispose(),i&&!i.isContextLost()&&i.getExtension("WEBGL_lose_context")?.loseContext(),o.remove(),t.remove()}},[]),_.useLayoutEffect(()=>h.current(),[e.runState,e.maxDpr,e.theme]),_.useLayoutEffect(()=>{e.runState==="paused"&&h.current()},[e.runState,e.tint,e.fusion,e.dispersion,e.ior,e.excursion]),X.jsx("div",{ref:p,style:{width:"100%",height:"100%"}})}export{$ as default};
