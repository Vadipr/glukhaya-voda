'use strict';

const Cinema = (() => {
  const clamp=x=>Math.min(1,Math.max(0,x));
  const blend=(a,b,t)=>a.map((value,i)=>value+(b[i]-value)*t);
  const smooth=x=>{ const t=clamp(x); return t*t*(3-2*t); };
  const ramp=(t,a,b)=>smooth((t-a)/(b-a));
  const angle=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
  const coords=({x,y,z})=>[x,y,z];

  const scenes={
    table:{
      area:'entry',duration:8.30,
      shots:[
        {at:0,eye:[.36,1.73,15.11],target:[-1.66,1.23,17.13],edge:[.18,.03,.18],fov:48},
        {at:1.45,eye:[-.80,1.57,16.15],target:[-1.82,1.17,16.96],edge:[.09,-.07,.08],fov:46},
        {at:4.18,eye:[-.67,1.53,18.05],target:[-1.80,1.20,17.30],edge:[.07,.07,-.10],fov:44}
      ],
      lines:[[2.74,3.98,'План станции.'],[6.28,8.05,'И пистолет. Пригодится.']],
      sounds:[[2.14,'paper'],[2.26,'pick'],[5.13,'pick'],[7.12,'cloth']],
      pose(scene,t) {
        const [x,z]=blend(scene.start,[-1.54,17.04+.17*ramp(t,3.43,4.45)],ramp(t,0,1.55));
        const takingPlan=t<4.18;
        const lift=takingPlan?ramp(t,2.16,2.77):ramp(t,5.13,5.94);
        const putAway=takingPlan?ramp(t,3.19,3.87):ramp(t,6.73,7.62);
        const grip=takingPlan?ramp(t,1.40,2.14)-ramp(t,3.87,4.15):ramp(t,4.28,5.10)-ramp(t,7.62,7.98);
        const reach=coords(takingPlan?Station.spot.plan:Station.spot.pistol);
        if(takingPlan) {
          reach[0]+=.146;
          reach[2]+=.066;
        }
        return {x,z,yaw:angle(scene.yaw,-1.59,ramp(t,0,1.17)),walk:.56*(ramp(t,0,.33)-ramp(t,1.18,1.60)),
          inspect:.66*(grip-.66*lift*(1-putAway)), grip,
          handTarget:blend(blend(reach,[x-.33,1.22,z+.13],lift),[x-.04,1.00,z+.22],putAway),
          look:-.17*grip,itemPitch:takingPlan?lift*.53:.04+lift*.43,
          heldItem:t>=2.16&&t<3.86?'plan':t>=5.13&&t<7.61?'pistol':null};
      }
    },
    radio:{
      area:'entry',duration:13.05,
      shots:[
        {at:0,eye:[-.61,1.48,18.60],target:[-1.76,1.24,17.74],edge:[.13,.08,-.11],fov:43},
        {at:2.22,eye:[-.85,1.71,17.09],target:[-1.58,1.54,17.68],edge:[.06,-.02,-.12],fov:39},
        {at:6.62,eye:[-1.21,1.56,18.33],target:[-1.72,1.34,17.81],edge:[.12,.06,-.06],fov:40},
        {at:10.47,eye:[-.74,1.61,18.48],target:[-1.58,1.31,17.68],edge:[.14,.04,.18],fov:48}
      ],
      lines:[[2.42,4.17,'Прием? Меня кто-нибудь слышит?'],
        [8.14,11.67,'Если я найду батарейки, то может быть смогу с кем-то связаться...']],
      sounds:[[1.54,'pick'],[2.32,'cloth'],[7.29,'action'],[12.10,'cloth']],
      pose(scene,t) {
        const [x,z]=blend(scene.start,[-1.55,17.69],ramp(t,0,1.12));
        const mouth=[x-.228,1.56,z+.120], ear=[x-.033,1.64,z+.192], inspect=[x-.37,1.26,z+.16];
        let handTarget=blend(coords(Station.spot.radio),mouth,ramp(t,1.53,2.38));
        handTarget=blend(handTarget,ear,ramp(t,4.19,4.94));
        handTarget=blend(handTarget,inspect,ramp(t,6.17,7.13));
        handTarget=blend(handTarget,[x+.041,1.009,z+.220],ramp(t,11.28,12.13));
        return {x,z,yaw:angle(scene.yaw,-1.61,ramp(t,0,1.07)),walk:.45*(ramp(t,0,.22)-ramp(t,.83,1.14)),
          handTarget,grip:ramp(t,.83,1.51)-ramp(t,12.13,12.55),
          inspect:.54*(ramp(t,.80,1.38)-ramp(t,1.56,2.28))+.21*(ramp(t,6.33,7.12)-ramp(t,10.73,11.73)),
          look:.23*(ramp(t,4.28,5.13)-ramp(t,6.19,7.24)),lookUp:-.23*(ramp(t,6.37,7.32)-ramp(t,10.41,11.47)),
          heldItem:t>=1.54&&t<12.15?'radio':null,radioOnBelt:t>=12.15,radioOpen:ramp(t,7.14,7.52)-ramp(t,11.02,11.48),
          itemYaw:angle(1.43,-1.59,ramp(t,6.02,7.22)),itemPitch:-.11+.30*ramp(t,6.02,7.22),
          itemRoll:.26*ramp(t,4.19,4.94)-.43*ramp(t,6.17,7.13)};
      }
    },
    batteries:{
      area:'pharmacy',duration:12.60,
      shots:[
        {at:0,eye:[6.30,1.48,50.30],target:[5.43,1.19,50.00],edge:[-.18,.05,.07],fov:47},
        {at:2.22,eye:[5.82,1.67,50.64],target:[5.43,1.48,49.94],edge:[.07,.02,.08],fov:44},
        {at:8.20,eye:[6.45,1.61,50.22],target:[5.47,1.40,49.76],edge:[.10,.02,-.05],fov:48}
      ],
      sounds:[[1.13,'pick'],[2.30,'action'],[3.00,'radioTest'],[9.74,'cloth']],
      lines:[[8.80,12.39,'Ничего, только какие-то странные помехи.\nНадо спуститься в подвал за усилителем сигнала.']],
      pose(scene,t) {
        const [x,z]=blend(scene.start,[5.48,49.83],ramp(t,0,.80));
        const radio=[x+.12,1.27,z+.27], ear=[x+.195,1.62,z+.110], belt=[x+.218,.98,z+.047];
        const listener=ramp(t,2.38,2.96)-ramp(t,8.19,9.28);
        const stow=ramp(t,10.06,11.38);
        const pickup=ramp(t,.82,1.12)-ramp(t,2.32,2.64);
        const reaction=ramp(t,8.03,8.28)-ramp(t,8.89,9.19);
        const left=blend(coords(Station.spot.batteries),[radio[0]-.066,radio[1]-.045,radio[2]-.026],ramp(t,1.13,2.30));
        return {x,z,yaw:angle(scene.yaw,.04,ramp(t,0,.85)),walk:.32*(ramp(t,0,.22)-ramp(t,.57,.80)),
          handTarget:blend(blend(radio,ear,listener),belt,stow),grip:ramp(t,.45,1.01)-ramp(t,11.34,11.75),
          leftHandTarget:left,leftGrip:pickup,inspect:.59*pickup,
          look:Math.sin((t-8.03)*13)*reaction*.45,shrug:ramp(t,8.43,8.78)-ramp(t,9.06,9.53),
          heldItem:t<11.38?'radio':null,radioInHand:t<11.38,
          radioOpen:ramp(t,.32,.88)-ramp(t,2.06,2.36),holdingBatteries:t>=1.13&&t<2.30,
          batterySeated:t>=2.06,itemYaw:angle(Math.PI,.46,listener),itemPitch:-.19+listener*.25,
          itemRoll:.14+.24*listener};
      }
    },
    blood:{
      area:'b',duration:7.22,
      shots:[
        {at:0,eye:[14.95,1.90,28.76],target:[13.16,.85,30.41],edge:[-.11,-.04,.21],fov:50},
        {at:1.75,eye:[13.83,.61,31.44],target:[13.11,.055,30.43],edge:[-.10,-.04,-.14],fov:46,hideHero:true},
        {at:4.32,eye:[12.59,1.34,29.88],target:[13.53,1.25,30.44],edge:[.09,.11,.08],fov:46}
      ],
      lines:[[4.67,7.00,'Это что....кровь?...']],
      sounds:[[.69,'step'],[1.43,'step'],[2.46,'cloth']],
      pose(scene,t) {
        const approach=blend(scene.start,[13.61,30.55],ramp(t,.12,1.78));
        const [x,z]=blend(approach,[13.47,30.48],ramp(t,5.90,7.00));
        return {x,z,yaw:angle(scene.yaw,-1.70,ramp(t,.12,1.54)),walk:.46*(ramp(t,.15,.65)-ramp(t,1.34,1.79)),
          inspect:.74*(ramp(t,1.85,3.54)-ramp(t,5.57,6.87)),look:.22*ramp(t,4.40,5.79),lamp:1};
      }
    },
    encounter:{
      area:'pump',duration:8.55,
      shots:[
        {at:0,eye:[11.96,1.72,29.12],target:[11.27,.69,30.82],edge:[-.05,-.10,.26],fov:53},
        {at:1.52,eye:[11.92,.38,30.17],target:[10.78,.16,31.66],edge:[-1.83,.49,2.38],targetEdge:[-1.94,.39,2.64],fov:49},
        {at:5.24,eye:[10.52,1.02,33.02],target:[8.83,.61,34.03],edge:[-.25,.02,.17],fov:43}
      ],
      lines:[],
      sounds:[[.66,'step'],[2.20,'step'],[3.29,'step'],[6.28,'cloth']],
      pose(scene,t) {
        const point=blend(scene.start,[11.27,31.20],ramp(t,.15,2.35));
        const [x,z]=blend(point,[10.51,32.22],ramp(t,2.52,4.49));
        return {x,z,yaw:angle(scene.yaw,-.65,ramp(t,.20,3.50)),walk:.55*(ramp(t,.15,.59)-ramp(t,3.87,4.47)),
          look:.21*Math.sin(t*2.2)*(1-ramp(t,3.3,4.8)),lookUp:-.29*(1-ramp(t,4.72,5.71)),lamp:1};
      }
    },
    fuse:{
      area:'pump',duration:6.62,
      shots:[
        {at:0,eye:[5.64,1.73,26.86],target:[4.17,1.42,25.85],edge:[-.21,.01,-.14],fov:43},
        {at:1.02,eye:[3.48,1.57,26.34],target:[4.21,1.40,25.76],edge:[.09,-.03,.10],fov:40},
        {at:4.21,eye:[3.16,1.79,26.21],target:[4.26,1.55,26.05],edge:[.18,.018,.02],fov:43}
      ],
      lines:[[5.04,6.53,'Надеюсь сработает.']],
      sounds:[[1.63,'action'],[2.62,'cloth'],[3.74,'action'],[4.23,'spark']],
      pose(scene,t) {
        const [x,z]=blend(scene.start,[4.32,26.12],ramp(t,0,1.01));
        const withdraw=ramp(t,1.66,2.43)-ramp(t,3.08,3.74);
        const guard=ramp(t,4.13,4.30)-ramp(t,4.62,5.19);
        return {x,z:z+guard*.095,yaw:angle(scene.yaw,Math.PI,ramp(t,0,.90))-.18*guard,
          walk:.50*(ramp(t,0,.23)-ramp(t,.73,1.02)),handTarget:[4.16+.061*withdraw,1.43-.29*withdraw,25.76+.31*withdraw],
          grip:ramp(t,.87,1.59)-ramp(t,3.82,4.24),guard,flinch:guard*.69,inspect:.16*(1-ramp(t,4.10,4.32)),
          look:.24*ramp(t,4.63,5.47)};
      }
    },
    power:{
      area:'pump',duration:8.65,
      shots:[
        {at:0,eye:[4.70,1.56,26.16],target:[5.28,1.37,25.70],edge:[-.13,.015,.07],fov:43},
        {at:1.43,eye:[9.45,1.05,26.04],target:[5.72,1.95,27.00],edge:[-.32,.10,-.18],fov:66},
        {at:4.16,area:'stairs',eye:[-11.94,1.68,43.18],target:[-6.11,-1.27,45.21],edge:[.84,-.19,.18],fov:58}
      ],
      sounds:[[1.22,'power'],[1.68,'relay'],[4.38,'drain']],
      lines:[],
      pose(scene,t) {
        const [x,z]=blend(scene.start,[5.45,26.16],ramp(t,0,.55));
        const travel=ramp(t,.65,1.27);
        return {x,z,yaw:angle(scene.yaw,Math.PI,ramp(t,0,.55))+.30*ramp(t,1.40,2.91),
          walk:.33*(ramp(t,0,.14)-ramp(t,.37,.57)),grip:ramp(t,.24,.64)-ramp(t,1.26,1.69),
          handTarget:[5.07+.36*travel,1.15+.16*(1-Math.abs(travel-.5)*2),25.72],
          lookUp:.48*(ramp(t,1.61,2.39)-ramp(t,3.54,4.14)),look:-.48*ramp(t,2.05,3.78)};
      }
    }
  };

  function create(id,state,door=null) {
    return {id,time:0,soundIndex:0,start:[state.x,state.z],yaw:state.yaw,door,amplifier:state.amplifier};
  }

  function doorFrame(scene,state) {
    const {gate,sign,along,area}=scene.door, t=scene.time, sill=gate.y??0;
    const facing=gate.axis==='x'?sign*Math.PI/2:sign>0?0:Math.PI;
    const at=(alongOffset,acrossOffset,y)=>Station.gatePoint(gate,along+alongOffset,gate.at+acrossOffset*sign,sill+y);
    const [ex,,ez]=at(0,.63,0);
    const actorPoint=blend([scene.start[0],sill,scene.start[1]],[ex,sill,ez],ramp(t,.31,1.33));
    const offset=along>(gate.from+gate.to)/2?.53:-.53;
    const shot={...Station.shots[area],eye:at(offset,-1.31,1.53),
      at:at(0,.17,1.07),fov:57,inspection:true,lamp:at(-.23,-.52,1.23),lampColor:state.light?[.26,.24,.17]:[0,0,0]};
    const actor={...state,x:actorPoint[0],z:actorPoint[2],yaw:angle(scene.yaw,facing,ramp(t,0,.44))};
    const pose={...Hero.createMotion(state.light),time:t,phase:t*8.15,walk:.69*(ramp(t,.29,.58)-ramp(t,1.07,1.35))};
    return {shot,actor,pose,door:{gate,sign,opening:ramp(t,.14,.67)},line:'',mapVisible:true,pistolVisible:true};
  }

  function sample(scene,state) {
    if(scene.door) return doorFrame(scene,state);
    const data=scenes[scene.id], t=scene.time;
    const active=data.shots.findLast(shot=>t>=shot.at);
    const end=data.shots[data.shots.indexOf(active)+1]?.at??data.duration;
    const travel=ramp(t,active.at,end);
    const eye=blend(active.eye,active.eye.map((v,i)=>v+active.edge[i]),travel);
    const aim=active.targetEdge?active.target.map((value,i)=>value+active.targetEdge[i]*travel):active.target;
    const base=Station.shots[active.area??data.area];
    const shot={...base,eye,at:aim,fov:active.fov,atmosphere:[.68,.016,0,.47],inspection:true,
      lamp:eye,lampColor:state.light?[.38,.34,.24]:[.053,.052,.044]};
    if(scene.id==='encounter') {
      shot.lamp=[9.58,1.85,34.10];
      shot.lampColor=[.53,.61,.45];
    }
    if(scene.id==='batteries') shot.lampColor=[.71,.59,.43];
    if(scene.id==='table'||scene.id==='radio') {
      shot.lamp=[-1.22,1.87,17.13];
      shot.lampColor=[.67,.53,.42];
    }
    const {x,z,yaw,...rest}=data.pose(scene,t);
    const light=Boolean(rest.lamp??state.light);
    const actor={...state,x,z,yaw,light,y:Station.heightAt(x,z)};
    const pose={...Hero.createMotion(light),...rest,time:t,phase:t*6.9};
    const monster=scene.id==='encounter' ? {...(state.enemies?.[0]??Station.spot.first),kind:'floor',lift:0,
      yaw:Station.spot.first.yaw,headTurn:2.36*ramp(t,6.27,8.12)} : null;
    const rummage=monster&&!monster.dead ? 1-ramp(t,6.06,6.82) : 0;
    let line=data.lines.find(([a,b])=>t>=a&&t<b)?.[2]??'';
    if(line&&scene.id==='batteries'&&scene.amplifier) line='Ничего, только какие-то странные помехи.\nПопробую подключить усилитель.';
    const frame={shot,actor,pose,monster,rummage,line,
      mapVisible:scene.id!=='table'||t<2.16,pistolVisible:scene.id!=='table'||t<5.13,radioVisible:scene.id!=='radio'||t<1.54};
    if(active.hideHero) frame.showHero=false;
    if(scene.id==='fuse') {
      frame.change=t>=1.66&&t<3.74?'empty':null;
      frame.installed=t>=3.74;
      frame.handFuse=t>=1.66&&t<2.52?'burnt':t>=2.83&&t<3.74?'new':null;
      frame.spark=t>=4.22&&t<4.56?1-ramp(t,4.22,4.56):0;
    }
    if(scene.id==='power') {
      const start=1.55, flicker=t-start<.37 ? .66+.34*Math.sin((t-start)*57)**2 : 1;
      frame.power=ramp(t,start,start+.34)*flicker;
      frame.installed=true;
      frame.lever=ramp(t,.65,1.27);
      frame.drain=ramp(t,4.38,8.29);
      frame.showHero=shot.area==='pump';
    }
    return frame;
  }

  function advance(scene,dt,playSound) {
    if(scene.door) {
      if(scene.time<.19&&scene.time+dt>=.19) playSound('door');
      scene.time=Math.min(1.40,scene.time+dt);
      return scene.time>=1.40;
    }
    const data=scenes[scene.id];
    scene.time=Math.min(data.duration,scene.time+dt);
    while(scene.soundIndex<data.sounds.length&&data.sounds[scene.soundIndex][0]<=scene.time) {
      playSound(data.sounds[scene.soundIndex][1]);
      scene.soundIndex++;
    }
    return scene.time>=data.duration;
  }

  function end(scene,state) {
    scene.time=scene.door?1.40:scenes[scene.id].duration;
    return sample(scene,state).actor;
  }

  return {create,sample,advance,end};
})();
