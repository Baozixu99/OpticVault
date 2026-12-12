import{r as A,j as G}from"./index-CGBGj5bB.js";import"./react-sGzX4_FS.js";const z=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;function X(e,x,h){const a=e.createProgram();h.push(()=>e.deleteProgram(a));for(const[t,s]of[[e.VERTEX_SHADER,z],[e.FRAGMENT_SHADER,x]]){const n=e.createShader(t);if(h.push(()=>e.deleteShader(n)),e.shaderSource(n,s),e.compileShader(n),!e.getShaderParameter(n,e.COMPILE_STATUS))throw Error(e.getShaderInfoLog(n)||"Compilation failed");e.attachShader(a,n)}if(e.linkProgram(a),!e.getProgramParameter(a,e.LINK_STATUS))throw Error(e.getProgramInfoLog(a)||"Link failed");const r=new Map;return{bind(){e.useProgram(a)},u(t){return r.has(t)||r.set(t,e.getUniformLocation(a,t)),r.get(t)}}}function O(e,x,h,a){const r=[];e.getExtension("EXT_color_buffer_float")?(e.getExtension("OES_texture_float_linear")&&r.push(e.RG32F),r.push(e.RG16F,e.RGBA16F)):e.getExtension("EXT_color_buffer_half_float")&&r.push(e.RGBA16F),r.push(e.RGBA8),e.disable(e.DITHER);for(const t of r){const s=[];try{const n=()=>{const d=e.createTexture(),p=e.createFramebuffer();if(s.push(()=>{e.deleteFramebuffer(p),e.deleteTexture(d)}),e.bindTexture(e.TEXTURE_2D,d),e.texStorage2D(e.TEXTURE_2D,1,t,x,h),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.bindFramebuffer(e.FRAMEBUFFER,p),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,d,0),e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE)throw Error("FBO format unavailable");return{texture:d,fbo:p}};let u=n(),o=n();const E=t===e.RGBA8;return e.canvas.dataset.storage=E?"rgba8":t===e.RG32F?"rg32f":t===e.RGBA16F?"rgba16f":"rg16f",a.push(...s),{packed:E,step(){e.viewport(0,0,x,h),e.bindFramebuffer(e.FRAMEBUFFER,o.fbo),e.bindTexture(e.TEXTURE_2D,u.texture),e.drawArrays(e.TRIANGLES,0,3),[u,o]=[o,u]},display(){e.viewport(0,0,e.drawingBufferWidth,e.drawingBufferHeight),e.bindFramebuffer(e.FRAMEBUFFER,null),e.bindTexture(e.TEXTURE_2D,u.texture),e.drawArrays(e.TRIANGLES,0,3)}}}catch{for(const n of s)n();if(e.isContextLost())break}}throw Error("No renderable surface")}const B=e=>`#version 300 es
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
  vec2 q=clamp(floor(value*65535.+0.+.5),0.,65535.);
  vec2 high=floor(q/256.);
  return vec4(high,q-high*256.)/255.;
}
vec2 decode(vec4 v){return ((v.xy*256.+v.zw)*255.-0.)/65535.;}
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
uniform bool init;
uniform int seed;
uniform vec2 diffusion,rates;
uniform float dt,brush;
uniform vec4 path;
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
    mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
}
// Different inoculation patterns. Only this first pass is procedural.
vec2 initial(vec2 p){
  vec2 w=p*9.5;
  vec2 q=w+1.4*vec2(noise(w*.9+2.),noise(w*.92+17.));
  float mask;
  if(seed==1){
    vec2 cell=floor(w);
    vec2 center=.28+.44*vec2(hash(cell),hash(cell+61.));
    float r=length(fract(w)-center);
    mask=(1.-smoothstep(.23,.32,r))*step(.16,hash(cell-26.));
  }else{
    float n=noise(q*1.28+9.);
    float thickness=seed==0?.13:.16;
    mask=1.-smoothstep(thickness-.04,thickness,abs(n-.5));
    if(seed==0)mask*=smoothstep(.14,.52,noise(.61*w+10.));
  }
  float v=mask*(.32+.18*hash(gl_FragCoord.xy));
  return vec2(1.-1.55*v,v);
}
void main(){
  vec2 p=(uv-.5)*extent;
  if(init){result=encode(initial(p));return;}
  vec2 c=sampleCell(ivec2(0));
  vec2 axis=sampleCell(ivec2(1,0))+sampleCell(ivec2(-1,0))+
    sampleCell(ivec2(0,1))+sampleCell(ivec2(0,-1));
  vec2 corners=sampleCell(ivec2(1,1))+sampleCell(ivec2(-1,1))+
    sampleCell(ivec2(1,-1))+sampleCell(ivec2(-1,-1));
  vec2 lap=.2*axis+.05*corners-c;
  float u=c.x,v=c.y,uvv=u*v*v;
  vec2 reaction=vec2(rates.x*(1.-u)-uvv,uvv-(rates.x+rates.y)*v);
  c+=dt*(diffusion*lap+reaction);
  float d=segmentDistance(p,path.xy,path.zw);
  float ink=1.-smoothstep(.55*brush,brush,d);
  c=mix(c,vec2(.25,.5),ink);
  result=encode(clamp(c,0.,1.));
}
`,W=`
uniform float relief;
float heightAt(vec2 st){return decode(texture(state,st)).g;}
void main(){
  vec2 pixel=1./vec2(textureSize(state,0));
  vec2 e=vec2(pixel.x,0.),n=vec2(0.,pixel.y);
  vec2 c=decode(texture(state,uv));
  float l=heightAt(uv-e),r=heightAt(uv+e);
  float b=heightAt(uv-n),t=heightAt(uv+n);
  float v=c.g;
  vec3 normal=normalize(vec3(relief*vec2(l-r,b-t),1.));
  vec3 light=normalize(vec3(-.6,.73,.72));
  float diffuse=dot(normal,light);
  vec3 reflected=reflect(vec3(0.,0.,-1.),normal);
  float spec=pow(max(dot(light,reflected),0.),16.);
  float rim=pow(max(dot(normal,normalize(vec3(.7,-.58,.4))),0.),6.);
  float ink=smoothstep(.004,.29,v);
  float peak=smoothstep(.26,.42,v);
  float gradient=1.-normal.z;
  vec3 color;
  if(dark){
    vec3 water=vec3(.018,.027,.105);
    vec3 mantle=mix(vec3(.30,.045,.88),vec3(.04,.89,1.),smoothstep(.20,.37,v));
    color=mix(water,mantle,ink)*(.77+.23*diffuse);
    color+=vec3(.15,.28,.37)*peak+vec3(.57,.13,.62)*rim;
    color+=vec3(.63,1.,1.)*(.22*gradient*ink+.96*spec);
  }else{
    vec3 porcelain=vec3(.98,.987,.963);
    vec3 cobalt=mix(vec3(.04,.17,.66),vec3(.015,.69,.78),peak);
    float glaze=smoothstep(.07,.25,v);
    color=mix(porcelain,cobalt,glaze);
    color*=.83+.26*diffuse-.12*gradient;
    color+=vec3(.085,.21,.26)*rim+vec3(.95,.995,1.)*.76*spec;
  }
  result=vec4(color,1.);
}
`;function q(e,x){const h=Math.min(3,Math.max(.33,e.drawingBufferWidth/e.drawingBufferHeight)),a=Math.max(1,h),r=Math.max(1,1/h),t=Math.round(176*a),s=Math.round(176*r),n=O(e,t,s,x),u=X(e,B(n.packed)+N,x),o=X(e,B(n.packed)+W,x);let E="";return{metric:t+"×"+s,render(d,p,v){const{feed:R=.0545,kill:w=.062,diffusionU:_=.98,diffusionV:c=.49,steps:L=10,brush:y=.045,relief:S=4.1,seed:T="coral"}=d,F=E!==T;if(E=T,F||p>0){u.bind();const l=u.u;e.uniform2f(l("extent"),a,r),e.uniform2f(l("diffusion"),_,c),e.uniform2f(l("rates"),R,w),e.uniform1f(l("brush"),y),e.uniform1i(l("seed"),T==="mitosis"?1:T==="maze"?2:0),F&&(e.uniform1i(l("init"),1),n.step(),e.uniform1i(l("init"),0));const C=F?48:Math.max(8,Math.min(12,Math.round(L)));e.uniform1f(l("dt"),F?1:Math.min(1,p*30)),v.pending?e.uniform4f(l("path"),(v.lastX-.5)*a,(v.lastY-.5)*r,(v.x-.5)*a,(v.y-.5)*r):e.uniform4f(l("path"),-5,-5,-5,-5);for(let M=0;M<C;M++)n.step(),M===0&&v.pending&&e.uniform4f(l("path"),-5,-5,-5,-5)}o.bind(),e.uniform1f(o.u("relief"),S),e.uniform1i(o.u("dark"),d.theme==="dark"?1:0),n.display()}}}function j(e={}){const x=A.useRef(null),h=A.useRef(e),a=A.useRef(()=>{});return A.useLayoutEffect(()=>{h.current=e}),A.useLayoutEffect(()=>{const r=x.current,t=document.createElement("canvas");t.style.cssText="width:100%;height:100%;display:block;touch-action:pan-y;cursor:crosshair",r.append(t);const s=t.getContext("webgl2",{alpha:!1,depth:!1,antialias:!1,preserveDrawingBuffer:!0}),n=[];let u,o,E=0,d=0,p=0,v=0,R=0,w=0,_=0;const c={x:.5,y:.5,lastX:.5,lastY:.5,inside:!1,pending:!1};function L(i){if(h.current.runState==="paused")return;const f=r.getBoundingClientRect(),m=(i.clientX-f.left)/f.width,b=1-(i.clientY-f.top)/f.height;(!c.pending||!c.inside)&&(c.lastX=c.inside?c.x:m,c.lastY=c.inside?c.y:b),c.x=m,c.y=b,c.inside=c.pending=!0}function y(){c.inside=!1}function S(){if(s&&!s.isContextLost()){s.useProgram(null);for(const i of n)i()}n.length=0,u=void 0}function T(i){const f=!o;o||(o=document.createElement("canvas"),o.style.cssText=t.style.cssText,t.replaceWith(o)),o.width=t.width,o.height=t.height;const m=o.getContext("2d"),b=i.theme==="dark",k=o.width,D=o.height;m.fillStyle=b?"#0c1424":"#f6faff",m.fillRect(0,0,k,D),m.textAlign="center",m.fillStyle=b?"#96ddff":"#204096",m.font="600 "+Math.min(k/24,D/10)+"px system-ui",m.fillText(i.lang==="en"?"WebGL2 unavailable":"WebGL2 渲染暂不可用",k*.5,D*.52),f&&i.onReady?.()}function F(i){if(v=0,!w||!_)return;const f=h.current,m=f.runState==="ambient",b=f.runState==="paused",k=Math.min(devicePixelRatio||1,f.maxDpr??2,m?1.25:2),D=Math.max(1,Math.round(w*k)),P=Math.max(1,Math.round(_*k));if((t.width!==D||t.height!==P)&&(t.width=D,t.height=P),!s||s.isContextLost()){T(f);return}if(b||(v=requestAnimationFrame(F)),m&&i+.5<R)return;R=m?Math.max(i+1,R+1e3/30):0;const U=!u;if(!u)try{u=q(s,n),o?.replaceWith(t),o=void 0}catch{S(),cancelAnimationFrame(v),s.isContextLost()||T(f);return}const I=E&&!b?Math.min(.065,(i-E)/1e3)*Math.max(0,Math.min(3,f.timeScale??1)):0;(m||b)&&(c.pending=!1),u.render(f,I,c),c.pending=!1,E=b?0:i,U&&f.onReady?.(),b?d=p=0:U||!d?(d=performance.now(),p=0):(p++,i-d>=500&&(f.onTelemetry?.({fps:Math.round(p*1e3/(i-d)),metric:u.metric}),d=i,p=0))}a.current=()=>{cancelAnimationFrame(v),E=R=0,v=requestAnimationFrame(F)};const l=new ResizeObserver(([{contentRect:i}])=>{w&&_&&i.height&&Math.abs(w/_-i.width/i.height)>.03&&S(),w=i.width,_=i.height,a.current()});l.observe(r);function C(i){i.preventDefault(),cancelAnimationFrame(v),E=R=0,n.length=0,u=void 0,T(h.current)}function M(){a.current()}return t.addEventListener("webglcontextlost",C),t.addEventListener("webglcontextrestored",M),r.addEventListener("pointermove",L),r.addEventListener("pointerdown",L),r.addEventListener("pointerleave",y),r.addEventListener("pointercancel",y),()=>{a.current=()=>{},l.disconnect(),cancelAnimationFrame(v),t.removeEventListener("webglcontextlost",C),t.removeEventListener("webglcontextrestored",M),r.removeEventListener("pointermove",L),r.removeEventListener("pointerdown",L),r.removeEventListener("pointerleave",y),r.removeEventListener("pointercancel",y),S(),s&&!s.isContextLost()&&s.getExtension("WEBGL_lose_context")?.loseContext(),o?.remove(),t.remove()}},[]),A.useLayoutEffect(()=>a.current(),[e.runState,e.theme,e.lang,e.maxDpr]),A.useLayoutEffect(()=>{e.runState==="paused"&&a.current()},[e.feed,e.kill,e.diffusionU,e.diffusionV,e.steps,e.brush,e.relief,e.seed]),G.jsx("div",{ref:x,style:{width:"100%",height:"100%"}})}export{j as default};
