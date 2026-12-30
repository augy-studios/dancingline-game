#!/bin/bash
# duo2.sh <chaos|journey|racing> "<beats>" out cols: ours above the video
cd /tmp/claude-0/s/758853651028/scratchpad
case $1 in chaos) I=5;S=1.625;V=chaos/chaos.mov;T=7.258;P=.588235;L=stalagmite;; journey) I=3;S=11.6325;V=journey/journey.mov;T=9.772;P=.444444;L=stalagmite;; racing) I=6;S=2;V=racing/racing.mov;T=8.30;P=.545455;L=cube;; esac
B=$(python3 -c "print(','.join('%g'%round(float(x)+$S,3) for x in '$2'.split(',')))")
ROOT=${WT:-/home/user/dancingline-game}/main-site timeout 100 node look.cjs $I $L 768 432 $B $3 0 | grep -v "^[0-9.]* playing"
python3 -I - "$2" $3 ${4:-4} $S $V $T $P <<'Q'
import cv2,numpy as np,sys
ks=[float(x) for x in sys.argv[1].split(',')];out=sys.argv[2];n=int(sys.argv[3]);S,V,t0,spb=float(sys.argv[4]),sys.argv[5],float(sys.argv[6]),float(sys.argv[7]);c=cv2.VideoCapture(V);T=[]
for k in ks:
    a=cv2.imread('shots/%s-%g.jpg'%(out,round(k+S,3)));c.set(cv2.CAP_PROP_POS_FRAMES,round((t0+spb*k)*60));ok,v=c.read();v=cv2.resize(v,(768,432));cv2.putText(v,'video %g'%k,(8,30),0,.9,(0,0,0),4);cv2.putText(v,'video %g'%k,(8,30),0,.9,(255,255,255),2);T.append(np.vstack([a,v]))
while len(T)%n:T.append(T[0]*0)
m=np.vstack([np.hstack(T[i:i+n]) for i in range(0,len(T),n)]);s=min(1,1920/m.shape[1]);cv2.imwrite('shots/%s.jpg'%out,cv2.resize(m,None,fx=s,fy=s,interpolation=cv2.INTER_AREA),[1,85])
Q
