import sys
from PIL import Image
out,cols,tag,beats=sys.argv[1],int(sys.argv[2]),sys.argv[3],sys.argv[4].split(',')
ims=[Image.open(f'shots/{tag}-{b}.png') for b in beats]
w,h=ims[0].size;rows=(len(ims)+cols-1)//cols
s=Image.new('RGB',(cols*(w+10),rows*(h+10)),(255,0,255))
for i,im in enumerate(ims):s.paste(im,((i%cols)*(w+10),(i//cols)*(h+10)))
s.save(out)
