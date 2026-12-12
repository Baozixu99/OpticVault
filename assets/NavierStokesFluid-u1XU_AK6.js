import{r as J,j as fe}from"./index-CGBGj5bB.js";import"./react-sGzX4_FS.js";const ue=`#version 300 es
out vec2 uv;
void main(){
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv*2.-1.,0.,1.);
}`,ce=`#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 outColor;
uniform sampler2D field, aux;
uniform vec2 cell, extent;
uniform vec4 brush, jetA, jetB;
uniform vec3 pigment;
uniform float dt, strength, radius, decay, enabled, phase;
uniform bool dark;
#define dx vec2(cell.x,0.)
#define dy vec2(0.,cell.y)
#define p ((uv-.5)*extent)
vec2 rot(vec2 v){ return vec2(-v.y,v.x); }
float sq(vec2 v){ return dot(v,v); }
// RGBA8 stores two signed fixed-point quantities. The decoder is affine, so
// bilinear sampling interpolates the values even across byte boundaries.
#ifdef PACKED_FIELDS
vec4 encodeFlow(vec2 v){
  vec2 code=clamp(floor(v*4096.+32768.5),0.,65535.);
  vec2 hi=floor(code/256.);
  return vec4(hi,code-hi*256.)/255.;
}
vec2 flow(sampler2D data,vec2 st){
  vec4 c=texture(data,st);
  return ((c.xy*256.+c.zw)*255.-32768.)/4096.;
}
vec4 encodeInk(vec3 color){
  // Stochastic rounding keeps low-density dye from locking at one code value.
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy+phase,vec2(.06711,.005837))))-.5;
  return vec4(sqrt(clamp(color,0.,4.)*.25)+noise/255.,1.);
}
vec3 sampleInk(vec2 st){vec3 c=texture(field,st).rgb;return 4.*c*c;}
#else
vec4 encodeFlow(vec2 v){return vec4(v,0.,1.);}
vec2 flow(sampler2D data,vec2 st){return texture(data,st).xy;}
vec4 encodeInk(vec3 color){return vec4(min(color,vec3(4.)),1.);}
vec3 sampleInk(vec2 st){return texture(field,st).rgb;}
#endif
float tip(){
  vec2 d = brush.zw - brush.xy;
  float k = clamp(dot(p-brush.xy,d)/max(1e-8, sq(d)),0.,1.);
  return exp(-sq(p-brush.xy-k*d)/(radius*radius));
}
`,se={startVelocity:`void main(){
    vec2 a = p + vec2(.18,.035), b = p-vec2(.18,.035);
    outColor = encodeFlow(4.5*(rot(a)*exp(-sq(a)*13.)+rot(b)*exp(-sq(b)*13.)));
  }`,startDye:`void main(){
    vec2 q = p + .025*vec2(sin(8.*p.y),cos(8.*p.x));
    float side = q.x>0.?1.:-1.;
    vec2 d = q*side-vec2(.195,.02);
    float r = length(d);
    float a = atan(d.y,d.x)+14.*sqrt(r+.015)+.22*sin(24.*d.y);
    float f = sin(a) + .22*sin(2.*a+1.) + .13*sin(5.*a-.2);
    float ink = smoothstep(0.,.1,abs(q.x))*exp(-r*r*12.)*(.12 + 1.6*exp(-3.*f*f)+.28*pow(.5+.5*cos(8.*a),4.));
    vec3 c = mix(vec3(.03,.85,0.),vec3(.05,0.,1.),smoothstep(-.09,.09,p.x));
    outColor = encodeInk(ink*mix(c,vec3(1.,.03,.02),smoothstep(-.35,.45,side*cos(a)+.3*sin(3.*a))));
  }`,transport:`void main(){
    vec2 v = flow(field,uv);
    vec2 mid = uv - v*.5*dt/extent;
    v = flow(field,uv - flow(field,mid)*dt/extent) * exp(-.35*dt);
    v += enabled*dt*32.*(jetA.zw*exp(-sq(p-jetA.xy)*165.)+jetB.zw*exp(-sq(p-jetB.xy)*165.));
    vec2 gesture = brush.zw-brush.xy;
    v += 11.*gesture*tip()/max(1.,length(gesture)*8.);
    outColor = encodeFlow(v);
  }`,curl:`void main(){
    float omega = flow(field,uv+dx).y - flow(field,uv-dx).y
                - flow(field,uv+dy).x + flow(field,uv-dy).x;
    outColor = encodeFlow(vec2(.5*omega,0.));
  }`,confine:`void main(){
    vec2 grad = vec2(abs(flow(aux,uv+dx).x)-abs(flow(aux,uv-dx).x),
                     abs(flow(aux,uv+dy).x)-abs(flow(aux,uv-dy).x));
    vec2 f = -rot(grad)/(length(grad)+1e-5)*flow(aux,uv).x;
    vec2 v = flow(field,uv) + f*dt*strength;
    v *= smoothstep(vec2(0.),vec2(.035),min(uv,1.-uv));
    outColor = encodeFlow(v/max(1.,length(v)*.65));
  }`,divergence:`void main(){
    vec2 v = flow(field,uv);
    float div = v.x - flow(field,uv-dx).x + v.y - flow(field,uv-dy).y;
    outColor = encodeFlow(vec2(div,0.));
  }`,jacobi:`void main(){
    float sum = flow(field,uv-dx).x + flow(field,uv+dx).x
              + flow(field,uv-dy).x + flow(field,uv+dy).x;
    outColor = encodeFlow(vec2(.25*(sum-flow(aux,uv).x),0.));
  }`,project:`void main(){
    vec2 grad = vec2(flow(aux,uv+dx).x,flow(aux,uv+dy).x)-flow(aux,uv).x;
    outColor = encodeFlow(flow(field,uv)-grad);
  }`,dye:`void main(){
    vec2 mid = uv - .5*dt*flow(aux,uv)/extent;
    vec2 src = uv - dt*flow(aux,mid)/extent;
    vec3 ink = sampleInk(src)*decay;
    vec3 a = mix(vec3(.02,1.,0.),vec3(1.,.02,0.),pigment.x);
    vec3 b = mix(vec3(.1,0.,1.),vec3(1.,0.,.15),pigment.y);
    ink += enabled*dt*15.*(a*exp(-sq(p-jetA.xy)*420.)+b*exp(-sq(p-jetB.xy)*420.));
    ink += pigment*1.25*tip();
    outColor = encodeInk(ink);
  }`,display:`void main(){
    vec3 dye = sampleInk(uv);
    float rho = dot(dye,vec3(1.));
    vec3 c = dye/max(.001,rho);
    vec2 stepUV=1./vec2(textureSize(field,0));
    vec2 a=vec2(stepUV.x,0.), b=vec2(0.,stepUV.y);
    float gx=dot(sampleInk(uv+a)-sampleInk(uv-a),vec3(1.));
    float gy=dot(sampleInk(uv+b)-sampleInk(uv-b),vec3(1.));
    float ridge=clamp(.46*length(vec2(gx,gy)),0.,.75);
    float density = pow(rho,.78) + ridge;
    vec3 color;
    if (dark){
      vec3 plasma = c.r*vec3(.22,.21,1.) + c.g*vec3(0.,1.,1.2) + c.b*vec3(1.,.035,.63);
      color = vec3(.047,.078,.141)+1.-exp(-density*plasma*1.45);
      color += ridge*vec3(.45,.65,.9);
    } else {
      // Beer-Lambert transmission over cool white paper. Spectra overlap in
      // blue so mixed pigments retain a luminous violet transmission band.
      vec3 sigma = c.r*vec3(2.86,1.57,.026) + c.g*vec3(3.62,.187,.062) + c.b*vec3(.053,2.65,.31);
      color = vec3(.965,.98,1.)*exp(-density*sigma);
      color += ridge*.075*(1.-color);
    }
    outColor = vec4(color,1.);
  }`};function de(e,q,x){const a=e.getExtension("EXT_color_buffer_float"),d=e.getExtension("EXT_color_buffer_half_float"),f=e.getExtension("OES_texture_float_linear"),I=a?["mixed","rgba16f","rgba8"]:d?["rgba16f","rgba8"]:["rgba8"];e.disable(e.DITHER);for(const E of I){let w=function(){e.useProgram(null);for(const M of p.splice(0))M()};if(e.isContextLost())return;const p=[];try{const M=ve(e,q,x,E,!!f,p,w);return e.canvas.dataset.storage=E,M}catch{w()}}}function ve(e,q,x,a,d,f,I){const E=a==="rgba8",w=E?ce.replace("#version 300 es",`#version 300 es
#define PACKED_FIELDS`):ce;function p(o,t){const n=e.createShader(o);if(f.push(()=>e.deleteShader(n)),e.shaderSource(n,t),e.compileShader(n),!e.getShaderParameter(n,e.COMPILE_STATUS))throw Error(e.getShaderInfoLog(n)||"Fluid shader compilation failed");return n}const M=p(e.VERTEX_SHADER,ue),F=new Map,S=new Map;let g="";function v(o){g=o;let t=F.get(o);if(t)e.useProgram(t);else{const n=p(e.FRAGMENT_SHADER,w+se[o]);t=e.createProgram(),e.attachShader(t,M),e.attachShader(t,n),e.linkProgram(t);const i=t;if(f.push(()=>e.deleteProgram(i)),!e.getProgramParameter(t,e.LINK_STATUS))throw Error(e.getProgramInfoLog(t)||"Fluid program link failed");F.set(o,t),e.useProgram(t),e.uniform1i(l("field"),0),e.uniform1i(l("aux"),1),e.uniform2f(l("cell"),1/U,1/D),e.uniform2f(l("extent"),h,A)}}function l(o){const t=g+o;return S.has(t)||S.set(t,e.getUniformLocation(F.get(g),o)),S.get(t)}const h=Math.max(1,q),A=Math.max(1,1/q),T=x>500?148:96,U=Math.round(T*h),D=Math.round(T*A),V=Math.min(4,Math.max(3,Math.ceil(x/Math.max(U,D))));function X(o){const t=e.createTexture(),n=e.createFramebuffer(),i=U*(o===4?V:1),c=D*(o===4?V:1);f.push(()=>{e.deleteFramebuffer(n),e.deleteTexture(t)});const u=E?e.RGBA8:a==="rgba16f"||o===4?e.RGBA16F:o===2?e.RG16F:d?e.R32F:e.R16F;if(e.bindTexture(e.TEXTURE_2D,t),e.texStorage2D(e.TEXTURE_2D,1,u,i,c),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.bindFramebuffer(e.FRAMEBUFFER,n),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,t,0),e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE)throw Error("Floating-point render target unavailable");return E&&o===1&&(e.clearColor(128/255,128/255,0,0),e.clear(e.COLOR_BUFFER_BIT)),{tex:t,fbo:n,w:i,h:c}}function b(o,t){e.activeTexture(e.TEXTURE0+o),e.bindTexture(e.TEXTURE_2D,t?.tex??null)}function C(o,t,n){e.bindFramebuffer(e.FRAMEBUFFER,o?.fbo??null),e.viewport(0,0,o?.w??e.drawingBufferWidth,o?.h??e.drawingBufferHeight),b(0,t),b(1,n),e.drawArrays(e.TRIANGLES,0,3)}function _(o){let t=X(o),n=X(o);return{get front(){return t},update(i){C(n,t,i),[t,n]=[n,t]}}}const k=_(2),G=_(1),m=_(4),y=X(1);for(const o of Object.keys(se))v(o);v("startVelocity"),C(k.front),v("startDye"),C(m.front);let s=0;return{metric:`${U}×${D}`,tick(o,t,n){const{vorticity:i=11,jetSpeed:c=1,persistence:u=1.3,radius:R=.075,jets:B=!0}=o;s+=t;const P=s*1.63,j=Math.cos(P),z=Math.sin(P),Q=.245+.073*Math.sin(1.6*s),Z=.24+.07*Math.cos(2.2*s);function W(){e.uniform1f(l("dt"),t),e.uniform1f(l("enabled"),B?1:0),e.uniform1f(l("radius"),Math.max(.001,R)),e.uniform4f(l("brush"),(n[0]-.5)*h,(.5-n[1])*A,(n[2]-.5)*h,(.5-n[3])*A),e.uniform4f(l("jetA"),-j*Q*h,-z*Q,c*(.38*j-.23*z),c*(.38*z+.23*j)),e.uniform4f(l("jetB"),j*Z*h,z*Z,c*(-.37*j+.3*z),c*(-.37*z-.3*j))}v("transport"),W(),k.update(),v("curl"),C(y,k.front),v("confine"),e.uniform1f(l("dt"),t),e.uniform1f(l("strength"),i),k.update(y),v("divergence"),C(y,k.front),v("jacobi");for(let H=0;H<18;H++)G.update(y);v("project"),k.update(G.front),v("dye"),W(),E&&e.uniform1f(l("phase"),s*61),e.uniform1f(l("decay"),Math.pow(.5,t/Math.max(.05,u))),e.uniform3f(l("pigment"),.44+.37*Math.cos(2.1*s),.42+.4*Math.cos(2.1*s+2.09),.44+.43*Math.cos(2.1*s+4.19)),m.update(k.front)},display(o){v("display"),e.uniform1i(l("dark"),o?1:0),C(null,m.front)},dispose:I}}function le(e,q){e.dataset.storage="cpu";const x=80,a=Math.round(x*Math.max(1,q)),d=Math.round(x*Math.max(1,1/q)),f=document.createElement("canvas");f.width=a,f.height=d;const I=f.getContext("2d"),E=e.getContext("2d"),w=I.createImageData(a,d),p=()=>new Float32Array(a*d),M=p(),F=p(),S=p(),g=p(),v=p(),l=p();let h=p(),A=p(),T=[p(),p(),p()],U=[p(),p(),p()];function D(s){for(let o=1;o<d-1;o++)for(let t=1;t<a-1;t++)s(o*a+t,(t-a*.5)/x,(o-d*.5)/x)}const{sin:V,cos:X,exp:b,min:C,max:_,floor:k,hypot:G}=Math;function m(s,o,t){o=C(a-1.01,_(0,o)),t=C(d-1.01,_(0,t));const n=k(t),i=k(o),c=n*a+i,u=o-i,R=t-n;return(s[c]*(1-u)+s[c+1]*u)*(1-R)+(s[c+a]*(1-u)+s[c+a+1]*u)*R}D((s,o,t)=>{for(const n of[-1,1]){const i=o-.215*n,c=t-.035*n,u=G(i,c),R=4.5*b(-13*u*u);M[s]-=c*R,F[s]+=i*R;const B=.5+.5*V(2*Math.atan2(c,i)+u*34),P=b(-11*u*u);T[0][s]+=B*P,T[n===1?2:1][s]+=(1-B)*P}});let y=0;return{metric:"CPU "+a+"×"+d,tick({vorticity:s=11,jetSpeed:o=1,persistence:t=1.3,radius:n=.075,jets:i=!0},c,u){y+=c;const R=y*1.63,B=X(R),P=V(R),j=.24*B*a/x,z=.24*P*d/x,Q=(u[0]-.5)*a/x,Z=(.5-u[1])*d/x,W=(u[2]-u[0])*a/x,H=(u[1]-u[3])*d/x,ee=W*W+H*H,te=11/_(1,Math.sqrt(ee)*8),ie=2**(-c/_(.05,t)),oe=b(-c*.35);D((r,L,N)=>{const O=C(1,_(0,((L-Q)*W+(N-Z)*H)/_(1e-8,ee))),K=b(-((L-Q-W*O)**2+(N-Z-H*O)**2)/_(1e-7,n*n)),Y=i?b(-165*((L+j)**2+(N+z)**2)):0,$=i?b(-165*((L-j)**2+(N-z)**2)):0,re=r%a-c*x*M[r],ne=k(r/a)-c*x*F[r],ae=32*c*o*(Y-$);S[r]=m(M,re,ne)*oe+ae*(.38*B-.23*P)+W*K*te,g[r]=m(F,re,ne)*oe+ae*(.38*P+.23*B)+H*K*te,T[0][r]+=(Y+$)*c*4+.55*K,T[1][r]+=Y*Y*c*7+.3*K,T[2][r]+=$*$*c*8+.7*K}),D(r=>{v[r]=.5*(g[r+1]-g[r-1]-S[r+a]+S[r-a])}),D(r=>{const L=Math.abs(v[r+1])-Math.abs(v[r-1]),N=Math.abs(v[r+a])-Math.abs(v[r-a]),O=v[r]*s*c/(G(L,N)+1e-5),K=S[r]+N*O,Y=g[r]-L*O,$=1/_(1,G(K,Y)*.65);M[r]=K*$,F[r]=Y*$}),D(r=>{l[r]=M[r]-M[r-1]+F[r]-F[r-a]});for(let r=0;r<18;r++)D(L=>{A[L]=.25*(h[L-1]+h[L+1]+h[L-a]+h[L+a]-l[L])}),[h,A]=[A,h];D(r=>{M[r]-=h[r+1]-h[r],F[r]-=h[r+a]-h[r];const L=r%a-c*x*M[r],N=k(r/a)-c*x*F[r];for(let O=0;O<3;O++)U[O][r]=C(4,m(T[O],L,N)*ie)}),[T,U]=[U,T]},display(s){for(let o=0;o<a*d;o++){const t=T[0][o],n=T[1][o],i=T[2][o],c=_(.001,t+n+i)**-.22,u=((d-1-k(o/a))*a+o%a)*4,R=w.data;R[u]=s?12+255*(1-b(-c*(.22*t+i))):246*b(-c*(2.86*t+3.62*n+.053*i)),R[u+1]=s?20+255*(1-b(-c*(.21*t+n+.035*i))):250*b(-c*(1.57*t+.187*n+2.65*i)),R[u+2]=s?36+255*(1-b(-c*(t+1.2*n+.63*i))):255*b(-c*(.026*t+.062*n+.31*i)),R[u+3]=255}I.putImageData(w,0,0),E.drawImage(f,0,0,e.width,e.height)},dispose(){f.width=f.height=0}}}function pe(e={}){const q=J.useRef(null),x=J.useRef(e),a=J.useRef(()=>{});return J.useLayoutEffect(()=>{x.current=e}),J.useLayoutEffect(()=>{const d=q.current,f=document.createElement("canvas");f.style.cssText="display:block;width:100%;height:100%;touch-action:pan-y;cursor:crosshair",d.append(f);const I=f.getContext("webgl2",{alpha:!1,antialias:!1,depth:!1,preserveDrawingBuffer:!0});let E,w=f;function p(){E?.dispose(),E=void 0,w!==f&&(w.replaceWith(f),w=f)}let M=0,F=0,S=0,g=0,v=0,l=0,h=0;const A=[-5,-5,-5,-5];let T=!1,U=!1,D=0,V=0;function X(m){if(x.current.runState==="paused")return;const y=d.getBoundingClientRect(),s=(m.clientX-y.left)/y.width,o=(m.clientY-y.top)/y.height;U||(A[0]=T?D:s,A[1]=T?V:o),A[2]=D=s,A[3]=V=o,T=U=!0}const b=()=>{T=!1};function C(m){if(h=0,!M||!F)return;const y=x.current,s=y.runState==="ambient",o=y.runState==="paused";o||(h=requestAnimationFrame(C));const t=s||w!==f;if(t&&m+.5<g)return;g=t?Math.max(m+16,g+1e3/30):0;const n=Math.min(window.devicePixelRatio,y.maxDpr??(s?1.25:2)),i=Math.max(1,Math.round(M*n)),c=Math.max(1,Math.round(F*n)),u=Math.min(4,Math.max(.25,i/c)),R=!E;if(!E&&I&&!I.isContextLost()&&(E=de(I,u,Math.max(i,c))),E||(w=document.createElement("canvas"),w.style.cssText=f.style.cssText,f.replaceWith(w),E=le(w,u)),(w.width!==i||w.height!==c)&&(w.width=i,w.height=c),!o&&S){const B=Math.max(0,Math.min(.05,(m-S)*.001)*Math.min(4,y.timeScale??1)),P=Math.ceil(B/.04);for(let j=0;j<P;j++)(!U||s)&&A.fill(-5),E.tick(y,B/P,A),U=!1}if(E.display(y.theme==="dark"),R&&y.onReady?.(),S=o?0:m,o)l=v=0;else if(!v||R)v=performance.now(),l=0;else{if(l++,m-v<500)return;y.onTelemetry?.({fps:Math.round(l*1e3/(m-v)),metric:E.metric}),v=m,l=0}}a.current=()=>{cancelAnimationFrame(h),S=g=0,h=requestAnimationFrame(C)};const _=new ResizeObserver(([{contentRect:m}])=>{Math.abs(M/F-m.width/m.height)>.025&&p(),M=m.width,F=m.height,a.current()});_.observe(d);const k=m=>{m.preventDefault(),w===f&&(E=void 0),a.current()},G=()=>{p(),a.current()};return f.addEventListener("webglcontextlost",k),f.addEventListener("webglcontextrestored",G),d.addEventListener("pointermove",X),d.addEventListener("pointerdown",X),d.addEventListener("pointerleave",b),d.addEventListener("pointercancel",b),()=>{cancelAnimationFrame(h),_.disconnect(),f.removeEventListener("webglcontextlost",k),f.removeEventListener("webglcontextrestored",G),d.removeEventListener("pointermove",X),d.removeEventListener("pointerdown",X),d.removeEventListener("pointerleave",b),d.removeEventListener("pointercancel",b),a.current=()=>{},E?.dispose(),I&&!I.isContextLost()&&I.getExtension("WEBGL_lose_context")?.loseContext(),w.remove(),f.remove()}},[]),J.useLayoutEffect(()=>a.current(),[e.runState,e.maxDpr,e.theme]),fe.jsx("div",{ref:q,style:{width:"100%",height:"100%"}})}export{pe as default};
