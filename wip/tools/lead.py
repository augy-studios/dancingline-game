# strength of the lead note starting on each quarter of a beat, from all copies of a bar together
import sys,json,numpy as np
def lead(n,bars,groups,lo=15,hi=44):
    z=np.load(n+'.slots.npz');M,O=z['M'],z['O']
    G={}
    for g in groups:
        for b in g:G[b]=g
    out=np.zeros(bars*16);who=[None]*(bars*16)
    N='A A# B C C# D D# E F F# G G#'.split()
    for b in range(bars):
        g=G.get(b,[b]);sl=slice(b*16,b*16+16)
        o=.25*O[:,sl]+.75*np.median([O[:,c*16:c*16+16] for c in g],0)
        m=.25*M[:,sl]+.75*np.median([M[:,c*16:c*16+16] for c in g],0)
        s=np.clip(o,0,3)/3*np.clip(m,0,3)/3
        s=s[lo:hi]
        for i in range(16):
            p=int(s[:,i].argmax());out[b*16+i]=s[p,i];q=p+lo;who[b*16+i]=N[q%12]+str(3+(q+9)//12)
    return out,who
CFG=dict(
 dazzling=dict(bars=81,groups=[[int(b) for b in g.split(',')] for g in "0,16,56,72;1,17,57,73;2,18,58,74;3,19,59,75;4,12,20,60,76;5,13,21,61,77;6,14,22,62;7,23,63;8,24,64;9,25,65;10,26,66;11,27,67;28,68;29,69;30,70;15,31,71;33,37,41,45,49,53;34,38,42,46,50,54;35,39,43,47,51,55;36,40,44,48,52".split(';')]),
 skyline=dict(bars=149,groups=[[8,12],[9,13],[10,14],[11,15]]+[[i,i+48] for i in range(16,48)]+[[48,96],[33,81,97],[50,54],[51,55],[53,57],[58,62]]))
if __name__=='__main__':
    n=sys.argv[1];s,w=lead(n,**CFG[n]);np.save(n+'.lead.npy',s);json.dump(w,open(n+'.who.json','w'))
    off=[s[i::4].mean() for i in range(4)];print('mean by quarter',np.round(off,3));e=s[::2];print('eighth percentiles',np.round(np.percentile(e,[10,25,50,75,90]),3))
    for b in range(int(sys.argv[2]),int(sys.argv[3])):print(b,' '.join(f"{w[b*16+i]:>3}{s[b*16+i]:.2f}" if i%2==0 or s[b*16+i]>.4 else '.' for i in range(16)))
