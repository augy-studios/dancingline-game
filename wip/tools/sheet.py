import sys
from PIL import Image
# sheet.py out cols files...
f=[Image.open(x).convert('RGB') for x in sys.argv[3:]];n=int(sys.argv[2]);w,h=f[0].size
o=Image.new('RGB',(w*n,h*((len(f)+n-1)//n)))
for i,x in enumerate(f):o.paste(x.resize((w,h)),(i%n*w,i//n*h))
if o.width>2000:o=o.resize((2000,o.height*2000//o.width))
o.save(sys.argv[1],quality=88)
