'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const scene = $('scene'), title = $('title'), hud = $('hud'), overlay = $('overlay'), panel = $('panel');
  const body = $('panel-body'), actions = $('panel-actions');
  const aimMark = $('aim-mark');
  const keys = new Set();
  const storageKey = 'glukhaya-voda.checkpoint.v1';
  const aimKey = 'glukhaya-voda.aim';
  const extrasKey = 'glukhaya-voda.extras.v1';
  const magazineSize=10, shotsToKill=4;
  const {spot}=Station;
  const deskMemo='По непонятным причинам отключения электроэнергии участились. Насос в машинном зале обесточен.\n\nВозле рычага висит щиток с пробками. Одна из пробок перегорела. Нужна замена, чтобы снова запустить насос.До тех пор подвал закрыт на тех.работы.';
  const engineerMemo='Уже который день не могу выяснить причину перегрузки. Из-за этого постоянно перегорают пробки в этом долбанном щитке. Начальство денег на замену не выделяет. Такими темпами придётся тащить запасные из дома. И кто мне это оплатит?\n\nПробовал вызвать инженеров снизу по рации, чтобы они притащили мне эти долбанные пробки. Сигнал до них не доходит. Забыл этот чёртов усилитель в подвале. Почему руководство просто не купило рации помощнее?';
  const notes={
    deskNote:{id:'note',title:'Записка дежурного',text:deskMemo,description:'Об отключениях света и перегоревшей пробке.'},
    engineerNote:{id:'engineer-note',title:'Записка инженера',text:engineerMemo,
      signature:'Мл. инженер Семён Филиппов',description:'О перегрузке щитка и усилителе, оставленном в подвале.'}
  };
  const engineerShot={...Station.shots.pump,eye:[6.44,.88,33.11],at:[5.05,.076,34.01],fov:39,
    lamp:[5.62,1.10,34.08],lampColor:[.69,.55,.37],inspection:true};
  const encounterCue={name:'Встреча',file:'assets/audio/music/Industrial horror ambient playlist.mp3',start:0,end:120};
  const wrap = angle => Math.atan2(Math.sin(angle),Math.cos(angle));
  const mix = (a,b,t) => a+(b-a)*t;
  const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
  const inactive = [0,-5,-80];
  let world, renderer, state, heroMotion, checkpoint, dialog, dialogBack, previousFocus, nearby, cinematic;
  let camera=FollowCamera.create(), lastShot=null, viewShot=null, pointer=null;
  let noticeTime = 0, last = 0, uiTime = 0, currentShot, elapsed = 0;
  let mode = 'title', impacts=[];
  let aimMode='keys', completed=false, costume='original', titleChoice=0;
  try {
    if(localStorage.getItem(aimKey)==='mouse') aimMode='mouse';
    const extras=JSON.parse(localStorage.getItem(extrasKey));
    completed=Boolean(extras?.completed);
    if(extras?.costume==='field') costume='field';
  }
  catch { /* The preference remains available in the current session. */ }

  const sound = (() => {
    let context, output, hiss, wind, music, playingScore=false;
    let restoredBuffer, restoredSource, restoredGain, waterClip, waterActive=false, radioTrack, rummageTrack, listener;
    const motors=[], creatureTracks=new Map();
    const clips={
      fire:{file:'assets/audio/player/pistol-shot.mp3',volume:.73,count:3},
      pick:{file:'assets/audio/player/pickup.mp3',volume:.61,count:2},
      monsterHurt:{file:'assets/audio/monsters/hurt6.wav',volume:.75,count:3},
      monsterAttack:{file:'assets/audio/monsters/gargle11.wav',volume:.67,count:3},
      monsterDeath:{file:'assets/audio/monsters/dying3.wav',volume:.75,count:3},
      power:{file:'assets/audio/environment/diesel-generator.mp3',volume:.69,count:1},
      step:{file:'assets/audio/player/hero-step.wav',volume:.51,count:4},
      door:{file:'assets/audio/environment/door-open.mp3',volume:.67,count:2},
      radioTest:{file:'assets/audio/radio/radio-test.wav',volume:.66,count:1}
    };

    function prepareClips() {
      for(const clip of Object.values(clips)) {
        clip.voices??=Array.from({length:clip.count},()=>{
          const audio=new Audio(clip.file);
          audio.preload='auto';
          audio.volume=clip.volume;
          return {audio,used:false,source:null};
        });
        for(const voice of clip.voices) {
          const {audio}=voice;
          voice.source=null;
          audio.pause();
          voice.used=false;
          audio.muted=true;
          audio.play()?.then(()=>{
            if(!voice.used) {
              audio.pause();
              audio.currentTime=0;
              audio.muted=false;
            }
          }).catch(()=>{ audio.muted=false; });
        }
      }
    }

    function playClip(name,fallback,source=null,range=13) {
      const {voices,volume}=clips[name];
      if(!voices?.length) { fallback(); return; }
      const next=voices.findIndex(voice=>voice.audio.paused||voice.audio.ended);
      const [voice]=voices.splice(Math.max(0,next),1);
      voices.push(voice);
      const {audio}=voice;
      voice.used=true;
      voice.source=source;
      voice.range=range;
      audio.muted=false;
      audio.volume=source&&listener?sourceGain(listener,source,volume,.30,range):volume;
      if(name==='step') audio.playbackRate=.95+Math.random()*.11;
      audio.currentTime=0;
      audio.play()?.catch(fallback);
    }

    function start() {
      prepareClips();
      for(const tracks of creatureTracks.values()) for(const track of Object.values(tracks)) track.audio.pause();
      creatureTracks.clear();
      listener=null;
      waterClip??=new Audio('assets/audio/environment/Sound_15756.mp3');
      waterClip.preload='auto';
      waterClip.pause();
      waterActive=false;
      radioTrack??=makeTrack('assets/audio/radio/walkie-talkie-noise.mp3');
      rummageTrack??=makeTrack('assets/audio/monsters/leonard2.wav');
      for(const track of [radioTrack,rummageTrack]) {
        track.audio.pause();
        track.audio.volume=0;
        track.active=false;
      }
      if(restoredSource) {
        restoredSource.stop();
        restoredSource=null;
      }
      music ??= new Audio(encounterCue.file);
      music.preload='metadata';
      music.title=encounterCue.name;
      music.volume=0;
      music.currentTime=encounterCue.start;
      playingScore=false;
      const unlocked=music.play();
      unlocked?.then(()=>{ if(!playingScore) { music.pause(); music.currentTime=encounterCue.start; } }).catch(()=>{});
      const AudioEngine = window.AudioContext || window.webkitAudioContext;
      if (!AudioEngine) return;
      if (!context) {
        context = new AudioEngine();
        output = context.createGain();
        output.gain.value = .61;
        output.connect(context.destination);
        hiss = context.createBuffer(1,context.sampleRate*2,context.sampleRate);
        const samples = hiss.getChannelData(0);
        for (let i=0;i<samples.length;i++) samples[i] = Math.random()*2-1;

        function loop(type,frequency) {
          const source=context.createBufferSource(), filter=context.createBiquadFilter(), level=context.createGain();
          source.buffer=hiss;
          source.loop=true;
          filter.type=type;
          filter.frequency.value=frequency;
          level.gain.value=0;
          source.connect(filter).connect(level).connect(output);
          source.start();
          return level.gain;
        }
        wind = loop('lowpass',220);
        for(const [i,source] of spot.pumps.entries()) {
          const rotor=context.createOscillator(), level=context.createGain(), damper=context.createBiquadFilter();
          rotor.type='triangle';
          rotor.frequency.value=49+i*7;
          damper.type='lowpass';
          damper.frequency.value=149;
          level.gain.value=0;
          rotor.connect(damper).connect(level).connect(output);
          rotor.start();
          motors.push({source,gain:level.gain});
        }
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
      if(!restoredBuffer&&typeof powerMusicMp3==='string') {
        const bytes=Uint8Array.from(atob(powerMusicMp3),char=>char.charCodeAt(0));
        restoredBuffer=context.decodeAudioData(bytes.buffer).then(source=>{
          const end=Math.min(source.length,Math.floor(source.sampleRate*23));
          const overlap=Math.floor(source.sampleRate*.24), period=end-overlap;
          if(period<=overlap) return null;
          const loop=context.createBuffer(source.numberOfChannels,period,source.sampleRate);
          for(let channel=0;channel<source.numberOfChannels;channel++) {
            const input=source.getChannelData(channel), result=loop.getChannelData(channel);
            result.set(input.subarray(0,period));
            for(let i=0;i<overlap;i++) {
              const weight=.5-.5*Math.cos(Math.PI*i/overlap);
              result[i]=input[period+i]*(1-weight)+input[i]*weight;
            }
          }
          return loop;
        }).catch(()=>null);
      }
    }

    function tick(outside) {
      if (!context) return;
      wind.setTargetAtTime(mode==='playing' && !dialog&&!cinematic ? (outside ? .29 : .064) : .014,context.currentTime,.26);
    }

    function score(active) {
      if(!music) return;
      if(active!==playingScore) {
        playingScore=active;
        if(active) {
          music.volume=.35;
          music.play()?.catch(()=>{});
        } else music.pause();
      }
      if(active&&music.currentTime>=encounterCue.end) {
        music.currentTime=encounterCue.start+(music.currentTime-encounterCue.end);
      }
    }

    function restoredMusic(active) {
      if(!restoredBuffer) return;
      if(!restoredSource&&active) {
        if(!restoredGain) {
          restoredGain=context.createGain();
          restoredGain.connect(output);
        }
        restoredSource={pending:true,stop() {}};
        const pending=restoredSource;
        restoredBuffer.then(buffer=>{
          if(restoredSource!==pending) return;
          if(!buffer) { restoredSource=null; restoredBuffer=null; return; }
          restoredGain.gain.value=0;
          restoredSource=context.createBufferSource();
          restoredSource.buffer=buffer;
          restoredSource.loop=true;
          restoredSource.connect(restoredGain);
          restoredSource.start();
        });
      } else if(restoredSource&&!restoredSource.pending) {
        restoredGain.gain.setTargetAtTime(active?.14:0,context.currentTime,.33);
      }
    }

    function drain(active) {
      if(!waterClip) return;
      if(!active) { waterClip.pause(); waterActive=false; return; }
      waterActive=true;
      waterClip.currentTime=0;
      waterClip.volume=listener?sourceGain(listener,spot.drain,.70,.25,17):.48;
      waterClip.play()?.catch(()=>{});
    }

    function makeTrack(file) {
      const audio=new Audio(file);
      audio.loop=true;
      audio.preload='auto';
      audio.volume=0;
      return {audio,active:false};
    }

    function trackVolume(track,gain,dt) {
      if(!track) return;
      const {audio}=track;
      audio.volume=mix(audio.volume,gain,1-Math.exp(-dt*(gain>audio.volume?8.2:10.4)));
      if(gain>.009&&!track.active) {
        track.active=true;
        audio.play()?.catch(()=>{});
      } else if(gain<.003&&audio.volume<.004&&track.active) {
        track.active=false;
        audio.pause();
      }
    }

    function spatial(position,nearbyEnemies,rummaging,interference,power,draining,dt) {
      listener=position;
      for (const clip of Object.values(clips)) for (const voice of clip.voices??[]) {
        if(!voice.source||voice.audio.paused) continue;
        voice.audio.volume=listener?sourceGain(listener,voice.source,clip.volume,.30,voice.range):0;
      }
      trackVolume(radioTrack,interference*.67,dt);
      trackVolume(rummageTrack,listener&&rummaging?sourceGain(listener,spot.first,.62*rummaging,.32):0,dt);
      const nearby=new Set(nearbyEnemies);
      for(const enemy of nearbyEnemies) {
        const base=sourceGain(listener,enemy,1,.25);
        if(base>.009&&!creatureTracks.has(enemy)) creatureTracks.set(enemy,{
          idle:makeTrack('assets/audio/monsters/breathing3.wav'), moving:makeTrack('assets/audio/monsters/gargle9.wav')
        });
      }
      for(const [enemy,tracks] of creatureTracks) {
        const gain=nearby.has(enemy)?sourceGain(listener,enemy,1,.25):0;
        const moving=enemy.motion==='drop'||enemy.motion==='rise' ? 1 : clamp(((enemy.moving??0)-.10)/.46,0,1);
        trackVolume(tracks.idle,gain*(1-moving)*.54,dt);
        trackVolume(tracks.moving,gain*moving*.69,dt);
        if(!gain&&!tracks.idle.active&&!tracks.moving.active) creatureTracks.delete(enemy);
      }
      for(const motor of motors) {
        const gain=listener&&power?sourceGain(listener,motor.source,power*.23,.24,16):0;
        motor.gain.setTargetAtTime(gain,context.currentTime,.25);
      }
      if(waterActive&&waterClip) {
        const gain=listener&&draining?sourceGain(listener,spot.drain,.70,.25,17):0;
        waterClip.volume=mix(waterClip.volume,gain,1-Math.exp(-dt*12));
        if(!draining&&waterClip.volume<.005) {
          waterClip.pause();
          waterActive=false;
        }
      }
    }

    function retryPlayback() {
      if(playingScore&&music?.paused) music.play()?.catch(()=>{});
      for(const track of [radioTrack,rummageTrack,...[...creatureTracks.values()].flatMap(Object.values)]) {
        if(track?.active&&track.audio.paused) track.audio.play()?.catch(()=>{});
      }
    }

    function noise(duration,frequency,volume) {
      if (!context) return;
      const now=context.currentTime, source=context.createBufferSource(), filter=context.createBiquadFilter(), level=context.createGain();
      source.buffer=hiss;
      filter.type='lowpass';
      filter.frequency.value=frequency;
      level.gain.setValueAtTime(volume,now);
      level.gain.exponentialRampToValueAtTime(.001,now+duration);
      source.connect(filter).connect(level).connect(output);
      source.start(now,Math.random());
      source.stop(now+duration);
    }

    function tone(frequency,end,duration,volume,type='sine') {
      if (!context) return;
      const now=context.currentTime, node=context.createOscillator(), level=context.createGain();
      node.type=type;
      node.frequency.setValueAtTime(frequency,now);
      node.frequency.exponentialRampToValueAtTime(end,now+duration);
      level.gain.setValueAtTime(.001,now);
      level.gain.linearRampToValueAtTime(volume,now+Math.min(.045,duration*.3));
      level.gain.exponentialRampToValueAtTime(.001,now+duration);
      node.connect(level).connect(output);
      node.start(now);
      node.stop(now+duration);
    }

    const effects = {
      step(outside,source) {
        playClip('step',()=>{
          const gain=source&&listener?sourceGain(listener,source,1,.22,10):1;
          noise(outside?.18:.12,outside?670:420,.16*gain);
        },source,10);
      },
      action() { noise(.099,970,.16); },
      reject() { tone(103,64,.28,.13,'triangle'); },
      confirm() { tone(153,266,.28,.11,'triangle'); },
      pick() { playClip('pick',effects.confirm); },
      monsterHurt(enemy) { playClip('monsterHurt',()=>noise(.25,720,.26),enemy); },
      monsterAttack(enemy) { playClip('monsterAttack',effects.threat,enemy); },
      monsterDeath(enemy) { playClip('monsterDeath',effects.hit,enemy); },
      hit() { noise(.19,530,.41); tone(76,34,.34,.25,'triangle'); },
      shove() { noise(.12,680,.22); tone(110,44,.16,.13); },
      threat() { noise(.92,790,.29); tone(54,39,1.35,.18,'triangle'); },
      paper() { noise(.46,1770,.18); },
      cloth() { noise(.29,955,.14); },
      fire() { playClip('fire',()=>{ noise(.26,2800,.60); tone(136,44,.25,.23,'triangle'); }); },
      power() { playClip('power',()=>{ noise(.68,380,.33); tone(42,72,1.48,.19,'triangle'); },spot.pumps[0],17); },
      relay() { noise(.17,1180,.19); tone(126,65,.19,.09,'triangle'); },
      spark() { noise(.25,4200,.32); tone(970,210,.17,.047,'triangle'); },
      door(source) {
        playClip('door',()=>noise(.53,530,.19),source,10);
      },
      radioTest() { playClip('radioTest',()=>noise(.45,1710,.18)); },
      drain() { drain(true); },
      escape() { tone(78,48,1.68,.17,'triangle'); }
    };
    function stopRadioTest() { for(const voice of clips.radioTest.voices??[]) voice.audio.pause(); }

    return {start,tick,score,spatial,restoredMusic,stopDrain:()=>drain(false),stopRadioTest,retryPlayback,...effects};
  })();

  function initialState() {
    return {
      x:.3,z:2.32,yaw:0,health:100,light:true,equipment:false,armed:false,ammo:0,reserve:0,ammoTaken:false,
      radio:false,batteries:false,amplifier:false,costume:'original',
      deskNote:false,engineerNote:false,meds:0,medTaken:false,fuse:false,fuseInstalled:false,power:false,drained:false,seenBlood:false,encounter:false,
      hurt:0,shove:0,recoil:0,enemies:[spawnCrawler(spot.first,0,0)]
    };
  }

  function readCheckpoint() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if(saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.z)&&Station.isClear(saved.x,saved.z,.23)) {
        if(saved.version===5&&Array.isArray(saved.enemies)) return saved;
        if([2,3,4].includes(saved.version)&&Array.isArray(saved.enemies)) {
          const progress={...saved};
          delete progress.readCode;
          return {...progress,version:5,fuseInstalled:Boolean(saved.fuseInstalled||saved.power),drained:Boolean(saved.power),
            enemies:[...saved.enemies.map(enemy=>({...enemy,kind:'floor',lift:0,motion:null,windup:0,
              hp:enemy.dead?0:Math.min(shotsToKill,(enemy.hp??3)+1)})),...(saved.encounter?ceilingSpawns():[])]};
        }
        return {x:saved.x,z:saved.z,yaw:saved.yaw,health:saved.health,meds:saved.meds,light:saved.light};
      }
    } catch { /* Local files may lack persistent storage in some browsers. */ }
    return null;
  }

  function saveCheckpoint() {
    checkpoint={...state,version:5,x:-2.55,z:19.8,yaw:-.15,hurt:0,shove:0,recoil:0,
      enemies:state.enemies.map(enemy=>({...enemy,path:[],repath:0}))};
    try { localStorage.setItem(storageKey,JSON.stringify(checkpoint)); }
    catch { /* A session checkpoint still works without persistent storage. */ }
    syncTitleMenu();
  }

  function begin(useCheckpoint,extra=false) {
    sound.start();
    state = initialState();
    if(extra) state.costume=costume;
    impacts=[];
    if (useCheckpoint && checkpoint) {
      Object.assign(state,checkpoint);
      state.enemies=state.enemies.map(enemy=>{
        const recoverStanding=enemy.kind==='ceiling'&&enemy.motion==='ground'&&enemy.spent===false;
        return {...enemy,motion:recoverStanding?'standing':enemy.motion,path:[],repath:0};
      });
      if(!state.encounter&&!state.enemies.length) state.enemies.push(spawnCrawler(spot.first,0,0));
    }
    cinematic=null;
    camera=FollowCamera.create();
    lastShot=null;
    viewShot=null;
    pointer=null;
    $('cinema').hidden=true;
    heroMotion=Hero.createMotion(state.light);
    mode = 'playing';
    title.hidden = true;
    hud.hidden = false;
    currentShot = null;
    last = 0;
    noticeTime = 0;
    $('notice').textContent = '';
    closeDialog();
    setNotice(useCheckpoint ? 'Дежурный журнал открыт на последней записи.' : 'Сигнал идёт из здания станции. Нужно найти вход.',6);
    updateHud(Station.shotAt(state.x,state.z));
  }

  function backToTitle() {
    mode = 'title';
    sound.score(false);
    sound.stopDrain();
    sound.stopRadioTest();
    title.hidden = false;
    hud.hidden = true;
    $('damage').style.opacity = 0;
    closeDialog();
    selectTitle(0,true);
  }

  const titleIds=['start','extra','continue','controls','costume','exit-game'];

  function selectTitle(index,focus=false) {
    titleChoice=index;
    for (const [i,id] of titleIds.entries()) $(id).dataset.selected=String(i===index);
    if(focus) $(titleIds[index]).focus({preventScroll:true});
  }

  function syncTitleMenu() {
    $('continue').disabled=!checkpoint;
    $('extra').disabled=!completed;
    $('costume').disabled=!completed;
    if($(titleIds[titleChoice]).disabled) selectTitle(0);
  }

  function saveExtras() {
    try { localStorage.setItem(extrasKey,JSON.stringify({completed,costume})); }
    catch { /* Extras remain available during this session. */ }
    syncTitleMenu();
  }

  function costumes() {
    openDialog('costumes','Глухая вода','Костюм');
    paragraph(costume==='field'?'Выбран рабочий плащ станции.':'Выбран начальный костюм.');
    for(const [id,label] of [['original','Начальный костюм'],['field','Рабочий плащ']]) {
      button(label,()=>{
        costume=id;
        saveExtras();
        costumes();
      },costume===id);
    }
    button('Назад',closeDialog);
  }

  function exitTitle() {
    if(window.opener) window.close();
    openDialog('exit','Глухая вода','Игра завершена');
    button('Вернуться в главное меню',closeDialog,true);
  }

  function setNotice(text,seconds=3.5,spoken=false) {
    $('notice').textContent=text;
    $('notice').classList.toggle('spoken',spoken);
    noticeTime = seconds;
  }

  function paragraph(text) {
    const element = document.createElement('p');
    element.textContent = text;
    body.append(element);
  }

  function button(label,command,primary = false) {
    const control = document.createElement('button');
    control.textContent = label;
    control.type = 'button';
    if (primary) control.className = 'menu-primary';
    control.addEventListener('click',command);
    actions.append(control);
    return control;
  }

  function openDialog(id,tag,heading) {
    if (!dialog) previousFocus = document.activeElement;
    dialog = id;
    dialogBack=null;
    panel.dataset.view=id;
    overlay.dataset.view=id;
    keys.clear();
    $('prompt').hidden = true;
    $('panel-tag').querySelector('b').textContent = tag;
    $('panel-title').textContent = heading;
    body.replaceChildren();
    actions.replaceChildren();
    overlay.hidden = false;
    sound.tick(0,0,elapsed);
    panel.focus({preventScroll:true});
  }

  function closeDialog() {
    const oldFocus = previousFocus;
    dialog = null;
    dialogBack=null;
    previousFocus = null;
    keys.clear();
    overlay.hidden = true;
    if (mode === 'title' && oldFocus?.isConnected && title.contains(oldFocus)) oldFocus.focus({preventScroll:true});
  }

  function readNote(key,fromInventory=false) {
    const note=notes[key];
    sound.paper();
    openDialog(key==='engineerNote'&&!fromInventory?'engineer-note':'note','Станция 07',note.title);
    paragraph(note.text);
    if(note.signature) paragraph(note.signature);
    dialogBack=fromInventory?showInventory:()=>{
      state[key]=true;
      sound.pick();
      closeDialog();
    };
    button(fromInventory?'Назад в сумку':'Убрать в сумку',dialogBack,true).focus({preventScroll:true});
  }

  function showPickups(items) {
    let index=0;
    function advance() {
      if(index===items.length) { closeDialog(); return; }
      const [id,name]=items[index++];
      openDialog('pickup','Предмет подобран',name);
      Inventory.showPickup(body,id);
      dialogBack=advance;
      button('Продолжить',advance,true).focus({preventScroll:true});
    }
    advance();
  }

  function controls(returnToPause = false) {
    openDialog('controls','Глухая вода','Управление');
    const list = document.createElement('dl');
    list.className = 'controls-list';
    for (const [label,control] of [
      ['Вперёд / назад','W / S или ↑ / ↓'], ['Поворот на месте','A / D или ← / →'], ['Бег','Shift + вперёд'],
      ['Осмотреть / взять','E'], ['Достать или убрать пистолет','Q'], ['Перезарядить пистолет','R'],
      ['Выстрел / толчок','Пробел'], ['Выстрел мышью','Левая кнопка'],
      ['Фонарь','F'], ['Выровнять камеру за спиной','Удерживать C'], ['План / сумка','M / Tab'], ['Пауза / пропуск катсцены','Esc']
    ]) {
      const row=document.createElement('div'), term=document.createElement('dt'), definition=document.createElement('dd');
      term.textContent=label;
      definition.textContent=control;
      row.append(term,definition);
      list.append(row);
    }
    body.append(list);
    const aimLabel=document.createElement('label'), select=document.createElement('select');
    aimLabel.className='aim-option';
    aimLabel.append(document.createTextNode('Управление прицелом'),select);
    for (const [value,label] of [['keys','Клавиши + автонаведение'],['mouse','Мышь']]) {
      const option=document.createElement('option');
      option.value=value;
      option.textContent=label;
      select.append(option);
    }
    select.value=aimMode;
    select.addEventListener('change',()=>{
      aimMode=select.value;
      pointer=null;
      try { localStorage.setItem(aimKey,aimMode); }
      catch { /* The preference remains available in the current session. */ }
    });
    body.append(aimLabel);
    button('Назад',returnToPause ? pause : closeDialog,true);
  }

  function pause() {
    openDialog('pause','Глухая вода','Пауза');
    if(state.encounter) paragraph('Музыка сцены — «'+encounterCue.name+'».');
    button('Продолжить',closeDialog,true);
    button('Управление',() => controls(true));
    button('Главное меню',backToTitle);
  }

  function showInventory() {
    openDialog('inventory','Снаряжение','Сумка');
    const items=[];
    if(state.equipment) {
      items.push({
        id:'pistol',name:'Пистолет',badge:state.armed?'В руке':'',status:state.armed?'Оружие в руке':'Оружие убрано',
        description:'В магазине '+state.ammo+' из '+magazineSize+'. В запасе '+state.reserve+'.',
        label:state.armed?'Убрать пистолет':'Достать пистолет',
        action:()=>{ togglePistol(); showInventory(); }
      },{
        id:'plan',story:true,name:'План станции',description:'Схема помещений, дверей и лестницы.',
        label:'Открыть план',action:()=>showMap(true)
      });
    }
    if(state.equipment||state.reserve) items.push({
      id:'ammo',name:'Патроны',badge:'× '+state.reserve,status:'Запас',
      description:'В магазине '+state.ammo+' из '+magazineSize+'. Запасных патронов '+state.reserve+'.',
      label:'Перезарядить',disabled:!state.equipment||state.ammo>=magazineSize||!state.reserve,
      action:()=>{ reloadPistol(); showInventory(); }
    });
    if(state.meds) items.push({
      id:'med',name:'Аптечка',badge:'× '+state.meds,
      description:state.health===100?'Здоровье полностью восстановлено.':'Восстанавливает до 46 единиц здоровья.',
      label:'Использовать аптечку',disabled:state.health===100,
      action:()=>{
        state.health=Math.min(100,state.health+46);
        state.meds--;
        sound.confirm();
        showInventory();
      }
    });
    items.push({
      id:'light',name:'Фонарь',badge:state.light?'Включён':'Выключен',
      description:'Карманный фонарь для тёмных помещений.',
      label:state.light?'Выключить фонарь':'Включить фонарь',
      action:()=>{ toggleFlashlight(); showInventory(); }
    });
    if(state.radio) items.push({
      id:'radio',story:true,name:'Рация',badge:state.batteries?'Работает':'Без батареек',
      description:state.batteries?'Помехи усиливаются по мере приближения врага.':'Батарейный отсек пуст.'
    });
    if(state.fuse) items.push({
      id:'fuse',story:true,name:'Пробка',description:'Запасная плавкая пробка для щитка в машинном зале.'
    });
    if(state.amplifier) items.push({
      id:'amplifier',story:true,name:'Усилитель сигнала',description:'Подвальный усилитель увеличивает дальность приёма рации.'
    });
    for (const [key,note] of Object.entries(notes)) {
      if(state[key]) items.push({id:note.id,story:true,name:note.title,description:note.description,
        label:'Читать записку',action:()=>readNote(key,true)});
    }
    Inventory.mount(body,items,state.health);

    const keysHint=document.createElement('span');
    keysHint.className='kit-keys';
    for(const [key,label] of [['↑ ↓ ← →',' выбор  '],['Enter',' действие  '],['Esc',' назад']]) {
      const cap=document.createElement('kbd');
      cap.textContent=key;
      keysHint.append(cap,document.createTextNode(label));
    }
    actions.append(keysHint);
    button('Закрыть',closeDialog,true);
  }

  function showMap(fromInventory=false) {
    if(!state.equipment) return;
    openDialog('map','Станция 07','План станции');
    if(fromInventory) dialogBack=showInventory;
    const map=document.createElement('canvas');
    map.id='map';
    map.width=680;
    map.height=450;
    map.setAttribute('aria-label','План станции от подъездной дороги до аварийного выхода');
    body.append(map);
    const ctx=map.getContext('2d'), scale=9.35;
    const px=x=>340-x*scale, py=z=>531-z*scale;
    ctx.strokeStyle='#c2ab7a16';
    for (let x=15;x<680;x+=17) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,450); ctx.stroke(); }
    for (let y=0;y<450;y+=17) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(680,y); ctx.stroke(); }
    ctx.strokeStyle='#b8a689';
    ctx.fillStyle='#484535';
    for(const [key,{bounds:[a,b,c,d]}] of Object.entries(Station.rooms)) {
      if(key==='yard') continue;
      ctx.fillRect(px(b),py(d),(b-a)*scale,(d-c)*scale);
      ctx.strokeRect(px(b),py(d),(b-a)*scale,(d-c)*scale);
    }
    for(const gate of Station.doors) {
      const vertical=gate.axis==='x';
      ctx.strokeStyle=gate.marked?'#ddbb66':'#7b816c';
      ctx.lineWidth=gate.marked?3.5:2;
      ctx.beginPath();
      ctx.moveTo(vertical?px(gate.at):px(gate.from),vertical?py(gate.from):py(gate.at));
      ctx.lineTo(vertical?px(gate.at):px(gate.to),vertical?py(gate.to):py(gate.at));
      ctx.stroke();
    }
    ctx.strokeStyle='#9a8b71';
    ctx.lineWidth=1;
    for(let i=0;i<Station.steps.count;i++) {
      const x=Station.steps.start+i*Station.steps.run;
      ctx.beginPath();
      ctx.moveTo(px(x),py(42.15));
      ctx.lineTo(px(x),py(46.4));
      ctx.stroke();
    }
    if(state.encounter) {
      ctx.fillStyle='#bd5147';
      for(const [index,point] of [spot.first,spot.second].entries()) {
        if(state.enemies[index]?.dead) continue;
        ctx.beginPath();
        ctx.arc(px(point.x),py(point.z),5.4,0,Math.PI*2);
        ctx.fill();
      }
    }
    ctx.font='16px Consolas, monospace';
    ctx.textBaseline='middle';
    for (const [x,z,label,onLeft] of [[-3.34,17.8,'Вход',false],[-3,23.34,'Коридор А',false],[15.85,45.08,'Коридор Б',true],
      [-15.85,48.08,'Коридор С',false],[2.15,32.8,'Машинный зал',false],[4.12,39.76,'Столовая',false],
      [4.50,48.9,'Аптека',false]]) {
      const end=px(x)+(onLeft ? -17 : 17), y=py(z);
      ctx.beginPath();
      ctx.moveTo(px(x),y);
      ctx.lineTo(end,y);
      ctx.stroke();
      ctx.fillStyle='#ded1b1';
      ctx.textAlign=onLeft ? 'right' : 'left';
      ctx.fillText(label,end+(onLeft ? -8 : 8),y);
    }
    ctx.beginPath();
    ctx.moveTo(px(-7.45),py(46.47));
    ctx.lineTo(px(-7.45),py(47.52));
    ctx.stroke();
    ctx.textAlign='center';
    ctx.fillText('Лестница',px(-7.45),py(48.57));
    ctx.fillText('Склад',px(20.20),py(39.65));
    ctx.fillStyle=state.drained?'#ded1b1':'#a3b6a8';
    ctx.fillText('Подвал',px(-.86),py(44.22));
    ctx.save();
    ctx.translate(px(state.x),Math.min(423,py(state.z)));
    ctx.rotate(-state.yaw);
    ctx.fillStyle='#e49b7b';
    ctx.beginPath();
    ctx.moveTo(0,-9);
    ctx.lineTo(6,7);
    ctx.lineTo(0,4);
    ctx.lineTo(-6,7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const legend = document.createElement('div');
    legend.className = 'map-legend';
    legend.textContent = '▲  Твоё положение   ·   ━  Дверь'+(state.encounter?'   ·   ●  Опасная зона':'')+
      (state.drained?'':'   ·   Подвал затоплен');
    body.append(legend);
    button(fromInventory?'Назад в сумку':'Закрыть',dialogBack??closeDialog,true);
  }

  function endGame(won) {
    mode = won ? 'won' : 'lost';
    sound[won ? 'escape' : 'threat']();
    if(won) {
      completed=true;
      saveExtras();
    }
    openDialog('end',won ? 'Аварийный выход' : 'Станция 07',won ? 'За шлюзом' : 'Сигнал оборвался');
    const exitLine=state.batteries?
      'За порогом снова слышен дождь. Щёлкает рация. Из динамика доносится твой голос: «На станции никого нет».':
      'За порогом снова слышен дождь. Дверь захлопывается. На станции гаснет свет.';
    paragraph(won?exitLine:'В темноте слышно только воду. Потом стихает и она.');
    if (!won && checkpoint) button('Продолжить с записи',() => begin(true),true);
    if (!won) button('Начать заново',() => begin(false),!checkpoint);
    button('Главное меню',backToTitle,won);
  }

  function startScene(id,door=null) {
    keys.clear();
    impacts=[];
    cinematic=Cinema.create(id,state,door);
    hud.hidden=true;
    $('cinema').hidden=false;
    $('subtitle').textContent='';
    $('damage').style.opacity=0;
    sound.tick(0,0,elapsed);
  }

  function finishScene() {
    const {id,door}=cinematic;
    const {x,z,yaw}=Cinema.end(cinematic,state);
    state.x=x;
    state.z=z;
    state.yaw=wrap(yaw);
    if(id==='table') {
      state.equipment=true;
      state.ammo=magazineSize;
      if(!cinematic.pickPlayed) sound.pick();
    } else if(id==='radio') {
      state.radio=true;
      if(!cinematic.pickPlayed) sound.pick();
    } else if(id==='batteries') {
      state.batteries=true;
      sound.stopRadioTest();
    } else if(id==='blood') {
      state.seenBlood=true;
    } else if(id==='encounter') {
      state.encounter=true;
      const first=state.enemies[0];
      first.stun=Math.max(first.stun,1.52);
      first.alert=4;
      state.enemies.push(spawnCrawler(spot.second,0,0),...ceilingSpawns());
    } else if(id==='fuse') {
      state.fuse=false;
      state.fuseInstalled=true;
    } else if(id==='power') {
      if(!cinematic.powerPlayed) sound.power();
      sound.stopDrain();
      state.power=true;
      state.drained=true;
      setNotice('Вода ушла. Теперь можно спуститься в подвал.',5);
    }
    cinematic=null;
    keys.clear();
    lastShot=null;
    viewShot=null;
    state.recoil=0;
    heroMotion=Hero.createMotion(state.light);
    camera=FollowCamera.create();
    $('cinema').hidden=true;
    $('subtitle').textContent='';
    hud.hidden=false;
    updateHud(Station.shotAt(state.x,state.z));
    if(door?.area==='b'&&Station.areaAt(state.x,state.z)==='pump'&&!state.encounter) {
      startScene('encounter');
      return;
    }
    if(id==='table') showPickups([['plan','План станции'],['pistol','Пистолет']]);
    if(id==='radio') showPickups([['radio','Рация']]);
  }

  function spawnCrawler(place,stun,alert,kind='floor') {
    return {...place,kind,name:kind==='ceiling'?'Ползун №2':'Ползун',hp:shotsToKill,phase:0,moving:0,attack:0,windup:0,cooldown:0,stun,repath:0,alert,
      path:[],dead:false,lift:Number(kind==='ceiling'),bloodAge:0};
  }

  function ceilingSpawns() { return spot.ceiling.map(place=>spawnCrawler(place,0,0,'ceiling')); }

  function takeFuse() {
    state.fuse=true;
    sound.pick();
    showPickups([['fuse','Запасная пробка']]);
  }

  const objects = [
    {x:-1.47,z:17.08,y:.91,r:1.12,label:'Взять план и пистолет',active:()=>!state.equipment,use:()=>startScene('table')},
    {x:-1.47,z:17.74,y:.91,r:.94,label:'Взять рацию',active:()=>!state.radio,use:()=>startScene('radio')},
    {x:-1.48,z:18.16,y:.86,r:.98,label:'Взять записку',active:()=>!state.deskNote,use:()=>readNote('deskNote')},
    {x:5.35,z:49.78,r:1.03,label:'Взять аптечку',active:()=>!state.medTaken,use() {
      state.medTaken=true;
      state.meds++;
      sound.pick();
      showPickups([['med','Аптечка']]);
    }},
    {...spot.journal,r:1.12,label:'Сделать запись',use() {
      saveCheckpoint();
      sound.confirm();
      setNotice('Запись сохранена.');
    }},
    {x:8.04,z:42.55,r:1.06,label:'Взять два патрона',active:()=>!state.ammoTaken,use() {
      state.ammoTaken=true;
      state.reserve+=2;
      sound.pick();
      showPickups([['ammo','Два патрона']]);
    }},
    {x:5.52,z:49.78,y:spot.batteries.y,r:1.03,label:'Вставить батарейки в рацию',active:()=>state.radio&&!state.batteries,use:()=>startScene('batteries')},
    {x:1.04,z:42.68,y:spot.amplifier.y,r:1.11,label:'Взять усилитель сигнала',active:()=>state.drained&&!state.amplifier,use() {
      state.amplifier=true;
      sound.pick();
      showPickups([['amplifier','Усилитель сигнала']]);
    }},
    {...spot.storeFuseReach,r:1.05,label:'Взять запасную пробку',active:()=>!state.fuse&&!state.fuseInstalled,use:takeFuse},
    {...spot.engineerNote,r:1.25,label:'Взять записку с пола',active:()=>!state.engineerNote,use:()=>readNote('engineerNote')},
    {...spot.panel,y:1.43,r:.94,label:()=>state.fuse?'Заменить перегоревшую пробку':'Осмотреть щиток с пробками',active:()=>!state.fuseInstalled,use() {
      if(!state.fuse) {
        sound.reject();
        setNotice('Если я смогу найти замену, то смогу запустить насос.',5,true);
        return;
      }
      startScene('fuse');
    }},
    {...spot.lever,y:1.44,r:.80,label:()=>state.fuseInstalled?'Дёрнуть за рычаг':'Проверить рычаг',active:()=>!state.power,use() {
      if(state.fuseInstalled) startScene('power');
      else {
        sound.reject();
        setNotice('Сначала нужно заменить пробку.',4,true);
      }
    }},
    {...spot.water,r:1.16,label:'Осмотреть затопленную лестницу',active:()=>!state.drained,use() {
      setNotice('Подвал затоплен. Может есть способ ее убрать?',5,true);
    }},
    {...spot.exit,r:1.05,label:'Открыть аварийный выход',active:()=>state.drained,use:()=>endGame(true)}
  ];

  function move(actor,dx,dz,radius) {
    const {x,z}=actor;
    const clear=(nx,nz)=>(state.drained||!Station.flooded(nx,nz))&&Station.isClear(nx,nz,radius)
      && !Station.gateHit(actor.x,actor.z,nx,nz) && (actor!==state||!state.enemies.some(enemy=>{
      if(enemy.dead||!withinReach(enemy)) return false;
      const gap=Math.hypot(enemy.x-nx,enemy.z-nz);
      return gap<.56&&gap<Math.hypot(enemy.x-x,enemy.z-z);
    }));
    if(clear(x+dx,z)) actor.x+=dx;
    if(clear(actor.x,z+dz)) actor.z+=dz;
    return Math.hypot(actor.x-x,actor.z-z);
  }

  function trace(x,z,targetX,targetZ,radius) {
    if(Station.gateHit(x,z,targetX,targetZ)) return false;
    const steps=Math.ceil(Math.hypot(targetX-x,targetZ-z)/.20);
    for (let i=1;i<steps;i++) {
      if (!Station.isClear(mix(x,targetX,i/steps),mix(z,targetZ,i/steps),radius)) return false;
    }
    return true;
  }

  const grid = (() => {
    const scale=.40, minX=-16.0, minZ=.80, cols=103, rows=132;
    const cells = new Uint8Array(cols*rows);
    const position = index => [minX+(index%cols)*scale,minZ+Math.floor(index/cols)*scale];
    for (let index=0;index<cells.length;index++) cells[index]=Station.isClear(...position(index),.25) ? 1 : 0;
    function nearest(x,z) {
      const c=Math.round((x-minX)/scale), r=Math.round((z-minZ)/scale);
      let pick=-1, best=Infinity;
      for (let dy=-1;dy<=1;dy++) {
        for (let dx=-1;dx<=1;dx++) {
          const index=(r+dy)*cols+c+dx;
          if (!cells[index]) continue;
          const [a,b]=position(index), distance=Math.hypot(x-a,z-b);
          if (distance<best) { best=distance; pick=index; }
        }
      }
      return pick;
    }

    return function findPath(a,b) {
      const start=nearest(a.x,a.z), goal=nearest(b.x,b.z);
      if (start<0 || goal<0 || start===goal) return [];
      const queue = new Int16Array(cells.length), previous = new Int16Array(cells.length).fill(-1);
      queue[0]=start;
      previous[start]=start;
      let front=0, back=1;
      while (front<back && previous[goal]===-1) {
        const index=queue[front++], col=index%cols;
        for (const next of [index-cols,index+cols,col>0 ? index-1 : -1,col<cols-1 ? index+1 : -1]) {
          if (!cells[next] || previous[next]!==-1) continue;
          previous[next]=index;
          queue[back++]=next;
        }
      }
      if (previous[goal]===-1) return [];
      const path=[];
      for (let last=goal;last!==start;last=previous[last]) path.push(position(last));
      return path.reverse();
    };
  })();

  function withinReach(enemy) {
    const floor=Station.heightAt(enemy.x,enemy.z);
    return Crawler.aimPoint(enemy,floor,0)[1] < Station.heightAt(state.x,state.z)+1.85;
  }

  function hurtHero() {
    if(state.hurt>0||mode!=='playing') return;
    state.health=Math.max(0,state.health-23);
    state.hurt=.91;
    sound.hit();
    if(!state.health) endGame(false);
  }

  function airborne(enemy,dt) {
    if(enemy.motion==='ground') {
      enemy.rest-=dt;
      if(enemy.rest<=0&&!enemy.stun) {
        enemy.motion='rise';
        enemy.travel=0;
      }
      return;
    }
    const falling=enemy.motion==='drop';
    const t=Math.min(1,enemy.travel+dt/(falling?.48:.58));
    if(falling) {
      const step=t-enemy.travel;
      move(enemy,enemy.jumpX*step,enemy.jumpZ*step,.25);
      enemy.lift=1-t*t;
      enemy.attack=Math.sin(Math.PI*t);
      if(!enemy.spent&&!enemy.stun&&withinReach(enemy)&&Math.hypot(enemy.x-state.x,enemy.z-state.z)<.72
        && trace(enemy.x,enemy.z,state.x,state.z,.06)&&!state.hurt) {
        enemy.spent=true;
        hurtHero();
      }
    } else {
      enemy.lift=1-(1-t)**2;
      enemy.attack=.42*Math.sin(Math.PI*t);
    }
    enemy.travel=t;
    if(t===1) {
      enemy.motion=falling?(enemy.spent?'ground':'standing'):null;
      enemy.rest=1.65;
      enemy.cooldown=enemy.motion==='standing'?.65:2.4;
      if(enemy.motion==='standing') enemy.stand=0;
    }
  }

  function crawlToward(enemy,targetX,targetZ,dt,stride) {
    const ceiling=enemy.kind==='ceiling';
    const standing=enemy.motion==='standing';
    enemy.phase+=dt*(standing?7.4:ceiling?6.6:8.15);
    const pull=Math.max(0,Math.sin(enemy.phase))**(ceiling?2:1);
    const speed=(standing ? .62+pull*stride*.61+Math.max(0,-Math.sin(enemy.phase))*.14 : .24+pull*stride)*dt;
    const angle=Math.atan2(targetX-enemy.x,targetZ-enemy.z);
    enemy.yaw+=clamp(wrap(angle-enemy.yaw),-dt*4,dt*4);
    if(move(enemy,Math.sin(angle)*speed,Math.cos(angle)*speed,.25)>.0003) {
      enemy.moving=mix(enemy.moving,1,1-Math.exp(-dt*19));
    }
  }

  function updateEnemy(enemy,dt,running) {
    enemy.impact=Math.max(0,(enemy.impact??0)-dt);
    if(enemy.dead) {
      enemy.deathAge=Math.min(4.5,(enemy.deathAge??2.3)+dt);
      const fall=clamp((enemy.deathAge-.32)/.64,0,1);
      enemy.lift=(enemy.deathLift??0)*(1-fall*fall);
      enemy.moving*=Math.exp(-dt*3.1);
      enemy.attack*=Math.exp(-dt*4.4);
      const starts=(enemy.deathLift??0)>.10?.96:.93;
      enemy.bloodAge=Math.max(enemy.bloodAge??0,clamp(enemy.deathAge-starts,0,1.5));
      return;
    }
    if(!state.encounter) return;
    const dx=state.x-enemy.x, dz=state.z-enemy.z, distance=Math.hypot(dx,dz);
    const visible = distance<7.4 && trace(enemy.x,enemy.z,state.x,state.z,.06);
    if(visible && distance<(state.light ? 7.4 : 4.15) || running&&distance<5.4) enemy.alert=5.1;
    enemy.alert=Math.max(0,enemy.alert-dt);
    enemy.stun=Math.max(0,enemy.stun-dt);
    enemy.cooldown=Math.max(0,enemy.cooldown-dt);
    enemy.moving=mix(enemy.moving,0,1-Math.exp(-dt*11));
    enemy.attack=0;
    const standing=enemy.motion==='standing';
    if(standing) {
      enemy.stand=Math.min(1,(enemy.stand??0)+dt*1.65);
      if(enemy.stand<.78) return;
    }
    if(enemy.motion&&!standing) {
      airborne(enemy,dt);
    } else if (enemy.windup>0) {
      enemy.windup-=dt;
      enemy.attack=clamp(1-enemy.windup/.47,0,1);
      if (enemy.windup<=0 && enemy.stun===0) {
        if(enemy.kind==='ceiling'&&!standing) {
          enemy.motion='drop';
          enemy.travel=0;
          enemy.spent=false;
          sound.cloth();
        } else {
          enemy.cooldown=standing?1.12:1.31;
          if(distance<(standing?1.57:1.38)&&visible) hurtHero();
        }
      }
    } else if (enemy.alert && !enemy.stun) {
      const range=standing?1.30:enemy.kind==='ceiling'?1.85:1.09;
      if (distance<range && !enemy.cooldown && visible && trace(enemy.x,enemy.z,state.x,state.z,.25)) {
        enemy.yaw=Math.atan2(dx,dz);
        enemy.jumpX=dx;
        enemy.jumpZ=dz;
        enemy.windup=.47;
        sound.monsterAttack(enemy);
      } else if (distance>.81) {
        const clear=visible && trace(enemy.x,enemy.z,state.x,state.z,.25);
        enemy.repath-=dt;
        if (!clear && enemy.repath<=0) {
          enemy.path=grid(enemy,state);
          enemy.repath=.47;
        }
        while (enemy.path.length && Math.hypot(enemy.path[0][0]-enemy.x,enemy.path[0][1]-enemy.z)<.16) enemy.path.shift();
        const target = clear ? [state.x,state.z] : enemy.path[0];
        if(target) crawlToward(enemy,...target,dt,distance>2?1.69:1.32);
      }
    } else if(enemy.patrol&&!standing&&!enemy.alert&&!enemy.stun&&(state.drained||!Station.flooded(enemy.x,enemy.z))) {
      enemy.patrolIndex??=1;
      const target=enemy.patrol[enemy.patrolIndex];
      if(Math.hypot(target[0]-enemy.x,target[1]-enemy.z)<.24) enemy.patrolIndex=1-enemy.patrolIndex;
      crawlToward(enemy,...enemy.patrol[enemy.patrolIndex],dt,.68);
    }
  }

  function nearestTarget(range,cone) {
    let target;
    for(const enemy of state.enemies) {
      if(enemy.dead||!withinReach(enemy)) continue;
      const dx=enemy.x-state.x, dz=enemy.z-state.z, distance=Math.hypot(dx,dz), angle=Math.atan2(dx,dz);
      if(distance>=range||Math.abs(wrap(angle-state.yaw))>=cone+Math.atan2(.28,distance)||!trace(state.x,state.z,enemy.x,enemy.z,.08)) continue;
      target={enemy,angle};
      range=distance;
    }
    return target;
  }

  function shove() {
    if(state.shove>0) return;
    state.shove=.62;
    sound.shove();
    const target=nearestTarget(1.48,.88);
    if(!target) return;
    const {enemy,angle}=target;
    enemy.stun=1.25;
    enemy.windup=0;
    enemy.cooldown=.7;
    for(let i=0;i<4;i++) move(enemy,.14*Math.sin(angle),.14*Math.cos(angle),.25);
    sound.hit();
  }

  function togglePistol() {
    if(!state.equipment) return;
    state.armed=!state.armed;
    sound.action();
  }

  function toggleFlashlight() {
    state.light=!state.light;
    sound.action();
  }

  function reloadPistol() {
    if(!state.equipment||state.recoil>0) return;
    const loaded=Math.min(state.reserve,magazineSize-state.ammo);
    if(!loaded) return;
    state.ammo+=loaded;
    state.reserve-=loaded;
    sound.action();
  }

  function pistolAim() {
    const forward=[Math.sin(state.yaw),Math.cos(state.yaw)];
    const ground=Station.heightAt(state.x,state.z);
    let aim={point:[state.x+forward[0]*4.95,ground+.59,state.z+forward[1]*4.95]};
    if(aimMode==='mouse') return mouseAim(aim,ground);
    let best=Infinity;
    for(const enemy of state.enemies) {
      if(enemy.dead) continue;
      const floor=Station.heightAt(enemy.x,enemy.z);
      for(const side of [0,-.16,.16]) {
        const point=Crawler.aimPoint(enemy,floor,side);
        const dx=point[0]-state.x, dz=point[2]-state.z, distance=Math.hypot(dx,dz);
        if(distance>9.2||dx*forward[0]+dz*forward[1]<=0) continue;
        const offset=Math.abs(wrap(Math.atan2(dx,dz)-state.yaw));
        const priority=offset*8.6+distance*.21+Math.abs(side)*2;
        if(priority>=best||offset>.29+Math.atan2(.24,distance)) continue;
        if(!Station.isClear(point[0],point[2],.01)||!trace(state.x,state.z,point[0],point[2],.025)) continue;
        aim={point,enemy};
        best=priority;
      }
    }
    return aim;
  }

  function mouseAim(aim,ground) {
    if(!viewShot||!pointer) return aim;
    const aspect=scene.width/scene.height;
    const ray=Retro.ray(viewShot,pointer,aspect);
    const travel=ray[1]<-.015 ? clamp((viewShot.eye[1]-ground-.55)/-ray[1],0,18) : 14;
    aim.point=viewShot.eye.map((value,i)=>value+ray[i]*travel);
    aim.screen=pointer;
    let best=.046;
    for(const enemy of state.enemies) {
      if(enemy.dead||Math.hypot(enemy.x-state.x,enemy.z-state.z)>9.2) continue;
      const floor=Station.heightAt(enemy.x,enemy.z);
      for (const [side,vertical] of [[0,0],[0,.24],[-.18,-.16],[.18,-.16],[0,-.29]]) {
        const point=Crawler.aimPoint(enemy,floor,side);
        point[1]+=vertical;
        const screen=Retro.project(viewShot,point,aspect);
        if(!screen) continue;
        const offset=Math.hypot((screen[0]-pointer[0])*aspect,screen[1]-pointer[1]);
        if(offset>=best||!trace(state.x,state.z,point[0],point[2],.03)) continue;
        best=offset;
        aim={point,enemy,screen:pointer};
      }
    }
    return aim;
  }

  function fire() {
    if(state.recoil>0) return;
    if(!state.ammo) { sound.reject(); return; }
    const {point,enemy,screen}=pistolAim();
    lastShot={point,screen,hit:Boolean(enemy)};
    if(aimMode==='mouse') state.yaw=Math.atan2(point[0]-state.x,point[2]-state.z);
    state.ammo--;
    state.recoil=.32;
    heroMotion.gun=Math.max(.82,heroMotion.gun);
    sound.fire();
    for(const enemy of state.enemies) {
      if(Math.hypot(enemy.x-state.x,enemy.z-state.z)<9) enemy.alert=6;
    }
    if(!enemy) return;
    enemy.hp=Math.max(0,(enemy.hp??shotsToKill)-1);
    enemy.impact=.28;
    const dx=point[0]-state.x, dz=point[2]-state.z, length=Math.hypot(dx,dz)||1;
    const ux=dx/length, uz=dz/length;
    const impactPoint=[point[0]-ux*.13,point[1]+.015,point[2]-uz*.13];
    for(let i=0;i<11;i++) {
      const spread=(Math.random()-.5)*3.2, speed=.63+Math.random()*1.12;
      impacts.push({origin:impactPoint,velocity:[-ux*speed-uz*spread,.45+Math.random()*1.6,-uz*speed+ux*spread],
        time:0,scale:.014+Math.random()*.032});
    }
    enemy.stun=.87;
    enemy.windup=0;
    enemy.dead=enemy.hp<=0;
    (enemy.dead?sound.monsterDeath:sound.monsterHurt)(enemy);
    if(enemy.dead) {
      enemy.deathAge=0;
      enemy.deathLift=enemy.lift??0;
    }
  }

  function updateHud(shot) {
    if (shot!==currentShot) {
      currentShot=shot;
      $('location').textContent=shot.name;
    }
    $('damage').style.opacity=clamp(state.hurt*.82,0,1);
    let nearest=Infinity;
    nearby=null;
    for (const object of objects) {
      if (object.active && !object.active()) continue;
      const d=Math.hypot(object.x-state.x,object.z-state.z);
      if (d<object.r && d<nearest && trace(state.x,state.z,object.x,object.z,.02)) {
        nearby=object;
        nearest=d;
      }
    }
    $('prompt').hidden=!nearby || Boolean(dialog);
    if(nearby) $('prompt').lastElementChild.textContent=typeof nearby.label==='function'?nearby.label():nearby.label;
  }

  function update(dt) {
    const forward=Number(pressed('KeyW','ArrowUp'))-Number(pressed('KeyS','ArrowDown'));
    const turn=Number(pressed('KeyA','ArrowLeft'))-Number(pressed('KeyD','ArrowRight'));
    const running=forward>0 && pressed('ShiftLeft','ShiftRight');
    state.yaw=wrap(state.yaw+turn*dt*(running ? 1.96 : 2.26));
    const speed=(running ? 3.66 : forward>0 ? 2.12 : 1.19)*forward*dt;
    const dx=Math.sin(state.yaw)*speed, dz=Math.cos(state.yaw)*speed;
    if(!state.seenBlood&&!state.encounter&&Station.areaAt(state.x,state.z)==='b'
      && Math.hypot(state.x+dx-spot.bloodOutside.x,state.z+dz-spot.bloodOutside.z)<1.50) {
      startScene('blood');
      return;
    }
    const gate=Station.gateHit(state.x,state.z,state.x+dx,state.z+dz,.26);
    if(gate) {
      gate.along=clamp(gate.along,gate.gate.from+.35,gate.gate.to-.35);
      const [x,,z]=Station.gatePoint(gate.gate,gate.along,gate.gate.at+gate.sign*.63,0);
      if(Station.isClear(x,z,.23)&&(state.drained||!Station.flooded(x,z))) {
        const area=Station.areaAt(state.x,state.z);
        if(area==='b'&&Station.areaAt(x,z)==='pump'&&!state.seenBlood&&!state.encounter) startScene('blood');
        else startScene('door',{...gate,area});
        return;
      }
    }
    const retreat='Я только приехал, мне нет смысла уходить так рано...';
    if(state.z<1.53&&dz<-.001&&$('notice').textContent!==retreat) setNotice(retreat,4.2,true);
    const distance=move(state,dx,dz,.23);
    const location=Station.shotAt(state.x,state.z);
    if(location.area==='pump'&&!state.encounter) { startScene('encounter'); return; }
    state.hurt=Math.max(0,state.hurt-dt);
    state.shove=Math.max(0,state.shove-dt);
    state.recoil=Math.max(0,state.recoil-dt);
    for(const enemy of state.enemies) updateEnemy(enemy,dt,running&&distance>.0003);
    for(const impact of impacts) impact.time+=dt;
    impacts=impacts.filter(impact=>impact.time<.44);
    const stepped=Hero.motion(heroMotion,dt,{distance,running,forward,turn,light:state.light,shove:state.shove,
      hurt:state.hurt,armed:state.armed,recoil:Math.max(0,(state.recoil-.14)/.18)});
    if (stepped) sound.step(location.outside,{x:state.x,z:state.z,y:Station.heightAt(state.x,state.z)+.03});
    sound.tick(location.outside);
    noticeTime-=dt;
    if (noticeTime<=0 && $('notice').textContent) $('notice').textContent='';
    uiTime-=dt;
    if (uiTime<=0 || location!==currentShot) {
      updateHud(location);
      uiTime=.055;
    }
  }

  function pressed(...codes) { return codes.some(code => keys.has(code)); }

  document.addEventListener('keydown',event => {
    const {code}=event;
    sound.retryPlayback();
    if(cinematic) {
      event.preventDefault();
      if(code==='Escape'&&!event.repeat) finishScene();
      return;
    }
    if ((mode==='playing' || dialog) && event.repeat && ['Escape','Tab','KeyM'].includes(code)) {
      event.preventDefault();
      return;
    }
    if (dialog) {
      if((dialog==='note'||dialog==='engineer-note')&&code==='KeyE'&&!event.repeat) {
        event.preventDefault();
        dialogBack?.();
        return;
      }
      if(dialog==='pickup'&&['Enter','KeyE','Space'].includes(code)) {
        event.preventDefault();
        if(!event.repeat) dialogBack?.();
        return;
      }
      if (code==='Escape' || code==='KeyM' && dialog==='map') {
        event.preventDefault();
        if (dialog!=='end') (dialogBack??closeDialog)();
      } else if (code==='Tab') {
        const focusable=[...panel.querySelectorAll('button:not(:disabled):not([hidden]),input,select,canvas[tabindex="0"]:not([hidden])')]
          .filter(control=>control.tabIndex>=0);
        const first=focusable.at(0), last=focusable.at(-1);
        if (event.shiftKey && (document.activeElement===first || document.activeElement===panel)) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement===last) {
          event.preventDefault();
          first?.focus();
        }
      }
      return;
    }
    if(mode==='title'&&['ArrowUp','ArrowDown','Enter'].includes(code)) {
      event.preventDefault();
      if(code==='Enter') {
        if(!event.repeat) $(titleIds[titleChoice]).click();
      } else {
        const step=code==='ArrowUp'?-1:1;
        do { titleChoice=(titleChoice+step+titleIds.length)%titleIds.length; }
        while($(titleIds[titleChoice]).disabled);
        selectTitle(titleChoice,true);
      }
      return;
    }
    if (mode!=='playing') return;
    if (['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code)) event.preventDefault();
    keys.add(code);
    if (event.repeat) return;
    if (code==='Escape') pause();
    if (code==='Tab') showInventory();
    if (code==='KeyM') showMap();
    if (code==='KeyE' && nearby) nearby.use();
    if (code==='KeyQ') togglePistol();
    if (code==='KeyR') reloadPistol();
    if (code==='Space') state.armed ? fire() : shove();
    if (code==='KeyF') toggleFlashlight();
  });
  document.addEventListener('keyup',event => keys.delete(event.code));
  function trackPointer(event) {
    const rect=scene.getBoundingClientRect();
    pointer=[clamp((event.clientX-rect.left)/rect.width,0,1),clamp((event.clientY-rect.top)/rect.height,0,1)];
  }
  $('stage').addEventListener('pointermove',event=>{
    if(aimMode==='mouse'&&mode==='playing'&&!dialog&&!cinematic) trackPointer(event);
  });
  $('stage').addEventListener('pointerleave',()=>{ pointer=null; });
  $('stage').addEventListener('pointerdown',event=>{
    if(event.button!==0||aimMode!=='mouse'||mode!=='playing'||dialog||cinematic||!state.armed) return;
    trackPointer(event);
    sound.retryPlayback();
    fire();
  });
  window.addEventListener('blur',() => {
    keys.clear();
    if (mode==='playing' && !dialog&&!cinematic) pause();
  });

  function sourceGain(hero,source,volume,muffled,range=14) {
    const height=source.kind?Crawler.aimPoint(source,Station.heightAt(source.x,source.z),0)[1]:
      source.y??Station.heightAt(source.x,source.z);
    const distance=Math.hypot(source.x-hero.x,source.z-hero.z,(height-(hero.y??height))*.68);
    const falloff=clamp((range-distance)/(range-1.6),0,1)**1.85;
    if(!falloff) return 0;
    const obstruction=trace(hero.x,hero.z,source.x,source.z,.025) ? 1 : muffled;
    return volume*falloff*obstruction;
  }

  function radioGain(hero) {
    let gain=0;
    for (const enemy of state.enemies) {
      if(enemy.dead) continue;
      const gap=Math.hypot(enemy.x-hero.x,enemy.z-hero.z);
      const sameArea=Station.areaAt(hero.x,hero.z)===Station.areaAt(enemy.x,enemy.z);
      const vertical=enemy.lift?Math.abs(Station.ceilingAt(enemy.x,enemy.z)-1.4-(hero.y??0)):0;
      const effective=Math.hypot(gap,vertical*.55);
      const distance=clamp(1-effective/(state.amplifier?12:9),0,1);
      gain=Math.max(gain,distance**1.45*(sameArea?1:.54));
    }
    return gain;
  }

  function cameraFocus(area) {
    let point=null, best=Infinity;
    const consider=(x,y,z,range,bias)=>{
      const dx=x-state.x,dz=z-state.z, gap=Math.hypot(dx,dz);
      if(gap>range) return;
      const direction=Math.sin(state.yaw)*dx+Math.cos(state.yaw)*dz;
      const priority=gap+bias+(direction<-.25?1.38:0);
      if(priority>=best) return;
      point=[x,y,z];
      best=priority;
    };
    for(const object of objects) {
      if(object.active&&!object.active()||Station.areaAt(object.x,object.z)!==area) continue;
      if(Math.hypot(object.x-state.x,object.z-state.z)>3.2||!trace(state.x,state.z,object.x,object.z,.02)) continue;
      consider(object.x,object.y??Station.heightAt(object.x,object.z)+.68,object.z,3.2,-.55);
    }
    for(const gate of Station.doors) {
      if(gate.open||!gate.rooms.includes(area)) continue;
      const [x,y,z]=Station.gatePoint(gate,(gate.from+gate.to)/2,gate.at,(gate.y??0)+1.16);
      consider(x,y,z,4.2,.35);
    }
    if(area==='pump'&&!state.encounter&&!state.enemies[0].dead) consider(spot.first.x,.67,spot.first.z,6.6,-2.8);
    for(const enemy of state.enemies) {
      if(enemy.dead||enemy.kind!=='ceiling'||Station.areaAt(enemy.x,enemy.z)!==area) continue;
      const [x,y,z]=Crawler.aimPoint(enemy,Station.heightAt(enemy.x,enemy.z),0);
      consider(x,y,z,5.6,state.armed?-2.4:.05);
    }
    return point;
  }

  function drawImpact(mesh,{origin,velocity,time,scale}) {
    const at=(t)=>origin.map((value,i)=>value+velocity[i]*t-(i===1?4.8*t*t:0));
    const head=at(time), tail=at(Math.max(0,time-.029));
    if(head[1]<Station.heightAt(head[0],head[2])+.016) return;
    const radius=scale*(1-time/.57);
    if(time<.025) mesh.box(...head,radius*1.6,radius*1.3,radius*1.6,[.049,.030,.026],15);
    else mesh.tube(tail,head,radius*.48,radius,[.052,.032,.029],5,15);
  }

  function drawPool(mesh,enemy,y) {
    const growth=clamp((enemy.bloodAge??0)*1.15,0,1);
    if(!growth) return;
    const {x,z,yaw}=enemy;
    const r=.21+growth*.44;
    const pool=Array.from({length:15},(_,i)=>{
      const a=i/15*Math.PI*2;
      const edge=r*(.83+.14*Math.sin(i*7.9)+.09*Math.cos(i*13.4));
      return [x+Math.cos(a)*edge-Math.sin(yaw)*.12,y+.028,z+Math.sin(a)*edge*.78-Math.cos(yaw)*.12];
    });
    mesh.face(pool.reverse(),[.036,.022,.021],15);
  }

  function showAim(shot,aim) {
    const screen=aim&&(aim.screen??Retro.project(shot,aim.point,scene.width/scene.height));
    const onscreen=screen&&screen.every(value=>value>.02&&value<.98);
    aimMark.hidden=!onscreen;
    if(!onscreen) return;
    aimMark.style.left=(100*screen[0]).toFixed(2)+'%';
    aimMark.style.top=(100*screen[1]).toFixed(2)+'%';
    aimMark.dataset.locked=String(Boolean(aim.enemy||aim.hit));
    aimMark.dataset.hit=String(Boolean(aim.hit&&state.recoil>.14));
  }

  function render(now) {
    const frameTime=last ? Math.max(0,(now-last)/1000) : 0;
    const dt=Math.min(frameTime,.045);
    last=now;
    if (mode==='title' || mode==='playing' && !dialog) elapsed+=dt;
    if(mode==='playing'&&!dialog) {
      if(cinematic) {
        if(Cinema.advance(cinematic,dt,effect=>{
          if(effect==='pick') cinematic.pickPlayed=true;
          if(effect==='power') cinematic.powerPlayed=true;
          if(effect==='step') {
            const {actor,shot}=Cinema.sample(cinematic,state);
            sound.step(shot.outside,{x:actor.x,y:actor.y??Station.heightAt(actor.x,actor.z),z:actor.z});
          } else if(effect==='door') {
            const {gate,along}=cinematic.door;
            const [x,y,z]=Station.gatePoint(gate,along,gate.at,(gate.y??0)+1.02);
            sound.door({x,y,z});
          } else sound[effect]();
        })) finishScene();
      } else update(dt);
    }
    const frame=cinematic ? Cinema.sample(cinematic,state) : null;
    if(frame&&$('subtitle').textContent!==frame.line) $('subtitle').textContent=frame.line;
    const powerCue=mode==='playing'&&Boolean(state.power||frame?.power>.28);
    sound.score(mode!=='title'&&Boolean(state?.encounter));
    sound.restoredMusic(powerCue&&!dialog);
    const readingFloor=dialog==='engineer-note';
    let shot=readingFloor?engineerShot:frame?.shot??(mode==='title'?Station.shots.title:Station.shotAt(state.x,state.z));
    const actors=new Retro.Mesh();
    const hero=frame?.actor??(mode==='title'?null:state);
    const heroVisible=hero&&!readingFloor&&frame?.showHero!==false;
    const lighting=frame?.power??(hero?.power?1:0);
    let torch, shadow=inactive;
    let aim;
    if(hero) {
      hero.y=Station.heightAt(hero.x,hero.z);
      if(!frame&&!readingFloor) {
        shot=FollowCamera.shot(shot,camera,hero,dialog?0:Math.min(frameTime,.14),cameraFocus(shot.area),pressed('KeyC'));
        viewShot=shot;
        aim=hero.armed ? (lastShot&&state.recoil>.13 ? lastShot : pistolAim()) : null;
        heroMotion.aimPoint=aim?.point;
      }
      shot=Station.poweredShot(shot,lighting);
      if(heroVisible) torch=Hero.draw(actors,hero,frame?.pose??heroMotion,shot.outside);
      const sightRooms=shot.follow||frame?.door ? [shot.area,...Station.adjacent[shot.area]] : [shot.area];
      for (const gate of Station.doors) {
        if(!gate.rooms.some(key=>sightRooms.includes(key))) continue;
        const open=frame?.door?.gate===gate?frame.door:null;
        Station.gateModel(actors,gate,open?.opening,open?.sign);
      }
      const idle=!state.encounter?state.enemies[0]:null;
      const enemies=readingFloor?[]:frame&&!frame.door?([frame.monster??(shot.area==='pump'?idle:null)].filter(Boolean)):
        state.enemies.filter(enemy=>sightRooms.includes(Station.areaAt(enemy.x,enemy.z)));
      for(const enemy of enemies) {
        const y=Station.heightAt(enemy.x,enemy.z);
        if(enemy.dead) drawPool(actors,enemy,y);
        Crawler.draw(actors,{...enemy,y},frame ? cinematic.time : elapsed,
          frame?.monster?frame.rummage:enemy===idle&&!enemy.dead?1:0);
        shadow=[enemy.x,y,enemy.z];
      }
      if(!frame&&!readingFloor) for(const impact of impacts) drawImpact(actors,impact);
      if(shot.area==='entry'&&!state.equipment) {
        if(!frame||frame.mapVisible) Props.plan(actors,spot.plan.x,spot.plan.y,spot.plan.z);
        if(!frame||frame.pistolVisible) Props.pistol(actors,spot.pistol.x,spot.pistol.y,spot.pistol.z,1.17,Math.PI/2,magazineSize);
      }
      if(shot.area==='entry'&&!state.radio&&frame?.radioVisible!==false) {
        Props.radio(actors,spot.radio.x,spot.radio.y,spot.radio.z,-.26,-Math.PI/2);
      }
      if(frame?.pose.heldItem&&torch?.rightHand) {
        const [x,y,z]=torch.rightHand, pose=frame.pose;
        if(pose.heldItem==='plan') Props.plan(actors,x-.146,y-.005+Math.sin(pose.itemPitch)*.066,z-Math.cos(pose.itemPitch)*.066,0,pose.itemPitch);
        if(pose.heldItem==='pistol') Props.pistol(actors,x,y,z,hero.yaw,0,pose.itemPitch,magazineSize);
        if(pose.heldItem==='radio') Props.radio(actors,x,y,z,pose.itemYaw,pose.itemPitch,pose.itemRoll,pose.radioOpen,pose.batterySeated);
      }
      if(frame?.pose.holdingBatteries&&torch?.leftHand) Props.batteries(actors,...torch.leftHand);
      if(shot.area==='entry'&&!state.deskNote) {
        const {x,y,z}=spot.deskNote;
        Props.memo(actors,x,y,z);
      }
      if(shot.area==='dining'&&!state.ammoTaken) {
        const {x,y,z}=spot.ammo;
        actors.box(x,y+.045,z,.178,.095,.134,[.42,.34,.16],5,.17);
        actors.box(x,y+.094,z,.104,.013,.105,[.63,.37,.18],5,.17);
      }
      if(shot.area==='pharmacy'&&!state.medTaken) {
        const {x,y,z}=spot.med;
        actors.box(x,y+.092,z,.285,.186,.235,[.65,.63,.54],5);
        actors.box(x,y+.188,z,.042,.013,.152,[.58,.116,.085],5);
        actors.box(x,y+.189,z,.144,.012,.046,[.58,.116,.085],5);
      }
      if(shot.area==='pharmacy'&&!state.batteries&&(cinematic?.id!=='batteries'||cinematic.time<1.13)) {
        const {x,y,z}=spot.batteries;
        Props.batteries(actors,x,y,z);
      }
      if(shot.area==='basement'&&state.drained&&!state.amplifier) {
        const {x,y,z}=spot.amplifier;
        Props.amplifier(actors,x,y,z);
      }
      if(shot.area==='store'&&!state.fuse&&!state.fuseInstalled) {
        const {x,y,z}=spot.storeFuse;
        const glow=.18+.12*(Math.sin(elapsed*3.1)+1);
        actors.floor(x,1.036,z,.34+glow*.23,.23+glow*.14,[.27+glow*.24,.24+glow*.18,.12],5);
        Props.fuse(actors,x,y+.034,z,true);
      }
      if(sightRooms.includes('pump')) {
        if(!state.engineerNote) {
          const {x,y,z}=spot.engineerNote;
          Props.memo(actors,x,y,z,.29,.35);
        }
        const installed=frame?.installed??state.fuseInstalled;
        Station.pumpControls(actors,installed,frame?.lever??Number(state.power),frame?.change);
        if(lighting>.28) Station.pumpMotion(actors,elapsed);
        if(frame?.handFuse&&torch?.rightHand) Props.fuse(actors,...torch.rightHand,false,frame.handFuse==='burnt');
        if(frame?.spark) {
          const spark=[4.16,1.43,25.79];
          for(let i=0;i<11;i++) {
            const v=Math.sin(i*17.4), w=Math.cos(i*13.7), d=.09+.39*(1-frame.spark);
            actors.tube(spark,[spark[0]+v*d,spark[1]+w*d,spark[2]+d*(.23+(i%4)*.16)],
              .006,.002,[1,.68+(i%3)*.10,.33+i*.055],4,5);
          }
          shot={...shot,lamp:spark,lampColor:[2.8*frame.spark,1.45*frame.spark,.76*frame.spark]};
        }
      }
      if(sightRooms.includes('stairs')||sightRooms.includes('basement')) {
        Station.water(actors,frame?.drain??Number(state.drained));
      }
      if(!frame&&state.recoil>.257&&torch?.muzzle) {
        actors.box(...torch.muzzle,.090,.079,.13,[1,.86,.54],5,state.yaw);
        shot={...shot,lamp:torch.muzzle,lampColor:[1.97,1.27,.46]};
      }
    }
    showAim(shot,mode==='playing'&&!dialog ? aim : null);
    const audible=mode==='playing'&&!dialog&&Boolean(hero);
    const listener=audible?(frame ? {x:shot.eye[0],y:shot.eye[1],z:shot.eye[2]} : {x:hero.x,y:hero.y+1.55,z:hero.z}):null;
    const sounding=audible&&(state.encounter&&!frame?.monster)
      ? state.enemies.filter(enemy=>!enemy.dead&&Math.hypot(enemy.x-listener.x,enemy.z-listener.z)<14):[];
    const rummaging=audible&&!state.encounter&&!state.enemies[0].dead&&(shot.area==='pump'||shot.area==='b')
      ? frame?.rummage??1:0;
    const interference=audible&&!frame&&state.radio&&state.batteries?radioGain(listener):0;
    sound.spatial(listener,sounding,rummaging,interference,audible?lighting:0,
      Boolean(frame?.drain>0&&frame.drain<.999),dt);
    const player=heroVisible ? [hero.x,hero.y,hero.z] : inactive;
    const flash=heroVisible&&hero.light ? (frame?.monster ? .54 : shot.outside ? .57 : 1) : 0;
    renderer.render(shot,Station.visible(world,shot.area,Boolean(frame)||readingFloor,Boolean(shot.follow||frame?.door),lighting>.45),actors,{
      time:elapsed,player,creature:shadow,flash,beam:torch?.direction ?? [0,0,1],flashOrigin:torch?.origin ?? inactive,
      power:shot.area==='pump'?lighting:0
    });
    requestAnimationFrame(render);
  }

  try {
    renderer=new Retro.Renderer(scene);
    world=Station.build();
    checkpoint=readCheckpoint();
    syncTitleMenu();
    $('start').addEventListener('click',() => begin(false));
    $('extra').addEventListener('click',() => begin(false,true));
    $('continue').addEventListener('click',() => begin(true));
    $('controls').addEventListener('click',() => controls());
    $('costume').addEventListener('click',costumes);
    $('exit-game').addEventListener('click',exitTitle);
    for(const [i,id] of titleIds.entries()) {
      for (const event of ['pointerenter','focus']) $(id).addEventListener(event,()=>{
        if(!$(id).disabled) selectTitle(i);
      });
    }
    requestAnimationFrame(render);
  } catch (error) {
    console.error(error);
    const message=document.createElement('p');
    message.className='startup-error';
    message.textContent='Трёхмерная сцена не запустилась. Открой игру в браузере с включённым WebGL.';
    $('stage').append(message);
  }
})();
