# Tekent de twee coaches (stier = mentor, beer = risk manager) als compacte SVG. Uitvoer: coach-art.js
# Gebruik (in de hoofdmap): python3 tools/coach-gen.py coach-art.js   en daarna het versienummer achter coach-art.js?v= in index.html ophogen
import json,re,sys
CX=120
def f(v): return ('%.1f'%v).rstrip('0').rstrip('.')
def sym(pts):
    """pts: eerste punt (dx,y), daarna ('C',x1,y1,x2,y2,x,y) of ('L',x,y) voor de rechterkant van boven- naar onderkant; spiegelt naar links"""
    x0,y0=pts[0]; d=f'M{f(CX+x0)} {f(y0)}'; segs=[]; cur=(x0,y0)
    for s in pts[1:]:
        if s[0]=='L': d+=f'L{f(CX+s[1])} {f(s[2])}'; segs.append(('L',cur)); cur=(s[1],s[2])
        else: _,a,b,c,e,x,y=s; d+=f'C{f(CX+a)} {f(b)} {f(CX+c)} {f(e)} {f(CX+x)} {f(y)}'; segs.append(('C',(c,e),(a,b),cur)); cur=(x,y)
    if cur[0]: d+=f'L{f(CX-cur[0])} {f(cur[1])}'
    for s in reversed(segs):
        if s[0]=='L': d+=f'L{f(CX-s[1][0])} {f(s[1][1])}'
        else: d+=f'C{f(CX-s[1][0])} {f(s[1][1])} {f(CX-s[2][0])} {f(s[2][1])} {f(CX-s[3][0])} {f(s[3][1])}'
    return d+'Z'
mir=lambda inner: f'<g transform="matrix(-1 0 0 1 240 0)">{inner}</g>'
both=lambda inner: inner+mir(inner)
P=lambda d,fill,ex='': f'<path d="{d}" fill="{fill}"{(" "+ex) if ex else ""}/>'
S=lambda d,c,w,ex='': f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"{(" "+ex) if ex else ""}/>'
lg=lambda i,st,x1=0,y1=0,x2=0,y2=1: f'<linearGradient id="cz-{i}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">'+''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o,c in st)+'</linearGradient>'
u=lambda i:f'url(#cz-{i})'
DEFS=''.join([
 lg('b',[(0,'#9BE9FF'),(.45,'#56ACFF'),(1,'#3567E4')],.2,0,.6,1), lg('bm',[(0,'#F1FBFF'),(1,'#BFE2FB')]), lg('bd',[(0,'#4A8DF6'),(1,'#2B4FC4')]),
 lg('e',[(0,'#D2C1FF'),(.45,'#9E78F5'),(1,'#6A3FD3')],.2,0,.6,1), lg('em',[(0,'#FBF8FF'),(1,'#DCCFFB')]), lg('ed',[(0,'#8A5FEA'),(1,'#5530B4')]),
 lg('g',[(0,'#FFF0C4'),(.5,'#F2C46B'),(1,'#C98A26')],0,0,1,1), lg('h',[(0,'#C98A26'),(.5,'#F2C46B'),(1,'#FFF3D0')],0,1,0,0),
 lg('jb',[(0,'#4254B8'),(.6,'#2A3685'),(1,'#1C2460')],.1,0,.7,1), lg('je',[(0,'#6A4DB0'),(.6,'#45307F'),(1,'#2C1C58')],.1,0,.7,1),
 lg('sb',[(0,'#5266CF'),(1,'#2C3990')],0,0,1,1), lg('se',[(0,'#7C5CC6'),(1,'#48318A')],0,0,1,1),
 lg('sc',[(0,'#101742'),(1,'#070A26')]), lg('sh',[(0,'#B9A2FF'),(1,'#6A3FD3')],0,0,1,1)])
INK={'b':'#122463','e':'#291257'}
MOON='M0-9A9 9 0 1 0 8.600 2.700 7.200 7.200 0 1 1 0-9Z'
def body(k):
    j,s=('jb','sb') if k=='b' else ('je','se'); rim='#8FDCFF' if k=='b' else '#CDB8FF'; ink='#141B4D' if k=='b' else '#22134A'; tee='#E8F3FF' if k=='b' else '#F1EBFF'; neck=u('bd') if k=='b' else u('ed')
    torso=sym([(0,214),('C',20,212,34,214,42,220),('C',66,226,94,232,100,266),('L',104,304)])
    o=P(torso,u(j))
    # schouder- en mouwnaden, vouwen, lichtrand
    o+=both(S('M176 232C186 250 188 276 187 302',ink,2,'opacity=".45"')+S('M196 250C200 262 201 280 201 298',ink,2,'opacity=".25"'))
    o+=S('M17 300L20 266C26 232 54 226 78 220',rim,2.2,'opacity=".75"')+S('M162 220C186 226 214 232 220 266L223 300',rim,1.6,'opacity=".35"')
    # hals en shirt
    o+=P('M94 190L146 190L150 224C142 240 130 250 120 254C110 250 98 240 90 224Z',neck)+P('M94 196C104 212 136 212 146 196L147 206C136 222 104 222 93 206Z',INK[k],'opacity=".28"')
    o+=P('M88 222C98 236 108 242 120 244C132 242 142 236 152 222L146 262L120 282L94 262Z',tee)+P('M88 222C98 236 108 242 120 244C132 242 142 236 152 222L150 232C140 244 130 249 120 250C110 249 100 244 90 232Z',INK[k],'opacity=".16"')
    # kraag en revers
    o+=both(P('M152 212C160 214 166 218 168 224C164 246 146 270 122 292L120 284C130 262 144 244 152 212Z',u(s))+S('M152 212C160 214 166 218 168 224C164 246 146 270 122 292',ink,1.6,'opacity=".5"')+S('M150 224C146 244 136 262 123 280',rim,1.4,'opacity=".4"'))
    # rits en embleem
    o+=S('M120 288V304','#F2C46B',3)+P('M116.500 284h7v9a3.500 3.500 0 0 1-7 0Z',u('g'))
    o+=f'<g transform="translate(62 262)"><circle r="14" fill="{ink}" opacity=".55"/><circle r="14" fill="none" stroke="{u("g")}" stroke-width="1.600"/>{P(MOON,u("g"))}</g>'
    return o
CLIPS={}
def clipdef(i,w): CLIPS[i]=w; return ''
def eyes(k,y,dx,mood):
    ink=INK[k]; iris='#1FB6E8' if k=='b' else '#7A48E0'
    if mood=='smile': return both(S(f'M{f(CX+dx-11)} {y+2}Q{f(CX+dx)} {y-9} {f(CX+dx+11)} {y+2}',ink,4.2))
    up={'calm':-7.5,'firm':-6.2,'soft':-8}[mood]
    def eye(x,c):
        w=f'M{f(x-11.5)} {y+1}C{f(x-6)} {y+up} {f(x+6)} {y+up} {f(x+11.5)} {y}C{f(x+6)} {y+7.5} {f(x-6)} {y+7.5} {f(x-11.5)} {y+1}Z'
        return f'<g class="eye">{P(w,"#FDFEFF")}{clipdef(k+c+mood[0],w)}<g clip-path="url(#cz-{k}{c}{mood[0]})"><circle cx="{f(x+(0.8 if c=="l" else -0.8))}" cy="{y}" r="6" fill="{iris}"/><circle cx="{f(x+(0.8 if c=="l" else -0.8))}" cy="{y}" r="3.200" fill="{ink}"/><circle cx="{f(x-1.6)}" cy="{y-2.2}" r="1.600" fill="#fff"/></g>{S(f"M{f(x-12.5)} {y+1.5}C{f(x-6)} {y+up-1} {f(x+6)} {y+up-1} {f(x+12.5)} {y+.5}",ink,3)}</g>'
    return eye(CX-dx,'l')+eye(CX+dx,'r')
def brow(k,y,dx,mood):
    ink=INK[k]
    d={'calm':f'M{CX+dx-13} {y+3}C{CX+dx-5} {y-4} {CX+dx+6} {y-5} {CX+dx+15} {y}L{CX+dx+14} {y+4}C{CX+dx+5} {y+1} {CX+dx-4} {y+2} {CX+dx-12} {y+9}Z',
       'firm':f'M{CX+dx-15} {y+6}C{CX+dx-6} {y+1} {CX+dx+5} {y-2} {CX+dx+15} {y-2}L{CX+dx+15} {y+3.5}C{CX+dx+5} {y+4} {CX+dx-4} {y+7} {CX+dx-13} {y+12}Z',
       'soft':f'M{CX+dx-13} {y+1}C{CX+dx-5} {y-6} {CX+dx+6} {y-6} {CX+dx+15} {y+1}L{CX+dx+13} {y+5}C{CX+dx+5} {y} {CX+dx-4} {y} {CX+dx-12} {y+6}Z'}
    return both(P(d[mood if mood!='smile' else 'soft'],ink))
def bull(mood='calm'):
    o=both(P('M160 100C174 92 198 94 216 108C206 124 180 126 162 116Z',u('bd'))+P('M170 104C182 99 196 101 206 109C196 117 180 118 169 112Z','#BFE2FB','opacity=".55"'))
    horn='M152 82C172 84 188 74 190 52C191 42 188 33 182 24C202 34 214 56 207 78C200 98 178 106 156 102Z'
    o+=both(P(horn,u('h'))+S('M176 86C179 91 180 96 179 101','#A86F17',2,'opacity=".45"')+S('M187 78C191 83 193 88 193 93','#A86F17',2,'opacity=".35"')+S('M197 66C200 58 198 46 193 38','#fff',2.4,'opacity=".55"'))
    head=sym([(0,64),('C',18,61,38,64,46,78),('C',54,92,53,108,48,122),('C',44,136,40,144,40,154),('C',40,162,45,168,46,178),('C',48,198,30,212,0,212)])
    o+=P(head,u('b'))
    o+=P('M166 78C174 92 173 108 168 122C164 136 160 144 160 154C160 162 165 168 166 178C168 198 150 212 120 212C138 204 148 190 146 172C144 150 156 128 156 104C156 92 160 84 166 78Z','#1B3FB0','opacity=".22"')
    o+=P('M104 72C112 68 128 68 136 72L131 120C129 134 125 142 120 150C115 142 111 134 109 120Z','#fff','opacity=".2"')
    o+=both(P('M166 112C170 120 167 130 163 138C158 130 158 120 166 112Z','#1B3FB0','opacity=".18"'))
    # kuif
    o+=P('M94 74C92 62 100 54 112 54C108 58 109 61 111 62C115 54 126 50 138 55C132 57 131 60 131 62C140 60 147 65 148 74C140 70 134 73 131 80C127 74 122 75 119 84C115 76 110 75 106 82C104 75 100 72 94 74Z',u('bd'))
    # snuit
    muz=sym([(0,154),('C',16,150,34,154,40,166),('C',48,182,42,200,26,206),('C',16,210,8,210,0,210)])
    o+=P(muz,u('bm'))+P('M160 166C168 182 162 200 146 206C136 210 128 210 120 210C138 206 150 194 148 178C147 168 142 160 136 155C148 155 157 159 160 166Z','#5E9CE0','opacity=".28"')
    o+=both(P('M131 170C136 164 145 166 146 173C143 178 134 178 131 170Z',INK['b']))
    o+=S({'calm':'M105 194Q122 200 138 191','firm':'M106 196Q120 192 134 196','smile':'M103 190Q120 207 137 190','soft':'M104 192Q121 202 138 190'}[mood],INK['b'],3.6,'class="mouth"')
    o+=eyes('b',124,26,mood)+brow('b',104,26,mood)
    return o
def bear(mood='calm'):
    o=both(f'<circle cx="170" cy="83" r="21.500" fill="{u("ed")}"/><circle cx="170" cy="84" r="12" fill="#E3D6FF" opacity=".8"/>')
    head=sym([(0,64),('C',28,62,50,74,57,98),('C',62,112,62,124,62,136),('C',63,142,66,147,70,151),('C',67,154,64,155,62,155.5),('C',63,161,64,165,66,169),('C',61,172,57,173,53,173),('C',45,199,27,212,0,212)])
    o+=P(head,u('e'))
    o+=P('M177 98C182 112 182 124 182 136C183 142 186 147 190 151C187 154 184 155 182 155.5C183 161 184 165 186 169C181 172 177 173 173 173C165 199 147 212 120 212C142 202 155 186 158 162C161 138 170 120 164 79C170 84 175 91 177 98Z','#43209A','opacity=".24"')
    o+=P('M102 72C112 67 128 67 138 72L131 112C129 124 125 132 120 138C115 132 111 124 109 112Z','#fff','opacity=".18"')
    o+=both(S('M168 118C171 122 172 126 172 130','#43209A',2.4,'opacity=".25"'))
    muz=sym([(0,148),('C',20,148,34,158,35,176),('C',36,196,20,208,0,208)])
    o+=P(muz,u('em'))+P('M155 176C156 196 140 208 120 208C136 202 146 190 145 174C144 162 138 154 132 150C146 153 154 163 155 176Z','#9A7BDC','opacity=".3"')
    o+=P('M105 160C106 153 134 153 135 160C136 168 127 175 120 177C113 175 104 168 105 160Z',INK['e'])+f'<ellipse cx="114" cy="159.500" rx="4.500" ry="2.200" fill="#fff" opacity=".45"/>'+S('M120 177V185',INK['e'],3)
    o+=S({'calm':'M107 188Q120 195 133 188','firm':'M109 191.5Q120 187 131 191.5','smile':'M105 187Q120 201 135 187','soft':'M106 188Q120 197 134 188'}[mood],INK['e'],3.6,'class="mouth"')
    o+=eyes('e',131,25,mood)+brow('e',104,25,mood)
    # bril
    o+=both(f'<circle cx="145" cy="130" r="18" fill="#fff" fill-opacity=".1" stroke="{u("g")}" stroke-width="3.200"/>'+S('M163 127L178 121','#F2C46B',3.2))+S('M127.500 127Q120 121 112.500 127','#F2C46B',3.2)+S('M84 124Q88 118 94 117','#fff',2.6,'opacity=".7"')+S('M134 124Q138 118 144 117','#fff',2.6,'opacity=".7"')
    return o
# ---- handen: vier vingers, duim aan de kant van het hoofd (linkerhand van de coach, rechts in beeld) ----
def sleeve(k,x,y,w=34):
    j,ink,rim=('sb','#141B4D','#8FDCFF') if k=='b' else ('se','#22134A','#CDB8FF')
    a,b=x-w/2,x+w/2
    o=P(f'M{f(a-3)} {y+12}C{f(a-8)} {y+34} {f(a-12)} {y+60} {f(a-14)} 306L{f(b+18)} 306C{f(b+14)} {y+58} {f(b+8)} {y+34} {f(b+3)} {y+12}Z',u(j))
    o+=S(f'M{f(a-3)} {y+12}C{f(a-8)} {y+34} {f(a-12)} {y+60} {f(a-14)} 304',rim,2,'opacity=".8"')+S(f'M{f(b-2)} {y+30}C{f(b+2)} {y+42} {f(b+3)} {y+52} {f(b+4)} {y+66}',ink,2,'opacity=".4"')+S(f'M{f(a+4)} {y+36}C{f(a+10)} {y+40} {f(a+16)} {y+40} {f(a+22)} {y+36}',ink,2,'opacity=".3"')
    o+=f'<rect x="{f(a-5)}" y="{y+2}" width="{w+10}" height="13" rx="6" fill="{ink}"/>'+''.join(S(f'M{f(a+2+i*(w-4)/5)} {y+5}v7',rim,1.3,'opacity=".45"') for i in range(6))
    return o
def finger(x,y,w,h,rot,col,ol): return f'<rect x="{f(x-w/2)}" y="{f(y-h)}" width="{w}" height="{h+10}" rx="{w/2}" fill="{col}" stroke="{ol}" stroke-width="1.600" transform="rotate({rot} {f(x)} {f(y)})"/>'
def palm(k,x,y):
    c,ol=(u('b'),'#2447B4') if k=='b' else (u('e'),'#4B28A6'); pad='#DDF2FF' if k=='b' else '#EFE7FF'
    o=''.join(finger(x+dx,y-27,11.5,h,r,c,ol) for dx,h,r in((-13,25,-8),(-1.5,30,-2),(10,27,4),(20.5,19,11)))
    o+=f'<path d="M{x-12} {y+5}C{x-22} {y-1} {x-31} {y-11} {x-36} {y-22}C{x-38} {y-29} {x-30} {y-33} {x-25} {y-27}C{x-22} {y-22} {x-19} {y-19} {x-14} {y-18}Z" fill="{c}" stroke="{ol}" stroke-width="1.600" stroke-linejoin="round"/>'
    o+=f'<path d="M{x-19} {y-29}C{x-12} {y-34} {x+18} {y-35} {x+26} {y-27}C{x+27} {y-10} {x+21} {y+5} {x+13} {y+9}L{x-8} {y+9}C{x-16} {y+3} {x-20} {y-10} {x-19} {y-29}Z" fill="{c}"/>'
    o+=S(f'M{x+26} {y-27}C{x+27} {y-10} {x+21} {y+5} {x+13} {y+9}',ol,1.6)+S(f'M{x-14} {y+4}C{x-11} {y+7} {x-10} {y+8} {x-8} {y+9}',ol,1.6)
    o+=S(f'M{x-13} {y-17}C{x-4} {y-22} {x+8} {y-22} {x+19} {y-19}',pad,2,'opacity=".6"')+S(f'M{x-15} {y-11}C{x-6} {y-12} {x-1} {y-5} {x-1} {y+4}',pad,2,'opacity=".6"')+S(f'M{x+4} {y-10}C{x+9} {y-12} {x+14} {y-12} {x+18} {y-11}',pad,1.8,'opacity=".4"')
    return o
def fist(k,x,y,up):
    """vuist met vingers naar voren; up = 'duim' of 'wijs'"""
    c,ol=(u('b'),'#2447B4') if k=='b' else (u('e'),'#4B28A6')
    o=''
    if up=='duim': o+=f'<path d="M{x-9} {y-20}C{x-12} {y-30} {x-10} {y-42} {x-4} {y-51}C{x+3} {y-55} {x+9} {y-50} {x+8} {y-42}C{x+7} {y-35} {x+8} {y-28} {x+12} {y-20}Z" fill="{c}" stroke="{ol}" stroke-width="1.600"/>'
    o+=f'<path d="M{x-14} {y-24}C{x-6} {y-30} {x+12} {y-30} {x+19} {y-22}C{x+24} {y-12} {x+22} {y+2} {x+14} {y+8}L{x-10} {y+8}C{x-18} {y+2} {x-18} {y-16} {x-14} {y-24}Z" fill="{c}" stroke="{ol}" stroke-width="1.600"/>'
    if up=='wijs':
        o+=finger(x-9,y-18,12,38,-3,c,ol)
        o+=''.join(f'<rect x="{x-3+i*9.5}" y="{y-27+i*1.5}" width="9.800" height="{23-i*1.5}" rx="4.900" fill="{c}" stroke="{ol}" stroke-width="1.500"/>' for i in range(3))
        o+=f'<path d="M{x-17} {y-8}C{x-14} {y-16} {x-2} {y-14} {x+8} {y-10}C{x+13} {y-7} {x+11} {y-1} {x+5} {y-1}C{x-4} {y-1} {x-14} {y+2} {x-17} {y-8}Z" fill="{c}" stroke="{ol}" stroke-width="1.500"/>'
    else: o+=''.join(f'<rect x="{x-19+i*.8}" y="{y-25+i*8.2}" width="{26-i*1.4}" height="8.800" rx="4.400" fill="{c}" stroke="{ol}" stroke-width="1.500"/>' for i in range(4))
    return o
def grip(k,x,y):   # vingers om een voorwerp
    c,ol=(u('b'),'#2447B4') if k=='b' else (u('e'),'#4B28A6')
    return ''.join(f'<rect x="{x-19}" y="{f(y-19+i*8.8)}" width="{25-abs(i-1.3)*2:.1f}" height="9.600" rx="4.800" fill="{c}" stroke="{ol}" stroke-width="1.500"/>' for i in range(4))
def back(k,x,y):
    c,ol=(u('b'),'#2447B4') if k=='b' else (u('e'),'#4B28A6')
    return f'<path d="M{x-8} {y-22}C{x+6} {y-28} {x+20} {y-20} {x+21} {y-4}C{x+22} {y+8} {x+16} {y+18} {x+8} {y+20}L{x-10} {y+18}Z" fill="{c}" stroke="{ol}" stroke-width="1.600"/>'
arm=lambda inner,cls='':f'<g class="arm {cls}">{inner}</g>'
def tablet(k,x,y):
    return f'<g transform="rotate(5 {x} {y})"><rect x="{x-33}" y="{y-48}" width="66" height="86" rx="10" fill="#E9F1FF"/><rect x="{x-29}" y="{y-44}" width="58" height="78" rx="7" fill="{u("sc")}"/>'+''.join(f'<path d="M{x+dx} {y+a}V{y+b}" stroke="{c}" stroke-width="1.600"/><rect x="{x+dx-3.5}" y="{y+a+4}" width="7" height="{b-a-8}" rx="1.800" fill="{c}"/>' for dx,a,b,c in((-20,0,24,'#E3A0B4'),(-9,-6,18,'#74D6B0'),(2,-16,8,'#74D6B0'),(13,-28,-4,'#74D6B0')))+S(f'M{x-22} {y+26}L{x-8} {y+14}L{x+3} {y+2}L{x+19} {y-26}','#F2C46B',2.6,'class="tline" pathLength="1"')+f'<circle class="tap" cx="{x+19}" cy="{y-26}" r="5" fill="none" stroke="#FFE9B8" stroke-width="2"/></g>'
def mug(x,y):
    return f'<path d="M{x-22} {y-28}H{x+22}L{x+18} {y+20}C{x+17} {y+26} {x+12} {y+28} {x+6} {y+28}H{x-6}C{x-12} {y+28} {x-17} {y+26} {x-18} {y+20}Z" fill="#F3F6FF"/><path d="M{x+8} {y-28}H{x+22}L{x+18} {y+20}C{x+17} {y+26} {x+12} {y+28} {x+6} {y+28}C{x+10} {y+10} {x+10} {y-10} {x+8} {y-28}Z" fill="#B9C6EE" opacity=".55"/><ellipse cx="{x}" cy="{y-28}" rx="22" ry="5" fill="#3B2A22"/><ellipse cx="{x}" cy="{y-28}" rx="22" ry="5" fill="none" stroke="#fff" stroke-width="2"/><g transform="translate({x-2} {y-8}) scale(1.050)">{P(MOON,"#5B6FE0")}</g>'+S(f'M{x-7} {y-38}c-5-7 5-11 0-19','#DCE6FF',3,'class="steam" opacity=".6"')+S(f'M{x+7} {y-38}c-5-7 5-11 0-19','#DCE6FF',3,'class="steam s2" opacity=".6"')
def shield(x,y):
    return f'<path d="M{x} {y-52}C{x+12} {y-44} {x+26} {y-40} {x+38} {y-40}C{x+39} {y-4} {x+28} {y+24} {x} {y+40}C{x-28} {y+24} {x-39} {y-4} {x-38} {y-40}C{x-26} {y-40} {x-12} {y-44} {x} {y-52}Z" fill="{u("g")}"/><path d="M{x} {y-43}C{x+11} {y-37} {x+21} {y-33} {x+31} {y-33}C{x+31} {y-4} {x+22} {y+18} {x} {y+31}C{x-22} {y+18} {x-31} {y-4} {x-31} {y-33}C{x-21} {y-33} {x-11} {y-37} {x} {y-43}Z" fill="#2A1A5E"/><path d="M{x} {y-43}C{x+11} {y-37} {x+21} {y-33} {x+31} {y-33}C{x+31} {y-4} {x+22} {y+18} {x} {y+31}Z" fill="#170C3D" opacity=".55"/>'+S(f'M{x-21} {y-14}L{x-9} {y-20}L{x+2} {y-8}L{x+12} {y-2}L{x+20} {y+3}','#CDB8FF',2.6)+S(f'M{x-24} {y+8}H{x+24}','#FF9A62',3.4,'stroke-dasharray="6 5"')
def clip(x,y):
    rows=''.join(f'<g class="ck ck{i}"><rect x="{x-23}" y="{yy}" width="11" height="11" rx="3" fill="{"#74D6B0" if ok else "#FF9A62"}"/>'+(S(f'M{x-20.5} {yy+5.5}l2.500 2.600 4.200-5','#10204A',2) if ok else S(f'M{x-17.5} {yy+2.6}v3.400M{x-17.5} {yy+8.6}v.1','#10204A',2.2))+f'</g><rect x="{x-7}" y="{yy+3.5}" width="{w}" height="4" rx="2" fill="#A9B2D8"/>' for i,(yy,ok,w) in enumerate(((y-30,1,28),(y-12,1,22),(y+6,0,26))))
    return f'<g transform="rotate(4 {x} {y})"><rect x="{x-34}" y="{y-50}" width="68" height="88" rx="9" fill="#8A5A22"/><rect x="{x-34}" y="{y-50}" width="68" height="88" rx="9" fill="{u("g")}" opacity=".55"/><rect x="{x-29}" y="{y-42}" width="58" height="75" rx="5" fill="#F8F9FF"/><rect x="{x-14}" y="{y-57}" width="28" height="14" rx="5" fill="{u("g")}"/><circle cx="{x}" cy="{y-52}" r="2.600" fill="#7A4E12"/>{rows}</g>'
PARTS={'Bb':body('b'),'Be':body('e'),'bc':bull('calm'),'bs':bull('soft'),'bh':bull('smile'),'ec':bear('calm'),'ef':bear('firm'),
 'tab':arm(sleeve('b',200,262)+back('b',200,254)+tablet('b',184,226)+grip('b',214,254),'up'),
 'mok':arm(sleeve('b',200,262)+back('b',200,252)+mug(184,236)+grip('b',210,246),'up'),
 'dui':arm(sleeve('b',200,250)+fist('b',200,246,'duim'),'pop'),
 'stp':arm(sleeve('e',200,246)+palm('e',200,240),'push'),
 'wijs':arm(sleeve('e',202,254)+fist('e',202,250,'wijs'),'pop'),
 'sch':arm(sleeve('e',204,266)+back('e',202,256)+shield(180,238)+grip('e',216,252),'up'),
 'klem':arm(sleeve('e',202,262)+back('e',202,254)+clip(184,228)+grip('e',216,256),'up')}
DEFS+=''.join(f'<clipPath id="cz-{i}"><path d="{w}"/></clipPath>' for i,w in CLIPS.items())
POSES={'bull_idle':('Bb','bc',''),'bull_plan':('Bb','bc','tab'),'bull_wait':('Bb','bs','mok'),'bull_good':('Bb','bh','dui'),
 'bear_idle':('Be','ec',''),'bear_stop':('Be','ef','stp'),'bear_news':('Be','ec','wijs'),'bear_shield':('Be','ef','sch'),'bear_check':('Be','ec','klem')}
HEADS={'bull_head':'bc','bear_head':'ec'}
t=lambda v: re.sub(r'(\d\.\d)00\b',r'\1',v)
js=lambda o: json.dumps(o,ensure_ascii=False,separators=(',',':'))
out='/* FLOWW coaches: stier (mentor) en beer (risk manager). Elke boodschap heeft een eigen houding. Lijf, koppen en armen staan één keer in dit bestand en worden hier samengesteld. */\n(()=>{const P='+js({k:t(v) for k,v in PARTS.items()})+',Q='+js(POSES)+',H='+js(HEADS)+',art={};for(const k in H)art[k]=`<g class="hd">${P[H[k]]}</g>`;for(const k in Q){const[b,h,a]=Q[k];art[k]=`<g class="bob">${P[b]}<g class="hd">${P[h]}</g></g>${a?P[a]:""}`}window.FLOWW_COACH={defs:'+js(t(DEFS))+',art}})();\n'
open(sys.argv[1] if len(sys.argv)>1 else 'coach-art.js','w').write(out); print(len(out),{k:len(v) for k,v in PARTS.items()})
