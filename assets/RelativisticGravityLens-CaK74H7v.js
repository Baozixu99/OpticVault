import{r as S,j}from"./index-CGBGj5bB.js";import"./react-sGzX4_FS.js";const D=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;function W(e,E,m){const i=e.createProgram();m.push(()=>e.deleteProgram(i));for(const[t,o]of[[e.VERTEX_SHADER,D],[e.FRAGMENT_SHADER,E]]){const s=e.createShader(t);if(m.push(()=>e.deleteShader(s)),e.shaderSource(s,o),e.compileShader(s),!e.getShaderParameter(s,e.COMPILE_STATUS))throw Error(e.getShaderInfoLog(s)||"Compilation failed");e.attachShader(i,s)}if(e.linkProgram(i),!e.getProgramParameter(i,e.LINK_STATUS))throw Error(e.getProgramInfoLog(i)||"Link failed");const r=new Map;return{bind(){e.useProgram(i)},u(t){return r.has(t)||r.set(t,e.getUniformLocation(i,t)),r.get(t)}}}const F=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 result;
uniform vec2 resolution;
uniform float radius,elevation,phase,outerRadius;
uniform bool dark,beaming,grid;
const float pi=3.14159265;
const float tau=6.28318531;
const float critical=2.598076211; // 3 sqrt(3) / 2 in Schwarzschild radii
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
  q+=dot(q,q.yzx+19.19);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
    mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
}
float line(float d,float width,float aa){
  return 1.-smoothstep(width-aa,width+aa,abs(d));
}
float star(vec2 sphere,float density){
  vec2 p=sphere*density;
  vec2 cell=floor(p);
  vec2 v=fract(p)-vec2(hash(cell+2.),hash(cell+91.))*.72-.14;
  float s=hash(cell+27.);
  return smoothstep(.73,.998,s)*(exp(-dot(v,v)*520.)+.12*exp(-dot(v,v)*51.));
}
vec3 stars(vec3 direction){
  vec2 celestial=vec2(atan(direction.x,-direction.z),asin(clamp(direction.y,-1.,1.)));
  celestial+=vec2(.057*phase,.17);
  float dust=noise(celestial*5.+2.)*.5+noise(celestial*18.)*.35+noise(celestial*48.)*.15;
  float galaxy=exp(-6.*abs(celestial.y+.28*celestial.x-.25))*dust;
  float glints=star(celestial,26.)+star(celestial,56.)*.49;
  vec2 angle=celestial*(32./pi);
  // Suppress moiré where several latitude bands fall within one pixel.
  vec2 aa=max(fwidth(angle),vec2(.006));
  vec2 fine=max(aa*.66,vec2(.002));
  vec2 bands=abs(fract(angle+.5)-.5);
  vec2 minor=(1.-smoothstep(vec2(.009)-fine,vec2(.009)+fine,bands))*(1.-smoothstep(.09,.31,aa));
  vec2 majors=abs(fract(angle*.25+.5)-.5);
  vec2 major=(1.-smoothstep(vec2(.004)-fine*.25,vec2(.004)+fine*.25,majors))*(1.-smoothstep(.35,.91,aa));
  float marks=(1.-smoothstep(.02,.053,length(bands)))*(1.-smoothstep(.07,.36,aa.x+aa.y));
  float weight=grid?max(major.x,major.y)*.49+max(minor.x,minor.y)*.34+.66*marks:0.;
  if(dark){
    vec3 sky=vec3(.006,.01,.035)+vec3(.18,.11,.28)*galaxy;
    return sky+vec3(.84,.9,1.)*glints+vec3(.023,.036,.075)*weight;
  }
  vec3 sky=mix(vec3(.965,.992,1.),vec3(.59,.925,1.),min(1.,galaxy+.23*dust));
  return mix(sky,vec3(.015,.16,.65),clamp(.91*weight+glints,.0,1.));
}
vec4 disc(float r,vec3 position,vec3 toCamera,vec3 axis){
  // Circular geodesic speed measured by a local static observer.
  float beta=inversesqrt(2.*(r-1.));
  vec3 tangent=normalize(cross(axis,position));
  float redshift=sqrt(1.-1./r);
  float doppler=sqrt(1.-beta*beta)/(1.-beta*dot(tangent,toCamera));
  float frequency=redshift*(beaming?doppler:1.);
  float beam=frequency*frequency*frequency;
  float a=atan(dot(position,vec3(0.,axis.z,-axis.y)),position.x);
  float azimuth=a-phase*pow(5./r,1.5);
  vec2 orbit=vec2(cos(azimuth),sin(azimuth));
  float flecks=noise(orbit*2.1+vec2(6.,2.7*r))*.65+
    .35*noise(orbit*6.8+vec2(r*11.,7.));
  float eddy=noise(orbit*4.+vec2(r*1.51,.71*r));
  float filaments=.5+.5*sin(28.*r+6.*eddy+3.*flecks);
  float f=pow(filaments,2.)*.36+flecks*.83+eddy*.27;
  float envelope=smoothstep(3.,3.22,r)*(1.-smoothstep(5.,outerRadius,r));
  float inner=exp(-.26*(r-3.));
  float opacity=envelope*clamp(.6+.54*f,0.,1.);
  if(dark){
    float heat=clamp(.61*inner+.45*flecks+.56*(frequency-.86),0.,1.);
    vec3 hot=mix(vec3(1.,.085,.012),vec3(1.,.62,.16),heat);
    hot=mix(hot,vec3(1.,.96,.82),smoothstep(.55,.98,heat));
    return vec4(hot*(.43+2.9*f)*inner*(.29+1.64*beam),opacity);
  }
  vec3 material=mix(vec3(.14,.12,.77),vec3(.0,.86,.94),clamp(.35*f+.48*beam,0.,1.));
  material=mix(material,vec3(.95,1.,1.),smoothstep(.85,1.3,f)*.88);
  return vec4(material,opacity*(.21+.24*inner));
}
void main(){
  vec2 p=(uv-.5)*2.*resolution/min(resolution.x,resolution.y);
  float pixel=2./min(resolution.x,resolution.y);
  float b=max(length(p),.00001)/radius;
  vec3 lateral=vec3(p/max(length(p),.00001),0.);
  vec3 axis=vec3(0.,cos(elevation),sin(elevation));
  // A null geodesic is planar. Use u=Rs/r, phi as independent variable,
  // u'' = 3u²/2 - u, and u'(0)=Rs/impact for parallel incoming rays.
  const float h=pi/32.;
  const mat2 rotate=mat2(cos(h),sin(h),-sin(h),cos(h));
  vec2 basis=vec2(1.,0.);
  vec3 ray=vec3(0.,0.,1.);
  float u=0.,slope=1./b;
  float side=axis.z;
  bool escaped=false;
  vec4 foreground=vec4(0.);
  for(int i=0;i<108;i++){
    float halfStep=slope+.5*h*u*(1.5*u-1.);
    float nextU=u+h*halfStep;
    float nextSlope=halfStep+.5*h*nextU*(1.5*nextU-1.);
    basis=rotate*basis;
    vec3 nextRay=lateral*basis.y+vec3(0.,0.,basis.x);
    if(nextU<=0.){
      ray=normalize(mix(ray,nextRay,u/(u-nextU)));
      escaped=true;
      break;
    }
    float nextSide=dot(axis,nextRay);
    if(side*nextSide<0.){
      float f=side/(side-nextSide);
      float dist=1./mix(u,nextU,f);
      if(dist>3.&&dist<outerRadius){
        vec3 hit=normalize(mix(ray,nextRay,f));
        vec3 angular=lateral*hit.z-vec3(0.,0.,dot(hit,lateral));
        vec3 local=normalize(hit*mix(slope,nextSlope,f)-angular*sqrt(1.-1./dist)/dist);
        vec4 sampleColor=disc(dist,hit,local,axis);
        float alpha=sampleColor.a*(1.-foreground.a);
        foreground+=vec4(sampleColor.rgb*alpha,alpha);
      }
    }
    if(nextU>=1.)break;
    u=nextU;slope=nextSlope;ray=nextRay;side=nextSide;
  }
  vec3 sky=stars(ray);
  float dist=(b-critical)*radius;
  float ring=line(dist,.0035,pixel);
  float glow=exp(-abs(dist)*36.);
  float lens=clamp(b/critical,0.,1.);
  vec3 color;
  if(dark){
    color=escaped?sky:vec3(.001,.002,.008);
    color=foreground.rgb+(1.-foreground.a)*color;
    color+=vec3(1.,.34,.05)*(2.7*ring+.62*glow);
    color+=vec3(1.,.23,.03)*exp(-abs(p.y)*18.-abs(p.x)*2.)*.36*smoothstep(.95,1.,b/critical);
    color=1.-exp(-color);
  }else{
    vec3 crystal=mix(vec3(.86,.99,1.),vec3(.06,.64,.95),pow(lens,2.5));
    crystal=mix(crystal,vec3(.025,.09,.61),pow(lens,8.));
    vec3 n=vec3(lateral.xy*lens,sqrt(max(0.,1.-lens*lens)));
    vec3 shine=normalize(vec3(-.45,.46,.85));
    // The crystal is an optical illustration of the otherwise black shadow.
    vec3 skyReflection=stars(reflect(vec3(0.,0.,1.),n));
    crystal=mix(crystal,crystal*skyReflection,.76);
    crystal=mix(crystal,vec3(.1,.93,1.),.68*line(lens-.89,.02,.04));
    crystal=mix(crystal,vec3(1.),.91*pow(max(0.,dot(n,shine)),55.));
    color=escaped?foreground.rgb+(1.-foreground.a)*sky:crystal;
    color=mix(color,vec3(.01,.065,.48),min(1.,ring+.23*glow));
    color=mix(color,vec3(1.),.91*line(dist-.008,.002,pixel));
  }
  result=vec4(color,1.);
}
`;function G(e,E){const m=W(e,F,E),i=m.u;let r=0,t=0,o=0,s=0,u=0,c="";return{get metric(){return e.drawingBufferWidth+"×"+e.drawingBufferHeight},render(y,x,h){const{radius:f=.119,elevation:v=11,spin:b=.8,extent:w=11,beaming:n=!0,grid:g=!0}=y;c!==f+"/"+v&&(s=u=t=o=0,c=f+"/"+v),h.pending&&(t=Math.max(.06-f,Math.min(.235-f,t+(h.x-h.lastX)*.23)),o=Math.max(2-v,Math.min(81-v,o+(h.y-h.lastY)*95))),s+=(t-s)*(1-Math.exp(-x*13)),u+=(o-u)*(1-Math.exp(-x*13)),r+=x*b,m.bind(),e.viewport(0,0,e.drawingBufferWidth,e.drawingBufferHeight),e.uniform2f(i("resolution"),e.drawingBufferWidth,e.drawingBufferHeight),e.uniform1f(i("elevation"),(v+u)*Math.PI/180),e.uniform1f(i("radius"),f+s),e.uniform1f(i("phase"),r),e.uniform1f(i("outerRadius"),w),e.uniform1i(i("beaming"),n?1:0),e.uniform1i(i("grid"),g?1:0),e.uniform1i(i("dark"),y.theme==="dark"?1:0),e.drawArrays(e.TRIANGLES,0,3)}}}function Y(e={}){const E=S.useRef(null),m=S.useRef(e),i=S.useRef(()=>{});return S.useLayoutEffect(()=>{m.current=e}),S.useLayoutEffect(()=>{const r=E.current,t=document.createElement("canvas");t.style.cssText="width:100%;height:100%;display:block;touch-action:none;cursor:grab",r.append(t);const o=t.getContext("webgl2",{alpha:!1,depth:!1,antialias:!1,preserveDrawingBuffer:!0}),s=[];let u,c,y=0,x=0,h=0,f=0,v=0,b=0,w=0;const n={x:.5,y:.5,lastX:.5,lastY:.5,inside:!1,pending:!1};let g=-1;function z(a){g!==-1||m.current.runState==="paused"||(r.setPointerCapture(a.pointerId),g=a.pointerId,t.style.cursor="grabbing",M(a))}function M(a){if(a.pointerId!==g||m.current.runState==="paused")return;const l=r.getBoundingClientRect(),d=(a.clientX-l.left)/l.width,p=1-(a.clientY-l.top)/l.height;(!n.pending||!n.inside)&&(n.lastX=n.inside?n.x:d,n.lastY=n.inside?n.y:p),n.x=d,n.y=p,n.inside=n.pending=!0}function k(a){a.pointerId===g&&(r.hasPointerCapture(g)&&r.releasePointerCapture(g),n.inside=!1,g=-1,t.style.cursor="grab")}function q(){if(o&&!o.isContextLost()){o.useProgram(null);for(const a of s)a()}s.length=0,u=void 0}function C(a){const l=!c;c||(c=document.createElement("canvas"),c.style.cssText=t.style.cssText,t.replaceWith(c)),c.width=t.width,c.height=t.height;const d=c.getContext("2d"),p=a.theme==="dark",L=c.width,R=c.height;d.fillStyle=p?"#0c1424":"#f6faff",d.fillRect(0,0,L,R),d.textAlign="center",d.fillStyle=p?"#96ddff":"#204096",d.font="600 "+Math.min(L/24,R/10)+"px system-ui",d.fillText(a.lang==="en"?"WebGL2 unavailable":"WebGL2 渲染暂不可用",L*.5,R*.52),l&&a.onReady?.()}function P(a){if(f=0,!b||!w)return;const l=m.current,d=l.runState==="ambient",p=l.runState==="paused",L=Math.min(devicePixelRatio||1,l.maxDpr??2,d?1.15:1.75),R=Math.max(1,Math.round(b*L)),U=Math.max(1,Math.round(w*L));if((t.width!==R||t.height!==U)&&(t.width=R,t.height=U),!o||o.isContextLost()){C(l);return}if(p||(f=requestAnimationFrame(P)),d&&a+.5<v)return;v=d?Math.max(a+1,v+1e3/30):0;const B=!u;if(!u)try{u=G(o,s),c?.replaceWith(t),c=void 0}catch{q(),cancelAnimationFrame(f),o.isContextLost()||C(l);return}const _=y&&!p?Math.min(.065,(a-y)/1e3)*Math.max(0,Math.min(3,l.timeScale??1)):0;p&&(n.pending=!1),u.render(l,_,n),n.pending=!1,y=p?0:a,B&&l.onReady?.(),p?x=h=0:B||!x?(x=performance.now(),h=0):(h++,a-x>=500&&(l.onTelemetry?.({fps:Math.round(h*1e3/(a-x)),metric:u.metric}),x=a,h=0))}i.current=()=>{cancelAnimationFrame(f),y=v=0,f=requestAnimationFrame(P)};const A=new ResizeObserver(([{contentRect:a}])=>{b&&w&&a.height&&Math.abs(b/w-a.width/a.height)>.03&&q(),b=a.width,w=a.height,i.current()});A.observe(r);function T(a){a.preventDefault(),cancelAnimationFrame(f),y=v=0,s.length=0,u=void 0,C(m.current)}function I(){i.current()}return t.addEventListener("webglcontextlost",T),t.addEventListener("webglcontextrestored",I),r.addEventListener("pointermove",M),r.addEventListener("pointerdown",z),r.addEventListener("pointerup",k),r.addEventListener("pointercancel",k),()=>{i.current=()=>{},A.disconnect(),cancelAnimationFrame(f),t.removeEventListener("webglcontextlost",T),t.removeEventListener("webglcontextrestored",I),r.removeEventListener("pointermove",M),r.removeEventListener("pointerdown",z),r.removeEventListener("pointerup",k),r.removeEventListener("pointercancel",k),q(),o&&!o.isContextLost()&&o.getExtension("WEBGL_lose_context")?.loseContext(),c?.remove(),t.remove()}},[]),S.useLayoutEffect(()=>i.current(),[e.runState,e.theme,e.lang,e.maxDpr]),S.useLayoutEffect(()=>{e.runState==="paused"&&i.current()},[e.radius,e.elevation,e.spin,e.extent,e.beaming,e.grid]),j.jsx("div",{ref:E,style:{width:"100%",height:"100%"}})}export{Y as default};
