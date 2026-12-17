"""Offline sound design for Petty Court. Requires numpy, no sample libraries."""
import wave
import numpy as np
np.random.seed(47)
sr=32000
def empty(duration):
    global mix
    mix=np.zeros(round(duration*sr))
def add(t,x,amp):
    j=round(t*sr)
    n=min(len(mix)-j,len(x))
    if n<=0:return
    mix[j:j+n]+=amp*x[:n]
def tone(t,m,dur=.25,vol=.4,style='wood',bend=0):
    x=np.arange(int(sr*dur))/sr
    f=440*2**((m-69)/12)
    p=2*np.pi*f*(x+bend*.01*(1-np.exp(-x*85)))
    if style=='pluck': w=np.sin(p)+.45*np.sin(2*p)+.21*np.sin(3*p)+.12*np.sin(5*p)
    elif style=='bell':w=np.sin(p)+.28*np.sin(3.01*p)+.22*np.sin(4*p)
    elif style=='reed':w=np.sin(p)+.3*np.sin(3*p)+.13*np.sin(5*p)
    elif style=='brass':w=np.tanh(1.7*np.sin(p)+.85*np.sin(2*p)+.48*np.sin(3*p))
    else:w=np.sin(p)+.42*np.sin(2.58*p)+.18*np.sin(5.27*p)
    a=90 if style in ('reed','brass') else 780
    dec=2 if style in ('reed','brass') else 6
    add(t,w*np.exp(-dec*x/dur)*np.minimum(1,x*a)*np.minimum(1,(dur-x)*100),vol)
def hiss(t,dur=.08,vol=.3):
    x=np.arange(int(sr*dur))/sr
    a=np.random.normal(0,.65,len(x)+1)
    add(t,(a[1:]-a[:-1])*.64*np.exp(-x*6/dur),vol)
def thud(t,vol=1):
    tone(t,42,.18,.67*vol,'pluck',1.4)
    tone(t,48,.34,.45*vol,'wood',.3)
    hiss(t,.065,.22*vol)
def write(name,gain=.8):
    x=mix.copy()
    for delay,amp in [(0.034,.087),(.075,.067),(.096,.06),(.142,.05)]:
        k=int(sr*delay)
        x[k:]+=amp*mix[:-k]
    x=np.tanh(x)*gain
    x[-100:]*=np.linspace(1,0,100)
    with wave.open('assets/'+name+'.wav','wb') as w:
        w.setparams((1,2,sr,0,'NONE','NONE'))
        w.writeframes((x*32000).astype('<i2').tobytes())
empty(.2)
tone(0,65,.12,.54,'wood',1.1)
tone(.022,77,.08,.22,'bell')
write('tap',.53)
empty(.4)
tone(0,70,.18,.5,'wood',-.7)
tone(.05,78,.22,.35,'bell',-.32)
write('pop')
empty(.72)
for t,v in [(0,1),(.093,.24),(.175,.1)]:
    thud(t,v)
    tone(t,59,.25,.8*v,'wood',.6)
    tone(t,67,.115,.56*v,'wood')
    hiss(t,.14,.51*v)
write('bang')
for i,m in enumerate([60,64,67,72,76]):
    empty(.7)
    tone(0,m,.45,.6,'wood',.15)
    tone(.04,m+12,.42,.17,'bell')
    write('vote'+str(i),.68)
    empty(.92)
    tone(0,m+7,.46,.64,'pluck',-.33)
    tone(.13,m+19,.7,.32,'bell')
    write('note'+str(i),.65)
empty(2.2)
for t,m in enumerate([88,95,88,92,88,95,88,92,95]):
    tone(t*.2,m,.38,.32,'bell')
write('coin')
empty(7.12)
for i in range(13):
    t=i*.54
    thud(t,.85)
    for m in [38,45,53+i*.16]:
        tone(t,m,.44,.25,'brass',-.11)
    tone(t+.26,77+i,.15,.22,'wood')
    hiss(t+.28,.14,.18)
for t in np.arange(0,6.92,.064):
    a=.045+.27*(t/7)**3
    hiss(t,.168,a)
    tone(t,53,.1,a*.78,'wood')
for m in range(12):tone(5.72+m*.095,65+m,.22,.12,'reed')
write('roll',.65)
empty(2.72)
for i,(t,m,d) in enumerate([(0,60,.19),(.17,64,.18),(.34,67,.2),(.53,72,.42),(.86,69,.15),(1,72,1.12)]):
    for interval in [0,-5,-12]:
        tone(t,m+interval,d,.28,'brass')
    thud(t,.76)
    hiss(t,d*2,.14)
for i,m in enumerate([72,76,79,84,88]):
    tone(1.03+i*.085,m,1,.25,'bell')
write('win')
empty(16)
# Two-beat bass, offbeat chords, swung clarinet melody and brushes
for i,(root,chord) in enumerate([(36,[55,60,64,69]),(33,[55,61,64,69]),(38,[57,60,65,69]),(31,[53,59,62,67]),(36,[55,60,64,69]),(33,[55,61,64,69]),(38,[57,60,65,69]),(31,[53,59,62,67])]):
    t=i*2
    for j in range(4):
        tone(t+j*.5,root+[0,7,12,7][j],.48,.45,'pluck',.18)
        hiss(t+j*.5,.105,.095)
        hiss(t+j*.5+.32,.08,.04)
        if j%2:hiss(t+j*.5,.26,.1)
        else:thud(t+j*.5,.33)
    for j in [.33,.98,1.31,1.81]:
        for m in chord:tone(t+j,m,.21,.094,'pluck')
for k,bar in enumerate([[64,67,69,None,67,None,64,60],[61,None,None,64,67,69,70,None],[69,None,65,62,None,57,60,62],[64,None,62,None,59,None,None,None],[72,71,72,None,67,None,64,60],[61,None,64,None,67,69,70,None],[69,None,65,None,62,None,65,69],[67,65,62,None,59,None,60,None]]):
    for j,m in enumerate(bar):
        if m:tone(k*2+(j//2)*.5+(j%2)*.32,m,.17 if j%2 else .29,.25,'reed',-.17)
write('theme',.36)
empty(2.45)
for i,m in enumerate([64,62,60,56]):
    t=[0,.25,.49,.94][i]
    d=.24 if i<3 else 1.17
    tone(t,m-12,d,.6,'brass',-.28)
    tone(t,m-5,d,.3,'reed',-.33)
    tone(t,m,d,.3,'reed',-.25)
    thud(t,.35)
write('summons',.65)
empty(.72)
for i in range(3):
    t=.08*i
    hiss(t,.12,.3)
    tone(t,51+i*5,.1,.28,'wood')
tone(.26,78,.35,.22,'bell')
write('print',.63)
