import sys
from PIL import Image
out,cols,w,h,pre=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),sys.argv[5];b=sys.argv[6].split(',')
o=Image.new('RGB',(w*cols,h*((len(b)+cols-1)//cols)))
for i,x in enumerate(b):o.paste(Image.open(f'shots/{pre}-{x}.jpg').resize((w,h)),(i%cols*w,i//cols*h))
o.save('shots/'+out)
