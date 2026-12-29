/* A small C interface over Recast and Detour (Mikko Mononen, zlib license) for DansWii. Built with clang for WebAssembly without any other library. */
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <float.h>
#include <stdint.h>
#include <new>
#include "Recast.h"
#include "DetourNavMesh.h"
#include "DetourNavMeshBuilder.h"
#include "DetourNavMeshQuery.h"
#include "DetourCommon.h"
#include "DetourObstacleAvoidance.h"
#define X(n) extern "C" __attribute__((export_name(#n)))
extern "C" {
void*memcpy(void*d,const void*s,size_t n){char*a=(char*)d;const char*b=(const char*)s;for(;n>=4&&!(((uintptr_t)a|(uintptr_t)b)&3);n-=4,a+=4,b+=4)*(int*)a=*(const int*)b;while(n--)*a++=*b++;return d;}
void*memset(void*d,int c,size_t n){char*a=(char*)d;while(n&&((uintptr_t)a&3)){*a++=(char)c;n--;}unsigned v=(unsigned char)c;v|=v<<8;v|=v<<16;for(;n>=4;n-=4,a+=4)*(unsigned*)a=v;while(n--)*a++=(char)c;return d;}
void*memmove(void*d,const void*s,size_t n){char*a=(char*)d;const char*b=(const char*)s;if(a<b)return memcpy(d,s,n);while(n--)a[n]=b[n];return d;}
int memcmp(const void*p,const void*q,size_t n){const unsigned char*a=(const unsigned char*)p,*b=(const unsigned char*)q;for(;n--;a++,b++)if(*a!=*b)return*a-*b;return 0;}
int abs(int x){return x<0?-x:x;}
/* blocks in four sizes per doubling, kept in lists once freed */
extern unsigned char __heap_base; static unsigned top=0; static void*bin[128];
static int cls(size_t n){int k=0;size_t s=32;while(s<n){size_t q=s>>2;for(int j=1;j<4;j++)if(s+q*j>=n)return k+j;s<<=1;k+=4;}return k;}
static size_t csz(int k){size_t s=(size_t)32<<(k>>2);return s+(s>>2)*(k&3);}
void*malloc(size_t n){int k=cls(n+16);if(bin[k]){void*p=bin[k];bin[k]=*(void**)p;return p;}size_t s=(csz(k)+15)&~15u;if(!top)top=((unsigned)&__heap_base+15)&~15u;unsigned e=top+s,have=__builtin_wasm_memory_size(0)*65536u;if(e>have&&__builtin_wasm_memory_grow(0,((e-have)>>16)+16)==(size_t)-1)return 0;unsigned p=top;top=e;*(int*)p=k;return(void*)(p+16);}
void free(void*p){if(!p)return;int k=*(int*)((char*)p-16);*(void**)p=bin[k];bin[k]=p;}
static void sw(char*a,char*b,size_t s){while(s--){char t=*a;*a++=*b;*b++=t;}}
void qsort(void*v,size_t n,size_t s,int(*c)(const void*,const void*)){char*a=(char*)v;if(n<2)return;for(size_t i=n/2;i--;)for(size_t r=i;;){size_t k=r*2+1;if(k>=n)break;if(k+1<n&&c(a+k*s,a+(k+1)*s)<0)k++;if(c(a+r*s,a+k*s)>=0)break;sw(a+r*s,a+k*s,s);r=k;}for(size_t e=n-1;e;e--){sw(a,a+e*s,s);for(size_t r=0;;){size_t k=r*2+1;if(k>=e)break;if(k+1<e&&c(a+k*s,a+(k+1)*s)<0)k++;if(c(a+r*s,a+k*s)>=0)break;sw(a+r*s,a+k*s,s);r=k;}}}
void __cxa_pure_virtual(){} int __cxa_atexit(void(*)(void*),void*,void*){return 0;} void*__dso_handle=0;
}
void*operator new(size_t n){return malloc(n);} void operator delete(void*p)noexcept{free(p);} void operator delete(void*p,size_t)noexcept{free(p);}
void*operator new[](size_t n){return malloc(n);} void operator delete[](void*p)noexcept{free(p);} void operator delete[](void*p,size_t)noexcept{free(p);}

/* places that are best avoided for the moment: x z radius cost */
static float gD[4*32];static int gDn=0;
/* the price of a walk: jumps and drops cost a little extra, dangerous places a lot */
struct Way:dtQueryFilter{
 virtual float getCost(const float*a,const float*b,const dtPolyRef,const dtMeshTile*,const dtPoly*,const dtPolyRef,const dtMeshTile*,const dtPoly*c,const dtPolyRef,const dtMeshTile*,const dtPoly*)const override{float d=dtVdist(a,b),k=getAreaCost(c->getArea()),r=d*k;if(c->getType()==DT_POLYTYPE_OFFMESH_CONNECTION)r+=c->getArea()==2?2.5f:.8f;
  for(int i=0;i<gDn;i++){const float*q=gD+i*4;float dx=b[0]-a[0],dz=b[2]-a[2],l=dx*dx+dz*dz,t=l>0?((q[0]-a[0])*dx+(q[1]-a[2])*dz)/l:0;t=t<0?0:t>1?1:t;float ex=a[0]+dx*t-q[0],ez=a[2]+dz*t-q[1];if(ex*ex+ez*ez<q[2]*q[2])r+=q[3];}return r;}
};
static dtNavMesh*gN=0;static dtNavMeshQuery*gQ=0;static Way gF;static dtObstacleAvoidanceQuery*gO=0;static dtPolyRef gP[512];static unsigned gR=12345;
static float rnd(){gR=gR*1664525u+1013904223u;return(float)(gR>>8)/16777216.f;}
X(nv_alloc) void*nv_alloc(int n){return malloc(n);}
X(nv_free) void nv_free(void*p){free(p);}
X(nv_seed) void nv_seed(unsigned s){gR=s;}
X(nv_clear) void nv_clear(){if(gQ){dtFreeNavMeshQuery(gQ);gQ=0;}if(gN){dtFreeNavMesh(gN);gN=0;}gDn=0;}
/* k: cell size, cell height, body height, body radius, highest step, steepest slope, smallest region, corner tolerance. links: 6 numbers each, kinds: 1 drop (one way), 2 jump (one way), 3 both ways */
X(nv_build) int nv_build(const float*v,int nv,const int*t,int nt,const float*bx,int nb,const float*k,const float*lk,const unsigned char*kind,int nl,const float*bmn,const float*bmx){
 nv_clear();rcContext cx(false);rcConfig c;memset(&c,0,sizeof c);c.cs=k[0];c.ch=k[1];c.walkableSlopeAngle=k[5];c.walkableHeight=(int)ceilf(k[2]/c.ch);c.walkableClimb=(int)floorf(k[4]/c.ch+.01f);c.walkableRadius=(int)ceilf(k[3]/c.cs-.01f);c.maxEdgeLen=(int)(10.f/c.cs);c.maxSimplificationError=k[7];c.minRegionArea=(int)(k[6]/(c.cs*c.cs));c.mergeRegionArea=(int)(8.f/(c.cs*c.cs));c.maxVertsPerPoly=6;c.detailSampleDist=c.cs*6;c.detailSampleMaxError=c.ch;
 rcVcopy(c.bmin,bmn);rcVcopy(c.bmax,bmx);rcCalcGridSize(c.bmin,c.bmax,c.cs,&c.width,&c.height);int ret=0;
 rcHeightfield*hf=rcAllocHeightfield();rcCompactHeightfield*ch=rcAllocCompactHeightfield();rcContourSet*cs=rcAllocContourSet();rcPolyMesh*pm=rcAllocPolyMesh();rcPolyMeshDetail*dm=rcAllocPolyMeshDetail();unsigned char*ar=(unsigned char*)malloc(nt+1);
 do{ if(!rcCreateHeightfield(&cx,*hf,c.width,c.height,c.bmin,c.bmax,c.cs,c.ch)){ret=-1;break;}
  if(nt){memset(ar,0,nt);rcMarkWalkableTriangles(&cx,c.walkableSlopeAngle,v,nv,t,nt,ar);}if(nt&&!rcRasterizeTriangles(&cx,v,nv,t,ar,nt,*hf,c.walkableClimb)){ret=-2;break;}
  /* solid blocks go straight in as filled columns, so that nobody can stand inside one */
  {const float ic=1.f/c.cs,ih=1.f/c.ch;bool ok=true;for(int i=0;i<nb&&ok;i++){const float*b=bx+i*6;int x0=(int)floorf((b[0]-bmn[0])*ic+.02f),x1=(int)ceilf((b[3]-bmn[0])*ic-.02f),z0=(int)floorf((b[2]-bmn[2])*ic+.02f),z1=(int)ceilf((b[5]-bmn[2])*ic-.02f),y0=(int)floorf((b[1]-bmn[1])*ih),y1=(int)ceilf((b[4]-bmn[1])*ih-.05f);if(x0<0)x0=0;if(z0<0)z0=0;if(x1>c.width)x1=c.width;if(z1>c.height)z1=c.height;if(y0<0)y0=0;if(y1<=y0)y1=y0+1;if(y1>8000)y1=8000;for(int z=z0;z<z1&&ok;z++)for(int x=x0;x<x1;x++)if(!rcAddSpan(&cx,*hf,x,z,(unsigned short)y0,(unsigned short)y1,RC_WALKABLE_AREA,c.walkableClimb)){ok=false;break;}}if(!ok){ret=-2;break;}}
  rcFilterLowHangingWalkableObstacles(&cx,c.walkableClimb,*hf);rcFilterLedgeSpans(&cx,c.walkableHeight,c.walkableClimb,*hf);rcFilterWalkableLowHeightSpans(&cx,c.walkableHeight,*hf);
  if(!rcBuildCompactHeightfield(&cx,c.walkableHeight,c.walkableClimb,*hf,*ch)||!rcErodeWalkableArea(&cx,c.walkableRadius,*ch)||!rcBuildDistanceField(&cx,*ch)||!rcBuildRegions(&cx,*ch,0,c.minRegionArea,c.mergeRegionArea)){ret=-3;break;}
  if(!rcBuildContours(&cx,*ch,c.maxSimplificationError,c.maxEdgeLen,*cs)||!cs->nconts){ret=-4;break;} if(!rcBuildPolyMesh(&cx,*cs,c.maxVertsPerPoly,*pm)||!pm->npolys){ret=-5;break;} if(!rcBuildPolyMeshDetail(&cx,*pm,*ch,c.detailSampleDist,c.detailSampleMaxError,*dm)){ret=-6;break;}
  for(int i=0;i<pm->npolys;i++){pm->areas[i]=0;pm->flags[i]=1;}
  float*lr=(float*)malloc(4*nl+4);unsigned short*lf=(unsigned short*)malloc(2*nl+2);unsigned char*la=(unsigned char*)malloc(nl+1),*ld=(unsigned char*)malloc(nl+1);for(int i=0;i<nl;i++){lr[i]=k[3]*1.6f;lf[i]=1;la[i]=kind[i]==1?1:2;ld[i]=kind[i]==3?DT_OFFMESH_CON_BIDIR:0;}
  dtNavMeshCreateParams p;memset(&p,0,sizeof p);p.verts=pm->verts;p.vertCount=pm->nverts;p.polys=pm->polys;p.polyAreas=pm->areas;p.polyFlags=pm->flags;p.polyCount=pm->npolys;p.nvp=pm->nvp;p.detailMeshes=dm->meshes;p.detailVerts=dm->verts;p.detailVertsCount=dm->nverts;p.detailTris=dm->tris;p.detailTriCount=dm->ntris;p.offMeshConVerts=lk;p.offMeshConRad=lr;p.offMeshConFlags=lf;p.offMeshConAreas=la;p.offMeshConDir=ld;p.offMeshConCount=nl;p.walkableHeight=k[2];p.walkableRadius=k[3];p.walkableClimb=k[4];rcVcopy(p.bmin,pm->bmin);rcVcopy(p.bmax,pm->bmax);p.cs=c.cs;p.ch=c.ch;p.buildBvTree=true;
  unsigned char*d=0;int dn=0;bool ok=dtCreateNavMeshData(&p,&d,&dn);free(lr);free(lf);free(la);free(ld);if(!ok){ret=-7;break;}
  gN=dtAllocNavMesh();if(dtStatusFailed(gN->init(d,dn,DT_TILE_FREE_DATA))){dtFree(d);dtFreeNavMesh(gN);gN=0;ret=-8;break;} gQ=dtAllocNavMeshQuery();if(dtStatusFailed(gQ->init(gN,2048))){ret=-9;break;} new(&gF)Way();gF.setAreaCost(0,1.f);gF.setAreaCost(1,1.05f);gF.setAreaCost(2,1.3f);if(!gO){gO=dtAllocObstacleAvoidanceQuery();gO->init(10,12);}ret=pm->npolys;
 }while(0);
 rcFreeHeightField(hf);rcFreeCompactHeightfield(ch);rcFreeContourSet(cs);rcFreePolyMesh(pm);rcFreePolyMeshDetail(dm);free(ar);return ret;}
X(nv_danger) void nv_danger(const float*d,int n){gDn=n>32?32:n;memcpy(gD,d,gDn*16);}
static dtPolyRef near(const float*p,float ex,float ey,float*o){dtPolyRef r=0;float e[3]={ex,ey,ex};if(!gQ)return 0;gQ->findNearestPoly(p,e,&gF,&r,o);return r;}
/* nearest place to stand: 1 when there is one */
X(nv_near) int nv_near(const float*p,float ex,float ey,float*o){return near(p,ex,ey,o)?1:0;}
/* corners of the shortest walk. Each is x y z kind (0 walk, 1 a drop starts here, 2 a jump starts here). The last value tells whether the goal was reached */
X(nv_path) int nv_path(const float*a,const float*b,float*o,int mx,int*whole){*whole=0;if(!gQ)return 0;float s[3],e[3];dtPolyRef ra=near(a,1.2f,1.6f,s),rb=near(b,2.f,2.4f,e);if(!ra||!rb)return 0;int n=0;gQ->findPath(ra,rb,s,e,&gF,gP,&n,512);if(!n)return 0;*whole=gP[n-1]==rb;float ep[3];dtVcopy(ep,e);if(gP[n-1]!=rb)gQ->closestPointOnPoly(gP[n-1],e,ep,0);static float sp[3*128];static unsigned char sf[128];static dtPolyRef sr[128];int m=0;gQ->findStraightPath(s,ep,gP,n,sp,sf,sr,&m,mx>128?128:mx,0);
 for(int i=0;i<m;i++){dtVcopy(o+i*4,sp+i*3);int k=0;if(sf[i]&DT_STRAIGHTPATH_OFFMESH_CONNECTION){const dtMeshTile*t=0;const dtPoly*q=0;if(dtStatusSucceed(gN->getTileAndPolyByRef(sr[i],&t,&q)))k=q->getArea()?q->getArea():1;}o[i*4+3]=(float)k;float h;if(!k&&sr[i]&&dtStatusSucceed(gQ->getPolyHeight(sr[i],o+i*4,&h)))o[i*4+1]=h;}return m;}
/* can one walk straight from a to b? 1 yes, else how far along */
X(nv_ray) float nv_ray(const float*a,const float*b){if(!gQ)return 0;float s[3];dtPolyRef r=near(a,.8f,1.4f,s);if(!r)return 0;float t=0,h[3];int n=0;gQ->raycast(r,s,b,&gF,&t,h,gP,&n,512);return t>1?1:t;}
/* a place picked at random, near p within r, or anywhere when r is 0 */
X(nv_random) int nv_random(const float*p,float r,float*o){if(!gQ)return 0;dtPolyRef q=0;if(r>0){float s[3];dtPolyRef a=near(p,2.f,2.4f,s);if(!a)return 0;return dtStatusSucceed(gQ->findRandomPointAroundCircle(a,s,r,&gF,rnd,&q,o))?1:0;}return dtStatusSucceed(gQ->findRandomPoint(&gF,rnd,&q,o))?1:0;}
/* how far the nearest wall or edge is, and which way it lies */
X(nv_wall) float nv_wall(const float*p,float r,float*o){if(!gQ)return r;float s[3],h[3],d=r;dtPolyRef a=near(p,.8f,1.4f,s);if(!a)return 0;gQ->findDistanceToWall(a,s,r,&gF,&d,h,o);return d;}
/* the velocity closest to the wished one that bumps into nobody. others: x z vx vz radius, nearest first */
X(nv_avoid) void nv_avoid(const float*p,float rad,float vmax,const float*v,const float*dv,const float*ot,int n,int walls,float*o){o[0]=dv[0];o[1]=0;o[2]=dv[2];if(!gO){gO=dtAllocObstacleAvoidanceQuery();if(!gO||!gO->init(10,12))return;}gO->reset();for(int i=0;i<n&&i<10;i++){const float*q=ot+i*5;float c[3]={q[0],p[1],q[1]},w[3]={q[2],0,q[3]};gO->addCircle(c,q[4],w,w);}
 if(walls&&gQ){float s[3];dtPolyRef a=near(p,.6f,1.2f,s);if(a){dtPolyRef nb[16];int nn=0;gQ->findLocalNeighbourhood(a,s,2.2f,&gF,nb,0,&nn,16);static float seg[6*12];int ns=0,put=0;for(int i=0;i<nn&&put<12;i++){gQ->getPolyWallSegments(nb[i],&gF,seg,0,&ns,12);for(int j=0;j<ns&&put<12;j++){float t;if(dtDistancePtSegSqr2D(s,seg+j*6,seg+j*6+3,t)>4.8f)continue;if(dtTriArea2D(s,seg+j*6,seg+j*6+3)<0.f)continue;gO->addSegment(seg+j*6,seg+j*6+3);put++;}}}}
 dtObstacleAvoidanceParams q;memset(&q,0,sizeof q);q.velBias=.42f;q.weightDesVel=2.f;q.weightCurVel=.7f;q.weightSide=.75f;q.weightToi=2.4f;q.horizTime=1.9f;q.gridSize=33;q.adaptiveDivs=7;q.adaptiveRings=2;q.adaptiveDepth=3;float z[3]={v[0],0,v[2]},w[3]={dv[0],0,dv[2]};gO->sampleVelocityAdaptive(p,rad,vmax,z,w,o,&q,0);}
/* triangles of the walking surface, for looking at it */
X(nv_tris) int nv_tris(float*o,int mx){if(!gN)return 0;int n=0;const dtNavMesh*m=gN;for(int i=0;i<m->getMaxTiles();i++){const dtMeshTile*t=m->getTile(i);if(!t->header)continue;for(int p=0;p<t->header->polyCount;p++){const dtPoly*q=t->polys+p;if(q->getType()==DT_POLYTYPE_OFFMESH_CONNECTION)continue;const dtPolyDetail*d=t->detailMeshes+p;for(int j=0;j<d->triCount&&n<mx;j++){const unsigned char*f=t->detailTris+(d->triBase+j)*4;for(int k=0;k<3;k++){const float*v=f[k]<q->vertCount?t->verts+q->verts[f[k]]*3:t->detailVerts+(d->vertBase+f[k]-q->vertCount)*3;dtVcopy(o+n*9+k*3,v);}n++;}}}return n;}
