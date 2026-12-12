import{r as w,j as D}from"./index-CGBGj5bB.js";import"./react-sGzX4_FS.js";const F=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;function W(e,L,h){const r=e.createProgram();h.push(()=>e.deleteProgram(r));for(const[t,c]of[[e.VERTEX_SHADER,F],[e.FRAGMENT_SHADER,L]]){const l=e.createShader(t);if(h.push(()=>e.deleteShader(l)),e.shaderSource(l,c),e.compileShader(l),!e.getShaderParameter(l,e.COMPILE_STATUS))throw Error(e.getShaderInfoLog(l)||"Compilation failed");e.attachShader(r,l)}if(e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS))throw Error(e.getProgramInfoLog(r)||"Link failed");const n=new Map;return{bind(){e.useProgram(r)},u(t){return n.has(t)||n.set(t,e.getUniformLocation(r,t)),n.get(t)}}}const Y=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 result;
uniform vec2 resolution,tilt;
uniform float thickness,ior,pitch,slope,brushing;
uniform bool dark,engraving;
const float tau=6.28318530718;
const vec3 wavelengths=vec3(650.,535.,455.);
float hash(vec2 p){
  vec3 c=fract(vec3(p,p.x)*.1031);
  c+=dot(c,c.yzx+33.33);
  return fract((c.x+c.y)*c.z);
}
float line(float d,float w,float aa){
  return 1.-smoothstep(w-aa,w+aa,abs(d));
}
float plate(vec2 p){
  vec2 d=abs(p)-vec2(1.055,.623);
  return length(max(d,0.))+min(max(d.x,d.y),0.)-.119;
}
// Coherent sum of all round trips through the dielectric coating.
vec3 airy(float r01,float r12,vec3 phase){
  float product=r01*r12;
  vec3 crossTerm=2.*product*phase;
  return (r01*r01+r12*r12+crossTerm)/(1.+product*product+crossTerm);
}
vec3 reflectance(float ci){
  // Air / variable-index coating / high-index optical substrate.
  float ns=2.42;
  float sin2=max(0.,1.-ci*ci);
  float ct=sqrt(1.-sin2/(ior*ior));
  float cb=sqrt(1.-sin2/(ns*ns));
  float path=2.*ior*thickness*ct;
  vec3 phase=cos(tau*path/wavelengths);
  float s01=(ci-ior*ct)/(ci+ior*ct);
  float s12=(ior*ct-ns*cb)/(ior*ct+ns*cb);
  float p01=(ior*ci-ct)/(ior*ci+ct);
  float p12=(ns*ct-ior*cb)/(ns*ct+ior*cb);
  return .5*(airy(s01,s12,phase)+airy(p01,p12,phase));
}
// The minimum barycentric coordinate is a piecewise-linear pyramid.
// Its three analytic gradients give the facets of each triangular prism.
vec2 prism(vec2 p,out float groove){
  vec2 f=fract(vec2(p.x-.57735027*p.y,1.15470054*p.y)/pitch);
  float signY=1.;
  if(f.x+f.y>1.){f=1.-f;signY=-1.;}
  vec3 bary=vec3(f,1.-f.x-f.y);
  float h=min(min(bary.x,bary.y),bary.z);
  groove=1.-smoothstep(.0,.06,h);
  vec2 grad=bary.x==h?vec2(.8660254,-.5):bary.y==h?vec2(0.,1.):vec2(-.8660254,-.5);
  return signY*grad;
}
float brushedLobe(vec3 normal,vec3 eye,vec3 light,vec3 tangent){
  vec3 h=normalize(eye+light);
  vec3 y=normalize(cross(normal,tangent));
  vec3 x=cross(y,normal);
  float a=dot(h,x)/.061,b=dot(h,y)/.51;
  return exp(-(a*a+b*b)/max(.01,dot(h,normal)*dot(h,normal)));
}
vec3 coat(vec2 p,vec3 eye,float edge,float px){
  float r=length(p);
  vec2 radial=r>.00001?p/r:vec2(1.,0.);
  float angle=atan(radial.y,radial.x);
  vec2 tangent=vec2(-radial.y,radial.x);
  float dial=engraving?1.-smoothstep(.498,.506,r):0.;
  float rim=1.-smoothstep(.0,.045,-edge);
  float groove;
  vec2 facets=prism(p,groove);
  float sector=floor(angle*12./tau+.5)*tau/12.;
  vec2 cut=vec2(cos(sector),sin(sector));
  vec2 bezel=normalize(max(abs(p)-vec2(1.055,.623),0.)*sign(p)+vec2(.0001));
  vec2 gradient=p*.41+slope*facets;
  float cell=fract(angle*12./tau+.5)-.5;
  vec2 crystal=cut*mix(.92,.45,step(.0,cell))+tangent*cell*.46;
  gradient=mix(gradient,mix(crystal,.27*radial,smoothstep(.33,.36,r)),dial);
  gradient=mix(gradient,1.2*bezel,rim);
  // Concentric machining in the medallion, linear brush on the substrate.
  vec2 brush=mix(vec2(1.,0.),tangent,dial);
  float grain=hash(vec2(floor(mix(p.y,r,dial)*820.),floor(p.x*2.)));
  gradient+=brushing*(grain-.5)*.035*vec2(-brush.y,brush.x);
  vec3 n=normalize(vec3(gradient,1.));
  float ci=clamp(dot(eye,n),.035,1.);
  vec3 spectrum=reflectance(ci);
  vec3 tint=sqrt(clamp(spectrum*5.1,0.,1.));
  vec3 reflected=reflect(-eye,n);
  float softbox=exp(-pow(abs(reflected.x+reflected.y*.41+.34)*5.5,2.));
  softbox+=.74*exp(-pow(abs(reflected.x+reflected.y*.41-.69)*8.,2.));
  vec3 lamp=normalize(vec3(-.48,.54,.85));
  float brushed=brushedLobe(n,eye,lamp,vec3(brush,0.))+
    .8*brushedLobe(n,eye,normalize(vec3(.61,-.47,.93)),vec3(brush,0.));
  float glint=pow(max(0.,dot(reflected,lamp)),78.);
  float fresnel=pow(1.-ci,4.);
  float value=.71+.23*max(0.,dot(n,lamp))+.12*brushing*(grain-.5)-.085*groove*(1.-dial);
  float tick=line(fract(angle*112./tau+.5)-.5,.091,.058);
  float major=pow(.5+.5*cos(angle*28.),8.);
  float ring=line(r-.48,.004,px)+line(r-.35,.004,px)+line(r-.389,.002,px);
  ring+=tick*line(r-.435,.018+.026*major,px);
  float scale=line(fract((p.x+.01)*19.)-.5,.063,.055)*line(abs(p.y)-.625,.018+.016*cos(p.x*29.85),px);
  float engravingMask=engraving?clamp(ring+scale*step(abs(p.x),.96),0.,1.):0.;
  float outlines=line(edge+.043,.0038,px)+.54*line(edge+.062,.002,px);
  vec3 color;
  if(dark){
    color=tint*(value*.67+.57*softbox+.8*brushed*brushing);
    color+=vec3(.54,.81,1.)*(.47*glint+.42*fresnel+.7*engravingMask);
    color+=vec3(.75,.86,1.)*.6*outlines;
  }else{
    color=mix(tint*value,vec3(.965,.99,1.),min(.95,.06+.5*softbox+.72*brushed*brushing+.57*glint));
    color=mix(color,vec3(.038,.105,.43),min(.9,.59*engravingMask+.46*outlines+.73*fresnel));
  }
  return color;
}
void main(){
  float zoom=max(1.,1.43*resolution.y/resolution.x);
  vec2 p=zoom*(uv-.5)*2.*resolution/resolution.y;
  // Perspective ray / rotating plate intersection in a local orthonormal frame.
  vec3 t=vec3(cos(tilt.x),0.,-sin(tilt.x));
  vec3 b=vec3(sin(tilt.x)*sin(tilt.y),cos(tilt.y),cos(tilt.x)*sin(tilt.y));
  vec3 n=cross(t,b);
  vec3 camera=vec3(0.,0.,4.7);
  vec3 ray=normalize(vec3(p,-4.7));
  vec3 hit=camera-ray*dot(camera,n)/min(-.04,dot(ray,n));
  vec2 local=vec2(dot(t,hit),dot(b,hit));
  vec3 eye=-vec3(dot(ray,t),dot(ray,b),dot(ray,n));
  float px=1.5*zoom/resolution.y;
  float edge=plate(local);
  float shadow=plate(local+vec2(-.045,.073));
  vec3 background;
  if(dark){
    background=vec3(.009,.016,.044)+vec3(.1,.15,.40)*exp(-3.8*abs(edge));
  }else{
    background=mix(vec3(.967,.985,1.),vec3(.15,.28,.73),exp(-max(0.,shadow)*13.)*.23);
  }
  if(edge>px){
    result=vec4(background,1.);
    return;
  }
  vec3 color=coat(local,eye,edge,px);
  result=vec4(mix(color,background,smoothstep(-px,px,edge)),1.);
}
`;function j(e,L){const h=W(e,Y,L),r=h.u;let n=0,t=.25,c=.22;return{get metric(){return e.drawingBufferWidth+"×"+e.drawingBufferHeight},render(l,d,o){const{thickness:p=785,ior:v=1.53,pitch:g=205,slope:m=.31,brushing:x=.82,rotation:b=.78,engraving:y=!0}=l;n+=d*b;const i=o.inside&&l.runState!=="ambient",E=i?1.46*(o.x-.5):.51*Math.sin(n+.55),k=i?1.12*(.5-o.y):.33*Math.cos(.68*n);t+=(E-t)*(1-Math.exp(-d*9)),c+=(k-c)*(1-Math.exp(-d*9)),h.bind(),e.viewport(0,0,e.drawingBufferWidth,e.drawingBufferHeight),e.uniform2f(r("resolution"),e.drawingBufferWidth,e.drawingBufferHeight),e.uniform2f(r("tilt"),t,c),e.uniform1f(r("thickness"),Math.max(150,Math.min(800,p))),e.uniform1f(r("ior"),Math.max(1.01,v)),e.uniform1f(r("pitch"),Math.max(20,g)*.001),e.uniform1f(r("slope"),m),e.uniform1f(r("brushing"),x),e.uniform1i(r("engraving"),y?1:0),e.uniform1i(r("dark"),l.theme==="dark"?1:0),e.drawArrays(e.TRIANGLES,0,3)}}}function H(e={}){const L=w.useRef(null),h=w.useRef(e),r=w.useRef(()=>{});return w.useLayoutEffect(()=>{h.current=e}),w.useLayoutEffect(()=>{const n=L.current,t=document.createElement("canvas");t.style.cssText="width:100%;height:100%;display:block;touch-action:pan-y;cursor:crosshair",n.append(t);const c=t.getContext("webgl2",{alpha:!1,depth:!1,antialias:!1,preserveDrawingBuffer:!0}),l=[];let d,o,p=0,v=0,g=0,m=0,x=0,b=0,y=0;const i={x:.5,y:.5,lastX:.5,lastY:.5,inside:!1,pending:!1};function E(a){if(h.current.runState==="paused")return;const s=n.getBoundingClientRect(),f=(a.clientX-s.left)/s.width,u=1-(a.clientY-s.top)/s.height;(!i.pending||!i.inside)&&(i.lastX=i.inside?i.x:f,i.lastY=i.inside?i.y:u),i.x=f,i.y=u,i.inside=i.pending=!0}function k(){i.inside=!1}function z(){if(c&&!c.isContextLost()){c.useProgram(null);for(const a of l)a()}l.length=0,d=void 0}function T(a){const s=!o;o||(o=document.createElement("canvas"),o.style.cssText=t.style.cssText,t.replaceWith(o)),o.width=t.width,o.height=t.height;const f=o.getContext("2d"),u=a.theme==="dark",M=o.width,S=o.height;f.fillStyle=u?"#0c1424":"#f6faff",f.fillRect(0,0,M,S),f.textAlign="center",f.fillStyle=u?"#96ddff":"#204096",f.font="600 "+Math.min(M/24,S/10)+"px system-ui",f.fillText(a.lang==="en"?"WebGL2 unavailable":"WebGL2 渲染暂不可用",M*.5,S*.52),s&&a.onReady?.()}function R(a){if(m=0,!b||!y)return;const s=h.current,f=s.runState==="ambient",u=s.runState==="paused",M=Math.min(devicePixelRatio||1,s.maxDpr??2,f?1.25:2),S=Math.max(1,Math.round(b*M)),B=Math.max(1,Math.round(y*M));if((t.width!==S||t.height!==B)&&(t.width=S,t.height=B),!c||c.isContextLost()){T(s);return}if(u||(m=requestAnimationFrame(R)),f&&a+.5<x)return;x=f?Math.max(a+1,x+1e3/30):0;const I=!d;if(!d)try{d=j(c,l),o?.replaceWith(t),o=void 0}catch{z(),cancelAnimationFrame(m),c.isContextLost()||T(s);return}const _=p&&!u?Math.min(.065,(a-p)/1e3)*Math.max(0,Math.min(3,s.timeScale??1)):0;(f||u)&&(i.pending=!1),d.render(s,_,i),i.pending=!1,p=u?0:a,I&&s.onReady?.(),u?v=g=0:I||!v?(v=performance.now(),g=0):(g++,a-v>=500&&(s.onTelemetry?.({fps:Math.round(g*1e3/(a-v)),metric:d.metric}),v=a,g=0))}r.current=()=>{cancelAnimationFrame(m),p=x=0,m=requestAnimationFrame(R)};const A=new ResizeObserver(([{contentRect:a}])=>{b&&y&&a.height&&Math.abs(b/y-a.width/a.height)>.03&&z(),b=a.width,y=a.height,r.current()});A.observe(n);function P(a){a.preventDefault(),cancelAnimationFrame(m),p=x=0,l.length=0,d=void 0,T(h.current)}function C(){r.current()}return t.addEventListener("webglcontextlost",P),t.addEventListener("webglcontextrestored",C),n.addEventListener("pointermove",E),n.addEventListener("pointerdown",E),n.addEventListener("pointerleave",k),n.addEventListener("pointercancel",k),()=>{r.current=()=>{},A.disconnect(),cancelAnimationFrame(m),t.removeEventListener("webglcontextlost",P),t.removeEventListener("webglcontextrestored",C),n.removeEventListener("pointermove",E),n.removeEventListener("pointerdown",E),n.removeEventListener("pointerleave",k),n.removeEventListener("pointercancel",k),z(),c&&!c.isContextLost()&&c.getExtension("WEBGL_lose_context")?.loseContext(),o?.remove(),t.remove()}},[]),w.useLayoutEffect(()=>r.current(),[e.runState,e.theme,e.lang,e.maxDpr]),w.useLayoutEffect(()=>{e.runState==="paused"&&r.current()},[e.thickness,e.ior,e.pitch,e.slope,e.brushing,e.rotation,e.engraving]),D.jsx("div",{ref:L,style:{width:"100%",height:"100%"}})}export{H as default};
