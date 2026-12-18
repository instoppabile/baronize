export const tvStyle = `
*{box-sizing:border-box}
[hidden],#exitArt,#wide,#visual>.row,#watch,#visual,.idle #bar,.idle #stage>div{display:none!important}
html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#090a0d;color:white;font:1.55vw Arial,sans-serif}
body{background:radial-gradient(ellipse at 90% 0%,#202039,transparent 56%),#0a0a0f}
button,input,a,select{font:inherit;color:inherit;background:#262832;border:0;border-radius:.75vw;padding:.85vw 1.25vw;text-decoration:none}
button:disabled{opacity:.35}
:focus{outline:.29vw solid #ffdc26;outline-offset:.26vw}
button:focus,a:focus,select:focus,.chosen{background:#ffdc26;color:#111}
header,#bar,#stage>div{display:flex;align-items:center}
header{position:absolute;left:7%;top:5%;font-weight:bold;font-size:2.4vw;letter-spacing:-.12vw}
header img{width:3.3vw;vertical-align:middle;margin-right:.65vw}
aside small{font-size:1.25vw;color:#bbbfcf;letter-spacing:.03vw}
main{position:absolute;left:7%;right:7%;top:17%}
#remoteDebug{position:absolute;right:0;top:-12vh;font-size:1.3vw;border-radius:2vw}
#pointerMode{position:absolute;right:17vw;top:-12vh;height:auto;font-size:1.3vw}
#pointerMode[aria-pressed=true]{background:#ffdc26;color:#111}
h1{font-size:3.35vw;margin:0 0 2vw;letter-spacing:-.14vw}
h1:after{content:'.';color:#ffdc26}
form{display:flex;align-items:center}
input{flex:1;min-width:0;background:#191b24;font-size:2vw;padding:1.3vw 1.6vw}
form input,form button{height:4.9vw;border-radius:2.5vw}
form input{padding:0 2vw;background:#1a1b25}
form button{margin-left:1.25vw;min-width:4.9vw}
form :focus{box-shadow:0 0 2vw rgba(255,220,38,.16)}
form .go{background:#ffdc26;color:#111;font-weight:bold}
#suggest{position:relative;white-space:nowrap;overflow:hidden;padding:.7vw;margin:.65vw -.7vw;height:4.7vw}
#suggest button{max-width:26vw;overflow:hidden;text-overflow:ellipsis;margin-right:1vw}
.rail{display:flex;overflow:hidden;position:relative;margin:0 -.8vw;padding:.8vw;align-items:flex-start}
.card{flex:0 0 20.45vw;margin-right:1.4vw;text-align:left;padding:0;overflow:hidden}
.card img{width:100%;height:11.5vw;display:block;object-fit:cover;background:#20212a}
.card span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;height:3.4vw;font:bold 1.38vw/1.7vw Arial;margin:.85vw}
nav{margin-top:2vw}nav span{margin:0 2vw}
aside,#keys,#tracks,#bar,#status,#stage>div{position:fixed;z-index:5}
aside{top:0;bottom:0;left:0;width:30%;padding:5vh 3vw;background:#13141b;box-shadow:0 0 0 100vw rgba(0,0,0,.68)}
aside button,aside a{display:block;width:100%;text-align:left;margin:1.6vh 0;padding:1.2vw}
#keys{bottom:2%;left:7%;right:7%;padding:1vw;background:#14151d;border-radius:1vw}
#keys div{display:flex}
#keys button{margin:.46vw;flex:1;padding:.45vw 0}
.cinema main,.cinema header{display:none}
.cinema #watch,.split #visual{display:block!important}
#slot,iframe,#art{position:fixed;top:0;left:0;width:100%;height:100%;border:0;background:black;pointer-events:none}
#art{z-index:1}
#bar,#stage>div{bottom:5%;left:50%;transform:translateX(-50%);white-space:nowrap;background:#13141bef;padding:1vw;border-radius:1vw}
#stage>div{bottom:auto;top:5%}
#bar>*,#stage>div>*{margin:0 .55vw}
#bar svg{vertical-align:middle;width:1.7vw;height:1.7vw}
#tracks{bottom:0;width:100%;padding:2vw 7vw;background:#101118f5}
#status,#visualFailure{position:fixed;top:7%;right:5%;background:#191920;z-index:6;padding:1vw}
#status:empty{display:none}
.idle{cursor:none}
html.tvRemote,html.tvRemote *{cursor:none!important}
#info{position:fixed;right:0;top:0;bottom:0;background:#191b24;width:41vw;padding:9vh 4vw;z-index:3}
#info p{margin-bottom:4vh}
#info a{display:inline-block}
#myVideos:focus{border-radius:.7vw}
#homeVideos,.browse h1,.browse #results,.browse #suggest:empty{display:none}
.browse #homeVideos{display:block}
#homeVideos h2{font-size:1.65vw;line-height:2vw;letter-spacing:-.04vw;margin:1.6vh 0 0}
#homeVideos h2:before{content:'';display:inline-block;background:#ffdc26;width:.35vw;height:1.25vw;margin-right:.7vw;border-radius:.2vw}
#homeVideos .rail{font-size:1.2vw;color:#bbbfcf}
#homeVideos .card{flex-basis:16vw;margin-right:1.5vw;background:transparent;color:#eeeef6}
#homeVideos .card:focus{background:#ffdc26;color:#111;transform:translateY(-.15vw)}
#homeVideos img{height:15vh;border-radius:.75vw}
#homeVideos span{font:bold 1.2vw/1.4vw Arial;height:2.8vw;margin:.55vw .45vw .35vw}
.browse #suggest{margin-top:.4vw;margin-bottom:0}
@media(min-aspect-ratio: 19/10){
  main{top:13%}h1{font-size:2.5vw;margin-bottom:1vw}
  #suggest{margin-top:0;margin-bottom:0}
  #homeVideos img{height:11vh}
}
p{line-height:1.6;max-width:65vw}
`;

// Included in the nonce-protected script. Keep syntax compatible with old TV engines.
export const tvInput = String.raw`
  if(/[?&]remote=tizen(&|$)/.test(location.search)){
    q.readOnly=linkInput.readOnly=true;
    document.documentElement.classList.add('tvRemote');
  }
  var codes={ArrowLeft:37,Left:37,ArrowRight:39,Right:39,ArrowUp:38,Up:38,
    ArrowDown:40,Down:40,Enter:13,Select:13,Back:10009,Escape:27,BrowserBack:10009};
  var diagnostic,downCode='-',upCode='-',moves=0,held={};
  function reportInput(){
    if(diagnostic)diagnostic.textContent='KEY '+downCode+' | UP '+upCode+' | POINTER '+moves;
  }
  function remoteCode(e){return codes[e.key]||codes[e.code]||e.keyCode||e.which;}
  if(/[?&]debugRemote=1(&|$)/.test(location.search)){
    diagnostic=document.createElement('div');
    diagnostic.style.cssText='position:fixed;top:2%;left:2%;z-index:9999;background:#111;color:#ffdc26;padding:1vw;font-size:1.2vw;pointer-events:none';
    reportInput();
    document.body.appendChild(diagnostic);
  }
  window.addEventListener('keydown',function(e){
    var k=remoteCode(e);
    if(!k||e.isComposing)return;
    if(k>=37&&k<=40){held[k]=true;downCode=k;reportInput();}
    command(k,e);
  },true);
  window.addEventListener('keyup',function(e){
    var k=remoteCode(e);
    if(!k||k<37||k>40)return;
    upCode=k;reportInput();
    if(!held[k]&&!e.isComposing&&!e.defaultPrevented)command(k,e);
    delete held[k];
  },true);
  var pointerButton=el('pointerMode'),steering=false,px,py,dx=0,dy=0,lastStep=0,lastMove=0,pressTime=0;
  pointerButton.onclick=function(e){
    steering=!steering;
    pointerButton.setAttribute('aria-pressed',String(steering));
    pointerButton.textContent=steering?(english?'Use cursor':'Usa cursore'):(english?'Remote mode':'Modalità telecomando');
    q.readOnly=linkInput.readOnly=steering;
    if(steering){
      document.documentElement.classList.add('tvRemote');
      px=e.clientX;py=e.clientY;dx=dy=lastStep=0;
      focus(q);
      try{
        var root=document.documentElement;
        if(root.requestPointerLock){
          var lock=root.requestPointerLock();
          if(lock&&lock.catch)lock.catch(function(){});
        }
      }catch(ignore){}
    }else{
      if(document.pointerLockElement&&document.exitPointerLock)document.exitPointerLock();
      document.documentElement.classList.remove('tvRemote');
    }
  };
  window.addEventListener('mousemove',function(e){
    if(diagnostic){moves++;reportInput();}
    if(!steering||pressTime)return;
    var now=Date.now(),x=e.clientX,y=e.clientY;
    if(now-lastMove>220)dx=dy=0;
    dx+=document.pointerLockElement?e.movementX:(e.movementX||x-px);
    dy+=document.pointerLockElement?e.movementY:(e.movementY||y-py);
    px=x;py=y;lastMove=now;
    if(now-lastStep<180){dx=dy=0;return;}
    if(Math.max(Math.abs(dx),Math.abs(dy))<3)return;
    var direction=Math.abs(dx)>Math.abs(dy)?(dx<0?37:39):(dy<0?38:40);
    dx=dy=0;lastStep=now;
    command(direction,e);
  },true);
  window.addEventListener('mousedown',function(e){
    if(!steering||e.button!==0)return;
    pressTime=Date.now();e.preventDefault();
  },true);
  var longPress=false;
  window.addEventListener('mouseup',function(){
    longPress=!!pressTime&&Date.now()-pressTime>650;pressTime=0;
  },true);
  window.addEventListener('click',function(e){
    if(!steering||e.isTrusted===false||e.button!==0)return;
    e.preventDefault();e.stopImmediatePropagation();
    command(longPress?27:13,e);longPress=false;
  },true);
  window.addEventListener('blur',function(){held={};pressTime=0;},false);
`;
export const remote = String.raw`
  var english=document.documentElement.lang==='en', q=el('q'), keys=el('keys'), menu=el('menu');
  var screens=['home','links','mine','users','info'], section=0, previous, returnTo;
  var tracks=el('tracks'), songs=[], idle, field, queries=[], uppercase=false;
  function menuOpen(){return !menu.hidden;}
  function buttons(box){
    return Array.prototype.filter.call(box.querySelectorAll('input,button,a'),function(b){
      return !b.disabled && b.offsetWidth>0;
    });
  }
  function focus(b){
    if(!b||!b.offsetWidth||b.disabled)return false;
    b.focus();
    var box=b.parentNode;
    if(box.className==='rail'||box.id==='suggest'){
      box.scrollLeft=Math.max(0,b.offsetLeft-b.offsetWidth-12);
    }
    return true;
  }
  function show(n){
    section=n;menu.hidden=keys.hidden=true;
    screens.forEach(function(id,i){el(id).hidden=i!==n;});
    if(n===2)myVideos(1);
    if(n===3)recent(1);
    if(!focus(buttons(el(screens[n]))[0]))focus(el('myVideos'));
  }
  function openMenu(){
    previous=document.activeElement;
    keys.hidden=true;menu.hidden=false;
    focus(buttons(menu)[section]);
  }
  function closeMenu(){
    menu.hidden=true;
    if(!focus(previous)&&!focus(buttons(el(screens[section]))[0]))show(0);
  }
  Array.prototype.forEach.call(menu.querySelectorAll('button'),function(b,i){
    b.onclick=function(){show(i);};
  });
  function renderCards(box,items,message,offset){
    var missing=Object.create(null);
    box.textContent='';box.scrollLeft=0;
    items.forEach(function(item,index){
      var id=parse(item.videoId||item.link||'');
      if(!id)return;
      var b=document.createElement('button'),img=document.createElement('img'),label=document.createElement('span');
      b.className='card';img.alt='';
      img.src='https://i.ytimg.com/vi/'+id+'/mqdefault.jpg';
      if(item.title)titles[id]=item.title;
      label.textContent=titles[id]||'Video YouTube';
      if(!titles[id])(missing[id]||(missing[id]=[])).push(label);
      b.appendChild(img);b.appendChild(label);box.appendChild(b);
      b.onclick=function(){
        if(box.id==='songs'){
          try{player.playVideoAt(offset+index);}catch(e){}
          hideTracks();
        }else watch(id,item.link,false,true);
      };
    });
    if(!box.firstChild)box.textContent=message;
    var ids=Object.keys(missing);
    if(ids.length)request('titles?ids='+encodeURIComponent(ids.join(',')),null,function(error,data){
      if(error||!data.titles)return;
      ids.forEach(function(id){
        if(typeof data.titles[id]!=='string')return;
        titles[id]=data.titles[id];
        missing[id].forEach(function(label){label.textContent=titles[id];});
      });
    });
  }
  function resetPlayer(){
    clearTimeout(idle);clearTimeout(advance);clearTimeout(probe);
    frame=null;ready=pendingPlay=false;viz.state(1);
    try{if(player&&player.destroy)player.destroy();}catch(e){}
    player=null;el('slot').textContent='';
    if(!el('stage').hidden)el('visualToggle').click();
    viz.video(false);tracks.hidden=bar.hidden=true;
    document.body.className='';
  }
  function cinema(){
    if(!returnTo)returnTo=document.activeElement;

    keys.hidden=menu.hidden=true;
    start();enterScreen();bar.hidden=false;setVisuals(false);wake();pause.focus();
  }
  el('normal').onclick=function(){
    resetPlayer();
    if(cinemaOwnsScreen)releaseScreen();
    if(!focus(returnTo))show(section);
    returnTo=null;
  };
  function wake(){
    clearTimeout(idle);document.body.classList.remove('idle');
    if(tracks.hidden)idle=setTimeout(function(){
      if(playing){pause.focus();document.body.classList.add('idle');}
    },10000);
  }
  function hideTracks(){tracks.hidden=true;bar.hidden=false;pause.focus();wake();}
  var songIndex=0, group=-1;
  function song(n){
    songIndex=Math.max(0,Math.min(n,songs.length-1));
    var offset=Math.floor(songIndex/20)*20;
    if(offset!==group){
      group=offset;
      renderCards(el('songs'),songs.slice(offset,offset+20).map(function(id){return {videoId:id};}),'',offset);
    }
    el('position').textContent='Playlist   '+(songIndex+1)+' / '+songs.length;
    focus(el('songs').children[songIndex-offset]);
  }
  function playlist(){
    queueState();
    if(!songs.length){
      el('status').textContent=english?'Playlist unavailable':'Playlist non disponibile';
      setTimeout(function(){if(el('status').textContent.indexOf('Playlist')===0)el('status').textContent='';},2400);
      return;
    }
    clearTimeout(idle);tracks.hidden=false;bar.hidden=true;group=-1;song(trackIndex);
  }
  try{
    var stored=JSON.parse(localStorage.getItem('tvQueries')||'[]');
    if(Array.isArray(stored))queries=stored.filter(function(x){return typeof x==='string';}).slice(0,20);
  }catch(e){}
  function rememberQuery(value){
    queries=[value].concat(queries.filter(function(x){return x!==value;})).slice(0,20);
    try{localStorage.setItem('tvQueries',JSON.stringify(queries));}catch(e){}
  }
  function renderHomeMine(){
    renderCards(el('homeMine'),myItems.slice(0,pageSize),english?'No videos yet.':'Nessun video personale.');
  }
  function suggest(){
    var box=el('suggest'), term=q.value.trim().toLowerCase();
    box.textContent='';el('results').textContent='';
    if(!term){el('home').className='browse';return;}
    var values=queries.concat(Object.keys(titles).map(function(id){return titles[id];}));
    values.filter(function(x,i){return values.indexOf(x)===i && x.toLowerCase().indexOf(term)>=0;})
      .slice(0,4).forEach(function(x){
        var b=document.createElement('button');b.textContent=x;
        b.onclick=function(){q.value=x;submit(q);};box.appendChild(b);
      });
  }
  q.oninput=suggest;suggest();
  function submit(input){
    keys.hidden=true;input.focus();
    input.form.onsubmit({preventDefault:function(){}});
  }
  el('link').onsubmit=function(e){
    e.preventDefault();
    var raw=linkInput.value.trim(),id=parse(raw);
    el('invalid').hidden=!!id;
    if(id)watch(id,raw,false,true);
  };
  function keyboard(input){
    field=input;keys.hidden=false;keys.textContent='';
    var letters='abcdefghijklmnopqrstuvwxyz';
    if(uppercase)letters=letters.toUpperCase();
    var rows=['1234567890',letters.slice(0,10),letters.slice(10,20),letters.slice(20)+'-_.:', '/?&=+#%!,@'];
    rows.push(['⇧',english?'Space':'Spazio','⌫',input===q?(english?'Search':'Cerca'):'Play']);
    rows.forEach(function(row,i){
      var line=document.createElement('div');keys.appendChild(line);
      Array.prototype.forEach.call(row,function(c,j){
        var b=document.createElement('button');b.textContent=c;line.appendChild(b);
        b.onclick=function(){
          if(i===5&&j===3){submit(field);return;}
          if(c==='⇧'){uppercase=!uppercase;keyboard(field);focus(keys.lastChild.firstChild);return;}
          field.value=c==='⌫'?field.value.slice(0,-1):(field.value+(i===5?' ':c)).slice(0,field.maxLength);
          if(field===q)suggest();else syncCopyInput();
          field.scrollLeft=field.scrollWidth;
        };
      });
    });
    focus(keys.children[1].firstChild);
  }
  el('typeQ').onclick=function(){keyboard(q);};
  el('typeV').onclick=function(){keyboard(linkInput);};

  function navigate(rows,target,k){
    rows=rows.filter(function(row){return row.length;});
    for(var i=0;i<rows.length;i++){
      var j=rows[i].indexOf(target);
      if(j<0)continue;
      if(k===37||k===39){
        if(!focus(rows[i][j+(k===37?-1:1)])&&k===37&&keys.hidden&&!frame)openMenu();
      }else{
        var row=rows[i+(k===38?-1:1)];
        if(row)focus(row[Math.min(j,row.length-1)]);
        else if(k===38&&!keys.hidden){keys.hidden=true;field.focus();}
        else if(k===40&&target.tagName==='INPUT')keyboard(target);
      }
      return;
    }
    focus(rows.length&&rows[0][0]);
  }
  ${tvInput}
  function command(k,e){
    var b=document.activeElement,back=k===27||k===10009||k===461||k===8||k===4;
    if(k===8&&b.tagName==='INPUT'&&b.value)return;
    if(frame&&(k===10252||k===415||k===19||k===179)){
      e.preventDefault();wake();
      if(k===10252||k===179||(k===415&&!playing)||(k===19&&playing))togglePlayback();
      return;
    }
    if(!back&&k!==13&&(k<37||k>40))return;
    if(e.isComposing)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat&&(back||k===13))return;
    if(frame){
      wake();
      if(!tracks.hidden){
        clearTimeout(idle);
        if(back||k===38)hideTracks();
        else if(k===13)b.click();
        else if(k===37||k===39)song(songIndex+(k===37?-1:1));
        return;
      }
      if(back){el('normal').click();return;}
      if(k===40){playlist();return;}
      if(b===el('scenePicker')||b===el('tapTempo')){
        if(k===13&&b===el('tapTempo')){b.click();return;}
        if(k===38&&!el('tapTempo').hidden){el('tapTempo').focus();return;}
        if(k===37||k===39){el(k===37?'scenePrev':'sceneNext').click();el('scenePicker').focus();}
        else effects.focus();
        return;
      }
      if(k===38){
        if(effects.getAttribute('aria-pressed')!=='true')setVisuals(true);
        el('scenePicker').focus();return;
      }
      if(!bar.contains(b)||b.disabled){pause.focus();b=pause;}
      if(k===13)b.click();else navigate([buttons(bar)],b,k);
      return;
    }
    if(back){
      if(!keys.hidden){keys.hidden=true;field.focus();}
      else if(menuOpen())closeMenu();
      else if(section===0&&b!==q)q.focus();
      else openMenu();
      return;
    }
    if(k===13){
      if(b===q||b===linkInput){if(b.value.trim())submit(b);else keyboard(b);}
      else if(b===document.body||b===el('myVideos'))openMenu();
      else b.click();
      return;
    }
    if(menuOpen()){
      if(k===39)closeMenu();
      else if(k!==37)navigate(buttons(menu).map(function(x){return [x];}),b,k);
      return;
    }
    if(!keys.hidden){navigate(Array.prototype.map.call(keys.children,buttons),b,k);return;}
    if(b===el('myVideos')){openMenu();return;}
    if(b===q&&k===38){keyboard(q);return;}
    var rows=section===0?[buttons(el('search')),buttons(el('suggest')),buttons(el('results')),buttons(el('homeMine')),buttons(el('homeCommunity'))]:
      section===2||section===3?[buttons(el(section===2?'myVideos':'recent')),buttons(el(screens[section]).querySelector('nav'))]:
      [buttons(el(screens[section]))];
    navigate(rows,b,k);
  }
`;

