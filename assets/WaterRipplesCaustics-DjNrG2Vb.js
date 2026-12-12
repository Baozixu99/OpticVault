import{r as R,j as I}from"./index-CGBGj5bB.js";import"./react-sGzX4_FS.js";const z=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;function X(e,E,h){const i=e.createProgram();h.push(()=>e.deleteProgram(i));for(const[t,s]of[[e.VERTEX_SHADER,z],[e.FRAGMENT_SHADER,E]]){const c=e.createShader(t);if(h.push(()=>e.deleteShader(c)),e.shaderSource(c,s),e.compileShader(c),!e.getShaderParameter(c,e.COMPILE_STATUS))throw Error(e.getShaderInfoLog(c)||"Compilation failed");e.attachShader(i,c)}if(e.linkProgram(i),!e.getProgramParameter(i,e.LINK_STATUS))throw Error(e.getProgramInfoLog(i)||"Link failed");const a=new Map;return{bind(){e.useProgram(i)},u(t){return a.has(t)||a.set(t,e.getUniformLocation(i,t)),a.get(t)}}}function q(e,E,h,i){const a=[];e.getExtension("EXT_color_buffer_float")?a.push(e.RG16F,e.RGBA16F):e.getExtension("EXT_color_buffer_half_float")&&a.push(e.RGBA16F),a.push(e.RGBA8),e.disable(e.DITHER);for(const t of a){const s=[];try{const c=()=>{const m=e.createTexture(),p=e.createFramebuffer();if(s.push(()=>{e.deleteFramebuffer(p),e.deleteTexture(m)}),e.bindTexture(e.TEXTURE_2D,m),e.texStorage2D(e.TEXTURE_2D,1,t,E,h),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.bindFramebuffer(e.FRAMEBUFFER,p),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,m,0),e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE)throw Error("FBO format unavailable");return{texture:m,fbo:p}};let l=c(),n=c();const u=t===e.RGBA8;return e.canvas.dataset.storage=u?"rgba8":t===e.RGBA16F?"rgba16f":"rg16f",i.push(...s),{packed:u,step(){e.viewport(0,0,E,h),e.bindFramebuffer(e.FRAMEBUFFER,n.fbo),e.bindTexture(e.TEXTURE_2D,l.texture),e.drawArrays(e.TRIANGLES,0,3),[l,n]=[n,l]},display(){e.viewport(0,0,e.drawingBufferWidth,e.drawingBufferHeight),e.bindFramebuffer(e.FRAMEBUFFER,null),e.bindTexture(e.TEXTURE_2D,l.texture),e.drawArrays(e.TRIANGLES,0,3)}}}catch{for(const c of s)c();if(e.isContextLost())break}}throw Error("No renderable surface")}const G=e=>`#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 result;
uniform sampler2D state;
uniform vec2 extent;
uniform bool dark;
${e?"#define FIXED_POINT":""}
// Preserve two 16-bit fields in the four normalized channels. Decoding is
// affine, so bilinear interpolation remains valid on either side of a carry.
#ifdef FIXED_POINT
vec4 encode(vec2 value){
  vec2 q=clamp(floor(value*16383.+32768.+.5),0.,65535.);
  vec2 high=floor(q/256.);
  return vec4(high,q-high*256.)/255.;
}
vec2 decode(vec4 v){return ((v.xy*256.+v.zw)*255.-32768.)/16383.;}
#else
vec4 encode(vec2 value){return vec4(value,0.,1.);}
vec2 decode(vec4 v){return v.xy;}
#endif
vec2 sampleCell(ivec2 offset){
  ivec2 ij=ivec2(gl_FragCoord.xy)+offset;
  return decode(texelFetch(state,clamp(ij,ivec2(0),textureSize(state,0)-1),0));
}
float segmentDistance(vec2 p,vec2 a,vec2 b){
  vec2 d=b-a;
  return length(p-a-d*clamp(dot(p-a,d)/max(dot(d,d),1e-8),0.,1.));
}
`,N=`
uniform float speed,loss,amplitude;
uniform bool init;
uniform vec3 rain;
uniform vec4 path;

vec2 wavePacket(float r,float radius){
  float q=r-radius;
  float envelope=exp(-q*q*244.)*.185;
  return envelope*vec2(cos(97.*q),.31*sin(97.*q));
}
void main(){
  vec2 p=(uv-.5)*extent;
  if(init){
    vec2 packet=wavePacket(length(p-vec2(-.32,.12)),.19);
    packet+=wavePacket(length(p-vec2(.34,-.1)),.265);
    packet+=wavePacket(length(p-vec2(.03,.34)),.134);
    result=encode(amplitude*packet);
    return;
  }
  vec2 f=sampleCell(ivec2(0));
  float lap=sampleCell(ivec2(1,0)).r+sampleCell(ivec2(-1,0)).r+
    sampleCell(ivec2(0,1)).r+sampleCell(ivec2(0,-1)).r-4.*f.x;
  // Symplectic Euler on height and vertical velocity. speed stays below
  // the 2D CFL limit 1/sqrt(2). A sponge layer damps wall reflections.
  float dist=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
  float decay=(1.-loss)*mix(.87,1.,smoothstep(0.,.063,dist));
  float velocity=(f.y+speed*speed*lap)*decay;
  float rr=length(p-rain.xy)/.024;
  float drop=(1.-rr*rr)*exp(-rr*rr)*rain.z;
  float wake=segmentDistance(p,path.xy,path.zw)/.016;
  float push=min(1.,length(path.zw-path.xy)*80.);
  velocity-=amplitude*(.92*drop+(.035+.094*push)*(1.-wake*wake)*exp(-wake*wake));
  result=encode(clamp(vec2((f.x+velocity)*.999,velocity),-1.92,1.92));
}
`,O=`
uniform float depth,eta,time;
uniform bool showGrid;
const float tau=6.283185307;
float h(vec2 st){return decode(texture(state,st)).r;}
vec3 normalAt(vec2 st){
  vec2 stepUV=1./vec2(textureSize(state,0));
  vec2 e=vec2(stepUV.x,0.),n=vec2(0.,stepUV.y);
  return normalize(vec3(h(st-e)-h(st+e),h(st-n)-h(st+n),1.3));
}
vec2 footprint(vec2 st,vec3 sun){
  vec3 transmitted=refract(sun,normalAt(st),1./eta);
  return transmitted.xy/max(.1,-transmitted.z)*depth;
}
float line(float dist,float width,float aa){
  return 1.-smoothstep(width-aa,width+aa,abs(dist));
}
float hex(vec2 v){
  return max(abs(v.y),dot(abs(v),vec2(.8660254,.5)));
}
vec3 tile(vec2 p,float px){
  float r=length(p);
  float angle=atan(p.y,p.x);
  vec2 lattice=abs(fract(p*10.+.5)-.5)*.1;
  float minor=line(min(lattice.x,lattice.y),.00135,px);
  vec2 major=abs(fract(p*2.+.5)-.5)*.5;
  float axes=line(min(major.x,major.y),.0021,px);
  float marks=line(length(lattice),.003,px);
  float ticks=line(fract(angle*64./tau+.5)-.5,.058,.04)
    *line(r-.245,.006+.007*pow(.5+.5*cos(16.*angle),6.),px);
  float deck=showGrid?(.34*minor+.35*marks+.42*axes)*smoothstep(.215,.23,r):0.;
  float frame=line(r-.216,.0025,px)+.48*line(r-.208,.001,px)+.75*ticks;
  float band=hex(p);
  float logo=line(band-.122,.024,px)+line(band-.057,.027,px);
  float facet=.56+.4*cos(floor(angle*3./3.14159)*1.0472+.4);
  vec3 base=dark?vec3(.014,.055,.125):vec3(.93,.995,1.);
  vec3 cyan=dark?vec3(.05,.89,1.):vec3(.013,.52,.77);
  vec3 sapphire=dark?vec3(.32,.45,1.):vec3(.03,.16,.77);
  base=mix(base,cyan,clamp(.85*deck+.63*frame,0.,1.));
  base=mix(base,mix(cyan,sapphire,facet),clamp(logo,0.,1.));
  return base;
}
void main(){
  vec2 p=(uv-.5)*extent;
  float px=.71*fwidth(p.x);
  vec3 n=normalAt(uv);
  vec3 eye=normalize(vec3(.16*p,-1.));
  vec3 view=refract(eye,n,1./eta);
  vec2 floorP=p+view.xy/max(.12,-view.z)*depth;
  vec3 c=tile(floorP,px);
  // A finite solar disk projected into the water. Concentration depends on
  // the Jacobian of the ray footprint. The identity term is the flat floor.
  vec3 sun=normalize(vec3(.25+.09*cos(time*.32),-.23,-1.));
  vec2 cell=1./vec2(textureSize(state,0));
  vec2 dx=(footprint(uv+vec2(cell.x,0.),sun)-footprint(uv-vec2(cell.x,0.),sun))/(2.*cell.x*extent.x);
  vec2 dy=(footprint(uv+vec2(0.,cell.y),sun)-footprint(uv-vec2(0.,cell.y),sun))/(2.*cell.y*extent.y);
  float divergence=dx.x+dy.y;
  float area=abs(1.+divergence+dx.x*dy.y-dy.x*dx.y);
  float focus=clamp(1./sqrt(.024+area*area)-.88,0.,4.);
  float edge=clamp(max(area-1.,0.)*.44,0.,.78);
  float wave=clamp(length(n.xy)*4.7,0.,1.);
  float fresnel=.022+.978*pow(clamp(1.-dot(-eye,n),0.,1.),5.);
  vec3 reflected=reflect(eye,n);
  vec3 source=normalize(vec3(-.24,.26,1.));
  float sparkle=pow(max(0.,dot(source,reflected)),110.);
  float shade=pow(max(0.,dot(source,reflected)),9.);
  if(dark){
    c+=vec3(.017,.31,.94)*(.22+wave*.91+shade*.2);
    c+=vec3(.07,.92,1.)*(focus*.35+sparkle);
    c+=vec3(.31,.12,.74)*edge;
  }else{
    float thickness=depth/max(.2,-view.z);
    c*=exp(-vec3(.98,.18,.036)*thickness);
    c=mix(c,vec3(.013,.28,.83),min(.8,.49*wave+.51*edge));
    c=mix(c,vec3(.005,.13,.4),clamp(1.7*fresnel,0.,1.));
    c=mix(c,vec3(1.),min(.99,focus*.28+sparkle*.94));
  }
  result=vec4(c,1.);
}
`;function W(e,E){const h=Math.min(3,Math.max(.33,e.drawingBufferWidth/e.drawingBufferHeight)),i=Math.max(1,h),a=Math.max(1,1/h),t=Math.round(208*i),s=Math.round(208*a),c=q(e,t,s,E),l=X(e,G(c.packed)+N,E),n=X(e,G(c.packed)+O,E);let u=!0,m=0,p=0,y=0,T=8217;function b(){return T=Math.imul(T,1664525)+1013904223>>>0,T/4294967296}const x=[-5,-5,-5,-5];return{metric:t+"×"+s,render(f,k,w){const{speed:A=.52,loss:L=.007,amplitude:S=.94,depth:D=.33,ior:P=1.333,rainfall:M=3.5,showGrid:r=!0}=f;p+=k*150;let d=u?1:Math.floor(p);u||(p-=d),w.pending&&(x[0]===-5&&(x[0]=(w.lastX-.5)*i,x[1]=(w.lastY-.5)*a),x[2]=(w.x-.5)*i,x[3]=(w.y-.5)*a),l.bind();const o=l.u;e.uniform2f(o("extent"),i,a),e.uniform1f(o("speed"),Math.max(.1,Math.min(.68,A))),e.uniform1f(o("loss"),L),e.uniform1f(o("amplitude"),S);for(let v=0;v<d;v++)e.uniform1i(o("init"),u?1:0),u||(m+=1/150,y-=M/150),!u&&M>0&&y<=0?(e.uniform3f(o("rain"),(b()-.5)*i*.81,(b()-.5)*a*.81,.76+.47*b()),y+=.72+.59*b()):e.uniform3f(o("rain"),-5,-5,0),e.uniform4fv(o("path"),x),c.step(),u=!1,x.fill(-5);n.bind(),e.uniform2f(n.u("extent"),i,a),e.uniform1f(n.u("time"),m),e.uniform1f(n.u("depth"),D),e.uniform1f(n.u("eta"),Math.max(1.001,P)),e.uniform1i(n.u("showGrid"),r?1:0),e.uniform1i(n.u("dark"),f.theme==="dark"?1:0),c.display()}}}function H(e={}){const E=R.useRef(null),h=R.useRef(e),i=R.useRef(()=>{});return R.useLayoutEffect(()=>{h.current=e}),R.useLayoutEffect(()=>{const a=E.current,t=document.createElement("canvas");t.style.cssText="width:100%;height:100%;display:block;touch-action:pan-y;cursor:crosshair",a.append(t);const s=t.getContext("webgl2",{alpha:!1,depth:!1,antialias:!1,preserveDrawingBuffer:!0}),c=[];let l,n,u=0,m=0,p=0,y=0,T=0,b=0,x=0;const f={x:.5,y:.5,lastX:.5,lastY:.5,inside:!1,pending:!1};function k(r){if(h.current.runState==="paused")return;const d=a.getBoundingClientRect(),o=(r.clientX-d.left)/d.width,v=1-(r.clientY-d.top)/d.height;(!f.pending||!f.inside)&&(f.lastX=f.inside?f.x:o,f.lastY=f.inside?f.y:v),f.x=o,f.y=v,f.inside=f.pending=!0}function w(){f.inside=!1}function A(){if(s&&!s.isContextLost()){s.useProgram(null);for(const r of c)r()}c.length=0,l=void 0}function L(r){const d=!n;n||(n=document.createElement("canvas"),n.style.cssText=t.style.cssText,t.replaceWith(n)),n.width=t.width,n.height=t.height;const o=n.getContext("2d"),v=r.theme==="dark",F=n.width,_=n.height;o.fillStyle=v?"#0c1424":"#f6faff",o.fillRect(0,0,F,_),o.textAlign="center",o.fillStyle=v?"#96ddff":"#204096",o.font="600 "+Math.min(F/24,_/10)+"px system-ui",o.fillText(r.lang==="en"?"WebGL2 unavailable":"WebGL2 渲染暂不可用",F*.5,_*.52),d&&r.onReady?.()}function S(r){if(y=0,!b||!x)return;const d=h.current,o=d.runState==="ambient",v=d.runState==="paused",F=Math.min(devicePixelRatio||1,d.maxDpr??2,o?1.25:2),_=Math.max(1,Math.round(b*F)),C=Math.max(1,Math.round(x*F));if((t.width!==_||t.height!==C)&&(t.width=_,t.height=C),!s||s.isContextLost()){L(d);return}if(v||(y=requestAnimationFrame(S)),o&&r+.5<T)return;T=o?Math.max(r+1,T+1e3/30):0;const U=!l;if(!l)try{l=W(s,c),n?.replaceWith(t),n=void 0}catch{A(),cancelAnimationFrame(y),s.isContextLost()||L(d);return}const B=u&&!v?Math.min(.065,(r-u)/1e3)*Math.max(0,Math.min(3,d.timeScale??1)):0;(o||v)&&(f.pending=!1),l.render(d,B,f),f.pending=!1,u=v?0:r,U&&d.onReady?.(),v?m=p=0:U||!m?(m=performance.now(),p=0):(p++,r-m>=500&&(d.onTelemetry?.({fps:Math.round(p*1e3/(r-m)),metric:l.metric}),m=r,p=0))}i.current=()=>{cancelAnimationFrame(y),u=T=0,y=requestAnimationFrame(S)};const D=new ResizeObserver(([{contentRect:r}])=>{b&&x&&r.height&&Math.abs(b/x-r.width/r.height)>.03&&A(),b=r.width,x=r.height,i.current()});D.observe(a);function P(r){r.preventDefault(),cancelAnimationFrame(y),u=T=0,c.length=0,l=void 0,L(h.current)}function M(){i.current()}return t.addEventListener("webglcontextlost",P),t.addEventListener("webglcontextrestored",M),a.addEventListener("pointermove",k),a.addEventListener("pointerdown",k),a.addEventListener("pointerleave",w),a.addEventListener("pointercancel",w),()=>{i.current=()=>{},D.disconnect(),cancelAnimationFrame(y),t.removeEventListener("webglcontextlost",P),t.removeEventListener("webglcontextrestored",M),a.removeEventListener("pointermove",k),a.removeEventListener("pointerdown",k),a.removeEventListener("pointerleave",w),a.removeEventListener("pointercancel",w),A(),s&&!s.isContextLost()&&s.getExtension("WEBGL_lose_context")?.loseContext(),n?.remove(),t.remove()}},[]),R.useLayoutEffect(()=>i.current(),[e.runState,e.theme,e.lang,e.maxDpr]),R.useLayoutEffect(()=>{e.runState==="paused"&&i.current()},[e.speed,e.loss,e.amplitude,e.depth,e.ior,e.rainfall,e.showGrid]),I.jsx("div",{ref:E,style:{width:"100%",height:"100%"}})}export{H as default};
