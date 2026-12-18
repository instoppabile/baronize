type Player = {
  getCurrentTime(): number;
  getPlayerState(): number;
  getPlaybackRate?(): number;
  getVideoData?(): {video_id?:string; title?:string};
};

export function createRhythm(){
  var owner:Player|null=null, key='', bpm=120, offset=0, taps:number[]=[];
  var last=-1, position=0, stamp=0, speed=1, running=false;
  function read(player:Player|null, now:number){
    try {
      if(!player)return null;
      var data=player.getVideoData ? player.getVideoData() : {};
      var title=data.title || '', id=(data.video_id || '')+'|'+title;
      var seconds=player.getCurrentTime(), state=player.getPlayerState();
      if(!isFinite(seconds)||seconds<0||[0,1,2,3].indexOf(state)<0)return null;
      var rate=(player.getPlaybackRate && player.getPlaybackRate()) || 1;
      if(player!==owner || id!==key){
        owner=player; key=id; taps=[]; offset=0; last=-1;
        var match=/\b(\d{2,3}(?:\.\d+)?)\s*bpm\b|\bbpm\s*[:=-]?\s*(\d{2,3})\b/i.exec(title);
        var value=match ? Number(match[1]||match[2]) : 0;
        bpm=value>=40 && value<=240 ? value : 120;
      }
      // Interpolate infrequent iframe updates without running through a stall.
      if(seconds!==last || running!==(state===1) || speed!==rate){
        if(last>=0 && (seconds<last || Math.abs(seconds-last-(now-stamp)*speed/1000)>.6 || speed!==rate)) taps=[];
        position=last=seconds; stamp=now; speed=rate; running=state===1;
        if(!running)taps=[];
      }
      var time=position+(running ? Math.min(.35,Math.max(0,now-stamp)/1000)*speed : 0);
      return {beat:(time-offset)*bpm/60, time:time, running:running && now-stamp<400, bpm:bpm};
    } catch (error) {return null;}
  }
  function tap(player:Player|null, now:number){
    var sample=read(player,now);
    if(!sample || !sample.running)return '';
    var instant=now*speed/1000;
    var gap=instant-taps[taps.length-1];
    if(gap<.24 || gap>1.51)taps=[];
    taps.push(instant);
    if(taps.length<4)return taps.length+'/4';
    bpm=Math.min(240,Math.max(40,Math.round(180/(instant-taps[0]))));
    offset=sample.time; taps=[];
    return bpm+' BPM';
  }
  return {read:read,tap:tap};
}
export type RhythmSample = ReturnType<ReturnType<typeof createRhythm>['read']>;

