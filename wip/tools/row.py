import sys,glob
from PIL import Image,ImageDraw
f=sorted(glob.glob(f'shots/{sys.argv[1]}-*.jpg'));n=int(sys.argv[2]);w=int(sys.argv[3]) if len(sys.argv)>3 else 400
i0=Image.open(f[0]);h=w*i0.height//i0.width
o=Image.new('RGB',(w*min(n,len(f)),-(-len(f)//n)*(h+14)));d=ImageDraw.Draw(o)
for i,x in enumerate(f):o.paste(Image.open(x).resize((w,h)),(i%n*w,i//n*(h+14)+14));d.text((i%n*w+3,i//n*(h+14)+1),x[6:-4],fill='white')
o.save(f'shots/{sys.argv[1]}.jpg');print(o.size)
