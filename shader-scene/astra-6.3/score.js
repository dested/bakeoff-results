// Original score for The Lantern Keeper. All voices, including the room
// impulse and the breeze, are synthesized here. Times are in seconds.
const hz = key => 440 * 2 ** ((key-69)/12)

// The progression takes two visits of the koi to get home.
const chords = [
    [40,47,55,59,66], [36,43,52,59,62], [38,45,55,57,64], [33,40,52,55,59],
    [36,43,52,59,64], [43,50,55,59,62], [38,45,54,57,64], [40,47,55,59,66],
    [36,43,55,59,64], [35,42,50,55,62], [33,40,52,55,59], [36,43,52,59,62],
    [43,50,55,59,66], [38,45,54,57,64], [36,43,52,59,62], [38,45,52,57,62]
]
// Short answering phrases leave room for the long decays.
const tune = [
    [.18,64], [1.25,71], [2.74,74], [3.18,71,.6],
    [4.2,67], [5.62,64,.77], [6.07,59,.6], [7.6,62,.52],
    [8.12,69], [9.62,74], [10.38,76,.65], [11,78,.45],
    [13,83,.86], [14.5,79,.63], [15,76], [16.1,71,.8],
    [17.6,74], [18.06,76,.68], [19.1,79,.53], [20.07,83],
    [21.12,86,.45], [21.57,83,.53], [22.57,79,.68], [23.08,76,.57],
    [24,74], [25.61,69,.7], [26.5,71,.8], [27.15,66,.45],
    [28.06,64], [29.6,59,.48], [30.14,62,.52],
    [32.17,67], [33.09,71,.71], [34.62,76], [35.2,74,.54],
    [36.11,71], [37.62,67,.75], [38.18,62,.53],
    [40.13,64], [40.6,67,.52], [41.04,71], [42.04,76,.75], [42.82,79,.48],
    [45,86], [46.6,83,.65], [47.14,79], [48.16,78,.64],
    [49.54,79], [50,83,.53], [50.62,86,.65], [51.18,88,.57],
    [52.06,86], [53.1,81,.73], [54.11,78,.62], [55.64,76,.4],
    [56.1,79], [57.6,76,.52], [58.2,71,.69], [59.04,67,.51],
    [60.12,69,.78], [61.61,64,.7], [62.1,62,.68]
]

function score(ctx, epoch) {
    let seed = 721
    const random = () => (seed = Math.imul(1664525,seed)+1013904223 >>> 0)/4294967296
    const gain = (volume,destination) => {
        const g = ctx.createGain()
        g.gain.value = volume
        g.connect(destination)
        return g
    }
    const out = gain(.77,ctx.destination)
    const room = ctx.createConvolver()
    const sr = ctx.sampleRate
    const ir = ctx.createBuffer(2,Math.floor(sr*5.2),sr)
    for(let i=0;i<2;i++) {
        const channel = ir.getChannelData(i)
        let z=0
        for(let n=0;n<channel.length;n++) {
            const s=n/sr
            z=.64*z+.36*(2*random()-1)
            channel[n]=z*Math.min(1,s*24)*Math.exp(-1.18*s)
        }
    }
    room.buffer=ir
    room.connect(gain(.83,out))
    const mix = gain(1,out)
    mix.connect(room)
    // A single, quiet reflection from the opposite bank.
    const echo=ctx.createDelay(1)
    echo.delayTime.value=.75
    echo.connect(gain(.16,mix))
    const strings=gain(1,mix)
    strings.connect(echo)

    function pan(x,dest) {
        const node=ctx.createStereoPanner()
        node.pan.value=x
        node.connect(dest)
        return node
    }
    function osc(freq,at,end,dest,shift=0) {
        const o=ctx.createOscillator()
        o.frequency.setValueAtTime(freq*(1+shift),at)
        if(shift) o.frequency.exponentialRampToValueAtTime(freq,at+.18)
        o.connect(dest)
        o.start(at)
        if(end!==null) o.stop(end)
        return o
    }
    // Wood, string and a slightly inharmonic attack. Damp the high
    // partials fastest, leaving the fundamental ringing over the lake.
    function pluck(at,note,level,place,bell=false) {
        if(at<0 || at<ctx.currentTime-.06) return
        const f=hz(note), tap=pan(place,strings)
        const partials=bell ? [1,2.004,2.72,4.12,5.39] : [1,2.002,3.01,4.024,6.01]
        const weights=bell ? [1,.43,.19,.076,.052] : [1,.43,.21,.122,.053]
        partials.forEach((ratio,i)=>{
            const v=level*weights[i]
            const len=(bell?9:4.8)/(1+i*(bell ? .51 : .94))
            const env=gain(0,tap)
            env.gain.setValueAtTime(0,at)
            env.gain.linearRampToValueAtTime(v,at+(bell ? .019 : .008))
            env.gain.exponentialRampToValueAtTime(.000003,at+len)
            osc(f*ratio,at,at+len,env,bell?0:.006)
        })
    }
    function sustain(at,keys) {
        keys.forEach((key,i)=>{
            const f=hz(key), pos=pan((i%2?1:-1)*(.08+i*.134),mix)
            const amp=[.105,.049,.048,.037,.032][i]
            const env=gain(0,pos)
            env.gain.setValueAtTime(0,at)
            env.gain.linearRampToValueAtTime(amp,at+1.65+i*.104)
            env.gain.setTargetAtTime(0,at+3.71,.8)
            env.gain.linearRampToValueAtTime(0,at+8.2)
            osc(f,at,at+8.21,env)
            osc(f*1.003,at,at+8.21,gain(.33,env))
            osc(f*1.997,at,at+8.21,gain(.24,env))
            osc(f*3.006,at,at+8.21,gain(.074,env))
        })
    }
    // Air and distant water. Filtered noise swells into a breath as the
    // keeper's lantern makes contact. Use two slightly different rates.
    const begins=Math.max(epoch,ctx.currentTime)
    const noise=ctx.createBuffer(1,sr*7,sr)
    const data=noise.getChannelData(0)
    for(let n=0;n<data.length;n++)data[n]=random()*2-1
    for(let i=0;i<2;i++) {
        const src=ctx.createBufferSource()
        src.buffer=noise
        src.loop=true
        src.playbackRate.value=1+.086*i
        const filter=ctx.createBiquadFilter()
        filter.type='bandpass'
        filter.frequency.value=i?460:790
        filter.Q.value=.73
        const env=gain(0,pan(i ? .73 : -.73,out))
        env.gain.setTargetAtTime(.073,begins,1.6)
        osc(.13+i*.049,begins,null,gain(.034,env.gain))
        src.connect(filter).connect(env)
        src.start(begins)
    }
    function encounter(at) {
        if(at<ctx.currentTime)return
        const inhale=Math.max(at-2,ctx.currentTime)
        const swell=gain(0,mix)
        swell.gain.setValueAtTime(0,inhale)
        swell.gain.linearRampToValueAtTime(.15,at)
        swell.gain.exponentialRampToValueAtTime(.0001,at+5)
        const filter=ctx.createBiquadFilter()
        filter.type='bandpass'
        filter.frequency.setValueAtTime(185,inhale)
        filter.frequency.exponentialRampToValueAtTime(1450,at)
        filter.frequency.exponentialRampToValueAtTime(365,at+3)
        filter.connect(swell)
        const source=ctx.createBufferSource()
        source.buffer=noise
        source.connect(filter)
        source.start(inhale)
        pluck(at,40,.179,0,true)
        pluck(at+.02,64,.074,.06,true)
        const notes=[76,79,83,86,88,91,95,98]
        notes.forEach((key,i)=>pluck(at+.14+i*.29+random()*.14,key,.027/(1+i*.21),.32-i*.17,true))
    }

    let bar=Math.max(0,Math.floor((ctx.currentTime-epoch)/4))
    return () => {
        while(epoch+bar*4 < ctx.currentTime+5) {
            const start=epoch+bar*4
            const b=bar%16
            const chord=chords[b]
            // Rejoining a tab after suspension shouldn't replay old bars.
            if(start>=ctx.currentTime-4) {
                if(start>ctx.currentTime-2) sustain(Math.max(start,ctx.currentTime),chord)
                if(b%8===3)encounter(start+1)
                if(b%8!==3) {
                    pluck(start+.04,chord[0]+12,.059,-.42)
                    pluck(start+.8,chord[1]+12,.035,-.29)
                }
                if(b%8>=4 && b%8<=6) {
                    for(let i=0;i<6;i++) {
                        pluck(start+1+i*.5+random()*.03,chord[2+i%3]+12,.025,.22+.34*random())
                    }
                }
                for(const [at,key,velocity=1] of tune) {
                    if(Math.floor(at/4)===b)pluck(start+at%4,key,.085*velocity,.08+random()*.24)
                }
            }
            bar++
        }
    }
}

export function startMusic() {
    const began=performance.now()
    const ctx=new AudioContext({latencyHint:'playback'})
    let clock, epoch
    function start() {
        if(ctx.state==='running' && !clock) {
            // When autoplay was blocked, join the piece where the picture is.
            const elapsed=(performance.now()-began)/1000
            epoch=ctx.currentTime+.06-elapsed
            const schedule=score(ctx,epoch)
            schedule()
            clock=setInterval(schedule,1000)
        }
    }
    ctx.onstatechange=start
    start()
    // Start immediately in recording environments. Browsers with a
    // gesture requirement let the first touch, click or key unlock sound.
    const resume=()=>ctx.resume().then(start)
    resume()
    addEventListener('pointerdown',resume)
    addEventListener('keydown',resume)
    return () => ctx.state==='running' && clock ? ctx.currentTime-epoch : null
}
