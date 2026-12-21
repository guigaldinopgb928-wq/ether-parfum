/*!
 * ÉTHER — Extrait de Parfum Nº 01
 * Adaptação do motor WebGL da demonstração de Gustavo Campelo.
 * https://lucky-mediumpurple-porcupine-50.hostingersite.com/
 * Referência em vídeo: https://www.youtube.com/watch?v=Ubj15qFKo4g&t=302s
 * Three.js r187, incluindo ParametricGeometry e MeshSurfaceSampler.
 * A licença MIT do Three.js está no início de three-core.js.
 */
(function () {
  "use strict";
  const {
    CanvasTexture,
    BufferGeometry,
    Float32BufferAttribute,
    Group,
    Matrix3,
    ShaderMaterial,
    Mesh,
    LatheGeometry,
    Vector2,
    CylinderGeometry,
    Triangle,
    Vector3,
    Points,
    BufferAttribute,
    SphereGeometry,
    WebGLRenderer,
    Scene,
    PerspectiveCamera,
    Matrix4,
    PlaneGeometry,
  } = window.EtherThreeCore;
  // Curvas de animação usadas pelos seis capítulos.
  function smoothstep(start, end, x) {
    const amount = Math.min(1, Math.max(0, (x - start) / (end - start)));
    return amount * amount * (3 - 2 * amount);
  }
  function envelope(a, b, c, d, x) {
    return smoothstep(a, b, x) * (1 - smoothstep(c, d, x));
  }
  function daylight(x) {
    return smoothstep(0.799, 0.843, x);
  }
  const portraitLayout = matchMedia("(max-aspect-ratio: 98/100), (max-width: 739px) and (min-height: 571px)");
  function isPortrait() {
    return portraitLayout.matches;
  }
  // Contornos do logotipo, compartilhados com a interface SVG.
  const ue = `M0 0H145L148 45H146Q141 3 105 3H49V95H76Q103 95 103 65H105V129H103Q103 98 76 98H49V197H104Q145 197 152 146H154L150 200H0V198Q23 198 23 190V10Q23 2 0 2Z`,
    de = [
      [0, ue + `M66 -14L98 -49Q106 -56 111 -50Q116 -43 105 -37L69 -13Z`],
      [
        183,
        `M0 0H172L175 50H173Q169 3 132 3H99V190Q99 198 126 198V200H46V198Q73 198 73 190V3H40Q4 3 -1 50H-3Z`,
      ],
      [
        385,
        `M0 0H73V2Q49 2 49 10V95H151V10Q151 2 127 2V0H200V2Q177 2 177 10V190Q177 198 200 198V200H127V198Q151 198 151 190V98H49V190Q49 198 73 198V200H0V198Q23 198 23 190V10Q23 2 0 2Z`,
      ],
      [617, ue],
      [
        806,
        `M0 0H85C131 0 156 18 156 49Q156 91 99 97C168 103 143 197 182 197H189V199Q183 201 170 201C101 201 146 99 82 99H49V190Q49 198 75 198V200H0V198Q23 198 23 190V10Q23 2 0 2ZM49 3V96H79Q127 96 127 49Q127 3 83 3Z`,
      ],
    ];
  function drawLettering(ctx, x, y, width) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(width / 995, width / 995);
    for (const [offset, d] of de) {
      ctx.save();
      ctx.translate(offset, 0);
      ctx.fill(new Path2D(d), "evenodd");
      ctx.restore();
    }
    ctx.restore();
  }

  // Biblioteca GLSL e materiais da abertura, do cristal e do metal.
  var commonGLSL = `uniform float time, progress, day, beam, entry, focus, energy;
uniform vec2 viewport, pointer;
uniform sampler2D lettering;
#define PI 3.14159265
#define sat(x) clamp(x,0.,1.)
float sq(float x){return x*x;}
float gauss(float x){return exp(-x*x);}
float range(float a,float b,float x){return smoothstep(a,b,x);}
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
 float f=0.; float amp=.52;
 for(int i=0;i<5;i++){ f+=amp*noise(p);p=mat2(1.7,1.22,-1.22,1.7)*p+14.1;amp*=.51; }
 return f;
}
#define grain() ((hash(gl_FragCoord.xy)-.5)*.023)
vec3 honey=vec3(1.,.54,.18);
vec3 cream=vec3(1.,.913,.765);
vec3 studio(vec3 d){
 float a=atan(d.x,d.z);
 float v=d.y;
 float soft=gauss((a+.94)*3.5)*.48+gauss((a-1.37)*5.)*.21;
 float strip=gauss((a+1.06)*29.)*2.+gauss((a-1.58)*65.)*3.4+gauss((abs(a)-2.48)*11.)*1.3;
 vec3 c=vec3(.022,.018,.015)+cream*((soft+strip)*(1.-smoothstep(.42,.94,abs(v)))+.14*gauss((v+.84)*12.));
 c+=vec3(1.,.95,.87)*(1.8*smoothstep(.75,.8,v)+2.*gauss((v-.66)*38.)*smoothstep(-.4,.5,d.z));
 c+=honey*(.72+.35*beam)*smoothstep(.31,1.,-d.z);
 return c+day*cream*(.35+.42*smoothstep(-.4,.55,v))*(1.-.95*gauss((abs(a)-1.86)*4.));
}
vec3 film(vec3 c){return 1.-exp(-max(c,vec3(0.)));}
`,
    letteringGLSL = `uniform vec2 markSize;
uniform float markY,spread,inkAlpha;
float word(vec2 uv){
 if(inkAlpha<=0.)return 0.;
 vec2 q=(uv-vec2(.5,markY))/markSize+vec2(.5,.398);
 q.x-=spread*(floor(q.x*5.)-2.)*.008;
 float mask=step(.001,q.y)*step(q.y,.999)*step(.0,q.x)*step(q.x,1.);
 return texture2D(lettering,clamp(q,0.,1.)).a*inkAlpha*mask;
}
`,
    backgroundFragment = `varying vec2 uv0;
uniform float darkness,iris,depth,swirl,whiteout;
vec3 background(vec2 uv){
 vec2 p=(uv-.5)*vec2(viewport.x/viewport.y,1.);
 // Luz de estúdio. Quando ela ocupa toda a tela, o campo escuro tem peso zero.
 vec3 wall=vec3(0.);
 if(day>0.){
   wall=mix(vec3(.65,.574,.479),vec3(1.,.964,.885),smoothstep(-.65,.43,-p.x*.42+p.y*.75+.19));
   wall-=.12*smoothstep(.0,.09,p.x-.36*p.y-.28)+.085*smoothstep(.03,.23,-p.x+.36*p.y-.37);
   float spray=energy*gauss(length((uv-vec2(.45,.71))*vec2(2.7,4.2)));
   wall*=1.-.14*spray;
   if(day>=1. && whiteout==0.)return wall;
 }
 float r=length(p);
 float t=time*.023;
 float k=p.x*.52-p.y;
 vec2 q=vec2(p.x+t,k);
 float wisps=fbm(q*3.+fbm(5.*q+t)*.85);
 float shafts=fbm(vec2(q.x*.45,k*9.+t*.8));
 float ray=gauss((k+.055)*3.55)*(.13+.58*shafts+.55*wisps);
 float amber=gauss(length(p-vec2(.24,.13))*2.85)+.58*gauss(length(p+vec2(.27,.1))*3.4);
 float field=(.56*ray+.33*amber)*(.21+wisps*wisps*1.45);
 vec3 color=vec3(.022,.019,.017)+vec3(.63,.353,.146)*field*(1.-.65*darkness);
 color+=vec3(.14,.091,.056)*gauss((k+.22)*7.)*shafts;
 color*=1.-.76*smoothstep(.2,1.,r);
 color+=vec3(.39,.23,.11)*beam*(.52*gauss(p.x*3.)+.34*gauss(p.x*15.))*(.55+p.y);
 if(depth>0.){
   vec3 interior=mix(vec3(1.,.449,.076),vec3(.61,.473,.342),iris);
   float liquid=fbm(p*3.+wisps+vec2(t,-t));
   color+=depth*interior*(.085+.8*liquid*liquid+ray*.61)*(.4+.71*gauss((p.x-.26)*3.));
 }
 color+=swirl*vec3(1.,.61,.29)*(.55*gauss(r*8.)+.21*gauss(r*2.4)*wisps);
 color=mix(color,wall,day);
 color*=1.-.44*smoothstep(.77,.8,progress)*(1.-smoothstep(.8,.813,progress));
 color+=cream*whiteout*(.58+wisps*.48);
 return color;
}
void main(){
 vec3 bg=background(uv0);
 float mark=word(uv0);
 bg=mix(bg,vec3(.941,.918,.864),mark);
 gl_FragColor=vec4(bg*entry+grain(),1.);
}
`,
    amberVertex = `varying vec3 surface,V,normal0;
varying vec2 local;
uniform float tension;
float ripple(vec3 p,float t){
 vec3 f=p*3.1+vec3(.4,t*.54,t*.29);
 f+=.74*sin(f.zxy*1.36-t*.41);
 float n=dot(sin(f),cos(f.yzx))*.36;
 n+=.14*dot(sin(f*2.2+t*.34),cos(f.zxy*1.5));
 n+=.046*sin(f.x*4.+f.z*2.)*cos(f.y*5.-t);
 return n;
}
vec3 deform(vec3 p){
 float t=time*.53;
 float wave=ripple(p,t);
 float d=length(p.xy-pointer*vec2(viewport.x/viewport.y,1.)*2.1);
 float delta=sin(d*20.-time*2.)*exp(-3.*d)*.027;
 float pulse=tension*.013*sin(p.y*29.+wave*9.+sin(9.*p.x)+time*6.);
 return p*(1.+wave*(.115+tension*.112)+delta+pulse);
}
void main(){
 vec3 p=normalize(position),t=normalize(cross(p,abs(p.y)>.95?vec3(1,0,0):vec3(0,1,0))),b=cross(p,t);
 vec3 x=deform(p);
 vec3 tx=deform(normalize(p+t*.005))-deform(normalize(p-t*.005));
 vec3 bx=deform(normalize(p+b*.005))-deform(normalize(p-b*.005));
 normal0=normalMatrix*normalize(cross(tx,bx));
 vec4 view=modelViewMatrix*vec4(x,1.);
 V=-view.xyz;surface=x;local=p.xy;
 gl_Position=projectionMatrix*view;
}
`,
    amberFragment = `varying vec3 surface,V,normal0;
varying vec2 local;
uniform float orbAlpha;
uniform vec2 center;
vec3 band(vec3 r){
 // A curved bank of strip lights and two warm bounce cards.
 float x=atan(r.x,r.z), y=r.y;
 float bend=y+.23*sin(x*1.7);
 float a=gauss((bend-.624)*45.)*gauss((x+.45)*.81);
 float b=gauss((bend+.79)*21.)*gauss((x-.68)*1.42);
 float c=gauss((x+1.63)*22.)*gauss((y-.22)*1.8);
 float e=gauss((abs(x)-2.42)*12.)*(.55+.45*y);
 return (a*3.9+c*3.6)*vec3(1.,.93,.77)+(b*3.7+e*3.7)*vec3(1.,.61,.24)
       +gauss((bend-.76)*6.)*gauss((x+.8)*1.12)*cream*1.28
       +vec3(1.,.39,.051)*(.26+gauss((y+.44)*6.)*.91)*(1.-smoothstep(-.8,.3,r.z));
}
void main(){
 vec3 n=normalize(normal0),v=normalize(V);
 vec2 uv=gl_FragCoord.xy/viewport;
 vec2 p=surface.xy;
 float t=time*.104;
 vec2 warp=p+vec2(sin(p.y*4.+t),cos(p.x*3.-t))*.19;
 float w=fbm(warp*3.15+t);
 float veins=fbm(warp*5.+w*3.-t);
 n.xy+=.041*(vec2(veins,w)-.5);
 n=normalize(n);
 float nv=sat(dot(n,v)),f=pow(1.-nv,3.);
 vec3 r=reflect(-v,n),ray=refract(-v,n,.684);
 vec3 rear=normalize(surface+ray*(1.42+.52*nv+.21*w));
 vec3 bounce=reflect(ray,-rear);
 vec3 lens=refract(ray,-rear,1.42);
 float axis=dot(rear,ray);
 float path=1.65*nv+.33*w;
 vec3 trans=exp(-vec3(.69,1.76,3.99)*path);
 float edge=1.-nv;
 float caustic=gauss((axis-.751)*23.)+gauss((axis-.85)*68.)*.59;
 float filament=gauss((veins-.45)*57.);
 vec3 base=vec3(.016,.012,.007)+vec3(.21,.083,.014)*w*(.46+n.y*.34);
 base+=trans*(.046+2.4*caustic+1.7*gauss((rear.y+.42)*4.)+.11*filament);
 base+=band(bounce)*(.17+edge*.85)*trans+band(lens)*.25*trans;
 base+=vec3(1.,.52,.092)*(.13+1.1*veins)*gauss((nv-.32)*10.);
 vec2 offset=(uv-center)*(.96+nv*.38)-n.xy*vec2(viewport.y/viewport.x,1.)*(.061+.051*edge);
 offset+=.012*vec2(w,veins);
 float text=word(center+offset);
 base=mix(base,base*.45+vec3(1.53,.91,.31)*(.36+.64*nv),text*.61);
 float caust=sin((noise(warp*2.45+t)*.62+.29*w+.32*p.y+.067*veins)*17.+t);
 float crease=gauss((caust+.76)*14.);
 base*=.38+.91*smoothstep(-.64,.42,caust)+.85*gauss((caust+.54)*9.);
 base+=vec3(1.,.54,.161)*crease*(.033+.47*edge);
 base+=band(r)*(.52+f*1.28)+studio(r)*(.037+.14*f);
 base+=vec3(1.,.84,.54)*gauss((r.y-.36-.29*r.x)*96.)*gauss((r.x+.45)*2.1)*1.72;
 base+=vec3(1.,.67,.23)*gauss((nv-.119)*44.)*2.2;
 base+=vec3(1.,.77,.49)*gauss((nv-.035)*95.)*3.2;
 // Sparse inclusions below the moving surface, magnified towards the rim.
 vec2 cell=(p+.067*n.xy)*15.+vec2(0.,-t);
 vec2 id=floor(cell),sub=fract(cell)-.5;
 float seed=hash(id);
 float bubble=length(sub+vec2(hash(id+3.),hash(id-5.))*.48-.24);
 float radius=.026+.093*pow(hash(id-1.),6.);
 float air=gauss((bubble-radius)*49.);
 base+=step(.892,seed)*air*(.45+2.3*step(0.,-sub.x+sub.y))*cream*nv;
 vec3 color=film(base*vec3(.93,1.08,1.12));
 gl_FragColor=vec4(color+grain()*.71,orbAlpha);
}
`,
    flaconVertex = `varying vec3 pos,nrm,eye;
void main(){
 pos=position; nrm=normal;
 eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`,
    crystalFragment = `varying vec3 pos,nrm,eye;
uniform sampler2D label;
uniform float sway, reveal;
uniform mat3 orientation;
float rect(vec2 p,vec2 b,float r){
 vec2 q=abs(p)-b+r;
 return min(max(q.x,q.y),0.)+length(max(q,0.))-r;
}
// Distance through the inner flask, using local coordinates in cm-scaled units.
vec2 slab(vec3 o,vec3 d,vec3 b){
 vec3 a=(-b-o)/d,h=(b-o)/d,lo=min(a,h),hi=max(a,h);
 return vec2(max(max(lo.x,lo.y),lo.z),min(min(hi.x,hi.y),hi.z));
}
void main(){
 vec3 p=pos,n=normalize(nrm),v=normalize(eye-p);
 float ndv=sat(dot(n,v));
 vec3 r=reflect(-v,n),d=refract(-v,n,.6579);
 float fres=.043+.957*pow(1.-ndv,5.);
 vec3 reflected=studio(orientation*r);
 vec3 o=p+vec3(0.,.34,0.);
 vec2 t=slab(o,d,vec3(1.108,1.309,.445));
 float dist=max(0.,t.y-t.x);
 vec3 a=o+d*t.x,b=o+d*t.y;
 float bevel=rect(a.xy,vec2(1.105,1.302),.178);
 float side=rect(a.xz,vec2(1.105,.444),.148);
 float inside=smoothstep(-.006,.016,dist)*(1.-smoothstep(-.004,.006,bevel))*(1.-smoothstep(.003,.009,side));
 vec3 ln=normalize(vec3(sway,1.,.0));
 float level=1.09+.007*sin(a.x*5.+time*1.6)+.003*sin(a.z*17.-time*2.)+sway*.1;
 float h=level-dot(a,ln);
 float h2=level-dot(b,ln);
 float liquid=smoothstep(-.006,.006,h);
 float meniscus=gauss((h+.007)*140.)+.42*gauss((h-.021)*54.);
 float skim=abs(liquid-smoothstep(-.01,.01,h2));
 float path=dist*sat(max(h,h2)/(abs(h-h2)+.001));
 float u=mix(b.x,b.z*2.,smoothstep(.35,.85,abs(n.x)));
 float w=b.y;
 float rim=min(1.108-abs(a.x),1.309-abs(a.y));
 float back=min(1.108-abs(b.x),1.309-abs(b.y));
 float seam=gauss((rim-.025)*48.)+.6*gauss((back-.045)*50.);
 float key=gauss((u-.13-sin(time*.41)*.13)*1.13);
 float caustic=gauss((w+1.21-.058*cos(u*4.))*12.);
 float lum=.13+day*.48+key*(.79+beam*.81)+caustic*1.34+gauss((u+.91)*16.)*.51;
 vec3 bg=mix(vec3(.084,.066,.05),vec3(.96,.87,.74),day);
 vec3 sky=bg+cream*(.42*gauss((u-.7)*4.)+.23*key);
 vec3 trans=exp(-vec3(.27,1.21,3.65)*path*(1.16+.22*cos(u*3.)));
 vec3 amber=vec3(1.67,1.38,1.12)*trans*lum*(.88+.23*cos(w*2.1));
 amber+=honey*(.37*caustic+.14*key+.08*beam)*liquid;
 vec3 inner=mix(sky,amber,max(liquid,skim*.85));
 inner*=1.-.85*gauss((back-.012)*25.);
 inner+=meniscus*cream*(.48+.81*key)+skim*vec3(.23,.113,.025);
 inner+=seam*(cream*.53+honey*liquid*.5);
 // Reflected dip tube seen through the front wall.
 float tube=(a.x+b.x)*.5+.057*sq(a.y-1.);
 inner+=cream*.11*gauss(tube*117.)*step(.1,abs(n.z));
 inner*=1.-.15*gauss((tube+.013)*140.);
 float floorY=p.y+1.98;
 float stria=sin(57.*floorY+3.*cos(p.x*2.3)+sin(19.*floorY));
 float base=(1.-smoothstep(.18,.4,floorY));
 float edge=min(1.26-abs(p.x),.59-abs(p.z));
 vec3 clear=bg*.48+.36*studio(orientation*reflect(d,normalize(n+vec3(.03,.04,.01))));
 clear*=.81+.19*cos(10.*p.x+1.2*p.y);
 clear+=cream*(base*(.34+.25*stria)*(.7+cos(p.x*4.)*.3)+.35*gauss((edge-.054)*86.));
 clear+=honey*base*(.3+.23*cos(p.x*4.))*(1.+stria*.6);
 clear+=cream*(gauss((floorY-.086)*145.)+gauss((floorY-.292+.026*cos(p.x*3.))*94.));
 float contour=rect(p.xy+vec2(0.,.41),vec2(1.23,1.53),.16);
 vec3 color=mix(clear,inner,inside);
 color*=1.-.77*gauss((contour+.058)*60.);
 color+=cream*(gauss((contour+.078)*140.)*.44+.55*gauss((contour-.002)*130.));
 color=color*(1.-fres)+reflected*(fres+.088+.39*abs(n.y));
 color+=cream*beam*.6*gauss((r.x-.57*sin(time*.54))*47.)*max(.0,r.z);
 color+=cream*gauss((abs(n.x)-.69)*36.)*.32;
 color=film(color*1.16);
 vec2 uv=p.xy/2.09+vec2(.5,.622);
 if(n.z>.8 && all(greaterThan(uv,vec2(0))) && all(lessThan(uv,vec2(1)))){
   float alpha=texture2D(label,uv).a;
   vec3 foil=mix(vec3(.042,.016,.006),cream,.08*reflected.r+.035);
   color=mix(color,foil,alpha*(1.-smoothstep(.476,.501,progress)*(1.-day)));
 }
 float crossFade=smoothstep(.48,.51,progress)*(1.-day);
 if(crossFade>0.){
   vec2 caust=p.xy*3.+.8*fbm(p.xy*2.+time*.05);
   float glow=fbm(caust+vec2(progress*67.,time*.03));
   color+=crossFade*vec3(1.,.55,.21)*(.13+glow*.62+.16*gauss((glow-.42)*46.));
 }
 gl_FragColor=vec4(color+grain()*.45,reveal);
}
`,
    metalFragment = `varying vec3 pos,nrm,eye;
uniform mat3 orientation;
uniform float gold,reveal,radius;
void main(){
 vec3 n=normalize(nrm),V=normalize(eye-pos);
 vec3 R=orientation*reflect(-V,n);
 float a=atan(pos.x,pos.z);
 float line=hash(vec2(floor(pos.y*910.),floor(a*1.5)));
 float scratch=noise(vec2(a*27.,pos.y*590.));
 float brushed=.75+.44*scratch+.18*line;
 float f=pow(1.-sat(dot(V,n)),3.);
 float lathe=cos(length(pos.xz)*1240.)*.024;
 float rib=.04*cos(a*208.);
 vec3 light=studio(R);
 vec3 c=mix(vec3(.115,.113,.11),vec3(1.35,.77,.285),gold);
 c*=brushed*(.21+light*1.32+.4*gauss((R.x+.52)*2.5)+f*1.6);
 c+=vec3(lathe*abs(n.y)+rib*.45*(1.-abs(n.y)))+line*.019;
 gl_FragColor=vec4(film(c)+grain(),reveal);
}
`;

  // O mesmo desenho vetorial gera as texturas do letreiro e do perfume.
  function createLabelTexture(forBottle = !1, compact = !1) {
    let canvas = document.createElement(`canvas`),
      size = compact ? 1024 : 2048;
    ((canvas.width = forBottle ? size / 2 : size * 2), (canvas.height = size / 2));
    let ctx = canvas.getContext(`2d`);
    (ctx.scale(size / 2048, size / 2048),
      (ctx.fillStyle = `white`),
      forBottle
        ? (drawLettering(ctx, 116, 359, 792),
          (ctx.textAlign = `center`),
          (ctx.font = `500 29px Arial`),
          (ctx.letterSpacing = `6px`),
          ctx.fillText(`EXTRAIT DE PARFUM`, 512, 614),
          (ctx.font = `italic 55px Georgia`),
          (ctx.letterSpacing = `2px`),
          ctx.fillText(`Nº 01`, 512, 262),
          (ctx.font = `27px Arial`),
          (ctx.letterSpacing = `4px`),
          ctx.fillText(`100 ML    /    3.4 FL. OZ.`, 512, 955))
        : drawLettering(ctx, 58, 218, 3980));
    let texture = new CanvasTexture(canvas);
    return ((texture.anisotropy = 4), texture);
  }

  // Perfil da garrafa em seções horizontais com quinas arredondadas.
  function buildCrystalGeometry() {
    let e = [],
      t = [],
      n = [
        [-1.98, 0.159],
        [-1.975, 0.13],
        [-1.96, 0.09],
        [-1.93, 0.052],
        [-1.88, 0.016],
        [-1.82, 0.003],
        [-1.73, 0],
        [-1.55, 0],
        [-1, 0],
        [-0.42, 0],
        [0.2, 0],
        [0.79, 0],
        [0.94, 0.005],
        [1, 0.015],
        [1.065, 0.048],
        [1.117, 0.11],
        [1.145, 0.18],
        [1.15, 0.225],
        [1.163, 0.31],
        [1.18, 0.42],
        [1.182, 0.48],
      ];
    n.forEach(([n, r], i) => {
      let a = 1.26 - r,
        o = 0.59 - r,
        s = Math.min(0.21 - r * 0.39, o * 0.84);
      for (let r = 0; r < 4; r++) {
        let c = (r * Math.PI) / 2,
          l = Math.round(Math.sin(c)),
          u = Math.round(Math.cos(c)),
          d = r % 2 ? o : a,
          f = r % 2 ? a : o;
        function p(r, a) {
          let o = e.length / 3,
            s = i * 160 + ((o + 1) % 160);
          (e.push(r * u + a * l, n, a * u - r * l), i && t.push(o - 160, s - 160, o, s - 160, s, o));
        }
        for (let e = 0; e < 28; e++) {
          let t = (2 * e) / 28 - 1;
          p(t * (d - s), f + 0.029 * (1 - t * t) * Math.min(1, f * 2.4) * (1 - 0.1 * n * n));
        }
        for (let e = 0; e < 12; e++) {
          let t = (e * Math.PI * 0.5) / 12;
          p(d - s + s * Math.sin(t), f - s + s * Math.cos(t));
        }
      }
    });
    let r = (n.length - 1) * 160;
    for (let e = 1; e < 159; e++) t.push(0, e + 1, e, r, r + e, r + e + 1);
    let i = new BufferGeometry();
    return (
      i.setAttribute(`position`, new Float32BufferAttribute(e, 3)),
      i.setIndex(t),
      i.computeVertexNormals(),
      i
    );
  }

  // As partes independentes permitem suspender a tampa e pressionar o borrifador.
  function createBottle(uniforms, compact) {
    let bottle = new Group(),
      cap = new Group(),
      pump = new Group(),
      orientation = { value: new Matrix3() },
      reveal = { value: 1 },
      sway = { value: 0 },
      shared = { ...uniforms, orientation: orientation, reveal: reveal, sway: sway },
      parts = [];
    function material(e, t = {}) {
      return new ShaderMaterial({
        uniforms: { ...shared, ...t },
        vertexShader: flaconVertex,
        fragmentShader: commonGLSL + e,
        transparent: !0,
      });
    }
    let glass = new Mesh(
      buildCrystalGeometry(),
      material(crystalFragment, { label: { value: createLabelTexture(!0, compact) } }),
    );
    (bottle.add(glass), parts.push(glass));
    let gold = material(metalFragment, { gold: { value: 1 } }),
      black = material(metalFragment, { gold: { value: 0 } });
    function lathe(e, n, r, i, a, o) {
      let s = new Mesh(
        new LatheGeometry(
          [
            [0, 0],
            [r - o, 0],
            [r - o * 0.29, o * 0.29],
            [r, o],
            [r, a - o],
            [r - o * 0.29, a - o * 0.29],
            [r - o, a],
            [0, a],
          ].map(([e, t]) => new Vector2(e, t)),
          compact ? 64 : 128,
        ),
        n,
      );
      ((s.position.y = i), e.add(s), parts.push(s));
    }
    (lathe(bottle, gold, 0.435, 1.169, 0.069, 0.018),
      lathe(bottle, black, 0.363, 1.234, 0.026, 0.005),
      lathe(bottle, gold, 0.36, 1.26, 0.147, 0.018));
    for (let e = 0; e < 3; e++) lathe(bottle, gold, 0.366, 1.275 + e * 0.023, 0.011, 0.005);
    (lathe(bottle, gold, 0.26, 1.403, 0.072, 0.013),
      lathe(pump, black, 0.112, 1.47, 0.12, 0.009),
      lathe(pump, gold, 0.207, 1.555, 0.318, 0.026));
    let nozzle = new Mesh(new CylinderGeometry(0.054, 0.054, 0.015, 32), black);
    return (
      (nozzle.rotation.x = Math.PI / 2),
      nozzle.position.set(0, 1.716, 0.205),
      pump.add(nozzle),
      lathe(cap, black, 0.577, 1.385, 0.075, 0.016),
      lathe(cap, gold, 0.576, 1.451, 0.019, 0.006),
      lathe(cap, black, 0.59, 1.47, 0.658, 0.035),
      lathe(cap, black, 0.556, 2.124, 0.011, 0.005),
      bottle.add(cap, pump),
      {
        bottle: bottle,
        cap: cap,
        pump: pump,
        orientation: orientation,
        reveal: reveal,
        sway: sway,
        parts: parts,
        glass: glass,
      }
    );
  }

  // Amostragem por área das malhas e shaders das partículas.
  var sampleTriangle = new Triangle(),
    samplePosition = new Vector3(),
    uvA = new Vector2(),
    uvB = new Vector2(),
    uvC = new Vector2(),
    MeshSurfaceSampler = class {
      constructor(e) {
        ((this.geometry = e.geometry),
          (this.randomFunction = Math.random),
          (this.indexAttribute = this.geometry.index),
          (this.positionAttribute = this.geometry.getAttribute(`position`)),
          (this.normalAttribute = this.geometry.getAttribute(`normal`)),
          (this.colorAttribute = this.geometry.getAttribute(`color`)),
          (this.uvAttribute = this.geometry.getAttribute(`uv`)),
          (this.weightAttribute = null),
          (this.distribution = null));
      }
      setWeightAttribute(e) {
        return ((this.weightAttribute = e ? this.geometry.getAttribute(e) : null), this);
      }
      build() {
        let e = this.indexAttribute,
          t = this.positionAttribute,
          n = this.weightAttribute,
          r = e ? e.count / 3 : t.count / 3,
          i = new Float32Array(r);
        for (let a = 0; a < r; a++) {
          let r = 1,
            o = 3 * a,
            s = 3 * a + 1,
            c = 3 * a + 2;
          (e && ((o = e.getX(o)), (s = e.getX(s)), (c = e.getX(c))),
            n && (r = n.getX(o) + n.getX(s) + n.getX(c)),
            sampleTriangle.a.fromBufferAttribute(t, o),
            sampleTriangle.b.fromBufferAttribute(t, s),
            sampleTriangle.c.fromBufferAttribute(t, c),
            (r *= sampleTriangle.getArea()),
            (i[a] = r));
        }
        let sum = 0;
        for (let e = 0; e < r; e++) i[e] = sum += i[e];
        this.distribution = i;
        return this;
      }
      setRandomGenerator(e) {
        return ((this.randomFunction = e), this);
      }
      sample(e, t, n, r) {
        let i = this._sampleFaceIndex();
        return this._sampleFace(i, e, t, n, r);
      }
      _sampleFaceIndex() {
        let e = this.distribution[this.distribution.length - 1];
        return this._binarySearch(this.randomFunction() * e);
      }
      _binarySearch(e) {
        let t = this.distribution,
          n = 0,
          r = t.length - 1,
          i = -1;
        for (; n <= r;) {
          let a = Math.ceil((n + r) / 2);
          if (a === 0 || (t[a - 1] <= e && t[a] > e)) {
            i = a;
            break;
          }
          e < t[a] ? (r = a - 1) : (n = a + 1);
        }
        return i;
      }
      _sampleFace(e, t, n, r, i) {
        let a = this.randomFunction(),
          o = this.randomFunction();
        a + o > 1 && ((a = 1 - a), (o = 1 - o));
        let s = this.indexAttribute,
          c = e * 3,
          l = e * 3 + 1,
          u = e * 3 + 2;
        return (
          s && ((c = s.getX(c)), (l = s.getX(l)), (u = s.getX(u))),
          sampleTriangle.a.fromBufferAttribute(this.positionAttribute, c),
          sampleTriangle.b.fromBufferAttribute(this.positionAttribute, l),
          sampleTriangle.c.fromBufferAttribute(this.positionAttribute, u),
          t
            .set(0, 0, 0)
            .addScaledVector(sampleTriangle.a, a)
            .addScaledVector(sampleTriangle.b, o)
            .addScaledVector(sampleTriangle.c, 1 - (a + o)),
          n !== void 0 &&
            (this.normalAttribute === void 0
              ? sampleTriangle.getNormal(n)
              : (sampleTriangle.a.fromBufferAttribute(this.normalAttribute, c),
                sampleTriangle.b.fromBufferAttribute(this.normalAttribute, l),
                sampleTriangle.c.fromBufferAttribute(this.normalAttribute, u),
                n
                  .set(0, 0, 0)
                  .addScaledVector(sampleTriangle.a, a)
                  .addScaledVector(sampleTriangle.b, o)
                  .addScaledVector(sampleTriangle.c, 1 - (a + o))
                  .normalize())),
          r !== void 0 &&
            this.colorAttribute !== void 0 &&
            (sampleTriangle.a.fromBufferAttribute(this.colorAttribute, c),
            sampleTriangle.b.fromBufferAttribute(this.colorAttribute, l),
            sampleTriangle.c.fromBufferAttribute(this.colorAttribute, u),
            samplePosition
              .set(0, 0, 0)
              .addScaledVector(sampleTriangle.a, a)
              .addScaledVector(sampleTriangle.b, o)
              .addScaledVector(sampleTriangle.c, 1 - (a + o)),
            (r.r = samplePosition.x),
            (r.g = samplePosition.y),
            (r.b = samplePosition.z)),
          i !== void 0 &&
            this.uvAttribute !== void 0 &&
            (uvA.fromBufferAttribute(this.uvAttribute, c),
            uvB.fromBufferAttribute(this.uvAttribute, l),
            uvC.fromBufferAttribute(this.uvAttribute, u),
            i
              .set(0, 0)
              .addScaledVector(uvA, a)
              .addScaledVector(uvB, o)
              .addScaledVector(uvC, 1 - (a + o))),
          this
        );
      }
    },
    dustVertex = `attribute vec3 seed;
varying float light,soft,drop;
uniform float drawScale, pull, dust, halo;
void main(){
 float t=time*(.04+.086*seed.z);
 vec3 p=position+vec3(sin(t+seed.x*42.),cos(t+seed.y*53.),sin(t))*.18;
 p.xy+=pointer*.13*seed.z;
 p*=1.-pull*(.42+.38*seed.x);
 drop=step(.94,seed.z);
 if(drop>.5){
  p=position+.057*vec3(sin(t*2.+seed.x*22.),cos(t*3.+seed.y*53.),sin(t));
  p.xy*=1.-.48*pull;
 }
 vec4 mv=modelViewMatrix*vec4(p,1.);
 soft=smoothstep(.6,3.9,abs(p.z-focus));
 light=mix(dust*(.21+.61*seed.x)*(.8+.2*sin(t*9.+seed.z*340.)),halo,drop);
 gl_Position=projectionMatrix*mv;
 gl_PointSize=drawScale*mix((1.+pow(seed.y,6.)*3.8)*(1.+1.3*soft),2.3+20.*pow(seed.y,12.),drop)*10./max(1.,-mv.z);
}
`,
    dustFragment = `varying float light,soft,drop;
void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float d=length(p);
 if(d>1.)discard;
 vec3 tint=mix(vec3(1.,.685,.29),vec3(.64,.38,.135),day);
 float a=exp(-d*d*(6.-soft*3.))*(1.-soft*.72);
 if(drop>.5){
  float h=gauss(length(p-vec2(-.34,-.49))*4.5);
  a=(.34+.62*gauss((d-.8)*7.)+h)*smoothstep(1.,.87,d);
  tint=mix(vec3(.24,.087,.018),vec3(1.,.56,.09),gauss((d-.8)*6.)*.87+.48*gauss(length(p-vec2(.26,.38))*2.));
  tint+=vec3(1.,.99,.94)*h;
 }
 gl_FragColor=vec4(tint,a*light);
}
`,
    particlesVertex = `attribute vec3 destination,origin,seed;
uniform mat4 product;
uniform vec3 nozzle;
uniform float density,drawScale,morph,vortex,mist,mode,speed;
varying vec3 hue;
varying float opacity,tail;
varying vec2 direction;
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
// Curl of a cyclic vector field, evaluated analytically.
vec3 curl(vec3 p){
 vec3 s=sin(p), c=cos(p);
 return -s.zxy*s.yzx-c*c.zxy;
}
void main(){
 vec3 p=position;
 float a=seed.x*6.283,b=seed.y,c=seed.z;
 float size=.75+2.05*pow(c,4.);
 opacity=density*(.23+.65*b);
 tail=0.;
 hue=mix(vec3(.91,.27,.027),vec3(1.,.856,.55),c*c);
 if(mode<.5){
  float u=smoothstep(.01+.21*b,.72+.28*seed.x,morph);
  float f=sin(u*PI);
  vec3 dest=(product*vec4(destination,1.)).xyz;
  p.xy=rot(f*(1.59+b)+time*.07*(1.-u))*p.xy;
  vec3 turb=curl(p.zxy*1.8+time*.36)+.51*curl(p*4.-time*.23);
  p=mix(p,dest,u)+f*(p*(.36+b*.67)+(.31+.46*c)*turb);
  p+=f*.15*vec3(sin(a+time),cos(a),sin(7.*a));
  p.y+=.25*(1.-u);
  tail=f*.68;
  opacity*=(.68+.25*sin(a+time))*(1.+2.34*smoothstep(.62,.94,morph));
  size*=1.+.61*smoothstep(.66,.97,morph);
 }else if(mode<1.5){
  float z=fract(b+vortex*1.68);
  float phi=a+z*5.-vortex*10.-time*.19;
  float r=(.94+2.8*c*c)*(1.22+.28*cos(phi*3.+z*7.))+.15*sin(phi*7.);
  vec3 spiral=vec3(r*cos(phi),r*sin(phi),-14.+z*24.);
  float u=smoothstep(.0,.44+b*.26,vortex);
  p=mix(origin+vec3(1.4,0.,0.),spiral,u);
  p+=curl(p*.8+time*.46)*.66*(1.-u);
  p.xy=rot(2.*(1.-u))*p.xy;
  tail=speed*.93;
  opacity*=smoothstep(.0,.12,z)*(1.-smoothstep(.91,1.,z));
 }else{
  float life=max(0.,mist-.22*b);
  if(life<=0. || life>=1.){
   gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
  }
  float travel=1.-exp(-3.4*life);
  float radius=pow(c,.63)*travel*(.88+b*.83)*(.54+.77*seed.x);
  vec3 plume=vec3(radius*cos(a*13.),radius*sin(a*13.),travel*(2.+4.7*b));
  plume.x+=travel*(.71+1.78*b);
  p=nozzle+plume+curl(plume*1.83+time*.47)*travel*.56;
  p.y-=life*life*.79;
  opacity*=smoothstep(.0,.16,life)*(1.-smoothstep(.26,1.,life))*.35;
  hue=mix(vec3(1.),vec3(.595,.477,.341),smoothstep(.19,.83,seed.y));
  size*=1.45;
 }
 vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*mv;
 vec2 dir=gl_Position.xy;
 if(mode<.5)dir=vec2(-dir.y,dir.x);
 direction=normalize(dir+.00001);
 float nearSize=clamp(9./(-mv.z),.48,4.);
 gl_PointSize=drawScale*size*nearSize*(1.+tail*4.9);
 opacity*=smoothstep(.1,1.35,-mv.z);
}
`,
    particlesFragment = `varying vec3 hue;
varying float opacity,tail;
varying vec2 direction;
void main(){
 vec2 p=(gl_PointCoord-.5)*vec2(2.,-2.);
 p=vec2(dot(direction,p),dot(vec2(-direction.y,direction.x),p)*(1.+tail*5.));
 float k=dot(p,p);
 if(k>1.)discard;
 gl_FragColor=vec4(hue,opacity*exp(-3.1*k));
}
`;
  function seededRandom() {
    let e = 719;
    return () => (e = (Math.imul(e, 1664525) + 0x3c6ef35f) >>> 0) / 4294967296;
  }
  function createDust(uniforms, compact) {
    let random = seededRandom(),
      count = compact ? 1100 : 3100,
      geometry = new BufferGeometry(),
      positions = [],
      seeds = [];
    for (let e = 0; e < count; e++) {
      let e = random(),
        t = random(),
        r = random();
      if ((seeds.push(e, t, r), r > 0.94)) {
        let e = (random() - 0.5) * 7;
        positions.push(e, e * 0.42 + (random() - 0.5) * 2.7 + 0.32, random() * 4 - 2);
      } else positions.push((random() - 0.5) * 16, (random() - 0.5) * 9, random() * 9 - 5);
    }
    return (
      geometry.setAttribute(`position`, new Float32BufferAttribute(positions, 3)),
      geometry.setAttribute(`seed`, new Float32BufferAttribute(seeds, 3)),
      new Points(
        geometry,
        new ShaderMaterial({
          uniforms: uniforms,
          vertexShader: commonGLSL + dustVertex,
          fragmentShader: commonGLSL + dustFragment,
          transparent: !0,
          depthWrite: !1,
        }),
      )
    );
  }
  function surfaceSampler(e, t) {
    let n = e.map((e) => new MeshSurfaceSampler(e).setRandomGenerator(t).build()),
      r = n.map((e) => e.distribution[e.distribution.length - 1]),
      i = r.reduce((e, t) => e + t, 0);
    return (a) => {
      let o = i * t(),
        s = 0;
      for (; s < r.length - 1 && (o -= r[s]) > 0;) s++;
      (n[s].sample(a), a.applyMatrix4(e[s].matrixWorld));
    };
  }

  // Cada partícula conhece três posições. A rolagem controla a interpolação no shader.
  function createParticleCloud(uniforms, parts, ingredients, compact) {
    let random = seededRandom(),
      count = compact ? 56e3 : 196e3,
      geometry = new BufferGeometry(),
      sphere = new Float32Array(3 * count),
      product = new Float32Array(3 * count),
      notes = new Float32Array(3 * count),
      seed = new Float32Array(3 * count),
      point = new Vector3();
    parts.forEach((e) => e.updateWorldMatrix(!0, !1));
    let onBottle = surfaceSampler(parts, random),
      onNotes = ingredients.map((e) => (e.updateMatrixWorld(), surfaceSampler(e.children, random)));
    for (let e = 0; e < count; e++) {
      let t = random(),
        n = random(),
        r = random();
      (point
        .setFromSphericalCoords(1.73 * (0.91 + 0.1 * r), Math.acos(2 * t - 1), n * Math.PI * 2)
        .toArray(sphere, e * 3),
        (seed[e * 3] = random()),
        (seed[e * 3 + 1] = random()),
        (seed[e * 3 + 2] = random()),
        onBottle(point),
        point.toArray(product, e * 3),
        onNotes[e % 3](point),
        point.toArray(notes, e * 3));
    }
    for (let [e, t] of Object.entries({
      position: sphere,
      destination: product,
      origin: notes,
      seed: seed,
    }))
      geometry.setAttribute(e, new BufferAttribute(t, 3));
    let particles = new Points(
      geometry,
      new ShaderMaterial({
        uniforms: uniforms,
        vertexShader: commonGLSL + particlesVertex,
        fragmentShader: commonGLSL + particlesFragment,
        blending: 2,
        transparent: !0,
        depthWrite: !1,
      }),
    );
    return ((particles.frustumCulled = !1), particles);
  }

  // Superfícies das notas de bergamota, íris e madeira e do pedestal de pedra.
  var ParametricGeometry = class extends BufferGeometry {
      constructor(e = (e, t, n) => n.set(e, t, Math.cos(e) * Math.sin(t)), t = 8, n = 8) {
        (super(), (this.type = `ParametricGeometry`), (this.parameters = { func: e, slices: t, stacks: n }));
        let r = [],
          i = [],
          a = [],
          o = [],
          s = 1e-5,
          c = new Vector3(),
          l = new Vector3(),
          u = new Vector3(),
          d = new Vector3(),
          f = new Vector3(),
          p = t + 1;
        for (let r = 0; r <= n; r++) {
          let p = r / n;
          for (let n = 0; n <= t; n++) {
            let r = n / t;
            (e(r, p, l),
              i.push(l.x, l.y, l.z),
              r - s >= 0 ? (e(r - s, p, u), d.subVectors(l, u)) : (e(r + s, p, u), d.subVectors(u, l)),
              p - s >= 0 ? (e(r, p - s, u), f.subVectors(l, u)) : (e(r, p + s, u), f.subVectors(u, l)),
              c.crossVectors(d, f).normalize(),
              a.push(c.x, c.y, c.z),
              o.push(r, p));
          }
        }
        for (let e = 0; e < n; e++)
          for (let n = 0; n < t; n++) {
            let t = e * p + n,
              i = e * p + n + 1,
              a = (e + 1) * p + n + 1,
              o = (e + 1) * p + n;
            (r.push(t, i, o), r.push(i, a, o));
          }
        (this.setIndex(r),
          this.setAttribute(`position`, new Float32BufferAttribute(i, 3)),
          this.setAttribute(`normal`, new Float32BufferAttribute(a, 3)),
          this.setAttribute(`uv`, new Float32BufferAttribute(o, 2)));
      }
      copy(e) {
        return (super.copy(e), (this.parameters = Object.assign({}, e.parameters)), this);
      }
    },
    materialVertex = `uniform float kind,amount,landing;
varying vec3 pt,viewP;
varying vec2 st;
void main(){
 vec3 n=normalize(cross(dFdx(viewP),dFdy(viewP)));
 vec3 v=normalize(-viewP),l=normalize(vec3(-.68,.67,.46));
 vec3 halfV=normalize(v+l);
 float rim=pow(1.-abs(dot(n,v)),2.);
 vec3 col;
 float alpha=amount;
 if(kind!=4. && amount<.995){
  float grains=noise(st*271.);
  float breaking=fbm(pt.xy*3.+pt.z*1.6)+.24*grains;
  float disintegrate=smoothstep(.97-amount,.99-amount,breaking);
  alpha*=mix(.38,1.,disintegrate);
 }
 if(kind==0.){
  vec2 uv=pt.xy+pt.z*vec2(.26,.52);
  float pore=noise(uv*96.);
  float oil=fbm(uv*26.);
  n.xy+=(vec2(pore,oil)-.5)*.41;
  n=normalize(n);
  float d=dot(n,l);
  col=mix(vec3(.48,.283,.006),vec3(.96,.76,.081),.25+.72*oil);
  col*=.18+1.02*max(0.,d)+.22*pore;
  col+=cream*(.38*pow(max(dot(n,halfV),.0),54.)+.19*rim)+honey*rim*.72;
  col*=.76+.28*smoothstep(.12,.43,pore);
 }else if(kind==1.){
  float t=abs(st.x-.5)*2.,u=st.y;
  float fold=fbm(vec2(st.x*13.,st.y*2.));
  float vein=pow(noise(vec2((st.x+.024*fold)*143.,st.y*5.)),4.);
  float lip=smoothstep(.91,.999,max(t,u));
  float lit=max(dot(n,l),0.);
  float beard=exp(-t*t*47.)*(1.-smoothstep(.18,.61,u));
  col=mix(vec3(.022,.011,.018),vec3(.218,.133,.154),fold*lit+.38*vein+.28*lit);
  col+=vec3(.57,.371,.32)*(.9*rim+.27*lip+.33*vein*lit+.56*pow(max(dot(n,halfV),0.),7.));
  col+=cream*.41*pow(lip,7.)*(.3+lit)+vec3(.97,.478,.043)*beard*(.6+.52*vein);
  col*=.61+.49*smoothstep(.12,.66,u);
 }else if(kind==2.){
  float w=st.x+.071*fbm(st*6.+pt.z);
  float g=fbm(vec2(w*58.,st.y*6.));
  float streak=pow(.5+.5*sin(w*210.+9.*g),6.);
  float spec=pow(1.-abs(dot(halfV,normalize(dFdy(viewP)))),5.);
  col=mix(vec3(.085,.021,.007),vec3(.88,.441,.188),g*g+.24*streak);
  col*=.41+1.25*max(0.,dot(n,l));
  col+=vec3(1.,.701,.311)*(.35*spec*g+rim*.42+streak*spec*.46);
  col+=cream*pow(noise(vec2(w*98.,st.y*36.-time*1.2)),27.)*1.63;
 }else if(kind==3.){
  float line=sin(84.*(st.y-abs(st.x-.5)*.39));
  col=mix(vec3(.045,.038,.008),vec3(.392,.403,.086),sat(dot(n,l)+.21*line));
  col+=cream*(rim*.37+.38*gauss((st.x-.5)*120.));
 }else{
  vec2 q=pt.xy+pt.z*vec2(.17,.39);
  float bands=fbm(q*vec2(1.4,12.));
  float holes=fbm(q*vec2(18.,36.)+bands);
  float light=smoothstep(-.13,.68,dot(n,l));
  float top=step(1.396,pt.y);
  float ao=gauss(length(max(abs(pt.xz)-vec2(1.,.38),0.))*3.);
  float shadow=gauss(length((pt.xz-vec2(.74,-.45))*vec2(.76,1.62)));
  col=vec3(.965,.873,.756)*(.54+.28*light+.23*bands+.17*holes);
  col-=vec3(.24,.21,.17)*smoothstep(.68,.776,holes);
  col*=1.-top*(.63*ao*landing+.29*shadow);
  col+=top*honey*.27*gauss((pt.z+.26)*4.)*gauss((pt.x-1.42)*1.7);
  alpha=1.;
 }
 gl_FragColor=vec4(col+grain(),alpha);
}
`,
    materialFragment =
      commonGLSL +
      `
 uniform float kind,bloom;
 varying vec3 pt,viewP;
 varying vec2 st;
 void main(){
   st=uv;pt=position;
   if(kind==1.){
    float u=uv.y;
    pt.xy*=.5+.5*bloom;
    pt.z+=u*(1.-bloom)*1.38;
    pt.z+=u*u*(sin(time+position.x*2.)*.071+pointer.x*.22);
   }
   vec4 mv=modelViewMatrix*vec4(pt,1.);
   viewP=mv.xyz;
   gl_Position=projectionMatrix*mv;
 }`;
  function createIngredients(e, t) {
    let n = [new Group(), new Group(), new Group()],
      r = n.map(() => ({ value: 1 }));
    function i(t, n = t) {
      return new ShaderMaterial({
        uniforms: { ...e, kind: { value: t }, amount: r[n] },
        vertexShader: materialFragment,
        fragmentShader: commonGLSL + materialVertex,
        side: 2,
        transparent: !0,
        forceSinglePass: !0,
      });
    }
    let a = t ? 36 : 68,
      o = Math.PI,
      s = Math.cos,
      c = Math.sin,
      l = i(0),
      u = new Mesh(new SphereGeometry(1, a, a), l);
    (u.scale.set(1.09, 1.14, 1.09), n[0].add(u));
    let d = new ParametricGeometry(
      (e, t, n) => {
        let r = 2 * e - 1,
          i = t * o * 3.79 + 0.51,
          a = 1.52 + 0.21 * s(i * 1.53) + 0.066 * r * r;
        n.set(s(i) * a, (t - 0.5) * 3.73 + 0.29 * r + 0.15 * c(2 * i), c(i) * a);
      },
      18,
      a * 3,
    );
    n[0].add(new Mesh(d, l));
    let f = i(3, 0);
    for (let e = 0; e < 2; e++) {
      let t = new Mesh(
        new ParametricGeometry(
          (t, n, r) => {
            let i = 2 * t - 1;
            r.set(
              n * (e ? -1.24 : 1.51),
              1.03 + c(n * 1.94) * 0.65 + i * 0.37 * c(o * n),
              0.41 * c(o * n) - 0.32 * i * i * c(o * n),
            );
          },
          22,
          a,
        ),
        f,
      );
      ((t.rotation.z = e ? 0.19 : -0.15), n[0].add(t));
    }
    let p = i(1);
    for (let e = 0; e < 15; e++) {
      let t = Math.floor(e / 5),
        r = (e * 2 * o) / 5 + t * 0.69,
        i = 2.14 - t * 0.49 + 0.21 * c(e * 7),
        s = new Mesh(
          new ParametricGeometry(
            (n, r, a) => {
              let s = 2 * n - 1,
                l = c(17 * s + 3 * r + e) + 0.41 * c(48 * s - 4 * r),
                u = (0.69 + 0.14 * t) * Math.max(0, c(o * r ** 1.65)) ** 0.64,
                d = 0.13 * r * r * l,
                f = i * (r + 0.046 * l * r * r + 0.08 * s * s * r),
                p = (s * u + 0.15 * c(4 * r + e) * r) * i * 0.56,
                m =
                  0.62 * c(o * r) -
                  r * r * 0.81 +
                  t * 0.72 * r +
                  0.37 * s * s * r +
                  d +
                  0.19 * c(2 * s + e) * r;
              a.set(f, p, m);
            },
            a,
            Math.floor(a * 0.65),
          ),
          p,
        );
      ((s.rotation.z = r), n[1].add(s));
    }
    let m = i(2);
    for (let e = 0; e < 11; e++) {
      let t = new ParametricGeometry(
        (t, n, r) => {
          let i = n * 5.22 + e * 0.58 + 0.33 * c(6 * n),
            a = 0.78 + 0.51 * s(4.8 * n + e * 0.84) + (e % 2) * 0.35,
            l = (t - 0.5) * Math.max(0, c(o * n)) ** 0.51 * (0.36 + (e % 3) * 0.51);
          r.set((a + l) * s(i), 4.86 * (n - 0.5) + 0.47 * c(i) + 0.32 * l, (a + l) * c(i) + l * 0.82);
        },
        24,
        a * 2,
      );
      n[2].add(new Mesh(t, m));
    }
    return {
      groups: n,
      amounts: r,
      stone: new Mesh(new CylinderGeometry(2.49, 2.49, 2.8, 112), i(4, 0)),
    };
  }

  // Cria a cena WebGL 2. O controlador chama frame com o progresso normalizado entre 0 e 1.
  function Qc(canvas) {
    let context = canvas.getContext(`webgl2`, {
      alpha: !1,
      antialias: !0,
      powerPreference: `high-performance`,
    });
    if (!context) throw Error(`WebGL2 unavailable`);
    let renderer = new WebGLRenderer({ canvas: canvas, context: context, antialias: !0, alpha: !1 }),
      compact = isPortrait() || navigator.hardwareConcurrency <= 4,
      scene = new Scene(),
      camera = new PerspectiveCamera(33, 1, 0.08, 65),
      uniforms = {};
    for (let e of `time progress day beam entry focus energy darkness iris depth swirl whiteout markY spread inkAlpha tension orbAlpha drawScale pull dust halo density morph vortex mist mode speed bloom landing`.split(
      ` `,
    ))
      uniforms[e] = { value: 0 };
    for (let e of [`viewport`, `pointer`, `center`, `markSize`]) uniforms[e] = { value: new Vector2() };
    ((uniforms.product = { value: new Matrix4() }),
      (uniforms.nozzle = { value: new Vector3() }),
      (uniforms.lettering = { value: createLabelTexture(!1, compact) }));
    let backdrop = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: uniforms,
        depthTest: !1,
        depthWrite: !1,
        vertexShader: `varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position,1.);}`,
        fragmentShader: commonGLSL + letteringGLSL + backgroundFragment,
      }),
    );
    ((backdrop.renderOrder = -10), (backdrop.frustumCulled = !1));
    let amber = new Mesh(
        new SphereGeometry(1, compact ? 112 : 208, compact ? 80 : 144),
        new ShaderMaterial({
          uniforms: uniforms,
          vertexShader: commonGLSL + amberVertex,
          fragmentShader: commonGLSL + letteringGLSL + amberFragment,
          transparent: !0,
        }),
      ),
      flacon = createBottle(uniforms, compact),
      { bottle: bottle, cap: cap, pump: pump } = flacon,
      { groups: ingredients, amounts: strengths, stone: pedestal } = createIngredients(uniforms, compact),
      dust = createDust(uniforms, compact),
      cloud = createParticleCloud(uniforms, flacon.parts, ingredients, compact);
    (scene.add(backdrop, amber, bottle, dust, cloud, ...ingredients, pedestal),
      (dust.renderOrder = 4),
      (cloud.renderOrder = 3),
      (pedestal.renderOrder = -2));
    let width = innerWidth,
      height = innerHeight,
      qualityStep = 0;
    let frameTotal = 0,
      sampled = 0,
      fastWindows = 0,
      settlingFrames = 12;
    const scales = [1, 0.9, 0.81, 0.73, 0.66];
    // O canvas acompanha a barra do navegador imediatamente. Redimensionar a
    // memória da GPU é mais caro e só acontece após estabilizar a altura.
    function resize(w, h, allocate = true) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      camera.aspect = width / height;
      if (!allocate) return;
      const ideal = Math.min(
        devicePixelRatio || 1,
        compact ? 1.65 : 1.7,
        Math.sqrt(3200000 / (width * height)),
      );
      const ratio = Math.max(Math.min(0.8, ideal), ideal * scales[qualityStep]);
      if (
        canvas.width !== Math.floor(width * ratio) ||
        canvas.height !== Math.floor(height * ratio) ||
        !uniforms.viewport.value.x
      ) {
        renderer.setDrawingBufferSize(width, height, ratio);
        renderer.getDrawingBufferSize(uniforms.viewport.value);
        uniforms.drawScale.value = ratio * Math.min(1.36, Math.max(0.74, height / 870));
        settlingFrames = 10;
        frameTotal = sampled = 0;
      }
    }
    // Orçamento com histerese. Só a resolução do quadro é ajustada.
    // Geometria, texturas e cada uma das partículas continuam intactas.
    function accountForFrame(dt) {
      if (settlingFrames > 0) {
        settlingFrames--;
        return;
      }
      if (dt <= 0 || dt >= 0.115) return;
      frameTotal += dt;
      if (++sampled < 32) return;
      const average = frameTotal / sampled;
      sampled = frameTotal = 0;
      fastWindows = average < 0.0185 ? fastWindows + 1 : 0;
      if (average > 0.024 && qualityStep < scales.length - 1) {
        qualityStep = Math.min(scales.length - 1, qualityStep + (average > 0.038 ? 2 : 1));
      } else if (fastWindows >= 7 && qualityStep > 0) {
        qualityStep--;
        fastWindows = 0;
      } else return;
      resize(width, height);
    }
    resize(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight);
    // A primeira passagem por um capítulo não precisa compilar um novo material.
    const ready = renderer
      .compileAsync(scene, camera)
      .then(() => {
        renderer.initTexture(uniforms.lettering.value);
        renderer.initTexture(flacon.glass.material.uniforms.label.value);
      })
      .catch(() => {
        /* O renderer ainda pode preparar os materiais sob demanda. */
      });
    let projection = new Vector3(),
      target = new Vector3(),
      leaders = Array.from(document.querySelectorAll(`.guides path`)),
      dots = Array.from(document.querySelectorAll(`.guides circle`)),
      anchors = [
        [1.05, -1.46, 0.56],
        [-0.43, 1.86, 0.39],
        [-0.87, -0.89, 0.616],
      ],
      callouts = Array.from(document.querySelectorAll(`.callout`));

    // A sequência é reversível. Cada faixa de progresso controla a câmera e a intensidade dos efeitos.
    function renderFrame({
      p: progress,
      t: time,
      dt: delta,
      intro: intro,
      mx: mouseX,
      my: mouseY,
      spin: spin,
      velocity: angularVelocity,
      shot: sprayTime,
      still: still,
    }) {
      if (!still) accountForFrame(delta);
      let portrait = isPortrait(),
        aspect = width / height,
        ramp = (e, t) => smoothstep(e, t, progress),
        cue = (t, n, r, a) => envelope(t, n, r, a, progress),
        day = daylight(progress),
        closeUp = cue(0.365, 0.43, 0.468, 0.529),
        lift = cue(0.384, 0.427, 0.433, 0.466),
        flash = cue(0.461, 0.502, 0.503, 0.54),
        essence = cue(0.479, 0.53, 0.72, 0.794),
        vortex = cue(0.725, 0.784, 0.798, 0.824),
        atomizer = cue(0.792, 0.812, 0.815, 0.844),
        purchase = ramp(0.855, 0.92),
        landing = ramp(0.882, 0.932),
        energy =
          cue(0.797, 0.81, 0.831, 0.873) +
          smoothstep(0, 0.39, sprayTime) * (1 - smoothstep(1.65, 2.34, sprayTime)),
        spread = ramp(0.01, 0.16),
        tension = cue(0.065, 0.162, 0.179, 0.218);
      ((uniforms.energy.value = energy),
        (uniforms.time.value = time),
        (uniforms.progress.value = progress),
        (uniforms.entry.value = intro),
        (uniforms.day.value = day),
        (uniforms.beam.value = cue(0.258, 0.311, 0.369, 0.483)),
        (uniforms.focus.value = closeUp + flash * 3),
        (uniforms.depth.value = essence),
        (uniforms.swirl.value = vortex),
        (uniforms.whiteout.value = 1.05 * flash + 0.66 * cue(0.797, 0.81, 0.811, 0.825)),
        (uniforms.iris.value = cue(0.569, 0.607, 0.63, 0.67)),
        (uniforms.darkness.value = cue(0.031, 0.153, 0.2, 0.289)),
        uniforms.pointer.value.set(mouseX, mouseY));
      const shortPortrait = portrait ? smoothstep(0.51, 0.83, aspect) : 0;
      let typeWidth = portrait ? 0.913 - 0.065 * shortPortrait : Math.min(0.81, 1.62 / aspect);
      (uniforms.markSize.value.set(
        typeWidth * (1 + 0.25 * spread),
        typeWidth * aspect * 0.25 * (1 + 0.25 * spread),
      ),
        (uniforms.markY.value = portrait
          ? Math.min(0.737, 0.715 + Math.max(0, aspect - 0.49) * 0.26)
          : 0.552),
        (uniforms.inkAlpha.value = (1 - ramp(0.046, 0.151)) * intro),
        (uniforms.spread.value = spread),
        (uniforms.orbAlpha.value = (1 - ramp(0.145, 0.198)) * intro),
        (uniforms.tension.value = tension),
        (uniforms.dust.value = (day ? 0.58 : 1) * intro * (1 - 0.43 * spread + 0.41 * essence)),
        (uniforms.halo.value = (1 - ramp(0.08, 0.159) + 0.66 * essence) * intro),
        (uniforms.pull.value = cue(0.02, 0.154, 0.181, 0.29)));
      let orbit =
          cue(0.287, 0.375, 0.39, 0.468) * 0.235 - 0.22 * lift + 0.13 * essence * Math.sin(progress * 50),
        distance =
          10.2 -
          1.22 * cue(0.01, 0.15, 0.185, 0.28) -
          3.47 * closeUp -
          4.11 * flash -
          1.57 * vortex -
          5.88 * atomizer;
      camera.fov = 33 - 6 * closeUp - 8 * flash + 9 * vortex + 2 * day;
      let viewHeight = 2 * distance * Math.tan((camera.fov * Math.PI) / 360),
        viewWidth = viewHeight * aspect,
        cameraElevation = 0.08 * closeUp + 0.042 * day + 0.031 * essence;
      (camera.position.set(
        distance * Math.sin(orbit),
        distance * cameraElevation,
        distance * Math.cos(orbit),
      ),
        target.set(0, 0, 0),
        camera.lookAt(target),
        camera.rotateZ(0.051 * closeUp - 0.11 * vortex + 0.018 * essence * Math.sin(progress * 53)),
        camera.updateProjectionMatrix(),
        camera.updateMatrixWorld(),
        (amber.visible = uniforms.orbAlpha.value > 0.001),
        amber.visible &&
          (amber.scale.setScalar(
            Math.min(portrait ? 1.14 - 0.105 * shortPortrait : 1.406, aspect * 1.86) *
              (1 + 0.175 * spread) *
              (0.008 + 0.992 * intro),
          ),
          amber.position.set(
            mouseX * 0.073,
            (portrait ? 0.043 - 0.014 * shortPortrait : uniforms.markY.value - 0.5) * viewHeight * intro +
              0.025 * Math.sin(time * 0.63) +
              mouseY * 0.064,
            0,
          ),
          amber.rotation.set(
            0.067 * Math.cos(time * 0.23) + mouseY * 0.13,
            time * 0.057 + mouseX * 0.16,
            -0.14,
          ),
          projection.copy(amber.position).project(camera),
          uniforms.center.value.set(projection.x * 0.5 + 0.5, projection.y * 0.5 + 0.5)));
      let reveal = cue(0.246, 0.318, 0.49, 0.516) + ramp(0.808, 0.823),
        objectScale = portrait ? Math.min(0.794 - 0.042 * shortPortrait, aspect * 1.76) : 1,
        shopScale = portrait ? Math.min(0.504, aspect * 1.09) : 0.92,
        scale = objectScale * (1 - day) + day * (shopScale + 0.074 * (1 - purchase));
      bottle.scale.setScalar(scale);
      let bottleX = day * viewWidth * (portrait ? 0 : 0.217 - 0.414 * purchase),
        bottleY = portrait ? 0.046 * viewHeight : 0;
      ((bottleY += day * (portrait ? viewHeight * (0.057 + 0.105 * purchase) : 0.23 - 0.33 * landing)),
        (bottleY -= 1.57 * lift * scale + 0.99 * atomizer * scale),
        bottle.position.set(bottleX, bottleY, 0));
      let rotation =
        0.85 * (1 - ramp(0.228, 0.335)) -
        0.45 * cue(0.31, 0.377, 0.389, 0.46) +
        0.24 * lift +
        0.242 * purchase;
      (bottle.rotation.set(
        0.038 * closeUp,
        spin + rotation + mouseX * 0.087 + 0.036 * Math.sin(time * 0.46),
        0,
      ),
        (cap.position.y = 1.48 * lift + energy * 3.28),
        (cap.visible = energy < 0.88),
        (pump.position.y =
          -0.085 * (cue(0.81, 0.823, 0.833, 0.848) + envelope(0.37, 0.52, 0.68, 1, sprayTime))),
        (flacon.sway.value =
          Math.max(-0.11, Math.min(0.11, angularVelocity * 0.018)) + 0.007 * Math.sin(time * 1.67)),
        (flacon.reveal.value = reveal),
        (bottle.visible = reveal > 0.001),
        bottle.updateMatrixWorld(!0),
        flacon.orientation.value.setFromMatrix4(bottle.matrixWorld),
        flacon.orientation.value.multiplyScalar(1 / scale),
        uniforms.product.value.copy(bottle.matrixWorld),
        uniforms.nozzle.value.set(0, 1.716 + pump.position.y, 0.22).applyMatrix4(bottle.matrixWorld),
        (uniforms.landing.value = landing),
        (pedestal.visible = progress > 0.857),
        pedestal.position.set(bottleX, -1.98 * scale + bottleY - 1.41 - (1 - landing) * 3.85, 0),
        pedestal.scale.set(portrait ? 0.53 : 1, 1, portrait ? 0.53 : 1),
        leaders.length &&
          !portrait &&
          progress > 0.307 &&
          progress < 0.402 &&
          anchors.forEach(([e, t, n], r) => {
            let i = projection.set(e, t, n).applyMatrix4(bottle.matrixWorld).project(camera),
              a = (i.x * 0.5 + 0.5) * width,
              o = (0.5 - i.y * 0.5) * height,
              s = r !== 0,
              c = width * (s ? 0.291 : 0.713),
              u = height * [0.762, 0.266, 0.681][r];
            (leaders[r].setAttribute(`d`, `M ${a},${o} L ${(c + a) / 2},${u} H ${c}`),
              dots[r].setAttribute(`cx`, String(a)),
              dots[r].setAttribute(`cy`, String(o)),
              (callouts[r].style.cssText =
                `top:` + u + `px;left:` + c + `px;transform:translate(` + (s ? `-100%` : `0`) + `,-50%)`));
          }),
        (uniforms.bloom.value = ramp(0.566, 0.639)));
      let noteOpacity = [
        cue(0.508, 0.538, 0.556, 0.59),
        cue(0.564, 0.597, 0.623, 0.657),
        cue(0.632, 0.666, 0.712, 0.758),
      ];
      (ingredients.forEach((e, t) => {
        if (((e.visible = noteOpacity[t] > 0.006), !e.visible)) return;
        let n = (progress - [0.543, 0.609, 0.681][t]) * 15;
        ((strengths[t].value = noteOpacity[t]),
          e.position.set(
            portrait ? 0 : viewWidth * 0.159 - 0.62 * n,
            (portrait ? 0.61 : 0) + 0.07 * Math.sin(time) + mouseY * 0.13,
            1.78 * n,
          ),
          e.scale.setScalar(
            (portrait ? Math.min(0.8, aspect * 1.16) : 1.04) * (0.68 + 0.32 * noteOpacity[t]),
          ),
          e.rotation.set(
            -0.29 + 0.4 * n + mouseY * 0.13,
            (t === 1 ? 0.36 : 1.45) * n + mouseX * 0.19 + 0.13 * Math.sin(time * 0.4),
            [0.48, -0.21, -0.6][t] + 0.23 * n,
          ));
      }),
        (uniforms.morph.value = ramp(0.117, 0.303)),
        (uniforms.vortex.value = ramp(0.712, 0.822)),
        (uniforms.speed.value = cue(0.738, 0.781, 0.8, 0.819)),
        (uniforms.mist.value = sprayTime > 0 ? Math.max(0, (sprayTime - 0.45) / 1.64) : ramp(0.81, 0.884)),
        (uniforms.mode.value = progress < 0.5 ? 0 : progress < 0.808 ? 1 : 2),
        (uniforms.density.value =
          cue(0.127, 0.175, 0.259, 0.323) +
          cue(0.701, 0.754, 0.8, 0.808) +
          cue(0.811, 0.816, 0.866, 0.884) +
          +(sprayTime > 0.45 && sprayTime < 2.26)),
        (cloud.visible = uniforms.density.value > 0.001),
        (cloud.material.blending = uniforms.mode.value === 2 ? 1 : 2),
        renderer.render(scene, camera));
    }
    function dispose() {
      (scene.traverse((e) => {
        (e instanceof Mesh || e instanceof Points) &&
          (e.geometry.dispose(), e.material.uniforms.label?.value.dispose(), e.material.dispose());
      }),
        uniforms.lettering.value.dispose(),
        renderer.dispose());
    }
    return { frame: renderFrame, dispose, resize, ready };
  }
  window.Ether3D = { world: Qc, markPaths: de };
})();
