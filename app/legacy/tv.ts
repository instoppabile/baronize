export const tvStyle = `
*{box-sizing:border-box}
[hidden],#exitArt,#wide,#visual>.row,#watch,#visual{display:none!important}
html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#090a0d;color:white;font:1.55vw Arial,sans-serif}
body{background:radial-gradient(ellipse at 90% 0%,#202039,transparent 56%),#0a0a0f}
button,input,a,select{font:inherit;color:inherit;background:#262832;border:0;border-radius:.75vw;padding:.85vw 1.25vw;text-decoration:none}
button:disabled{opacity:.35}
:focus{outline:.29vw solid #d5fb75;outline-offset:.26vw}
button:focus,a:focus,select:focus,.chosen{background:#d5fb75;color:#111}
header{position:absolute;left:7%;top:4vh}
.brand{display:flex;align-items:center;font:bold 3.1vw/1 Arial;letter-spacing:-.05em}
.brand img{width:1.35em;height:1.35em;margin-right:.25em}
aside .brand{position:absolute;bottom:5vh;left:3vw;font-size:2.4vw}
aside small{font-size:1.25vw;color:#bbbfcf;letter-spacing:.03vw}
main{position:absolute;left:7%;right:7%;top:18vh;bottom:2vh}
h1{font-size:3.35vw;margin:0 0 2vw;letter-spacing:-.14vw}
h1:after{content:'.';color:#d5fb75}
form{display:flex;align-items:center}
input{flex:1;min-width:0;background:#191b24;font-size:2vw;padding:1.3vw 1.6vw}
form input,form button{height:4.9vw;border-radius:2.5vw}
form input{padding:0 2vw;background:#1a1b25}
form button{margin-left:1.25vw;min-width:4.9vw}
form :focus{box-shadow:0 0 2vw rgba(213,251,117,.16)}
#search input,#find{height:5.7vw;font-size:2.25vw;border-radius:3vw}
#find{min-width:15vw}
form .go{background:#d5fb75;color:#111;font-weight:bold}
#suggest{position:relative;white-space:nowrap;overflow:hidden;padding:.7vw;margin:.65vw -.7vw;height:4.7vw}
#suggest button{max-width:26vw;overflow:hidden;text-overflow:ellipsis;margin-right:1vw}
.rail{display:flex;overflow:hidden;position:relative;margin:0 -.8vw;padding:.8vw;align-items:flex-start}
.card{flex:0 0 20.45vw;margin-right:1.4vw;text-align:left;padding:0;overflow:hidden}
.card img{width:100%;height:11.5vw;display:block;object-fit:cover;background:#20212a}
.card span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;height:3.4vw;font:bold 1.38vw/1.7vw Arial;margin:.85vw}
nav{margin-top:2vw}nav span{margin:0 2vw}
aside,#keys,#tracks,#status{position:fixed;z-index:5}
#waiting{position:fixed;inset:0;top:0;left:0;width:100%;height:100%;z-index:2;background:rgba(5,6,10,.65);display:flex;align-items:center;justify-content:center;pointer-events:none}
#waiting:after{content:'';width:4vw;height:4vw;border:.42vw solid rgba(255,255,255,.25);border-top-color:#d5fb75;border-radius:50%;animation:tvSpin .8s linear infinite}
@keyframes tvSpin{to{transform:rotate(360deg)}}
#overlay{display:flex;position:fixed;top:0;left:0;right:0;bottom:0;padding:0 7%;align-items:center;background:rgba(5,6,12,.82);z-index:7}
#overlay>section{width:100%;min-width:0}
#closePanel{position:absolute;top:5vh;left:7%;font-weight:bold;border-radius:3vw;padding:.8vw 1.8vw}
#closePanel:before{content:'\\2190';margin-right:.8vw}
#lookup #suggest:empty,#lookup #results:empty{display:none}
#keys:not([hidden])+main #overlay{align-items:flex-start;padding-top:17vh}
#keys:not([hidden])+main #results{display:none}
#keys:not([hidden])+main #links h1{display:none}
#coffee{text-align:center}
#coffee h1{font-size:2.5vw;margin-bottom:1vw}
#methods button{font-size:1.28vw;margin:0 .35vw}
#methods [aria-pressed=true]{box-shadow:inset 0 0 0 .16vw #d5fb75}
#code{margin:2vh auto 0;height:48vh}
#code img{height:100%;background:white;border-radius:1vw}
.cinema #home{display:none}
#keys:not([hidden]){z-index:9}
#upNext{position:fixed;right:3vw;bottom:4vh;z-index:3;pointer-events:none;max-width:29vw;padding:.8vw 1.1vw;background:rgba(13,15,19,.93);border:1px solid rgba(255,255,255,.16);border-radius:.8vw;font:bold 1.3vw/1.3 Arial,sans-serif}
#upNext strong{display:block;color:#d5fb75;font-size:.75em;letter-spacing:.1em;text-transform:uppercase;margin-bottom:.3em}
#upNext span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;max-height:2.6em;overflow:hidden;word-wrap:break-word}
.panel #upNext{display:none}
#watch:focus{outline:none}
aside{z-index:8;top:0;bottom:0;left:0;width:30%;padding:5vh 3vw;background:#13141b;box-shadow:0 0 0 100vw rgba(0,0,0,.68)}
aside button,aside a{display:block;width:100%;text-align:left;margin:1.6vh 0;padding:1.2vw}
#keys{bottom:2%;left:7%;right:7%;padding:1vw;background:#14151d;border-radius:1vw}
#keys div{display:flex}
#keys button{margin:.46vw;flex:1;padding:.45vw 0}
.cinema:not(.panel) main,.cinema header{display:none}
.cinema #watch,.split #visual{display:block!important}
#slot,iframe,#art{position:fixed;top:0;left:0;width:100%;height:100%;border:0;background:black;pointer-events:none}
#art{z-index:1}
#tracks{bottom:0;width:100%;padding:2vw 7vw;background:#101118f5}
#status,#visualFailure{position:fixed;top:7%;right:5%;background:#191920;z-index:6;padding:1vw}
#status:empty{display:none}
html.tvRemote,html.tvRemote *{cursor:none!important}
#overlay #info{max-width:68vw;margin:auto}
#info p{margin-bottom:4vh}
#info a{display:inline-block}
#myVideos:focus{border-radius:.7vw}
#homeVideos,.browse h1,.browse #results,.browse #suggest:empty{display:none}
.browse,.browse #homeVideos{display:flex;flex-direction:column}
.browse{height:100%}
.browse #searchArea,#homeVideos h2{flex:none}
.browse #homeVideos,#homeVideos .rail{flex:1 1 0;min-height:0}
#homeVideos h2{font-size:1.65vw;line-height:2vw;letter-spacing:-.04vw;margin:1.6vh 0 0}
#homeVideos h2:before{content:'';display:inline-block;background:#d5fb75;width:.35vw;height:1.25vw;margin-right:.7vw;border-radius:.2vw}
#homeVideos .rail{font-size:1.2vw;color:#bbbfcf}
#homeVideos .card{height:100%;flex-basis:16vw;margin-right:1.5vw;background:transparent;color:#eeeef6}
#homeVideos .card:focus{background:#d5fb75;color:#111;transform:translateY(-.15vw)}
#homeVideos .more{background:#262832;text-align:center;font:bold 1.35vw Arial}
/* Reserve two title lines and their margins below each thumbnail. */
#homeVideos img,#homeVideos .more{height:calc(100% - 3.7vw);border-radius:.75vw}
#homeVideos span{font:bold 1.2vw/1.4vw Arial;height:2.8vw;margin:.55vw .45vw .35vw}
.browse #suggest{margin-top:.4vw;margin-bottom:0}
@media(min-aspect-ratio: 19/10){
  header .brand{font-size:5.4vh}
  aside button,aside a{padding:1.8vh}
  h1{font-size:2.5vw;margin-bottom:1vw}
  #suggest{margin-top:0;margin-bottom:0}
}
p{line-height:1.6;max-width:65vw}
`;

// Included in the nonce-protected script. Keep syntax compatible with old TV engines.
export const tvInput = String.raw`
  q.readOnly=linkInput.readOnly=true;
  document.documentElement.classList.add('tvRemote');
  var codes={ArrowLeft:37,Left:37,ArrowRight:39,Right:39,ArrowUp:38,Up:38,
    ArrowDown:40,Down:40,Enter:13,Select:13,Back:10009,Escape:27,BrowserBack:10009};
  var held={};
  function remoteCode(e){return codes[e.key]||codes[e.code]||e.keyCode||e.which;}
  window.addEventListener('keydown',function(e){
    var k=remoteCode(e);
    if(!k||e.isComposing)return;
    if(k>=37&&k<=40){
      var now=Date.now();
      var repeating=held[k]&&e.repeat!==false;
      if(repeating&&(now<held[k]||(e.repeat&&inVideo()&&!menuOpen()&&(k===38||k===40)))){
        e.preventDefault();e.stopImmediatePropagation();return;
      }
      held[k]=now+(repeating?120:240);
    }
    command(k,e);
  },true);
  window.addEventListener('keyup',function(e){
    var k=remoteCode(e);
    if(!k||k<37||k>40)return;
    if(!held[k]&&!e.isComposing&&!e.defaultPrevented)command(k,e);
    delete held[k];
  },true);
  var px,py,dx=0,dy=0,nextStep=0,lastMove=0,lastDirection=0,pressTime=0;
  function resetMotion(){
    px=py=undefined;
    dx=dy=nextStep=lastMove=lastDirection=0;
  }
  function locked(){return document.pointerLockElement||document.webkitPointerLockElement;}
  function captureMotion(){
    var root=document.documentElement,request=root.requestPointerLock||root.webkitRequestPointerLock;
    if(locked()||!request)return;
    try{
      var lock=request.call(root);
      if(lock&&lock.catch)lock.catch(function(){});
    }catch(ignore){}
  }
  if(document.addEventListener){
    document.addEventListener('pointerlockchange',resetMotion,false);
    document.addEventListener('webkitpointerlockchange',resetMotion,false);
  }
  window.addEventListener('mousemove',function(e){
    if(pressTime)return;
    var now=Date.now(),x=e.clientX,y=e.clientY;
    if(now-lastMove>145){dx=dy=lastDirection=0;}
    var relative=locked(),mx=e.movementX||e.webkitMovementX||0,my=e.movementY||e.webkitMovementY||0;
    var edge=0;
    if(!relative&&px!==undefined){
      // Prefer actual displacement on reversal, even if the TV reports stale deltas.
      mx=x-px||mx;my=y-py||my;
      edge=px<=1?37:px>=window.innerWidth-2?39:0;
      // Some engines keep sending stationary events against the screen edge.
      if(!mx&&!my&&edge&&edge===lastDirection)mx=edge===37?-3:3;
    }
    px=x;py=y;lastMove=now;
    dx+=mx;dy+=my;
    var leaving=edge===37?mx>0:edge===39&&mx<0;
    if(leaving&&!my){dx=mx;dy=0;}
    else if(Math.max(Math.abs(dx),Math.abs(dy))<3)return;
    var direction=Math.abs(dx)>Math.abs(dy)?(dx<0?37:39):(dy<0?38:40);
    dx=dy=0;
    var repeat=direction===lastDirection;
    if(repeat&&(now<nextStep||(inVideo()&&!menuOpen()&&(direction===38||direction===40))))return;
    lastDirection=direction;nextStep=now+(repeat?120:240);
    command(direction,e);
  },true);
  window.addEventListener('mousedown',function(e){
    if(e.button!==0)return;
    pressTime=Date.now();e.preventDefault();
  },true);
  var longPress=false;
  window.addEventListener('mouseup',function(){
    longPress=!!pressTime&&Date.now()-pressTime>650;pressTime=0;
  },true);
  window.addEventListener('click',function(e){
    if(e.isTrusted===false||e.button!==0)return;
    e.preventDefault();e.stopImmediatePropagation();
    resetMotion();captureMotion();
    command(longPress?27:13,e);longPress=false;
  },true);
  window.addEventListener('blur',function(){held={};pressTime=0;resetMotion();},false);
`;
export const remote = String.raw`
  var english=document.documentElement.lang==='en', q=el('q'), keys=el('keys'), menu=el('menu');
  var screens=['lookup','links','mine','users','info','coffee'], section=0, previous, panelOpen=false;
  function inVideo(){return !!frame&&!panelOpen;}
  var tracks=el('tracks'), songs=[], field, queries=[], uppercase=false;
  function menuOpen(){return !menu.hidden;}
  function buttons(box){
    return Array.prototype.filter.call(box.querySelectorAll('input,button,a'),function(b){
      return !b.disabled && b.offsetWidth>0;
    });
  }
  function focus(b){
    if(!b||!b.offsetWidth||b.disabled)return false;
    var box=b.parentNode;
    if(box.className==='rail'||box.id==='suggest'){
      var margin=Math.ceil(box.clientWidth*.009);
      var left=b.offsetLeft-margin,right=b.offsetLeft+b.offsetWidth+margin;
      var scroll=Math.max(0,Math.min(left,Math.max(box.scrollLeft,right-box.clientWidth)));
      if(scroll!==box.scrollLeft)box.scrollLeft=scroll;
    }
    b.focus();
    return true;
  }
  var closePanel=el('closePanel'), tipRequest=0, homeFocus;
  function loadTips(method){
    var token=++tipRequest,box=el('code'),options=el('methods');
    box.textContent=english?'Loading...':'Caricamento...';
    var xhr=new XMLHttpRequest();
    xhr.open('GET','/tips?tv=1&panel=1&lang='+(english?'en':'it')+'&method='+encodeURIComponent(method||''),true);
    xhr.timeout=12000;
    xhr.onerror=xhr.ontimeout=function(){
      if(token===tipRequest)box.textContent=english?'Unable to load payment methods':'Metodi di pagamento non disponibili';
    };
    xhr.onload=function(){
      if(token!==tipRequest)return;
      try{
        if(xhr.status!==200)return xhr.onerror();
        var data=JSON.parse(xhr.responseText);
        if(!data.svg){box.textContent=english?'Tips will be available soon.':'Le mance saranno disponibili a breve.';return;}
        var restoreMethod=method&&document.activeElement!==closePanel;
        options.textContent='';
        data.methods.forEach(function(item){
          var button=document.createElement('button');
          button.textContent=item.label;
          button.setAttribute('aria-pressed',String(item.id===data.selected));
          button.onclick=function(){loadTips(item.id);};
          options.appendChild(button);
          if(restoreMethod&&item.id===method)focus(button);
        });
        var img=document.createElement('img');
        img.alt='QR';img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(data.svg);
        box.textContent='';box.appendChild(img);
      }catch(err){xhr.onerror();}
    };
    xhr.send();
  }
  function show(n,page,fromMenu){
    tipRequest++;
    if(!panelOpen&&!frame)homeFocus=menuOpen()?previous:document.activeElement;
    panelOpen=!!frame||n!==0||!!fromMenu;
    document.body.className=(frame?'cinema ':'')+(panelOpen?'panel':'');
    section=n;menu.hidden=keys.hidden=true;
    el('overlay').hidden=!panelOpen;
    screens.forEach(function(id,i){el(id).hidden=!panelOpen||i!==n;});
    if(panelOpen&&n===0)el('lookup').appendChild(el('searchArea'));
    else el('home').insertBefore(el('searchArea'),el('homeVideos'));
    if(!panelOpen){focus(q);return;}
    if(n===2)myVideos(page||1);
    if(n===3)recent(page||1);
    if(n===5){el('methods').textContent='';loadTips();}
    if(n===0)focus(q);
    else if(!focus(buttons(el(screens[n]))[0]))focus(closePanel);
  }
  function dismissPanel(){
    tipRequest++;
    if(frame){resumeView();return;}
    var target=homeFocus;
    show(0);
    if(target&&target!==document.body)focus(target);
  }
  closePanel.onclick=dismissPanel;
  function openMenu(){
    previous=document.activeElement;
    keys.hidden=true;menu.hidden=false;
    focus(buttons(menu)[section]);
  }
  function closeMenu(){
    menu.hidden=true;
    if(inVideo()){el('watch').focus();return;}
    if(!focus(previous)&&!focus(buttons(el(screens[section]))[0]))show(0);
  }
  Array.prototype.forEach.call(menu.querySelectorAll('button'),function(b,i){
    b.onclick=function(){show(i,1,true);};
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
          try{waiting(true);player.playVideoAt(offset+index);}catch(e){waiting(false);}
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
    visualsOn=false;clearTimeout(advance);clearTimeout(probe);
    frame=null;ready=pendingPlay=false;viz.state(1);
    try{if(player&&player.destroy)player.destroy();}catch(e){}
    player=null;el('slot').textContent='';
    if(!el('stage').hidden)el('visualToggle').click();
    viz.video(false);tracks.hidden=true;
    document.body.className='';
  }
  function cinema(){
    el('overlay').hidden=true;
    panelOpen=false;

    keys.hidden=menu.hidden=true;
    start();enterScreen();setVisuals(false);
  }
  function resumeView(){
    el('overlay').hidden=true;
    panelOpen=false;menu.hidden=keys.hidden=true;
    document.body.className='cinema';
    el('watch').focus();
  }
  function hideTracks(){tracks.hidden=true;el('watch').focus();}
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
    tracks.hidden=false;group=-1;song(trackIndex);
  }
  try{
    var stored=JSON.parse(localStorage.getItem('tvQueries')||'[]');
    if(Array.isArray(stored))queries=stored.filter(function(x){return typeof x==='string';}).slice(0,20);
  }catch(e){}
  function rememberQuery(value){
    queries=[value].concat(queries.filter(function(x){return x!==value;})).slice(0,20);
    try{localStorage.setItem('tvQueries',JSON.stringify(queries));}catch(e){}
  }
  function renderHomeHistory(box,items,hasMore,destination,message){
    renderCards(box,items.slice(0,pageSize),message);
    if(!hasMore)return;
    var more=document.createElement('button');
    more.type='button';more.className='card more';
    more.textContent=english?'Page 2 →':'Pagina 2 →';
    more.onclick=function(){show(destination,2);};
    box.appendChild(more);
  }
  function renderHomeMine(){
    renderHomeHistory(el('homeMine'),myItems,myItems.length>pageSize,2,english?'No videos yet.':'Nessun video personale.');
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

  function navigate(rows,target,k){
    rows=rows.filter(function(row){return row.length;});
    for(var i=0;i<rows.length;i++){
      var j=rows[i].indexOf(target);
      if(j<0)continue;
      if(k===37||k===39){
        if(!focus(rows[i][j+(k===37?-1:1)])&&k===37&&target===q&&!panelOpen)openMenu();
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
    if(k===8&&b.tagName==='INPUT'&&!b.readOnly&&b.value)return;
    if(frame&&(k===10252||k===415||k===19||k===179)){
      e.preventDefault();
      if(k===10252||k===179||(k===415&&!playing)||(k===19&&playing))togglePlayback();
      return;
    }
    if(!back&&k!==13&&(k<37||k>40))return;
    if(e.isComposing)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat&&(back||k===13))return;
    if(menuOpen()){
      if(back||k===39)closeMenu();
      else if(k===13)b.click();
      else if(k!==37)navigate(buttons(menu).map(function(x){return [x];}),b,k);
      return;
    }
    if(!frame&&visualsOn){
      if(back||k===40){setVisuals(false);show(0);}
      else if(k===37||k===39)el(k===37?'scenePrev':'sceneNext').click();
      return;
    }
    if(inVideo()){
      if(!tracks.hidden){
        if(back||k===38)hideTracks();
        else if(k===13)b.click();
        else if(k===37||k===39)song(songIndex+(k===37?-1:1));
        return;
      }
      if(k===13)togglePlayback();
      else if(visualsOn){
        if(back||k===40)setVisuals(false);
        else if(k===37||k===39)el(k===37?'scenePrev':'sceneNext').click();
      }else if(back)show(section,1,true);
      else if(k===37)openMenu();
      else if(k===39)show(0,1,true);
      else if(k===38)setVisuals(true);
      else if(k===40&&playing)playlist();
      return;
    }
    if(back){
      if(!keys.hidden){keys.hidden=true;field.focus();}
      else if(panelOpen)dismissPanel();
      else if(section!==0)show(0);
      else if(section===0&&b!==q)q.focus();
      else openMenu();
      return;
    }
    if(k===13){
      if(b===q||b===linkInput){if(!panelOpen&&b.value.trim())submit(b);else keyboard(b);}
      else if(frame&&b.tagName==='A'){window.open(b.href.replace(/([?&])v=[^&]*/,'$1'),'_blank');}
      else if(b===document.body||b===el('myVideos'))show(0);
      else b.click();
      return;
    }

    if(!keys.hidden){navigate(Array.prototype.map.call(keys.children,buttons),b,k);return;}
    if(b===el('myVideos')){show(0);return;}
    if(!panelOpen&&b===q){
      if(k===38){setVisuals(true);return;}
      if(k===39){show(0,1,true);return;}
    }
    if((k===37||k===39)&&b.parentNode&&b.parentNode.className==='rail'){
      focus(k===37?b.previousElementSibling:b.nextElementSibling);
      return;
    }
    var rows=section===0?[buttons(el('search')),buttons(el('suggest')),buttons(el('results')),buttons(el('homeMine')),buttons(el('homeCommunity'))]:
      section===2||section===3?[buttons(el(section===2?'myVideos':'recent')),buttons(el(screens[section]).querySelector('nav'))]:
      [buttons(el(screens[section]))];
    if(panelOpen){
      if(section===0)rows=rows.slice(0,3);
      rows.unshift([closePanel]);
    }
    navigate(rows,b,k);
  }
`;

