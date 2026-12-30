# turns for a new stretch: ext.py song from to jumps(0/1) [theta]   (level beats)
import sys,json,numpy as np
n,A,B=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);wantj=int(sys.argv[4]);theta=float(sys.argv[5]) if len(sys.argv)>5 else .3
OFF={'dazzling':16,'skyline':32}[n];Q=n=='skyline'
s=np.load(n+'.lead.npy');who=json.load(open(n+'.who.json'));T=(B-A)*4;o=(A+OFF)*4
sc=np.zeros(T+1);g=s[o:o+T+1];sc[:len(g)]=g
loc=np.array([np.percentile(sc[max(0,(t//32)*32-16):(t//32)*32+48:2],85) for t in range(T+1)])
rel=sc/np.clip(loc,.35,.75)*.7
J=[];lock=np.zeros(T+1,bool)
if wantj:
    for c in range(20*4,T-24,64):
        best=max(((min(rel[a],rel[a+L]),a,L) for a in range(c-14,c+14,2) for L in (4,6)),default=None)
        J.append((best[1],best[2]));lock[best[1]-1:best[1]+best[2]+2]=True
rew=np.full(T+1,-9.)
for t in range(2,T-1):
    if lock[t]:continue
    if t%2:
        if Q and rel[t]>.38 and sc[t]>1.15*max(sc[t-1],sc[t+1]):rew[t]=rel[t]-theta-.05
        continue
    rew[t]=rel[t]-theta+(.05 if t%4==0 else 0)
W=7;best={(0,3,0,0):(0.,None),(1,3,0,0):(0.,None)};hist=[]
for t in range(1,T+1):
    nb={}
    for (d,g,r,e),(v,_) in best.items():
        e2=e+(1 if d else -1)
        if abs(e2)>W*2:continue
        v2=v-.0012*e2*e2;g2=min(g+1,12);k=(d,g2,r,e2);w=v2-(.12 if g2>=9 else 0)
        if k not in nb or nb[k][0]<w:nb[k]=(w,(d,g,r,e))
        if rew[t]>-5 and g2>=2:
            r2=r+1 if g2<=2 else 0
            if r2<=5:
                k=(d^1,0,r2,e2);w=v2+rew[t]-.02*r2
                if k not in nb or nb[k][0]<w:nb[k]=(w,(d,g,r,e))
    hist.append(nb);best=nb
k=max(best,key=lambda k:best[k][0]);C=[]
for t in range(T,0,-1):
    p=hist[t-1][k][1]
    if p[0]!=k[0]:C.append(A+t/4)
    k=p
C=sorted(C);ts={round((c-A)*4) for c in C}|{x for a,L in J for x in(a,a+L)}
st=[t for t in range(2,T,2) if rel[t]>.5 and not any(a<t<a+L for a,L in J)]
bpm={'dazzling':138,'skyline':167}[n]
print(len(C),'turns','%.2f/s'%(len(C)/((B-A)*60/bpm)),'on strong',sum(t in ts for t in st),'of',len(st))
print('C',', '.join(f'{c:g}' for c in C));print('J',[(A+a/4,L/4) for a,L in J])
