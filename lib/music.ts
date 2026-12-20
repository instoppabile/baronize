const edges=[20,60,150,500,2000,4000,8000,16000];
const {max,min,exp}=Math;
export type Percussion={kick:number,snare:number,hat:number,beat:number,bpm:number};
export function createMusic(withColumns=true){
  const bands=new Float32Array(7), previous=new Float32Array(7);
  const onset=new Float32Array(7), floor=new Float32Array(7);
  const columns=new Float32Array(45);
  const frame={bands,columns,bpm:120,beats:0,kick:0,snare:0,hat:0,speed:.42,attack:0,energy:0,level:0,drive:0,eruption:-10};
  let lastSnare=-1,lastHat=-1;
  let time=0,last=-10,peak=.45,flux=.03,lowFlux=.03,tempo=120;
  const intervals:number[]=[];
  return (bins:Uint8Array,hz:number,dt:number,beat?:number,bpm?:number,drums?:Percussion)=>{
    if(dt<=0)return frame;
    time+=dt;
    function mean(lo:number,hi:number){
      const start=max(1,Math.ceil(lo/hz)),end=min(bins.length,max(start+1,Math.ceil(hi/hz)));
      let sum=0;
      for(let j=start;j<end;j++)sum+=bins[j];
      return sum/(255*max(1,end-start));
    }
    let rise=0,low=0,total=0;
    peak=max(.25,peak*exp(-dt*.32));
    for(let i=0;i<7;i++){
      const v=mean(edges[i],edges[i+1]),delta=max(0,v-previous[i]);
      previous[i]=v;
      onset[i]=max(0,delta-.009-1.6*floor[i]);
      floor[i]+=(delta-floor[i])*(1-exp(-dt*3));
      peak=max(peak,v);
      rise+=delta/7;
      if(i<2)low+=delta*.5;
    }
    const gain=min(2,.92/peak);
    for(let i=0;i<7;i++){
      const target=previous[i]*gain;
      bands[i]+=(target-bands[i])*(1-exp(-dt*(target>bands[i]?36:7)));
      total+=bands[i]/7;
    }
    let lo=hz;
    for(let i=0;withColumns && i<45;i++){
      // Start with individual FFT bins, then widen towards the treble.
      const hi=max(Math.round(lo/hz)+1,Math.round((16000/hz)**((i+1)/45)))*hz;
      const target=mean(lo-hz*.001,hi-hz*.001)*gain;
      columns[i]+=(target-columns[i])*(1-exp(-dt*(target>columns[i]?30:6)));
      lo=hi;
    }
    frame.level=total/gain; // Mean spectrum before automatic gain compensation.
    frame.energy+=(total-frame.energy)*(1-exp(-dt*(total<.001?3:2)));
    frame.attack=max(frame.attack*exp(-dt*13),min(1,max(0,rise-flux*1.35)*9));
    // A snare needs body and crack together. Reserve the bright residual for hats.
    const body=onset[2]+.35*onset[3];
    const crack=onset[4]+.35*onset[5];
    const snap=min(body,crack)*gain;
    const shimmer=(.55*onset[5]+.45*onset[6]-.32*onset[4])*gain;
    frame.snare*=exp(-dt*12);
    frame.hat*=exp(-dt*23);
    if(snap>.025 && time-lastSnare>.095){
      frame.snare=min(1,snap*6);
      lastSnare=time;
    }
    if(shimmer>.019 && time-lastHat>.052){
      frame.hat=min(1,shimmer*6);
      lastHat=time;
    }
    frame.kick*=exp(-dt*8);
    if(drums){
      frame.kick=drums.kick;
      frame.snare=drums.snare;
      frame.hat=drums.hat;
      beat=drums.beat;
      bpm=drums.bpm;
    }else if(low>max(.035,lowFlux*1.75) && time-last>.24){
      const gap=time-last;
      if(gap>1.5)intervals.length=0;
      else{
        intervals.push(gap);
        if(intervals.length>7)intervals.shift();
        const sorted=intervals.slice().sort((a,b)=>a-b);
        let period=sorted[Math.floor(sorted.length/2)];
        while(period<.315)period*=2;
        while(period>.92)period/=2;
        if(sorted.length>=2)tempo=60/period;
      }
      last=time;
      frame.kick=min(1,low*gain*5);
    }
    if(frame.kick>.68 && time-frame.eruption>7)frame.eruption=time;
    lowFlux+=(low-lowFlux)*(1-exp(-dt*3));
    flux+=(rise-flux)*(1-exp(-dt*3));
    frame.bpm+=((bpm??tempo)-frame.bpm)*(1-exp(-dt*4));
    // Ease phase errors after taps and seeks without snapping the gait.
    const target=beat??(time-last)*frame.bpm/60;
    const error=target-(frame.beats+dt*frame.bpm/60);
    const correction=beat===undefined && time-last>1?0:error-Math.round(error);
    frame.beats+=dt*(frame.bpm/60+max(-.38,min(.38,correction*3)));
    // Integrate speed rather than multiplying elapsed time by a changing tempo.
    const pace=max(.7,min(1.45,frame.bpm/120));
    const speed=.42+pace*(.53*bands[1]+.58*frame.energy+1.12*frame.kick+.37*frame.snare+.055*frame.hat);
    frame.speed+=(min(2.55,speed)-frame.speed)*(1-exp(-dt*(speed>frame.speed?35:10)));
    frame.drive+=dt*(frame.kick+.32*frame.snare+.05*frame.hat+.4*bands[3]+.28*frame.energy);
    return frame;
  };
}
export type Music=ReturnType<ReturnType<typeof createMusic>>;
