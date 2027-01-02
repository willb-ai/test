// Small mesh kernels for the hero pipeline (built on demand by hero_lib.py with cc -O3): orthographic/uv rasteriser, closest point and ray queries on a BVH.
#include <math.h>
#include <stdlib.h>
#include <string.h>
#define MIN(a,b) ((a)<(b)?(a):(b))
#define MAX(a,b) ((a)>(b)?(a):(b))
// S: nv*3 screen x,y (pixels) and depth (larger = nearer). id/bary/depth maps
void raster(const double*S,const int*T,int nt,int W,int H,int*id,float*bc,double*zb,int cull){
  for(int i=0;i<W*H;i++){id[i]=-1;zb[i]=-1e30;}
  for(int t=0;t<nt;t++){const double*a=S+3*T[3*t],*b=S+3*T[3*t+1],*c=S+3*T[3*t+2];
    double d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);if(fabs(d)<1e-12||(cull>0&&d<0)||(cull<0&&d>0))continue;
    int x0=MAX(0,(int)floor(MIN(a[0],MIN(b[0],c[0]))-.5)),x1=MIN(W-1,(int)ceil(MAX(a[0],MAX(b[0],c[0])))),y0=MAX(0,(int)floor(MIN(a[1],MIN(b[1],c[1]))-.5)),y1=MIN(H-1,(int)ceil(MAX(a[1],MAX(b[1],c[1]))));
    for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){double px=x+.5-a[0],py=y+.5-a[1],u=(px*(c[1]-a[1])-py*(c[0]-a[0]))/d,v=(py*(b[0]-a[0])-px*(b[1]-a[1]))/d;
      if(u<-1e-5||v<-1e-5||u+v>1.00001)continue;double z=a[2]*(1-u-v)+b[2]*u+c[2]*v;int k=y*W+x;if(z>zb[k]){zb[k]=z;id[k]=t;bc[2*k]=u;bc[2*k+1]=v;}}}}
typedef struct{double lo[3],hi[3];int l,r,s,n;}Node;
typedef struct{const double*V;const int*T;int nt;Node*N;int nn;int*I;double*C;}BVH;
static int cax;static double*cC;static int cmp(const void*a,const void*b){double x=cC[*(int*)a*3+cax],y=cC[*(int*)b*3+cax];return x<y?-1:x>y;}
static int build(BVH*B,int s,int n){int k=B->nn++;Node*o=B->N+k;o->s=s;o->n=n;o->l=-1;for(int c=0;c<3;c++){o->lo[c]=1e30;o->hi[c]=-1e30;}
  double cl[3]={1e30,1e30,1e30},ch[3]={-1e30,-1e30,-1e30};for(int i=s;i<s+n;i++)for(int c=0;c<3;c++){for(int j=0;j<3;j++){double v=B->V[3*B->T[3*B->I[i]+j]+c];o->lo[c]=MIN(o->lo[c],v);o->hi[c]=MAX(o->hi[c],v);}double q=B->C[3*B->I[i]+c];cl[c]=MIN(cl[c],q);ch[c]=MAX(ch[c],q);}
  if(n<=4)return k;int a=0;for(int c=1;c<3;c++)if(ch[c]-cl[c]>ch[a]-cl[a])a=c;cax=a;cC=B->C;qsort(B->I+s,n,sizeof(int),cmp);int m=n/2;int l=build(B,s,m);int r=build(B,s+m,n-m);B->N[k].l=l;B->N[k].r=r;return k;}
void*bvh_new(const double*V,int nv,const int*T,int nt){BVH*B=malloc(sizeof(BVH));double*v=malloc(nv*24);memcpy(v,V,nv*24);int*t=malloc(nt*12);memcpy(t,T,nt*12);B->V=v;B->T=t;B->nt=nt;B->N=malloc(sizeof(Node)*(2*nt+2));B->nn=0;B->I=malloc(4*nt);B->C=malloc(24*nt);for(int i=0;i<nt;i++){B->I[i]=i;for(int c=0;c<3;c++)B->C[3*i+c]=(v[3*t[3*i]+c]+v[3*t[3*i+1]+c]+v[3*t[3*i+2]+c])/3;}build(B,0,nt);return B;}
void bvh_free(BVH*B){free((void*)B->V);free((void*)B->T);free(B->N);free(B->I);free(B->C);free(B);}
static double dot(const double*a,const double*b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
static double ptri(const double*p,const double*a,const double*b,const double*c,double*uv){double ab[3],ac[3],ap[3];for(int i=0;i<3;i++){ab[i]=b[i]-a[i];ac[i]=c[i]-a[i];ap[i]=p[i]-a[i];}
  double d1=dot(ab,ap),d2=dot(ac,ap),u,v;if(d1<=0&&d2<=0){u=v=0;goto e;}double bp[3];for(int i=0;i<3;i++)bp[i]=p[i]-b[i];double d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3){u=1;v=0;goto e;}
  double vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0){u=d1/(d1-d3);v=0;goto e;}double cp[3];for(int i=0;i<3;i++)cp[i]=p[i]-c[i];double d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6){u=0;v=1;goto e;}
  double vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0){u=0;v=d2/(d2-d6);goto e;}double va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0){v=(d4-d3)/((d4-d3)+(d5-d6));u=1-v;goto e;}{double q=1/(va+vb+vc);u=vb*q;v=vc*q;}
  e:uv[0]=u;uv[1]=v;double s=0;for(int i=0;i<3;i++){double d=ap[i]-u*ab[i]-v*ac[i];s+=d*d;}return s;}
static double bd(const Node*n,const double*p){double s=0;for(int c=0;c<3;c++){double d=p[c]<n->lo[c]?n->lo[c]-p[c]:p[c]>n->hi[c]?p[c]-n->hi[c]:0;s+=d*d;}return s;}
// optional query normals qn and face normals fn: triangles facing away (dot<mind) are ignored
void bvh_closest(BVH*B,const double*Q,int nq,const double*qn,const double*fn,double mind,int*id,double*uv,double*dist){
  #pragma omp parallel for schedule(dynamic,256)
  for(int q=0;q<nq;q++){const double*p=Q+3*q;double best=1e30,w[2];id[q]=-1;uv[2*q]=uv[2*q+1]=0;int st[128],sp=0;st[sp++]=0;while(sp){int k=st[--sp];Node*n=B->N+k;if(bd(n,p)>=best)continue;
    if(n->l<0){for(int i=n->s;i<n->s+n->n;i++){int t=B->I[i];if(qn&&dot(qn+3*q,fn+3*t)<mind)continue;double d=ptri(p,B->V+3*B->T[3*t],B->V+3*B->T[3*t+1],B->V+3*B->T[3*t+2],w);if(d<best){best=d;id[q]=t;uv[2*q]=w[0];uv[2*q+1]=w[1];}}}
    else{double a=bd(B->N+n->l,p),b=bd(B->N+n->r,p);if(a<b){st[sp++]=n->r;st[sp++]=n->l;}else{st[sp++]=n->l;st[sp++]=n->r;}}}dist[q]=sqrt(best);}}
void bvh_ray(BVH*B,const double*O,const double*D,int nq,double tmin,double tmax,int*id,double*uv,double*tt){
  #pragma omp parallel for schedule(dynamic,256)
  for(int q=0;q<nq;q++){const double*o=O+3*q,*d=D+3*q;double best=tmax;id[q]=-1;int st[128],sp=0;st[sp++]=0;while(sp){Node*n=B->N+st[--sp];double a=tmin,b=best;for(int c=0;c<3;c++){double iv=1/(fabs(d[c])<1e-12?1e-12:d[c]),x=(n->lo[c]-o[c])*iv,y=(n->hi[c]-o[c])*iv;a=MAX(a,MIN(x,y));b=MIN(b,MAX(x,y));}if(a>b)continue;
    if(n->l<0){for(int i=n->s;i<n->s+n->n;i++){int t=B->I[i];const double*A=B->V+3*B->T[3*t],*E=B->V+3*B->T[3*t+1],*F=B->V+3*B->T[3*t+2];double e1[3],e2[3],P[3],S[3],R[3];for(int c=0;c<3;c++){e1[c]=E[c]-A[c];e2[c]=F[c]-A[c];S[c]=o[c]-A[c];}
      P[0]=d[1]*e2[2]-d[2]*e2[1];P[1]=d[2]*e2[0]-d[0]*e2[2];P[2]=d[0]*e2[1]-d[1]*e2[0];double det=dot(e1,P);if(fabs(det)<1e-15)continue;double u=dot(S,P)/det;if(u<0||u>1)continue;R[0]=S[1]*e1[2]-S[2]*e1[1];R[1]=S[2]*e1[0]-S[0]*e1[2];R[2]=S[0]*e1[1]-S[1]*e1[0];double v=dot(d,R)/det;if(v<0||u+v>1)continue;double t0=dot(e2,R)/det;if(t0>tmin&&t0<best){best=t0;id[q]=t;uv[2*q]=u;uv[2*q+1]=v;}}}
    else{st[sp++]=n->l;st[sp++]=n->r;}}tt[q]=best;}}
