'use strict';

const StationMap = (() => {
  const scale=7.24;
  const px=x=>354-x*scale, py=z=>433-z*scale;
  const ink='#514b40', pencil='#8c322a';
  const rooms=[
    ['Вход',-1.6,15.2], ['Машинный зал',7.0,28.1],
    ['Столовая',8.25,36.9], ['Аптека',8.35,54.32],
    ['Склад',20.85,37.15], ['Лестница',-9.2,47.5],
    ['Подвал',-.95,46.15], ['Подъезд',0,4.7]
  ];

  function draw(canvas,state) {
    const ctx=canvas.getContext('2d'), {width,height}=canvas;
    const {spot}=Station;
    ctx.fillStyle='#ded0ae';
    ctx.fillRect(0,0,width,height);
    // The grain is seeded so annotations stay in place when the plan reopens.
    let seed=3819;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<9600;i++) {
      ctx.fillStyle=i%3?'#3f362115':'#fff6dd35';
      ctx.fillRect(random()*width,random()*height,1+random()*3,1+random()*2);
    }
    const edge=ctx.createRadialGradient(width*.48,height*.47,110,width*.48,height*.47,width*.57);
    edge.addColorStop(0,'#5b402000');
    edge.addColorStop(1,'#56361e55');
    ctx.fillStyle=edge;
    ctx.fillRect(0,0,width,height);
    ctx.strokeStyle='#75644d';
    ctx.strokeRect(16.5,13.5,width-33,height-27);

    const line=(ax,ay,bx,by)=>{
      ctx.beginPath();
      ctx.moveTo(ax,ay);
      ctx.lineTo(bx,by);
      ctx.stroke();
    };
    ctx.strokeStyle='#725b3920';
    for(const x of [180,480]) line(x,17,x,height-17);
    for(const y of [125,339]) line(18,y,width-18,y);
    ctx.lineWidth=1.5;
    for(const [key,{bounds:[a,b,c,d]}] of Object.entries(Station.rooms)) {
      ctx.fillStyle=key==='yard'?'#adb092':key==='basement'&&!state.drained?'#98aca5':'#bcb095';
      ctx.strokeStyle=ink;
      ctx.fillRect(px(b),py(d),(b-a)*scale,(d-c)*scale);
      ctx.strokeRect(px(b),py(d),(b-a)*scale,(d-c)*scale);
    }

    for(const gate of Station.doors) {
      const along=(gate.from+gate.to)/2;
      const [x,,z]=Station.gatePoint(gate,along,gate.at,0);
      const vertical=gate.axis==='x', half=(gate.to-gate.from)*scale/2;
      const u=px(x),v=py(z);
      ctx.strokeStyle=gate.open?'#bcb095':'#f0dfb8';
      ctx.lineWidth=gate.open?3:4;
      line(u-(vertical?0:half),v-(vertical?half:0),u+(vertical?0:half),v+(vertical?half:0));
      if(gate.key&&!state.keys?.includes(gate.key)) lock(ctx,u,v);
    }

    ctx.strokeStyle='#726751';
    ctx.lineWidth=1;
    for(let i=0;i<Station.steps.count;i++) {
      const x=px(Station.steps.start+i*Station.steps.run);
      line(x,py(42.15),x,py(46.4));
    }
    ctx.fillStyle=ink;
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.font='bold 14px Georgia, serif';
    for(const [label,x,z] of rooms) ctx.fillText(label,px(x),py(z));
    ctx.textAlign='left';
    ctx.font='bold 15px Georgia, serif';
    ctx.fillText('СТАНЦИЯ 07',34,35);
    ctx.font='11px Georgia, serif';
    ctx.fillText('ПЛАН ЗДАНИЯ',34,54);
    ctx.textAlign='center';
    ctx.fillText('С',626,36);
    ctx.fillStyle=ink;
    ctx.beginPath();
    ctx.moveTo(626,47);
    ctx.lineTo(620,69);
    ctx.lineTo(626,65);
    ctx.lineTo(632,69);
    ctx.fill();

    function circle(x,z,done) {
      ctx.beginPath();
      ctx.ellipse(px(x),py(z),9,7.5,-.35,0,Math.PI*2);
      ctx.stroke();
      if(done) {
        line(px(x)-6,py(z)-6,px(x)+6,py(z)+6);
        line(px(x)+6,py(z)-6,px(x)-6,py(z)+6);
      }
    }

    function blocked(x,z,vertical=false) {
      ctx.save();
      ctx.translate(px(x),py(z));
      if(vertical) ctx.rotate(Math.PI/2);
      ctx.beginPath();
      ctx.moveTo(-10,1);
      for(let i=0;i<5;i++) ctx.quadraticCurveTo(-8+i*4,i%2?7:-7,-6+i*4,-1);
      ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle=pencil;
    ctx.lineWidth=2;
    ctx.lineCap='round';
    circle(spot.desk.x,spot.desk.z,state.equipment&&state.deskNote&&state.radio);
    circle(spot.storeFuse.x,spot.storeFuse.z,state.fuse||state.fuseInstalled);
    circle(spot.batteries.x,spot.batteries.z,state.batteriesTaken);
    circle((spot.panel.x+spot.lever.x)/2,spot.panel.z+.64,state.power);
    circle(spot.amplifier.x,spot.amplifier.z,state.amplifier);
    if(!state.drained) blocked(-11.1,Station.steps.z,true);
    blocked(0,1.3);

    ctx.save();
    ctx.translate(px(state.x),py(state.z));
    ctx.rotate(-state.yaw);
    ctx.fillStyle='#2f554a';
    ctx.strokeStyle='#f0e2bf';
    ctx.lineWidth=1;
    ctx.beginPath();
    ctx.moveTo(0,-9);
    ctx.lineTo(6,7);
    ctx.lineTo(0,4);
    ctx.lineTo(-6,7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function lock(ctx,x,y) {
    ctx.save();
    ctx.strokeStyle=pencil;
    ctx.lineWidth=1.7;
    ctx.beginPath();
    ctx.arc(x,y-3,3.3,Math.PI,0);
    ctx.stroke();
    ctx.strokeRect(x-5,y-3,10,7);
    ctx.restore();
  }

  return {draw};
})();
