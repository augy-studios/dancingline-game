#!/bin/bash
# duo3.sh "<beats>" out cols: The Indian Journey, ours above the video
cd /tmp/claude-0/s/189119938073/scratchpad
I=${LV:-7};S=2.813;V=indian/indian.mov;T=9.2;P=.75
B=$(python3 -c "print(','.join('%g'%round(float(x)+$S,3) for x in '$1'.split(',')))")
ROOT=${WT:-/home/user/dancingline-game}/main-site timeout 115 node g-look.cjs $I cube 640 360 $B $2 0 | grep -v "^[0-9.]* playing"
python3 -I - "$1" $2 ${3:-4} $S $V $T $P <<'Q'
import cv2,numpy as np,sys
ks=[float(x) for x in sys.argv[1].split(',')];out=sys.argv[2];n=int(sys.argv[3]);S,V,t0,spb=float(sys.argv[4]),sys.argv[5],float(sys.argv[6]),float(sys.argv[7]);c=cv2.VideoCapture(V);T=[]
for k in ks:
    a=cv2.imread('shots/%s-%g.jpg'%(out,round(k+S,3)));a=cv2.resize(a,(480,270)) if a is not None else np.zeros((270,480,3),np.uint8);c.set(cv2.CAP_PROP_POS_FRAMES,round((t0+spb*k)*60));ok,v=c.read();v=cv2.resize(v,(480,270));cv2.putText(v,'video %g'%k,(8,24),0,.7,(0,0,0),4);cv2.putText(v,'video %g'%k,(8,24),0,.7,(255,255,255),2);T.append(np.vstack([a,v,np.full((6,480,3),(0,0,255),np.uint8)]))
while len(T)%n:T.append(T[0]*0)
m=np.vstack([np.hstack(T[i:i+n]) for i in range(0,len(T),n)]);cv2.imwrite('shots/%s.jpg'%out,m,[1,85])
Q
