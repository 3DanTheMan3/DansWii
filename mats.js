'use strict';
/* Real surfaces: colour, bumps, roughness and shade for every material, painted by the graphics chip when a place first needs them, so there is nothing to download.
   Two stacks of pictures: A holds colour (.5 = unchanged) and the shade in the hollows, B holds the slopes of the bumps, roughness and a mask. Every picture repeats without a seam. */
const Mats = {
  L: ['wood', 'cloth', 'denim', 'knit', 'leather', 'brushed', 'rubber', 'stone', 'plaster', 'concrete', 'clay', 'marble', 'asphalt', 'sand', 'snow', 'dirt', 'grass', 'steel', 'skin', 'velvet', 'leaf', 'strand', 'bark', 'micro'],
  /* which pictures each material number needs */
  of: { 0: [23], 1: [23, 5], 2: [6], 3: [23], 4: [0], 5: [1], 6: [4], 7: [20], 8: [16], 9: [7], 10: [18], 12: [5], 13: [23], 14: [12], 15: [13], 17: [14], 18: [2], 19: [3], 20: [0], 21: [11], 22: [19], 23: [8], 24: [0], 25: [23], 26: [10], 27: [11], 28: [16, 13], 30: [17], 31: [9], 32: [10], 33: [7], 34: [7], 35: [15], 36: [22], 37: [21] },
  n: 512, done: 0, want: 0, ok: false,
  FS: `#version 300 es
precision highp float;precision highp int;in vec2 u;layout(location=0) out vec4 oA;layout(location=1) out vec4 oB;const int uL=LAYER;
uvec2 pc(uvec2 v){v=v*1664525u+1013904223u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;return v;}
vec2 h(ivec2 c,ivec2 p,int s){c=((c%p)+p)%p;return vec2(pc(uvec2(c+ivec2(s*57+3,s*131+7)))&65535u)/65535.;}
float g(vec2 q,ivec2 p,int s){vec2 i=floor(q),f=q-i,w=f*f*f*(f*(f*6.-15.)+10.);ivec2 c=ivec2(i);
#define K(a,b) dot(normalize(h(c+ivec2(a,b),p,s)-.5+1e-5),f-vec2(a,b))
return 1.45*mix(mix(K(0,0),K(1,0),w.x),mix(K(0,1),K(1,1),w.x),w.y);}
float gn(vec2 v,int a,int b,int s){return g(v*vec2(a,b),ivec2(a,b),s);}
float fb(vec2 v,int a,int b,int o,int s){float r=0.,k=.5;for(int i=0;i<o;i++){r+=gn(v,a,b,s+i)*k;k*=.5;a*=2;b*=2;}return r;}
/* nearest and second nearest scattered point, and the number of the nearest */
vec4 wo(vec2 v,int a,int b,int s){vec2 q=v*vec2(a,b),i=floor(q),f=q-i;ivec2 c=ivec2(i),p=ivec2(a,b);float d1=9.,d2=9.;vec2 id=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 r=h(c+ivec2(x,y),p,s),e=vec2(x,y)+r*.9+.05-f;float d=dot(e,e);if(d<d1){d2=d1;d1=d;id=h(c+ivec2(x,y),p,s+19);}else if(d<d2)d2=d;}return vec4(sqrt(d1),sqrt(d2),id);}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
/* one blade or leaf in each cell: distance along and across it */
vec4 stroke(vec2 v,int n,int s,float len,float wid){vec2 q=v*float(n),i=floor(q),f=q-i;ivec2 c=ivec2(i),p=ivec2(n);vec4 b=vec4(-1,0,0,0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 k=c+ivec2(x,y);vec2 r=h(k,p,s),z=h(k,p,s+5),e=f-vec2(x,y)-r;float an=z.x*6.2832,ca=cos(an),sa=sin(an);vec2 t=vec2(e.x*ca+e.y*sa,-e.x*sa+e.y*ca);t.y+=t.x*t.x*(z.y-.5)*.9;float a=t.x/len,w=wid*sqrt(max(0.,1.-a*a))*(1.-.45*a);if(abs(a)<1.&&abs(t.y)<w){float ht=z.y*.75+.25*(1.-abs(t.y)/w);if(ht>b.x)b=vec4(ht,z.x,t.y/w,a);}}return b;}
/* height of the surface, for every material. x: height, y z w: helpers for its colour */
vec4 H(vec2 v){float a,b,c,d;
if(uL==0){a=fb(v+vec2(0.,.02*gn(v,2,3,1)),1,4,2,2)*1.5+gn(v,3,14,5)*.16;d=v.y*11.+a*2.6;d-=floor(d);b=ss(0.,.72,d)*(1.-ss(.86,1.,d));c=gn(v,5,190,7)*.6+gn(v,11,330,8)*.4;d=ss(.3,.62,gn(v,26,240,11))*(.35+.65*b);return vec4(c*.12-d*.75-b*.16,b,c,d);}
if(uL==1){vec2 q=v*64.;ivec2 k=ivec2(floor(q));float o=float((k.x+k.y)&1);vec2 f=abs(q-floor(q)-.5)*2.;a=mix((1.-f.x*f.x)*(1.-.45*f.y*f.y),(1.-f.y*f.y)*(1.-.45*f.x*f.x),o);b=h(ivec2(o>.5?k.y:k.x,o>.5?900:700),ivec2(1024),3).x;c=fb(v,5,5,3,4);return vec4(a+.15*gn(v,140,140,9),a,b,c);}
if(uL==2){vec2 q=v*vec2(64.,64.);float r=floor(q.y),x=q.x+r/3.,t=fract(x);a=1.-pow(abs(t-.5)*2.,2.);a*=1.-.35*pow(abs(fract(q.y)-.5)*2.,3.);b=ss(.32,.55,gn(v,64,40,3)+.25*(1.-a));c=fb(v,4,7,3,6);return vec4(a+.2*gn(v,180,180,8),a,b,c);}
if(uL==3){vec2 q=v*vec2(22.,30.);float x=fract(q.x)-.5,y=fract(q.y-abs(x)*1.25),l=abs(abs(x)-.25)*4.;a=sqrt(max(0.,1.-l*l*.95))*(.45+.55*sin(y*3.14159));a*=ss(0.,.1,.5-abs(x));b=gn(v,120,60,4);c=fb(v,6,6,2,5);return vec4(a+.12*b,a,b,c);}
if(uL==4){vec4 w=wo(v+.012*vec2(gn(v,9,9,1),gn(v,9,9,2)),34,34,3),x=wo(v,85,85,6);a=ss(0.,.34,w.y-w.x);b=ss(0.,.4,x.y-x.x);c=fb(v,4,4,3,8);d=ss(.13,.05,wo(v,46,46,9).x);return vec4(a*.7+b*.3-d*.4,a*b,c,w.z);}
if(uL==5){a=gn(v,2,300,1)*.5+gn(v,5,420,2)*.4+gn(v,1,90,3)*.4;b=ss(.42,.6,gn(v,3,170,5));c=fb(v,3,4,3,7);return vec4(a-.7*b,a,b,c);}
if(uL==6){vec4 w=wo(v,70,70,1);a=1.-ss(.1,.62,w.x);b=fb(v,6,6,3,3);return vec4(a*.7+gn(v,170,170,4)*.4,a,b,w.z);}
if(uL==7){vec2 q=v+.03*vec2(fb(v,3,3,3,1),fb(v,3,3,3,5));a=fb(q,3,3,5,8);b=1.-abs(gn(q,4,4,14))*2.;c=ss(.955,1.,b)*ss(.02,.3,gn(v,5,5,15))*.7;d=gn(v,130,130,17);vec4 w=wo(q,60,60,18);float p=ss(.2,.05,w.x)*step(.62,w.z);return vec4(a*3.2-c*1.6+d*.22-p*.7,a,c+p*.6,d+(w.w-.5)*.6);}
if(uL==8){vec2 q=v+.05*vec2(gn(v,3,3,1),gn(v,3,3,2));a=fb(q,4,9,4,3);b=gn(v,150,150,6);c=ss(.1,.5,gn(q,7,16,8));d=fb(v,2,2,3,10);return vec4(a*1.6+c*.35+b*.16,b,c,d);}
if(uL==9){a=fb(v,3,3,5,1);vec4 w=wo(v,30,30,4),x=wo(v,75,75,7);b=ss(.2,.06,w.x)*step(.72,w.z)+.6*ss(.26,.08,x.x)*step(.66,x.z);c=gn(v,190,190,9);d=fb(v+vec2(0.,.06*gn(v,4,2,12)),7,2,3,11);return vec4(a*.7-b*1.5+c*.2,a,b,c*.5+d);}
if(uL==10){a=fb(v,6,8,4,1);vec4 w=wo(v,80,80,4);b=ss(.22,.07,w.x)*step(.6,w.z);c=gn(v,200,200,6);d=gn(v,9,70,8);return vec4(a*1.1-b*.9+c*.35+d*.2,a,b,c);}
if(uL==11){vec2 q=v+.16*vec2(fb(v,2,2,4,1),fb(v,2,2,4,6));a=1.-abs(gn(q,2,3,11))*2.;b=1.-abs(gn(q,5,4,12))*2.;c=fb(q,3,3,4,13);d=pow(max(a,0.),13.)+.45*pow(max(b,0.),18.);return vec4(-.04*d,d,c,gn(v,160,160,3));}
if(uL==12){vec4 w=wo(v,62,62,1),x=wo(v,130,130,3);a=1.-ss(.12,.6,w.x);b=1.-ss(.1,.6,x.x);c=fb(v,3,3,3,5);return vec4(a*.9*(.5+.5*w.w)+b*.35,w.z,c,x.z);}
if(uL==13){vec2 q=v+.035*vec2(gn(v,3,3,1),gn(v,4,2,2));a=sin((q.y*9.+.55*gn(v,3,2,4))*6.28318)*.5+.5;a=pow(a,1.5);b=gn(v,230,230,6);c=fb(v,3,3,4,8);d=wo(v,120,120,10).z;return vec4(a*1.7+c*1.3+b*.32,a,c,b*.5+d-.5);}
if(uL==14){a=fb(v,3,3,5,1);b=gn(v,210,210,4);c=step(.975,h(ivec2(floor(v*256.)),ivec2(256),5).x);return vec4(a*3.+b*.12,a,b,c);}
if(uL==15){a=fb(v,4,4,5,1);vec4 w=wo(v,17,17,4),x=wo(v,48,48,6);b=(1.-ss(.1,.36,w.x))*step(.74,w.z);c=(1.-ss(.12,.44,x.x))*step(.5,x.z);d=gn(v,170,170,8);return vec4(a*2.4+b*2.+c*.8+d*.3,a,max(b,c*.7),d+w.w-.5);}
if(uL==16){vec4 s=stroke(v,44,1,1.05,.13),t=stroke(v+.37,58,9,.95,.12),r=stroke(v+.71,32,17,1.1,.12);float z=.18+.1*gn(v,60,60,3);vec4 k=vec4(z,.5,0,0);if(r.x>0.)k=vec4(.2+r.x*.35,r.y,r.z,r.w);if(t.x>0.&&t.x*.6+.2>k.x)k=vec4(.2+t.x*.6,t.y,t.z,t.w);if(s.x>0.&&s.x*.8+.2>k.x)k=vec4(.2+s.x*.8,s.y,s.z,s.w);return vec4(k.x*2.2,k.x,k.y,fb(v,3,3,3,24));}
if(uL==17){a=fb(v,3,5,5,1);b=ss(.04,.2,a+.35*gn(v,16,20,4)+.15*gn(v,60,60,5));c=gn(v,150,150,7);d=gn(v,14,2,9);return vec4(-b*.5+c*(.1+.5*b)+a*.3,b,c,d);}
if(uL==18){vec4 w=wo(v,80,80,2);a=ss(.0,.3,w.x);b=fb(v,4,4,4,4);c=wo(v,38,38,7).y-wo(v,38,38,7).x;return vec4(a*.6+ss(0.,.3,c)*.3,a,b,c);}
if(uL==19){a=gn(v,190,120,1)*.6+gn(v,240,240,2)*.5;b=fb(v,4,3,4,4);c=gn(v,40,14,6);return vec4(a+c*.3,a,b,c);}
if(uL==20){vec4 s=stroke(v,13,1,.95,.42),t=stroke(v+.43,15,9,.9,.42),r=stroke(v+.77,11,17,1.,.44);vec4 k=vec4(.05,.5,0,0);if(r.x>0.)k=vec4(.15+r.x*.3,r.yzw);if(t.x>0.&&t.x*.55+.2>k.x)k=vec4(.2+t.x*.55,t.yzw);if(s.x>0.&&s.x*.8+.2>k.x)k=vec4(.2+s.x*.8,s.yzw);float rb=ss(.16,.0,abs(k.z)),sv=ss(.55,1.,sin(k.w*24.+abs(k.z)*7.));return vec4(k.x*2.8-rb*.22-sv*.08,k.x,k.y,rb+.4*sv);}
if(uL==21){a=gn(v,90,3,1)*.6+gn(v,200,5,2)*.5;b=gn(v,24,2,4);c=gn(v,250,9,6);return vec4(a+b*.7+c*.3,a,b,c);}
if(uL==22){vec2 q=v+vec2(.035*gn(v,4,5,1)+.012*gn(v,14,16,2),0.);a=1.-abs(gn(q,13,3,3))*2.;b=1.-abs(gn(q,22,7,4))*2.;c=ss(.45,.98,a)+.55*ss(.55,.98,b);d=fb(v,9,30,3,6);return vec4(-c*1.5+d*.8+gn(v,110,60,9)*.2,min(c,1.),d,gn(v,3,3,12));}
a=gn(v,24,24,1);b=gn(v,90,90,2);c=fb(v,3,3,4,4);return vec4(a*.5+b*.25,a,b,c);}
void main(){float e=1./512.;vec4 t=vec4(0),w=t;for(int i=0;i<3;i++){t=H(u+vec2(i==0?e:0.,i==1?e:0.));w[i]=t.x;}float hx=w.x-t.x,hy=w.y-t.x;vec3 c=vec3(1);float k=1.,r=.5,sh=1.,m=0.;float a=t.y,b=t.z,d=t.w;
if(uL==0){c=mix(vec3(1.13,1.09,1.03),vec3(.7,.58,.47),a*.78)*(1.+.13*b)*(1.-.4*d);k=.55;r=.46+.12*a+.2*d-.08*b;sh=1.-.35*d;}
else if(uL==1){c=vec3(.86+.2*a+.13*(b-.5)+.1*d);k=.5;r=.62-.12*a;sh=.72+.28*a;}
else if(uL==2){c=mix(vec3(1.06,1.03,1.),vec3(1.65,1.6,1.5),b*.55)*(.78+.26*a+.12*d);k=.55;r=.6;sh=.7+.3*a;}
else if(uL==3){c=vec3(.66+.44*a+.08*b+.1*d);k=.8;r=.66-.1*a;sh=.5+.5*a;}
else if(uL==4){c=vec3(.76+.28*a+.16*b)*mix(vec3(1.04,1.,.96),vec3(.96,1.,1.04),d);k=.6;r=.56-.2*a+.1*b;sh=.6+.4*a;}
else if(uL==5){c=vec3(.99+.1*a+.1*d-.12*b);k=.3;r=.5+.2*a+.25*b+.12*d;}
else if(uL==6){c=vec3(.92+.1*a+.14*b);k=.5;r=.55-.14*a+.1*b;sh=.8+.2*a;}
else if(uL==7){c=vec3(1.02+a*.46+d*.16)*mix(vec3(1.04,1.01,.96),vec3(.97,1.,1.04),ss(-.2,.2,a))*(1.-.36*b);k=.24;r=.52-a*.35+.2*b;sh=clamp(1.-.5*b+a*.25,0.,1.);}
else if(uL==8){c=vec3(1.+t.x*.05+d*.22+a*.05)*mix(vec3(1.),vec3(1.03,1.,.95),ss(0.,.3,d));k=.26;r=.5+.08*a-.08*b;sh=clamp(.92+t.x*.12,0.,1.);}
else if(uL==9){c=vec3(1.02+a*.42+d*.2)*(1.-.4*b)*mix(vec3(1.),vec3(1.03,1.,.94),ss(0.,.3,a));k=.28;r=.55-.25*a+.15*b;sh=1.-.6*min(b,1.);}
else if(uL==10){c=vec3(1.02+a*.5+d*.16)*(1.-.35*b)*mix(vec3(1.05,1.,.95),vec3(.94,1.,1.04),ss(-.2,.2,a));k=.3;r=.6;sh=1.-.5*b;}
else if(uL==11){c=mix(vec3(1.03),vec3(.52,.54,.6),clamp(a,0.,1.)*.75)*(1.+b*.32);k=.1;r=.5+.4*a;}
else if(uL==12){c=mix(vec3(.62),vec3(1.38,1.35,1.3),a*a)*(.92+.4*b)*(.8+.3*t.x)*mix(1.,1.25,step(.93,d));k=.5;r=.62-.16*t.x;sh=.55+.5*t.x;}
else if(uL==13){c=vec3(.97+.07*a+b*.3+d*.17);k=.26;r=.6;sh=.88+.12*a;}
else if(uL==14){c=vec3(1.+a*.12)*mix(vec3(.97,.99,1.03),vec3(1.02),ss(-.2,.2,a));k=.14;r=.5+b*.1;m=d;}
else if(uL==15){c=mix(vec3(.97+a*.7),vec3(1.2,1.17,1.1)*(.9+d*.3),b*.6)*(1.+d*.1);k=.22;r=.6-.2*b;sh=clamp(.85+a+b*.3,0.,1.);}
else if(uL==16){c=mix(vec3(.42,.5,.36),vec3(1.32,1.24,1.1),ss(.12,.85,a))*mix(vec3(.86,.98,.9),vec3(1.18,1.05,.74),b*b)*(1.+d*.35);k=.34;r=.62-.2*a;sh=ss(0.,.55,a)*.75+.25;}
else if(uL==17){c=vec3(1.02+b*.05+d*.1);k=.3;r=.38+.3*a+.1*b;m=a;}
else if(uL==18){c=vec3(1.+b*.1)*mix(vec3(1.),vec3(1.06,.97,.94),ss(0.,.3,b));k=.2;r=.5+.12*b;}
else if(uL==19){c=vec3(.94+a*.22+b*.3+d*.16);k=.4;r=.65;sh=.9+.1*a;}
else if(uL==20){c=mix(vec3(.34,.42,.32),vec3(1.22,1.18,1.),ss(.05,.8,a))*mix(vec3(.84,.98,.86),vec3(1.2,1.08,.7),b*b)*(1.+.16*min(d,1.));k=.3;r=.55-.2*a;sh=ss(0.,.6,a)*.8+.2;}
else if(uL==21){c=vec3(.98+a*.4+b*.25+d*.14);k=.5;r=.5+a*.2;sh=.9+.3*a;}
else if(uL==22){c=mix(vec3(1.18,1.12,1.05),vec3(.44,.38,.34),a*.9)*(1.+b*.5+d*.18);k=.24;r=.6;sh=1.-.6*a;}
else{c=vec3(1.+d*.1+a*.03);k=.1;r=.5+.2*d+.1*b;}
oA=vec4(clamp(c*.5,0.,1.),clamp(sh,0.,1.));oB=vec4(clamp(vec2(hx,hy)*512./64.*k*.5+.5,0.,1.),clamp(r,0.,1.),m);}`,
  init() {
    const gl = R.gl; try {
      const n = this.n = R.quality === 'medium' || Math.min(screen.width, screen.height) * (devicePixelRatio || 1) < 500 ? 256 : 512, D = this.L.length; this.lv = Math.log2(n) + 1; this.fb = gl.createFramebuffer();
      const e = gl.getExtension('EXT_texture_filter_anisotropic'), mkA = c => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, this.lv, gl.RGBA8, n, n, D); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (e) gl.texParameterf(gl.TEXTURE_2D_ARRAY, e.TEXTURE_MAX_ANISOTROPY_EXT, 6); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); for (let i = 0; i < D; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, i); gl.viewport(0, 0, n, n); gl.disable(gl.SCISSOR_TEST); gl.clearColor(...c); gl.clear(gl.COLOR_BUFFER_BIT); } gl.clearColor(0, 0, 0, 1); return t; };
      gl.activeTexture(gl.TEXTURE0); this.A = mkA([.5, .5, .5, 1]); this.B = mkA([.5, .5, .5, 0]); this.flush(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.ok = true;
    } catch (x) { console.warn('plain materials', x.message); this.ok = false; this.bad = true; }
  },
  flush() { const gl = R.gl; for (const t of [this.A, this.B]) { gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); } this.dirty = 0; },
  /* bits of the pictures a shape needs, from the material numbers in its corners */
  bits(F) { let b = 0, l = 9; for (let i = 9; i < F.length; i += 12) { const s = F[i]; if (s !== l) { l = s; if (s < -.5) for (const k of this.of[.5 - s | 0] || [23]) b |= 1 << k; else b |= 1 << 23; } } return b; },
  mask(s) { let b = 0; for (const k of this.of[s] || [23]) b |= 1 << k; return b; },
  /* paint what is missing, a few at a time so that nothing stops */
  tick(max = 3) {
    if (this.bad || R.off) return; if (!this.ok) { this.init(); if (!this.ok) return; } let w = this.want & ~this.done; if (!w) { if (this.dirty) this.flush(); return; } const gl = R.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.n, this.n); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.bindVertexArray(R.empty); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    for (let i = 0; i < this.L.length && max > 0; i++) if (w >> i & 1) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.A, 0, i); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, this.B, 0, i); try { const p = R.prog(QVS, this.FS.replace('LAYER', i)); gl.useProgram(p.p); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.useProgram(null); gl.deleteProgram(p.p); } catch (x) { console.warn('plain ' + this.L[i], x.message); } this.done |= 1 << i; max--; this.dirty = 1; }
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, null, 0, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); this.flush();
  },
};
