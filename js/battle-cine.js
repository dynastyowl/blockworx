// Battle of the Blocks, service branch views: the film-style look.
// pbr(): worn metal, paint and panel lines worked out per pixel, so no texture files are needed.
// env(): lights every model from its own sky (image-based lighting).
// post(): volumetric haze with shadow shafts, bloom, light rays, then a day-for-night relight and color grade.
window.BWCine = T => {
const N3 = 'float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float v3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}';
function pbr(mat, {panel = .62, wear = 1, bump = .035, cloth = false} = {}) {
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP,vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP=position;vON=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP,vON;float pbH;' + N3)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 an=abs(vON);vec2 pu=an.y>an.x&&an.y>an.z?vOP.xz:an.z>an.x?vOP.xy:vOP.zy;float px=length(fwidth(pu)),near=1.-smoothstep(.02,.09,px);
float g0=v3(vOP*2.3),g1=v3(vOP*9.),g2=v3(vOP*vec3(5.,1.1,5.));vec2 pc=abs(fract(pu/vec2(${(panel * 2.4).toFixed(2)},${(panel * 1.5).toFixed(2)})+.37)-.5);float pl=${cloth ? '0.' : 'smoothstep(.482,.495,max(pc.x,pc.y))*(1.-smoothstep(.015,.06,px))'};
${cloth ? 'float ca=smoothstep(.48,.56,v3(vOP*5.5+3.));diffuseColor.rgb*=mix(.72,1.12,ca)*(.85+.3*g1);' : `diffuseColor.rgb*=1.-pl*.20;diffuseColor.rgb*=.80+.34*g0;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.50,.40,.33),smoothstep(.58,.82,g2*.7+g1*.4)*.45*${wear.toFixed(2)}*(1.-an.y*.6));diffuseColor.rgb*=mix(.86,1.,smoothstep(-.4,.9,vOP.y));`}
pbH=(g1-.5)*.5+(g0-.5)*.3;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(g1-.5)*.4+(g0-.5)*.25${cloth ? '' : '-.1*an.y'},.16,1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),a1=cross(sy,normal),a2=cross(normal,sx);float dt=dot(sx,a1)*faceDirection;vec3 gr=sign(dt)*(dFdx(pbH)*a1+dFdy(pbH)*a2)*${bump.toFixed(3)}*near;normal=normalize(abs(dt)*normal-gr);}`);
  };
  mat.customProgramCacheKey = () => 'bwpbr' + panel + wear + bump + cloth; return mat;
}
function env(ren, mat) {                      // render the sky into a light probe every model reflects
  const s = new T.Scene(), m = new T.Mesh(new T.SphereGeometry(50, 32, 20), mat), p = new T.PMREMGenerator(ren); s.add(m); const rt = p.fromScene(s, .03, .1, 100); p.dispose(); m.geometry.dispose(); return rt;
}
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
function post(ren, {lite, sun, fog = .02, haze = '.10,.14,.22', key = '.55,.70,1.', rays = .3, exposure = 1.25, night = .45, warm = .5, bloom = .6}) {
  const tri = new T.Mesh(new T.PlaneGeometry(2, 2)), sc = new T.Scene(), cm = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); tri.frustumCulled = false; sc.add(tri);
  const hf = {type: T.HalfFloatType, depthBuffer: false}, main = new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, samples: lite ? 0 : 4}), b1 = new T.WebGLRenderTarget(4, 4, hf), b2 = new T.WebGLRenderTarget(4, 4, hf), c1 = new T.WebGLRenderTarget(4, 4, hf), c2 = new T.WebGLRenderTarget(4, 4, hf), vol = new T.WebGLRenderTarget(4, 4, hf);
  main.depthTexture = new T.DepthTexture(4, 4); main.depthTexture.type = T.UnsignedIntType;
  const mk = (u, f) => new T.ShaderMaterial({uniforms: u, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false}), tx = () => ({value: null});
  const bright = mk({a: tx(), px: {value: new T.Vector2()}}, 'uniform sampler2D a;uniform vec2 px;varying vec2 u;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.);c+=min(texture2D(a,u+o*px).rgb,vec3(12.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.55,1.5,l),1.);}');
  const blur = mk({a: tx(), d: {value: new T.Vector2()}}, 'uniform sampler2D a;uniform vec2 d;varying vec2 u;void main(){vec3 c=texture2D(a,u).rgb*.227;c+=(texture2D(a,u+d*1.38).rgb+texture2D(a,u-d*1.38).rgb)*.316;c+=(texture2D(a,u+d*3.23).rgb+texture2D(a,u-d*3.23).rgb)*.0703;gl_FragColor=vec4(c,1.);}');
  const copy = mk({a: tx()}, 'uniform sampler2D a;varying vec2 u;void main(){gl_FragColor=texture2D(a,u);}');
  const march = !fog || lite ? null : mk({z: tx(), sm: tx(), iv: {value: new T.Matrix4()}, sM: {value: new T.Matrix4()}, cp: {value: new T.Vector3()}, t: {value: 0}, fx: {value: new T.Vector4()}, lum: {value: 1}, kd: {value: new T.Vector3()}}, `#include <packing>
uniform sampler2D z,sm;uniform mat4 iv,sM;uniform vec3 cp,kd;uniform float t,lum;uniform vec4 fx;varying vec2 u;${N3}
void main(){vec4 w=iv*vec4(u*2.-1.,texture2D(z,u).r*2.-1.,1.);vec3 p=w.xyz/w.w,r=p-cp;float L=length(r);r/=L;L=min(L,260.);float T0=0.,T1=L;if(r.y<0.){T0=max(0.,(15.-cp.y)/r.y);T1=min(T1,(-2.-cp.y)/r.y);}else if(cp.y<15.)T1=min(L,(15.-cp.y)/max(r.y,.001));else{gl_FragColor=vec4(0.,0.,0.,1.);return;}
float n=14.,ds=max(T1-T0,0.)/n,j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453),tr=1.;vec3 c=vec3(0.);float ph=.35+1.1*pow(max(dot(r,kd),0.),5.);
for(float i=0.;i<14.;i++){vec3 q=cp+r*(T0+(i+j)*ds);float d=${fog.toFixed(4)}*exp(-max(q.y,0.)*.17)*(.25+1.5*smoothstep(.3,.75,v3(q*vec3(.075,.16,.075)+vec3(t*.05,0.,t*.03))));float sh=1.;vec4 s=sM*vec4(q,1.);vec3 k=s.xyz/s.w;if(k.x>0.&&k.x<1.&&k.y>0.&&k.y<1.&&k.z<1.)sh=step(k.z-.002,unpackRGBAToDepth(texture2D(sm,k.xy)));
vec2 fd=q.xz-fx.xy;vec3 li=vec3(${key})*(ph*sh*.85)*lum+vec3(${haze})*lum+vec3(1.,.42,.12)*fx.z*3.*exp(-(dot(fd,fd)+q.y*q.y)/fx.w);float a=exp(-d*ds);c+=tr*(1.-a)*li;tr*=a;}gl_FragColor=vec4(c,tr);}`);
  const fin = mk({a: tx(), b: tx(), c: tx(), v: tx(), vo: {value: 0}, z: tx(), nf: {value: new T.Vector2(.5, 1600)}, ex: {value: exposure}, ni: {value: night}, mi: {value: 0}, mc: {value: new T.Vector3()}, sp: {value: new T.Vector3()}, t: {value: 0}, as: {value: 1}}, `uniform sampler2D a,b,c,v,z;uniform vec3 sp,mc;uniform vec2 nf;uniform float t,as,vo,ex,ni,mi;varying vec2 u;
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec3 o=texture2D(a,u).rgb;if(mi>.005){float dz=texture2D(z,u).r*2.-1.,d=2.*nf.x*nf.y/(nf.y+nf.x-dz*(nf.y-nf.x));o=mix(o,mc,mi*(.10+.82*smoothstep(8.,150.,d)));}${march ? 'if(vo>.5){vec4 m=texture2D(v,u);o=o*m.a+m.rgb;}' : ''}o+=(texture2D(b,u).rgb*.55+texture2D(c,u).rgb*.75)*${bloom.toFixed(2)};
if(sp.z>0.){vec2 d=(sp.xy-u)/16.,q=u;vec3 r=vec3(0.);float w=1.;for(int i=0;i<16;i++){q+=d;r+=texture2D(c,clamp(q,0.,1.)).rgb*w;w*=.93;}o+=r/16.*${rays.toFixed(2)}*sp.z;}
o*=ex;float l=dot(o,vec3(.2126,.7152,.0722)),dk=1.-smoothstep(.02,.55,l);o=mix(o,l*vec3(.50,.78,1.45),dk*ni);o*=mix(1.,.82,dk*ni);
o=film(o);float y=dot(o,vec3(.3,.59,.11));o+=mix(vec3(-.012,.004,.022),vec3(.028,.010,-.026),smoothstep(.12,.75,y))*${warm.toFixed(2)};o=mix(vec3(y),o,1.14);o=pow(clamp(o,0.,1.),vec3(1./2.2));o=mix(o,o*o*(3.-2.*o),.22);
vec2 e=(u-.5)*vec2(min(as,1.5),1.);o*=1.-.42*smoothstep(.32,1.05,length(e));o+=(fract(sin(dot(gl_FragCoord.xy+fract(t)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.018;gl_FragColor=vec4(o,1.);}`);
  const pass = (m, to) => { tri.material = m; ren.setRenderTarget(to); ren.render(sc, cm); }, sz = new T.Vector2(), s4 = new T.Vector4(), v = new T.Vector3(); let W = 0, H = 0, res = 1, useVol = true;
  return {
    quality(scale, volume) { res = scale; useVol = volume; W = 0; },
    render(scene, cam, t, fx) {
      ren.getDrawingBufferSize(sz); if (sz.x !== W || sz.y !== H) { W = sz.x; H = sz.y; const w0 = W, h0 = H; W = Math.round(W * res); H = Math.round(H * res); main.setSize(W, H); const q = (r, k) => r.setSize(Math.max(1, W / k | 0), Math.max(1, H / k | 0)); q(b1, 3); q(b2, 3); q(c1, 10); q(c2, 10); q(vol, 3); W = w0; H = h0; }
      const auto = ren.shadowMap.autoUpdate; ren.setRenderTarget(main); ren.render(scene, cam); ren.shadowMap.autoUpdate = false;
      bright.uniforms.a.value = main.texture; bright.uniforms.px.value.set(1 / main.width, 1 / main.height); pass(bright, b1); const bl = (x, y, k) => { blur.uniforms.a.value = x.texture; blur.uniforms.d.value.set(k / x.width, 0); pass(blur, y); blur.uniforms.a.value = y.texture; blur.uniforms.d.value.set(0, k / x.height); pass(blur, x); };
      bl(b1, b2, 1); copy.uniforms.a.value = b1.texture; pass(copy, c1); bl(c1, c2, 1); bl(c1, c2, 2);
      const fog1 = march && useVol && sun.shadow.map; if (fog1) { const m = march.uniforms; m.z.value = main.depthTexture; m.sm.value = sun.shadow.map.texture; m.iv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); m.sM.value.copy(sun.shadow.matrix); m.cp.value.copy(cam.position); m.t.value = t; m.fx.value.copy(fx); m.kd.value.copy(sun.position).sub(sun.target.position).normalize(); pass(march, vol); }
      const f = fin.uniforms; f.a.value = main.texture; f.b.value = b1.texture; f.c.value = c1.texture; f.v.value = vol.texture; f.z.value = main.depthTexture; f.nf.value.set(cam.near, cam.far); f.vo.value = fog1 ? 1 : 0; f.t.value = t; f.as.value = W / H; v.copy(this.glow).add(cam.position); v.project(cam); const on = v.z < 1 ? Math.max(0, 1 - Math.max(0, Math.hypot(v.x, v.y) - .6) / 1.2) : 0; f.sp.value.set(v.x / 2 + .5, v.y / 2 + .5, on);
      pass(fin, null); ren.shadowMap.autoUpdate = auto;
    },
    sky(k, n, m, c, l) { const f = fin.uniforms; f.ex.value = exposure * k; f.ni.value = n; f.mi.value = m; f.mc.value.copy(c); if (march) march.uniforms.lum.value = l; }, night,
    glow: new T.Vector3(42, 10, -100).multiplyScalar(5),
    close() { for (const r of [main, b1, b2, c1, c2, vol]) r.dispose(); main.depthTexture.dispose(); for (const m of [bright, blur, copy, march, fin]) if (m) m.dispose(); }
  };
}
return {pbr, env, post, N3};
};
