// Motor, wind, pickup chirps and impact transients. Starts on user input.
let context, wind, motor, pitch, noise, volume
export const sound={
  on:false,
  toggle(){
    if(!context){
      context=new (window.AudioContext||window.webkitAudioContext)()
      noise=context.createBuffer(1,context.sampleRate*3,context.sampleRate)
      const pcm=noise.getChannelData(0)
      for(let i=0;i<pcm.length;i++)pcm[i]=Math.random()*2-1
      const source=context.createBufferSource()
      source.buffer=noise;source.loop=true
      wind=context.createBiquadFilter();wind.frequency.value=270
      volume=context.createGain();volume.gain.value=.1
      source.connect(wind).connect(volume).connect(context.destination)
      source.start()
      motor=context.createOscillator();motor.type='triangle';motor.frequency.value=40
      pitch=context.createGain();pitch.gain.value=.016
      motor.connect(pitch).connect(context.destination)
      motor.start()
    }
    this.on=!this.on
    if(this.on)context.resume()
    else context.suspend()
  },
  drive(speed,boost){
    if(!this.on)return
    const t=context.currentTime
    motor.frequency.setTargetAtTime(38+speed*3.1+boost*70,t,.12)
    pitch.gain.setTargetAtTime(speed>.5?.034:.001,t,.12)
    wind.frequency.setTargetAtTime(250+speed*32+boost*780,t,.12)
    volume.gain.setTargetAtTime(.047+speed*.003,t,.1)
  },
  event(kind){
    if(!this.on)return
    if(['pass','boost','win','trick','break'].includes(kind)){
      const air=context.createBufferSource(),filter=context.createBiquadFilter(),level=context.createGain()
      air.buffer=noise
      filter.type='bandpass'
      const t=context.currentTime,d=kind==='win'?1.75:kind==='boost'?1.12:.45
      filter.frequency.setValueAtTime(190,t)
      filter.frequency.exponentialRampToValueAtTime(kind==='break'?3700:1750,t+d*.23)
      filter.frequency.exponentialRampToValueAtTime(105,t+d)
      level.gain.setValueAtTime(.001,t)
      level.gain.linearRampToValueAtTime(.24,t+d*.18)
      level.gain.exponentialRampToValueAtTime(.001,t+d)
      air.connect(filter).connect(level).connect(context.destination)
      air.start(t);air.stop(t+d)
    }
    const param={shield:[1140,245,.34,.06],lost:[350,88,.62,.06],trick:[270,860,.29,.05],gem:[1240,2120,.115,.049],hit:[152,32,.32,.14],jump:[230,640,.22,.06],
      boost:[108,1024,.67,.085],vault:[520,1180,.26,.055],crash:[190,26,.67,.12],
      pad:[184,520,.31,.06],win:[270,1280,.63,.1],world:[430,1440,.68,.054],tap:[550,390,.07,.042],
      repair:[523,1080,.26,.06],flux:[523,1320,.26,.08],break:[230,95,.19,.09]}[kind]
    if(!param)return
    const [a,b,d,g]=param
    const tone=context.createOscillator(),gain=context.createGain(),t=context.currentTime
    tone.type=b<180?'triangle':'sine'
    tone.frequency.setValueAtTime(a,t);tone.frequency.exponentialRampToValueAtTime(b,t+d)
    gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(g,t+.01)
    gain.gain.exponentialRampToValueAtTime(.0001,t+d)
    tone.connect(gain).connect(context.destination)
    tone.start();tone.stop(t+d)
  }
}
