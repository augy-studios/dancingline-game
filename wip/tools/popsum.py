# popsum.py <index...>: true pops only: a mesh switched on or off in view, or a change with nothing moving just before or after it
import re,sys
for i in sys.argv[1:]:
    rows=[]
    for l in open(f'{__import__("os").path.dirname(__import__("os").path.abspath(__file__))}/pops-{i}.txt'):
        m=re.match(r'(-?[\d.]+) ([\d.]+)% (\d+),(\d+),(\d+),(\d+) (.*)',l)
        if m: rows.append((float(m[1]),float(m[2]),tuple(map(int,m.group(3,4,5,6))),m[7]))
    hit=lambda a,b:a[0]<b[2] and b[0]<a[2] and a[1]<b[3] and b[1]<a[3]
    out=[]
    for r in rows:
        near=[q for q in rows if q is not r and abs(q[0]-r[0])<0.3 and hit(q[2],r[2]) and q[1]>r[1]*0.35]
        sw=' on ' in ' '+r[3] or 'off ' in r[3]
        if (not near) or (sw and r[1]>1 and not any(q[1]>r[1]*.7 for q in near)): out.append((r,'switch' if sw else 'alone'))
    print(f'== level {i}: {len(out)} of {len(rows)}')
    for r,k in out: print(f'  {r[0]:7.2f} {r[1]:5.1f}% {",".join(map(str,r[2])):14} {k} {r[3][:110]}')
