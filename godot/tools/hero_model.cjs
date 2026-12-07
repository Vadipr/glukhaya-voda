'use strict';

// Godot character mesh source. The offline baker samples this rig for native animation frames.
const Hero = (() => {
  const {Mesh} = Retro;
  const fabric = 9, flesh = 10, gloss = 11;
  const color = {
    knit:[.475,.192,.125], hem:[.395,.146,.094], pants:[.087,.083,.086],
    leather:[.162,.155,.13], sole:[.417,.329,.205], lace:[.62,.56,.45],
    darkMetal:[.108,.109,.116], skin:[.641,.439,.321], skinShade:[.494,.321,.233],
    skinLight:[.694,.505,.379], hair:[.134,.129,.125], beard:[.096,.076,.068], lip:[.460,.286,.234],
    trim:[.205,.203,.179], frame:[.086,.072,.077]
  };
  const TAU = Math.PI*2;
  const RUN_STRIDE = 2.96; // Full left-to-left cycle, shared with the Godot movement clock.
  const mix = (a,b,t) => a+(b-a)*t;
  const clamp = (x,lo=0,hi=1) => Math.min(hi,Math.max(lo,x));
  const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const scale = (a,k) => [a[0]*k,a[1]*k,a[2]*k];
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => scale(a,1/(Math.hypot(...a)||1));
  const between = (a,b,t) => a.map((n,i)=>mix(n,b[i],t));
  const shade = (base,value) => base.map(n=>n*value);

  function loft(mesh, sections, tint, sides=10, material=fabric, opening=0) {
    const rings=sections.map(([y,w,d,z=0]) => Array.from({length:sides+Number(opening>0)},(_,i) => {
      const a=opening+i*(TAU-2*opening)/sides;
      return [Math.sin(a)*w,y,z+Math.cos(a)*d];
    }));
    for(let j=1;j<rings.length;j++) {
      const lower=rings[j-1], upper=rings[j];
      for(let i=0;i<sides;i++) {
        const next=(i+1)%lower.length;
        const paint=typeof tint==='function' ? tint(j-1,i) : tint;
        mesh.face([lower[i],lower[next],upper[next],upper[i]],paint,material);
      }
    }
    if(!opening) {
      mesh.face([...rings[0]].reverse(),typeof tint==='function' ? tint(0,0) : tint,material);
      mesh.face(rings.at(-1),typeof tint==='function' ? tint(rings.length-2,0) : tint,material);
    }
  }

  function makeTorso() {
    const mesh=new Mesh();
    loft(mesh,[[-.075,.174,.111],[.034,.190,.126],[.117,.164,.108]],color.pants,10);
    loft(mesh,[[-.059,.197,.139],[-.035,.199,.14],[.001,.205,.149],[.031,.214,.153],
      [.10,.205,.146],[.24,.202,.149],[.38,.215,.154],[.465,.224,.140],
      [.501,.203,.127],[.539,.133,.093,.01],[.552,.084,.074,.018]],
      (row,i)=>shade(row<2?color.hem:color.knit,.98+.032*Math.cos(i*.84+row*.67)+(i%2?.028:-.028)),40);
    loft(mesh,[[.539,.095,.082,.017],[.555,.086,.073,.018]],color.hem,16);
    return mesh;
  }

  function makeHead() {
    const mesh=new Mesh();
    loft(mesh,[[-.022,.057,.055,.020],[.064,.061,.071,.023],[.108,.073,.072,.020]],color.skinShade,10,flesh);
    loft(mesh,[[.067,.049,.057,.061],[.083,.062,.066,.054],[.105,.075,.075,.047],[.130,.085,.081,.033],
      [.153,.092,.087,.026],[.181,.097,.088,.021],[.205,.098,.090,.016],[.236,.091,.085,.009],
      [.253,.076,.073,.005],[.265,.042,.044,.004]],
      (row,index)=>shade(color.skin,row<2?.83+Math.cos(index*Math.PI*.125)*.09:1+Math.cos(index*Math.PI*.125)*.065+Math.sin(index*.68+row*.43)*.04),16,flesh);
    const bridge=[0,.197,.119], tip=[.003,.151,.151];
    for(const side of [-1,1]) {
      const base=[side*.020,.141,.129], cheek=[side*.038,.159,.124];
      mesh.face([bridge,cheek,base,tip],side===1 ? color.skin : color.skinLight,flesh);
      mesh.face([base,[side*.012,.141,.153],tip],color.skinShade,flesh);
      mesh.face([[side*.030,.159,.130],[side*.082,.161,.091],[side*.074,.140,.101],[side*.052,.134,.116]],
        shade(color.skin,.89),flesh);
      mesh.face([[side*.024,.107,.116],[side*.012,.097,.126],[0,.096,.129],[0,.107,.130]],shade(color.skinLight,.93),flesh);
    }
    mesh.face([[-.034,.117,.121],[-.011,.125,.129],[.003,.123,.132],[.012,.125,.129],[.036,.117,.120],
      [.014,.113,.132],[-.014,.113,.132]],color.lip,flesh);
    mesh.face([[-.030,.116,.122],[-.009,.115,.134],[.013,.115,.134],[.033,.117,.122],
      [.014,.110,.132],[-.010,.111,.132]],shade(color.skinLight,.83),flesh);

    for(const side of [-1,1]) {
      mesh.tube([side*.098,.145,.023],[side*.105,.194,.021],.019,.021,color.skin,6,flesh);
      const pt=(x,y,z)=>[side*x,y,z];
      mesh.face([pt(.017,.197,.115),pt(.035,.206,.115),pt(.067,.200,.098),pt(.072,.190,.094),pt(.042,.185,.113),pt(.020,.188,.116)],shade(color.skinShade,.88),flesh);
      mesh.face([pt(.021,.193,.118),pt(.043,.195,.115),pt(.066,.193,.101),pt(.044,.188,.115)],shade(color.skinLight,.85),flesh);
      mesh.face([pt(.038,.195,.118),pt(.048,.195,.115),pt(.047,.188,.116),pt(.039,.188,.119)],shade(color.hair,.64),flesh);
      mesh.face([pt(.016,.203,.115),pt(.033,.213,.113),pt(.062,.211,.102),pt(.076,.201,.093),pt(.057,.204,.107),pt(.032,.206,.116)],shade(color.hair,.77),flesh);
    }
    // The beard wraps around the jaw, with a lowered cheek line at the mouth.
    const rings=[0,.52,1].map(t=>Array.from({length:24},(_,i)=>{
      const a=i*TAU/24, front=Math.cos(a), chin=Math.max(front,0);
      const top=.144+.036*Math.abs(Math.sin(a))-.030*chin**5;
      const bottom=.054+.038*(1-chin);
      return [Math.sin(a)*mix(.065,.098,t),mix(bottom,top,t),mix(.046,.028,t)+front*mix(.080,.101,t)];
    }));
    for(let i=0;i<24;i++) {
      const n=(i+1)%24;
      for(let j=1;j<3;j++) mesh.face([rings[j-1][i],rings[j-1][n],rings[j][n],rings[j][i]],shade(color.beard,.88+.13*Math.cos(i*1.6+j)),fabric);
    }
    mesh.face(rings[0].slice().reverse(),color.beard,fabric);
    for(const side of [-1,1]) {
      const pt=(x,y,z)=>[x*side,y,z];
      mesh.face([pt(0,.134,.137),pt(.016,.139,.136),pt(.035,.129,.127),pt(.039,.119,.125),pt(.013,.127,.137),pt(0,.126,.137)],color.beard,fabric);
      const rim=[[.009,.202,.136],[.021,.210,.136],[.081,.208,.111],[.089,.201,.105],
        [.083,.179,.109],[.068,.173,.117],[.028,.175,.133],[.016,.181,.136]].map(v=>pt(...v));
      for(let k=0;k<rim.length;k++) mesh.tube(rim[k],rim[(k+1)%rim.length],.0028,.0028,color.frame,5,fabric);
      mesh.tube(pt(.086,.202,.108),pt(.104,.192,.013),.0035,.003,color.frame,5,fabric);
    }
    mesh.tube([-.013,.198,.136],[.013,.198,.136],.003,.003,color.frame,5,fabric);
    return mesh;
  }

  function makeHair() {
    const mesh=new Mesh(), sides=16;
    // A continuous scalloped hairline leaves the temples and ears visible.
    const profile=[[0,1],[.25,1.04],[.58,1.01],[.82,.78],[1,.21]];
    const rings=profile.map(([t,radius])=>Array.from({length:sides},(_,i)=>{
      const a=i*TAU/sides, front=Math.cos(a);
      const hem=.174+.061*front+.015*Math.sin(2*a+.55)+.010*Math.cos(5*a);
      return [Math.sin(a)*.106*radius-.014*t*t,mix(hem,.319+.006*Math.sin(a*3+.4),t),.011+front*.103*radius-.006*t];
    }));
    for(let i=0;i<sides;i++) {
      const n=(i+1)%sides;
      for(let j=1;j<rings.length;j++)
        mesh.face([rings[j-1][i],rings[j-1][n],rings[j][n],rings[j][i]],shade(color.hair,.77+.15*j/4+.14*Math.sin(i*1.9+j*.45)),fabric);
      const a=i*TAU/sides, low=rings[0][i], tip=[low[0]-.009,low[1]-.012-.012*(1-Math.cos(a)),low[2]+.004*Math.cos(a)];
      mesh.face([rings[1][i],rings[0][n],tip],shade(color.hair,.80+.12*Math.cos(i*1.3)),fabric);
    }
    mesh.face(rings.at(-1),color.hair,fabric);
    for(let i=0;i<12;i++){
      const a=i*TAU/12, start=rings[3][Math.round(i*sides/12)%sides];
      const tip=[start[0]-.022,start[1]+.010+.006*Math.sin(a),start[2]-.009];
      mesh.face([rings[2][Math.round(i*sides/12)%sides],tip,rings[3][(Math.round(i*sides/12)+2)%sides]],shade(color.hair,1.36),fabric);
    }
    return mesh;
  }

  function makeLeg(side) {
    const thigh=new Mesh(), shin=new Mesh(), boot=new Mesh();
    loft(thigh,[[-.384,.078,.083,.005],[-.314,.103,.108],[-.228,.114,.121,.010],
      [-.113,.119,.126,.012],[.035,.113,.114,-.002]],color.pants,9);
    loft(shin,[[-.323,.067,.067,-.007],[-.300,.079,.081,-.005],[-.267,.073,.068,-.011],
      [-.219,.080,.086,-.009],[-.125,.088,.090,-.010],[-.037,.075,.078],[.038,.082,.083]],
      (row,i)=>shade(color.pants,.96+.080*Math.cos(i*1.4+row)),10);
    loft(shin,[[-.377,.053,.062,-.01],[-.313,.060,.068],[-.281,.061,.069]],color.leather,9);
    loft(boot,[[-.163,.066,.132,.034],[-.145,.073,.139,.034],[-.130,.074,.138,.034]],color.sole,10);
    loft(boot,[[-.132,.073,.138,.035],[-.103,.073,.135,.036],[-.079,.069,.112,.025],[-.038,.058,.078,.002],[.038,.060,.060,-.008]],
      (row,i)=>shade(color.leather,1+.075*Math.cos(row+i)),10);
    for(const flank of [-1,1]){
      const pt=(y,z,w)=>[flank*w,y,z];
      boot.face([pt(-.126,-.074,.042),pt(-.090,-.05,.065),pt(-.105,.050,.075),pt(-.129,.11,.056)],shade(color.sole,.82),fabric);
      boot.face([pt(-.122,-.056,.059),pt(-.107,-.049,.067),pt(-.086,.055,.067),pt(-.104,.061,.077)],color.leather,fabric);
    }
    loft(shin,[[-.348,.058,.068],[-.329,.061,.069]], [.32,.111,.094],8);
    for(const z of [.046,.065,.082,.095]) {
      const y=-.043-z*.42;
      boot.tube([-.037,y,z],[.031,y-.005,z+.018],.004,.003,color.lace,4,fabric);
      boot.tube([.034,y,z],[-.031,y-.005,z+.018],.004,.003,color.lace,4,fabric);
    }
    return {thigh,shin,boot};
  }

  function makeHand(side,curl) {
    const mesh=new Mesh();
    // In a relaxed arm the narrow edge of the palm faces forward.
    loft(mesh,[[-.089,.020,.034],[-.074,.023,.042],[-.045,.025,.044,.002],
      [-.017,.023,.035],[.015,.024,.029]],color.skin,10,flesh);
    for(const [i,length] of [.066,.077,.071,.055].entries()) {
      const z=.030-i*.020, width=.0103-i*.0005;
      let base=[0,-.078+.006*Math.abs(i-1),z];
      for(const [j,portion] of [.43,.33,.24].entries()) {
        const angle=(.12+.19*j+.056*i)+curl*(.44+.72*j);
        const end=add(base,[-side*Math.sin(angle)*length*portion,-Math.cos(angle)*length*portion,(1.4-i)*.0015*(1-curl)]);
        mesh.tube(base,end,width*(1-.12*j),width*(.87-.13*j),color.skin,6,flesh);
        base=end;
      }
    }
    const root=[-side*.011,-.022,.025], knuckle=[-side*.027,-.048,.048];
    const pad=[-side*(.033+.007*curl),-.072,.053-.016*curl];
    mesh.tube(root,knuckle,.020,.015,color.skin,7,flesh);
    mesh.tube(knuckle,pad,.015,.012,color.skin,7,flesh);
    mesh.tube(pad,[-side*.038,-.086+.007*curl,.044-.022*curl],.012,.0085,color.skin,6,flesh);
    return mesh;
  }

  function makeArm(side) {
    const upper=new Mesh(), forearm=new Mesh();
    loft(upper,[[-.28,.062,.066],[-.229,.071,.073],[-.133,.076,.078],
      [-.061,.086,.085],[-.008,.092,.084],[.034,.068,.071]],color.knit,12);
    loft(forearm,[[-.251,.024,.031],[-.206,.031,.038],[-.145,.044,.050],[-.104,.051,.056],[.012,.052,.059]],color.skin,10,flesh);
    loft(forearm,[[-.126,.052,.057],[-.105,.055,.059],[-.09,.064,.068],[-.067,.061,.066],[-.039,.070,.071],[.025,.063,.065]],
      (row)=>row===0?color.hem:color.knit,12);
    loft(forearm,[[-.231,.029,.035],[-.231+(side<0?.021:.008),.030,.036]],color.frame,10);
    if(side<0) forearm.box(side*.028,-.220,.001,.012,.033,.031,color.darkMetal,gloss);
    return {upper,forearm,hand:makeHand(side,0),runningHand:makeHand(side,.55),gripHand:makeHand(side,1)};
  }

  function makeTorch() {
    const mesh=new Mesh(), green=[.18,.275,.123], dark=[.087,.151,.079], lensRim=[.39,.405,.326];
    mesh.box(0,-.013,.018,.069,.154,.034,dark,11);
    mesh.box(0,-.012,.034,.064,.148,.012,green,4);
    mesh.box(0,-.077,.019,.064,.019,.033,dark,4);
    mesh.tube([0,.058,.021],[0,.058,.051],.047,.047,green,12,4);
    mesh.tube([0,.058,.051],[0,.058,.059],.046,.043,lensRim,12,11);
    mesh.tube([0,.058,.059],[0,.058,.061],.041,.039,[.69,.67,.53],12,11);
    mesh.tube([0,.058,.061],[0,.058,.063],.014,.011,[.55,.56,.47],8,11);
    mesh.box(0,-.035,.044,.019,.045,.009,dark,11);
    mesh.box(0,-.038,.052,.016,.028,.012,[.39,.42,.34],11);
    return mesh;
  }

  const parts={torso:makeTorso(),head:makeHead(),hair:makeHair(),torch:makeTorch(),
    legs:[makeLeg(-1),makeLeg(1)],arms:[makeArm(-1),makeArm(1)]};

  function direction(frame,[x,y,z]) {
    return [frame.a[0]*x+frame.b[0]*y+frame.c[0]*z,frame.a[1]*x+frame.b[1]*y+frame.c[1]*z,frame.a[2]*x+frame.b[2]*y+frame.c[2]*z];
  }

  const point=(frame,value)=>add(frame.origin,direction(frame,value));
  const identity={origin:[0,0,0],a:[1,0,0],b:[0,1,0],c:[0,0,1]};

  function joint(parent, origin, pitch=0, yaw=0, roll=0) {
    const sp=Math.sin(pitch), cp=Math.cos(pitch), sy=Math.sin(yaw), cy=Math.cos(yaw), sr=Math.sin(roll), cr=Math.cos(roll);
    return {origin:point(parent,origin),
      a:direction(parent,[cy*cr+sy*sp*sr,cp*sr,-sy*cr+cy*sp*sr]),
      b:direction(parent,[-cy*sr+sy*sp*cr,cp*cr,sy*sr+cy*sp*cr]),
      c:direction(parent,[sy*cp,-sp,cy*cp])};
  }

  function limb(parent, start, end) {
    const b=unit(sub(start,end)), c=unit(cross([1,0,0],b)), a=cross(b,c);
    return {origin:point(parent,start),a:direction(parent,a),b:direction(parent,b),c:direction(parent,c)};
  }

  function bend(start,target,pole,upper,lower) {
    const delta=sub(target,start);
    const distance=Math.min(Math.hypot(...delta),upper+lower-.001);
    const axis=unit(delta);
    const flex=unit(sub(pole,scale(axis,dot(pole,axis))));
    const along=(upper*upper-lower*lower+distance*distance)/(2*distance);
    const knee=add(add(start,scale(axis,along)),scale(flex,Math.sqrt(Math.max(0,upper*upper-along*along))));
    return [knee,add(start,scale(axis,distance))];
  }

  function attach(target,shape,{origin,a,b,c}) {
    const source=shape.data, result=target.data;
    for(let i=0;i<source.length;i+=10) {
      const x=source[i], y=source[i+1], z=source[i+2], nx=source[i+3], ny=source[i+4], nz=source[i+5];
      result.push(origin[0]+x*a[0]+y*b[0]+z*c[0],origin[1]+x*a[1]+y*b[1]+z*c[1],origin[2]+x*a[2]+y*b[2]+z*c[2],
        nx*a[0]+ny*b[0]+nz*c[0],nx*a[1]+ny*b[1]+nz*c[1],nx*a[2]+ny*b[2]+nz*c[2],
        source[i+6],source[i+7],source[i+8],source[i+9]);
    }
  }

  function legPose(hip,shift,pose) {
    return [-1,1].map((side,i)=>{
      const wave=((pose.phase/TAU+i*.5)%1+1)%1;
      const guarded=(pose.gun>.8||pose.readyPipe) ? 1 : 0;
      const critical=pose.critical??0, injuredSide=side===1;
      const contact=mix(.64+guarded*.016,.30,pose.run)+(injuredSide?-.13:.12)*critical;
      const stance=clamp(wave/contact);
      const swing=clamp((wave-contact)/(1-contact));
      const swingEase=swing*swing*(3-2*swing);
      const direction=1-2*pose.back;
      const stride=mix(.64*mix(1.30,.92,pose.back)-guarded*.27,.30*RUN_STRIDE,pose.run)*direction*(1-critical*(injuredSide?.42:.14));
      const balance=mix(.47,.43,pose.run);
      const sweep=wave<contact ? balance-stance : balance-1+swingEase;
      // The heel folds up early after toe-off, then unfolds ahead of the knee.
      const recovery=Math.sin(Math.PI*swing)**1.35;
      const heelTuck=pose.run*recovery*(1-swing);
      const landing=-mix(.15,.23,pose.run)*direction, pushOff=mix(.28,.64,pose.run)*direction;
      const footPitch=wave<contact
        ? landing*(1-clamp(stance/.28))**2+pushOff*clamp((stance-.60)/.40)**2
        : mix(pushOff,landing,swingEase)+heelTuck*.75;
      const toe=footPitch*pose.walk;
      // Rotate the sole around the ground contact, then solve the knee from the ankle.
      const contactPoint=toe>=0 ? .164 : -.092;
      const ankleY=.164*Math.cos(toe)+contactPoint*Math.sin(toe);
      const ankleZ=contactPoint*(1-Math.cos(toe))+.164*Math.sin(toe);
      const lift=Math.sin(swing*Math.PI)**1.45*mix(.084,.268,pose.run)*pose.walk*(1-critical*(injuredSide?.64:.10));
      const stagger=(pose.stumble??0);
      const target=[side*(.116-.029*pose.run+.055*stagger),ankleY+lift+heelTuck*.085,
        side*.025+sweep*stride*pose.walk+ankleZ-.14*heelTuck-side*.16*stagger];
      const start=[side*.105+shift,hip-.027,0];
      let [knee,foot]=bend(start,target,[side*.035,0,1],.365,.374);
      if(pose.kneel>0) {
        knee=between(knee,[side*.125,.091,.24+pose.fall*.06],pose.kneel);
        foot=between(foot,[side*.14,.115,-.105+pose.fall*.04],pose.kneel);
      }
      return {start,knee,foot,toe:toe-(pose.kneel??0)*.71,side};
    });
  }

  function legs(mesh,root,steps,pose) {
    for(const [i,{start,knee,foot,toe,side}] of steps.entries()) {
      const model=parts.legs[i];
      attach(mesh,model.thigh,limb(root,start,knee));
      attach(mesh,model.shin,limb(root,knee,foot));
      attach(mesh,model.boot,joint(root,foot,toe,side*.085+pose.turn*.12));
    }
  }

  const pipeReady={grip:[.15,.22,.19],axis:[-.28,.48,.82]};

  function arms(mesh,torso,root,state,pose) {
    let muzzle, rightHand, leftHand;
    const gunGrip=[.058,.355,.409-pose.recoil*.065];
    const delta=pose.aimPoint&&sub(pose.aimPoint,point(torso,gunGrip));
    const offsetYaw=delta?Math.atan2(delta[0],delta[2])-state.yaw:0;
    const aimYaw=Math.atan2(Math.sin(offsetYaw),Math.cos(offsetYaw));
    const aimPitch=delta?clamp(Math.atan2(-delta[1],Math.hypot(delta[0],delta[2])),-.9,.65):.08;
    gunGrip[0]+=Math.sin(aimYaw)*.16;
    gunGrip[1]-=Math.sin(aimPitch)*.225;
    const sweep=pose.swing??0;
    let pipeGrip=[.29-.17*Math.sin(Math.PI*sweep),.13+.34*Math.sin(Math.PI*sweep),.21+.20*Math.sin(sweep*TAU-.95)];
    const pipeFacing=state.yaw+1.16-2.22*sweep;
    let pipeAxis=[Math.sin(pipeFacing)*.69,.64,Math.cos(pipeFacing)*.69];
    const brace=pose.pipeStrike??(pose.readyPipe?pipeReady:null);
    if(brace){
      // Two-hand grip, measured from the trailing hand toward the pipe tip.
      pipeGrip=brace.grip;
      pipeAxis=unit(brace.axis);
    }
    for(const [i,side] of [-1,1].entries()) {
      const aim=pose.gun;
      const reach=side===1 ? pose.reach : 0;
      const swing=-Math.sin(pose.phase+.24*pose.run)*side*pose.walk*(1-pose.back*1.75);
      const push=pose.push, stagger=pose.flinch;
      const shoulder=[side*(.200+(pose.shrug??0)*.021),.448+(pose.shrug??0)*.068,.006];
      const wipe=side===1 ? (pose.sick?.toMouth??pose.cough?.cover??0) : 0;
      const elbowPole=[side*(.40+.25*wipe),-.73,-.60+.26*wipe], gripAnchor=[-side*.024,-.081,.008];
      // Roll the back of the hand toward the lip. Use the same wrist frame
      // when solving the contact point and when drawing the fingers.
      const wristFrame=(forearm)=>joint(forearm,[0,0,0],.10*wipe,-.85*wipe,.18*wipe);
      let target=[side*(.250-reach*.086+stagger*.080),-.035+pose.run*(.257+swing*.103)+push*.400+reach*.057,
        .027+pose.run*.049+swing*(.151+pose.run*.151)+push*.335+reach*.38];
      if(side===-1&&pose.critical>0) target=between(target,[.045,.082,.177],pose.critical);
      const grip=side===1?gunGrip:add(gunGrip,[-.061,-.045,.024]);
      const pipeHand=side===1?pipeGrip:add(pipeGrip,scale(pipeAxis,.145));
      const combatGrip=brace?point(torso,pipeHand):aim>.001?point(torso,grip):side===1&&pose.pipe>.001?point(torso,pipeGrip):null;
      const sceneGrip=side===1?pose.handTarget:pose.leftHandTarget;
      const handTarget=sceneGrip??combatGrip;
      if(handTarget) {
        const delta=sub(handTarget,torso.origin);
        const contact=[dot(delta,torso.a),dot(delta,torso.b),dot(delta,torso.c)];
        let wrist=contact;
        for(let i=0;i<3;i++) {
          const [elbow,hand]=bend(shoulder,wrist,elbowPole,.263,.245);
          wrist=sub(contact,direction(wristFrame(limb(identity,elbow,hand)),gripAnchor));
        }
        target=between(target,wrist,sceneGrip?((side===1?pose.grip:pose.leftGrip)??1):Math.max(aim,side===1||brace?(pose.pipe??0):0));
      }
      if(side===-1&&pose.guard) target=between(target,[.012,.714,.235],pose.guard);
      let [elbow,hand]=bend(shoulder,target,elbowPole,.263,.245);
      if(pose.run>0&&!sceneGrip) {
        // At heel strike the opposite arm is forward. Swing at the shoulder and
        // carry the forearm with the elbow bent, keeping both wrists off the chest.
        const beat=side*Math.cos(pose.phase+.19);
        const upperPitch=-.16+.56*beat;
        const forearmPitch=upperPitch+1.35+.12*side*Math.cos(pose.phase-.24);
        const runningElbow=add(shoulder,[side*(.047-.014*beat),-.263*Math.cos(upperPitch),.263*Math.sin(upperPitch)]);
        const runningWrist=add(runningElbow,[-side*(.030+.019*beat),-.245*Math.cos(forearmPitch),.245*Math.sin(forearmPitch)]);
        elbow=between(elbow,runningElbow,pose.run);
        hand=between(hand,runningWrist,pose.run);
      }
      const arm=parts.arms[i], upper=limb(torso,shoulder,elbow), lower=limb(torso,elbow,hand);
      attach(mesh,arm.upper,upper);
      attach(mesh,arm.forearm,lower);
      const palm={...wristFrame(lower),origin:point(torso,hand)};
      const holding=!pose.sick && !pose.cough && handTarget && (sceneGrip || aim>.20 || pose.pipe>.29);
      attach(mesh,holding ? arm.gripHand : pose.run>0 ? arm.runningHand : arm.hand,palm);
      if(side===1) rightHand=point(palm,gripAnchor);
      else leftHand=point(palm,gripAnchor);
    }
    if(pose.gun>.21&&rightHand) {
      const handle=add(rightHand,direction(root,[0,.037,.086]));
      muzzle=Props.pistol(mesh,...handle,state.yaw+aimYaw*pose.gun,0,mix(.51,aimPitch,pose.gun)-pose.recoil*.24);
    }
    if(pose.pipe>.29&&rightHand) Props.pipe(mesh,rightHand,brace?unit(sub(leftHand,rightHand)):pipeAxis);
    const mount=point(torso,[-.102,.386,.100]);
    mesh.box(...mount,.062,.105,.039,color.trim,gloss,state.yaw);
    const tracking=pose.aimPoint&&pose.gun>.18 ? sub(pose.aimPoint,mount) : null;
    const pitch=.12+pose.inspect*.24+pose.run*.034;
    const aimedPitch=tracking ? clamp(Math.atan2(-tracking[1],Math.hypot(tracking[0],tracking[2])),-.89,.52) : pitch;
    const torch=joint({...torso,origin:mount},[0,-.038,.010],mix(pitch,aimedPitch,pose.gun*.35)*.24,pose.turn*.065);
    attach(mesh,parts.torch,torch);
    const lens=point(torch,[0,.058,.064]);
    mesh.face(Array.from({length:8},(_,i)=>{
      const a=i*TAU/8;
      return point(torch,[Math.cos(a)*.014,.058+Math.sin(a)*.014,.064]);
    }),state.light ? [.74,.72,.56] : color.darkMetal,state.light ? 27 : gloss);
    const belt=point(torso,[.218,.059,.034]);
    if((state.radio&&!pose.radioInHand)||pose.radioOnBelt) Props.radio(mesh,...belt,state.yaw+Math.PI/2,.095,-.17);
    return {origin:lens,direction:torch.c,muzzle,rightHand,leftHand};
  }

  function createMotion(light) {
    return {time:0,phase:0,walk:0,run:0,back:0,turn:0,lamp:Number(light),push:0,flinch:0,gun:0,pipe:0,swing:0,critical:0,stumble:0,recoil:0,inspect:0,look:0,reach:0};
  }

  function motion(pose,dt,{distance,running,forward,turn,light,stumble=0,armed=false,pipe=false,swing=0,recoil=0,critical=false}) {
    const moving=distance>.0003, blend=1-Math.exp(-dt*12);
    pose.time+=dt;
    pose.walk=mix(pose.walk,Number(moving),blend);
    pose.run=mix(pose.run,Number(moving&&running),blend);
    pose.back=mix(pose.back,Number(moving&&forward<0),blend);
    pose.turn=mix(pose.turn,turn,blend);
    pose.lamp=mix(pose.lamp,Number(light),1-Math.exp(-dt*10));
    pose.gun=mix(pose.gun,Number(armed),1-Math.exp(-dt*12));
    pose.recoil=recoil;
    pose.pipe=mix(pose.pipe,Number(pipe),blend);
    pose.critical=mix(pose.critical,Number(critical),blend);
    pose.stumble=stumble;
    pose.swing=swing;
    const previous=pose.phase;
    pose.phase+=(moving ? distance*TAU/(running ? RUN_STRIDE : forward<0 ? .91 : critical ? 1.04 : 1.22) : Math.abs(turn)*dt*7.2);
    if(pose.phase>TAU*1024) pose.phase-=TAU*1024;
    pose.flinch=stumble;
    return moving && Math.floor(previous/Math.PI)!==Math.floor(pose.phase/Math.PI);
  }

  function draw(mesh,state,pose,outside) {
    const first=mesh.data.length;
    const phase=pose.phase, breath=Math.sin(pose.time*2.65)*(1-pose.run);
    const bob=mix(Math.cos(phase*2+.48)*.011,-Math.cos(phase*2-1.30)*.031,pose.run)*pose.walk-Math.max(0,Math.sin(phase))*(pose.critical??0)*pose.walk*.038;
    const shift=Math.sin(phase)*pose.walk*(.013+(pose.critical??0)*.031);
    const ease=(start,end)=>{
      const t=clamp(((pose.death??0)-start)/(end-start));
      return t*t*(3-2*t);
    };
    const sick=pose.sick;
    const cough=pose.cough;
    const kneel=sick?.kneel??ease(.12,1.28), fall=ease(2.86,4.12);
    const rock=Math.sin(((pose.death??0)-1.28)*5.1)*.15*ease(1.0,1.50)*(1-ease(2.75,3.35));
    if(kneel>0) pose={...pose,kneel,fall,push:.43*fall*(1-.38*fall),guard:.31*fall};
    const hip=.919-kneel*.46-fall*.24+bob+breath*.004-pose.walk*.070-pose.run*.010-pose.push*.039-pose.flinch*.045-pose.inspect*.112;
    const root=joint(identity,[state.x,state.y??0,state.z],0,state.yaw);
    const torso=joint(root,[shift,hip,0],.023+pose.run*.12-pose.back*.063+pose.push*.24-pose.flinch*.23+pose.inspect*.33+(pose.critical??0)*.26+kneel*.12+fall*1.43+rock+(sick?.lean??0)+(cough?.lean??0),
      -mix(Math.sin(phase)*(pose.gun>.8 ? .019 : .092),Math.cos(phase+.13)*.123,pose.run)*pose.walk+pose.turn*.087,breath*.012+pose.flinch*.175+.035*Math.sin(phase+.32)*pose.run);
    const head=joint(torso,[0,.566,.025],-.038-pose.run*.09+pose.flinch*.20+pose.inspect*.30-(pose.lookUp??0)+fall*.08-(sick?.lean??0)*.13,
      pose.turn*.21+.082*Math.cos(phase+.13)*pose.run+Math.sin(pose.time*1.25)*.038*(1-pose.run)+pose.look,-pose.flinch*.06);
    const mouth=point(head,[0,.123,.137]);
    if(sick) {
      const atLip=point(head,[-.033+.132*sick.wipe,.118,.165]);
      pose.handTarget=between(point(torso,[.175,.11,.176]),atLip,sick.toMouth);
      pose.leftHandTarget=point(torso,[-.127,.106,.161]);
      pose.grip=sick.active;
      pose.leftGrip=sick.active;
    }
    if(pose.reload) {
      pose.handTarget=point(torso,[.118,.261,.312]);
      pose.leftHandTarget=point(torso,pose.reload.left);
      pose.grip = .76+.24*pose.reload.work;
      pose.leftGrip = .72+.28*pose.reload.work;
    }
    if(cough) {
      pose.handTarget=between(point(torso,[.236,.05,.083]),point(head,[-.021,.123,.155]),cough.cover);
      pose.grip=cough.cover;
    }
    const steps=legPose(hip,shift,pose);
    legs(mesh,root,steps,pose);
    attach(mesh,parts.torso,torso);
    if(!pose.headless) {
      attach(mesh,parts.head,head);
      attach(mesh,parts.hair,head);
    }
    const light=arms(mesh,torso,root,state,pose);
    if(pose.reload&&light.leftHand) {
      const thickness=pose.reload.clip ? 1 : .0001;
      mesh.box(...light.leftHand,.045*thickness,.112*thickness,.040*thickness,color.darkMetal,11,state.yaw+.20);
    }
    if(state.costume==='field') {
      for(let i=first;i<mesh.data.length;i+=10) {
        const height=mesh.data[i+1]-(state.y??0);
        if(mesh.data[i+9]!==fabric||height<.28||height>1.47) continue;
        const value=(mesh.data[i+6]+mesh.data[i+7]+mesh.data[i+8])/3;
        mesh.data[i+6]=value*1.12+.043;
        mesh.data[i+7]=value*1.26+.066;
        mesh.data[i+8]=value*.77+.015;
      }
    }
    return {...light,mouth};
  }

  return {createMotion,motion,draw,pipeReady,drawHead(mesh){attach(mesh,parts.head,identity);attach(mesh,parts.hair,identity);},flashlight:makeTorch,isCritical:health=>health<=32};
})();
