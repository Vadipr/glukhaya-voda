'use strict';

const Inventory = (() => {
  const {Mesh,Renderer}=Retro;
  const steel=[.38,.43,.42], painted=[.19,.28,.27], rust=[.51,.25,.16];
  const dark=[.12,.15,.15];
  const makers={
    pipe(mesh) { Props.pipe(mesh,[0,0,0],[0,0,1]); },
    pistol(mesh) { Props.pistol(mesh,0,0,0); },
    light(mesh) {
      mesh.tube([0,0,-.099],[0,0,.068],.026,.028,dark,10,11);
      for(const z of [-.088,-.050,.016]) mesh.tube([0,0,z],[0,0,z+.009],.029,.029,steel,10,11);
      mesh.tube([0,0,.059],[0,0,.112],.039,.042,painted,10,11);
      mesh.tube([0,0,.109],[0,0,.116],.036,.036,steel,10,11);
      mesh.tube([0,0,.116],[0,0,.121],.029,.029,[.70,.83,.76],10,5);
      mesh.box(0,.026,-.008,.021,.015,.035,rust,11);
    },
    radio(mesh) { Props.radio(mesh,0,0,0); },
    'radio-open'(mesh) { Props.radio(mesh,0,0,0,0,0,0,1); },
    'radio-loaded'(mesh) { Props.radio(mesh,0,0,0,0,0,0,1,true); },
    batteries(mesh) { Props.batteries(mesh,0,0,0); },
    plan(mesh) {
      Props.plan(mesh,0,.018,0);
      mesh.box(-.006,.005,.006,.374,.019,.259,[.44,.41,.30],9,.036);
    },
    ammo(mesh) { Props.ammoBox(mesh,0,-.026,0); },
    med(mesh) {
      mesh.box(0,-.007,0,.209,.113,.154,[.61,.65,.58],11);
      mesh.box(0,-.012,0,.215,.014,.160,dark,11);
      mesh.box(0,.052,0,.042,.006,.100,[.64,.18,.11],5);
      mesh.box(0,.053,0,.106,.007,.034,[.64,.18,.11],5);
      mesh.box(0,-.019,.084,.032,.029,.010,steel,11);
    },
    fuse(mesh) { Props.fuse(mesh,0,0,0); },
    note(mesh) { Props.memo(mesh,0,0,0,.193,.232); },
    'engineer-note'(mesh) { Props.memo(mesh,0,0,0,.219,.274); },
    amplifier(mesh) { Props.amplifier(mesh,0,0,0); }
  };
  const angles={pipe:[1.02,.52],pistol:[1.22,.29],light:[1.04,.36],radio:[.63,.18],plan:[-.35,1.14],
    ammo:[.62,.49],med:[.57,.78],fuse:[.62,.35],note:[.24,1.17],batteries:[.73,.65],
    'engineer-note':[.17,1.16],amplifier:[.49,.62]};
  const models=new Map();
  const create=(tag,style,text)=>{
    const node=document.createElement(tag);
    if(style) node.className=style;
    if(text) node.textContent=text;
    return node;
  };

  const noActor=[0,-10,-20];
  const sceneFrame={time:1,player:noActor,creature:noActor,beam:[0,0,1],flashOrigin:noActor,flash:0,power:0};
  const selected={gear:null,story:null};
  let tab='gear', canvas, renderer, current, yaw, pitch, drag, surface, portraitTile;

  function corrodedMetal() {
    const sheet=document.createElement('canvas');
    const width=sheet.width=560, height=sheet.height=314;
    const ink=sheet.getContext('2d'), pixels=ink.createImageData(width,height);
    const mix=(a,b,t)=>a+(b-a)*t;
    const ramp=t=>Math.max(0,Math.min(1,t));
    const hash=(x,y)=>(Math.imul(Math.imul(x+711,3266489917)^Math.imul(y+109,668265263),1597334677)>>>0)/4294967296;
    const noise=(x,y)=>{
      const a=Math.floor(x),b=Math.floor(y),p=x-a,q=y-b;
      const u=p*p*(3-2*p),v=q*q*(3-2*q);
      return mix(mix(hash(a,b),hash(a+1,b),u),mix(hash(a,b+1),hash(a+1,b+1),u),v);
    };
    const stain=(x,y,sx,sy,rx,ry)=>Math.max(0,1-Math.hypot((x-sx)/rx,(y-sy)/ry));
    const base=[24,35,32], oxide=[109,65,40], frost=[134,167,155];
    for(let y=0;y<height;y++) {
      for(let x=0;x<width;x++) {
        const u=x/width,v=y/height, grain=hash(x,y);
        const grainField=noise(x/22,y/22)*.58+noise(x/6,y/6)*.30+grain*.12;
        const rustPatches=Math.max(stain(u,v,.95,.03,.38,.38),stain(u,v,.02,.92,.35,.37),stain(u,v,.67,1,.43,.09));
        const rust=ramp((rustPatches+grainField-.58)*1.31)*.92;
        const rim=Math.min(x,width-1-x,y,height-1-y);
        const ice=ramp((.88-rim/27)*(grainField+.22)+grain*.19-.30)*.57;
        const i=(y*width+x)*4;
        for(let channel=0;channel<3;channel++) {
          pixels.data[i+channel]=mix(mix(base[channel],oxide[channel],rust),frost[channel],ice)+(grain-.5)*8;
        }
        pixels.data[i+3]=255;
      }
    }
    ink.putImageData(pixels,0,0);
    for(let i=0;i<38;i++) {
      const x=hash(i,6)*width;
      const top=i%3!==0, y=top?0:height;
      const angle=(top?Math.PI/2:-Math.PI/2)+(hash(i,7)-.5)*1.6;
      const length=3+hash(i,8)*14;
      ink.strokeStyle='rgba(158,191,178,'+(.10+hash(i,9)*.26)+')';
      ink.beginPath();
      ink.moveTo(x,y);
      ink.lineTo(x+Math.cos(angle)*length,y+Math.sin(angle)*length);
      for(const branch of [-1,1]) {
        const dx=x+Math.cos(angle)*length*.55,dy=y+Math.sin(angle)*length*.55;
        ink.moveTo(dx,dy);
        ink.lineTo(dx+Math.cos(angle+branch*.87)*length*.37,dy+Math.sin(angle+branch*.87)*length*.37);
      }
      ink.stroke();
    }
    return 'url('+sheet.toDataURL('image/png')+')';
  }

  function model(id) {
    if(models.has(id)) return models.get(id);
    const mesh=new Mesh();
    makers[id](mesh);
    const minimum=[Infinity,Infinity,Infinity], maximum=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<mesh.data.length;i+=10) {
      for(let axis=0;axis<3;axis++) {
        minimum[axis]=Math.min(minimum[axis],mesh.data[i+axis]);
        maximum[axis]=Math.max(maximum[axis],mesh.data[i+axis]);
      }
    }
    const at=minimum.map((value,i)=>(value+maximum[i])*.5);
    const distance=Math.hypot(...maximum.map((value,i)=>value-minimum[i]))*1.93;
    const corners=[minimum[0],maximum[0]].flatMap(x=>[minimum[1],maximum[1]].flatMap(y=>
      [minimum[2],maximum[2]].map(z=>[x,y,z])));
    const object={mesh,at,distance,corners};
    models.set(id,object);
    return object;
  }

  function draw(object,currentYaw,currentPitch,large=false) {
    const {mesh,at,distance,corners}=object;
    const plane=Math.cos(currentPitch);
    const camera=d=>[at[0]+Math.sin(currentYaw)*plane*d,at[1]+Math.sin(currentPitch)*d,at[2]+Math.cos(currentYaw)*plane*d];
    let eye=camera(distance);
    if(large) {
      let near=distance*.15, far=distance*1.32;
      for(let i=0;i<10;i++) {
        const mid=(near+far)/2, view={eye:camera(mid),at,fov:32};
        const fits=corners.every(point=>Retro.project(view,point,canvas.width/canvas.height)?.every(value=>value>.045&&value<.955));
        if(fits) far=mid;
        else near=mid;
      }
      eye=camera(far);
    }
    renderer.render({eye,at,fov:32,fog:[.17,.23,.235],outside:0,atmosphere:[1.17,0,0,.12],
      lamp:[-.24,.38,.26],lampColor:[.48,.63,.66],door:[.25,.04,-.15]},[mesh],empty,sceneFrame);
  }

  const empty=new Mesh();

  function rotate(dx,dy) {
    if(!current||!renderer) return;
    yaw+=dx;
    pitch=Math.max(-1.35,Math.min(1.40,pitch+dy));
    draw(current,yaw,pitch,Boolean(canvas.closest('.pickup-model')));
  }

  function previewCanvas() {
    if(canvas) return canvas;
    canvas=create('canvas','kit-model');
    canvas.width=460;
    canvas.height=272;
    canvas.tabIndex=0;
    canvas.setAttribute('aria-label','Осмотр предмета. Стрелки или перетаскивание для поворота.');
    try { renderer=new Renderer(canvas,{transparent:true}); }
    catch {
      canvas.hidden=true;
      return canvas;
    }
    canvas.addEventListener('keydown',event=>{
      const step={ArrowLeft:[-.20,0],ArrowRight:[.20,0],ArrowUp:[0,.16],ArrowDown:[0,-.16]}[event.code];
      if(!step) return;
      event.preventDefault();
      rotate(...step);
    });
    canvas.addEventListener('pointerdown',event=>{
      if(event.button!==0) return;
      drag={id:event.pointerId,x:event.clientX,y:event.clientY};
      canvas.setPointerCapture(event.pointerId);
      canvas.focus({preventScroll:true});
    });
    canvas.addEventListener('pointermove',event=>{
      if(drag?.id!==event.pointerId) return;
      rotate((event.clientX-drag.x)*.014,(event.clientY-drag.y)*.012);
      drag.x=event.clientX;
      drag.y=event.clientY;
    });
    canvas.addEventListener('lostpointercapture',()=>{ drag=null; });
    return canvas;
  }

  function thumbnail(id) {
    const object=model(id);
    if(object.thumb) return object.thumb;
    const tile=create('canvas','kit-thumbnail');
    tile.width=126;
    tile.height=74;
    tile.setAttribute('aria-hidden','true');
    if(renderer) {
      draw(object,...angles[id]);
      const ink=tile.getContext('2d');
      ink.imageSmoothingEnabled=false;
      ink.drawImage(canvas,0,0,tile.width,tile.height);
    } else tile.hidden=true;
    object.thumb=tile;
    return tile;
  }

  function portrait() {
    if(portraitTile) return portraitTile;
    previewCanvas();
    portraitTile=create('canvas','kit-portrait');
    portraitTile.width=portraitTile.height=112;
    portraitTile.setAttribute('role','img');
    portraitTile.setAttribute('aria-label','Портрет главного героя');
    if(renderer) {
      const mesh=new Mesh();
      Hero.draw(mesh,{x:0,z:0,yaw:0,light:false},Hero.createMotion(false),false);
      renderer.render({
        eye:[.39,1.66,.97],at:[0,1.63,.022],fov:29,fog:[.17,.23,.235],outside:0,
        atmosphere:[.87,0,0,.19],lamp:[-.35,1.96,.68],lampColor:[.79,.65,.49],door:[.36,1.73,.14]
      },[mesh],empty,sceneFrame);
      const ink=portraitTile.getContext('2d');
      const edge=canvas.height;
      ink.imageSmoothingEnabled=false;
      ink.drawImage(canvas,(canvas.width-edge)/2,0,edge,edge,0,0,112,112);
    } else portraitTile.hidden=true;
    return portraitTile;
  }

  function pulseTrace(block,chart,health,level) {
    const ink=chart.getContext('2d');
    const {width,height}=chart, baseline=height*.64;
    const rate=(66+(100-health)*.79)/60;
    const amplitude=level==='critical'?.79:level==='hurt'?.93:1;
    const jitter=level==='critical'?.14:level==='hurt'?.035:.009;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const peak=(p,center,spread)=>{
      const offset=(p-center)/spread;
      return Math.exp(-offset*offset);
    };
    const sweepSeconds=3.45;
    let start, previous=-Infinity, color;

    function tick(now) {
      if(!block.isConnected||block.closest('#overlay')?.hidden) return;
      requestAnimationFrame(tick);
      if(reduced&&now-previous<225) return;
      if(start===undefined) {
        start=now;
        color=getComputedStyle(block).getPropertyValue('--pulse').trim()||'#a0bb9b';
      }
      previous=now;
      ink.clearRect(0,0,width,height);
      ink.beginPath();
      const elapsed=(now-start)/1000+sweepSeconds*.83;
      const inSweep=elapsed%sweepSeconds, sweepStart=elapsed-inSweep;
      const head=inSweep/sweepSeconds*width;
      let end=baseline;
      let penDown=false;
      for(let x=0;x<=width;x++) {
        const current=x<=head;
        if(!current&&x<head+11) { penDown=false; continue; }
        const t=sweepStart+x/width*sweepSeconds-(current?0:sweepSeconds);
        const cycles=t*rate+1.13+jitter*(Math.sin(t*4.8)+.39*Math.sin(t*8.6+.7));
        const p=cycles-Math.floor(cycles);
        const variation=1+jitter*Math.sin(Math.floor(cycles)*2.12)*2;
        const pulse=peak(p,.16,.038)*.12-peak(p,.304,.018)*.16+peak(p,.344,.024)
          -peak(p,.393,.029)*.36+peak(p,.62-.06*jitter,.085)*.20;
        const motion=Math.sin(t*2.7)*jitter*13;
        const y=baseline-pulse*height*.51*amplitude*variation+motion;
        if(penDown) ink.lineTo(x,y);
        else ink.moveTo(x,y);
        penDown=true;
        if(current) end=y;
      }
      ink.lineWidth=1.65;
      ink.lineJoin='round';
      ink.lineCap='round';
      ink.strokeStyle=color;
      ink.shadowColor=color;
      ink.shadowBlur=5;
      ink.stroke();
      ink.fillStyle=color;
      ink.beginPath();
      ink.arc(head,end,1.9,0,Math.PI*2);
      ink.fill();
    }

    requestAnimationFrame(tick);
  }

  function condition(health) {
    const block=create('div','kit-condition');
    const monitor=create('div','kit-monitor'), heading=create('div','kit-monitor-label');
    const level=health>72?'stable':!Hero.isCritical(health)?'hurt':'critical';
    const value=create('strong',null,health>72?'Стабильно':!Hero.isCritical(health)?'Ранен':'Критическое');
    const chart=create('canvas','kit-pulse');
    chart.width=820;
    chart.height=130;
    chart.setAttribute('aria-hidden','true');
    block.dataset.level=level;
    heading.append(create('span','kit-label','Пульс'),value);
    monitor.append(heading,chart);
    block.append(portrait(),monitor);
    pulseTrace(block,chart,health,level);
    return block;
  }

  function mount(body,items,health) {
    surface??=corrodedMetal();
    body.parentElement.style.setProperty('--kit-surface',surface);
    const layout=create('div','kit'), slots=create('div','kit-slots');
    slots.id='kit-item-list';
    slots.setAttribute('role','tabpanel');
    const left=create('div','kit-left');
    const tabs=create('div','kit-tabs');
    tabs.setAttribute('role','tablist');
    tabs.setAttribute('aria-label','Разделы сумки');
    const options=[['gear','Снаряжение'],['story','Сюжет']];
    const tabButtons=options.map(([id,label])=>{
      const control=create('button',null,label);
      control.type='button';
      control.id='kit-tab-'+id;
      control.setAttribute('role','tab');
      control.setAttribute('aria-controls',slots.id);
      control.addEventListener('click',()=>showTab(id,false));
      control.addEventListener('keydown',event=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.code)) return;
        event.preventDefault();
        const next=event.code==='Home'?'gear':event.code==='End'?'story':id==='gear'?'story':'gear';
        showTab(next,false);
        tabButtons[options.findIndex(([key])=>key===next)].focus({preventScroll:true});
      });
      tabs.append(control);
      return control;
    });
    left.append(condition(health),tabs,slots);
    const inspector=create('section','kit-inspector'), glass=create('div','kit-glass');
    const stage=previewCanvas();
    glass.append(stage);
    if(renderer) glass.append(create('span','kit-orbit','Перетащи для поворота'));
    else glass.append(create('p','kit-preview-fallback','Осмотр модели недоступен'));
    const detail=create('div','kit-detail'), heading=create('h3'), status=create('span','kit-label kit-status');
    const description=create('p','kit-description'), command=create('button','kit-command');
    command.type='button';
    const cover=create('button','kit-command');
    cover.type='button';
    heading.id='inventory-item-title';
    inspector.setAttribute('aria-labelledby',heading.id);
    detail.append(status,heading,description,cover,command);
    inspector.append(glass,detail);
    layout.append(left,inspector);
    body.append(layout);

    let active, visible=[], buttons=[], coverOpen=false;

    function inspectRadio(open) {
      coverOpen=open;
      cover.textContent=open?'Закрыть крышку':'Снять крышку';
      cover.setAttribute('aria-pressed',String(open));
      current=model(open?(active.radioLoaded?'radio-loaded':'radio-open'):'radio');
      [yaw,pitch]=open?[Math.PI-.24,.12]:angles.radio;
      if(renderer) draw(current,yaw,pitch);
    }

    cover.addEventListener('click',()=>inspectRadio(!coverOpen));

    function select(index,focus) {
      active=visible[index];
      selected[tab]=active.id;
      for(const [i,slot] of buttons.entries()) {
        slot.setAttribute('aria-pressed',String(i===index));
        slot.tabIndex=i===index?0:-1;
      }
      status.textContent=active.status??'';
      status.hidden=!active.status;
      heading.textContent=active.name;
      description.textContent=active.description;
      command.textContent=active.label??'';
      command.hidden=!active.action;
      command.disabled=Boolean(active.disabled);
      current=model(active.id);
      [yaw,pitch]=angles[active.id];
      cover.hidden=active.id!=='radio'||!renderer;
      if(active.id==='radio') inspectRadio(false);
      else if(renderer) draw(current,yaw,pitch);
      if(focus) buttons[index].focus({preventScroll:true});
    }

    function showTab(id,focus) {
      tab=id;
      for (const [i,[key]] of options.entries()) {
        tabButtons[i].setAttribute('aria-selected',String(key===id));
        tabButtons[i].tabIndex=key===id?0:-1;
      }
      slots.setAttribute('aria-labelledby','kit-tab-'+id);
      slots.replaceChildren();
      visible=items.filter(item=>Boolean(item.story)===(id==='story'));
      inspector.hidden=!visible.length;
      if(!visible.length) {
        active=null;
        current=null;
        slots.append(create('p','kit-empty','Здесь пока пусто.'));
        return;
      }
      buttons=visible.map((item,index)=>{
        const slot=create('button','kit-slot');
        slot.type='button';
        slot.dataset.item=item.id;
        slot.append(thumbnail(item.id),create('span','kit-item-name',item.name));
        if(item.badge) slot.append(create('span','kit-item-badge',item.badge));
        slot.addEventListener('click',()=>select(index,true));
        slots.append(slot);
        return slot;
      });
      const previous=visible.findIndex(item=>item.id===selected[id]);
      select(previous>=0?previous:0,focus);
    }

    function use() { if(active&&!active.disabled) active.action?.(); }
    command.addEventListener('click',use);
    slots.addEventListener('keydown',event=>{
      if(!active) return;
      if(event.code==='Enter'&&active.action) {
        event.preventDefault();
        use();
        return;
      }
      const columns=getComputedStyle(slots).gridTemplateColumns.split(' ').length;
      const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[event.code];
      if(!delta) return;
      event.preventDefault();
      const i=visible.indexOf(active);
      select(Math.max(0,Math.min(visible.length-1,i+delta)),true);
    });

    showTab(tab,true);
  }

  function showPickup(body,id) {
    const stage=previewCanvas();
    const view=create('div','pickup-model');
    view.append(stage);
    body.append(view);
    if(renderer) {
      current=model(id);
      [yaw,pitch]=angles[id];
      draw(current,yaw,pitch,true);
    }
  }

  return {mount,showPickup};
})();
