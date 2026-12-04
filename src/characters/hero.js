'use strict';

const Hero = (() => {
  const {Mesh} = Retro;
  const fabric = 9, flesh = 10, gloss = 11;
  const color = {
    shirt:[.145,.147,.162], collar:[.104,.108,.122], pants:[.146,.151,.173], pocket:[.181,.186,.202],
    coat:[.117,.123,.143], fold:[.154,.159,.178], trim:[.191,.185,.193], lining:[.132,.112,.129],
    leather:[.133,.148,.169], sole:[.087,.092,.103], tread:[.159,.163,.173], lace:[.235,.238,.246],
    silver:[.62,.625,.633], darkMetal:[.249,.263,.284], skin:[.64,.466,.371], skinShade:[.492,.325,.275],
    skinLight:[.716,.533,.426], hair:[.121,.097,.087], lip:[.445,.267,.233],
    cap:[.282,.146,.16], check:[.413,.232,.226], darkCheck:[.198,.113,.132], capStripe:[.461,.399,.354],
    frame:[.321,.283,.232], lens:[.073,.089,.111], torch:[.169,.179,.172]
  };
  const TAU = Math.PI*2;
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

  function patch(mesh,x,y,z,width,height,base,material=fabric) {
    const bevel=Math.min(width,height)*.2;
    mesh.face([[x-width/2+bevel,y-height/2,z],[x+width/2-bevel,y-height/2,z],
      [x+width/2,y-height/2+bevel,z],[x+width/2,y+height/2-bevel,z],[x+width/2-bevel,y+height/2,z],
      [x-width/2+bevel,y+height/2,z],[x-width/2,y+height/2-bevel,z],[x-width/2,y-height/2+bevel,z]],base,material);
  }

  function makeTorso() {
    const mesh=new Mesh();
    loft(mesh,[[-.075,.174,.111,-.003],[.034,.190,.126],[.117,.164,.108,.008]],color.pants,10);
    loft(mesh,[[.048,.173,.123],[.098,.177,.121],[.207,.142,.104],[.364,.177,.125,.014],
      [.489,.216,.134,.010],[.531,.157,.109],[.573,.085,.076,.026]],color.shirt,12);
    loft(mesh,[[.535,.087,.078,.026],[.587,.082,.071,.030]],color.collar,10);
    loft(mesh,[[.035,.195,.13,-.002],[.087,.189,.126,.001]],color.sole,12);
    loft(mesh,[[.03,.206,.139],[.211,.176,.112,-.013],[.365,.197,.126,-.019],[.422,.235,.133,-.008]],
      (row,index)=>shade(color.coat,index%3===row ? 1.28 : 1),10,fabric,1.08);
    for(const side of [-1,1]) {
      const coatEdge=[[side*.207,.227,.006],[side*.206,.344,.04],[side*.227,.421,.036]];
      mesh.tube(coatEdge[0],coatEdge[1],.011,.012,color.fold,4,fabric);
      mesh.tube(coatEdge[1],coatEdge[2],.012,.014,color.trim,4,fabric);
    }
    // The front remains open down to the belt.
    for(const x of [-.126,-.087,.065,.103,.137]) {
      patch(mesh,x,.063,.133,.019,.016,color.darkMetal,gloss);
      patch(mesh,x,.063,.134,.011,.010,color.silver,gloss);
      patch(mesh,x,.063,.135,.006,.005,color.sole,fabric);
    }
    mesh.box(-.008,.065,.145,.076,.051,.021,color.darkMetal,gloss);
    mesh.box(-.008,.065,.158,.057,.032,.006,color.sole,fabric);
    mesh.box(-.01,.066,.164,.066,.007,.005,color.silver,gloss);
    return mesh;
  }

  function makeHead() {
    const mesh=new Mesh();
    loft(mesh,[[-.022,.057,.055,.020],[.064,.061,.071,.023],[.108,.073,.072,.020]],color.skinShade,10,flesh);
    loft(mesh,[[.071,.054,.062,.060],[.091,.074,.073,.049],[.117,.089,.082,.038],
      [.155,.101,.091,.024],[.196,.108,.091,.018],[.243,.104,.094,.010],[.274,.082,.084,.007],[.285,.050,.069,.009]],
      (row,index)=>row===2&&[0,1,10,11].includes(index) ? color.skinLight : row===0||row===3&&index%6===2 ? color.skinShade : color.skin,12,flesh);
    loft(mesh,[[.151,.092,.084,-.006],[.193,.109,.094,.012],[.237,.109,.096,.008],[.255,.104,.093,.003]],
      color.hair,9,fabric,1.42);
    const bridge=[0,.192,.125], tip=[0,.147,.165];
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
      mesh.tube([side*.104,.218,-.014],[side*.100,.248,-.040],.019,.025,color.hair,5,fabric);
      const lens=[[-.040,.018],[-.034,-.016],[-.016,-.029],[.014,-.030],[.036,-.010],[.041,.023],[.016,.025],[-.023,.025]];
      const lensPoint=([x,y],size,depth)=>[side*.050+x*size,.198+y*size,.135-Math.abs(side*.050+x*size)*.25+depth];
      mesh.face(lens.map(point=>lensPoint(point,1.08,0)),color.frame,gloss);
      mesh.face(lens.map(point=>lensPoint(point,.95,.003)),color.lens,gloss);
      mesh.tube([side*.087,.217,.112],[side*.116,.196,.008],.005,.004,color.frame,4,gloss);
      mesh.tube([side*.025,.200,.133],[side*.014,.205,.137],.004,.003,color.frame,4,gloss);
      mesh.face([[side*.077,.175,.113],[side*.082,.162,.105],[side*.072,.165,.111],[side*.069,.177,.116]],color.hair,flesh);
    }
    mesh.tube([-.015,.205,.139],[.015,.205,.139],.004,.004,color.frame,4,gloss);
    return mesh;
  }

  function makeCap() {
    const mesh=new Mesh();
    const sides=24;
    loft(mesh,[[.237,.111,.110,.004],[.252,.119,.117,.002],[.272,.134,.121,-.011],
      [.288,.138,.119,-.017],[.304,.136,.116,-.021],[.325,.123,.106,-.025],
      [.336,.108,.090,-.021],[.348,.073,.065,-.016],[.356,.033,.031,-.010]],
      (row,index)=>row===2 || row===5 || index%6===2 ? color.capStripe : (row+Math.floor(index/3))%2 ? color.cap : color.darkCheck,sides);
    const brim=[[-.118,.251,.061],[-.111,.234,.155],[-.072,.226,.218],[-.010,.226,.242],
      [.058,.229,.226],[.111,.237,.168],[.122,.254,.067],[.052,.255,.063],[-.062,.254,.065]];
    mesh.face(brim,color.coat,fabric);
    mesh.face(brim.map(([x,y,z])=>[x,y-.012,z]).reverse(),color.sole,fabric);
    for(let i=0;i<brim.length;i++) {
      const a=brim[i], b=brim[(i+1)%brim.length];
      mesh.face([a,b,[b[0],b[1]-.012,b[2]],[a[0],a[1]-.012,a[2]]],color.trim,fabric);
    }
    const edge=[[-.095,.24,.137],[-.056,.238,.192],[.015,.237,.207],[.073,.240,.183],[.103,.247,.131]];
    for(let i=1;i<edge.length;i++) mesh.tube(edge[i-1],edge[i],.0018,.0018,color.capStripe,3,fabric);
    mesh.box(.115,.259,.064,.032,.022,.032,color.darkMetal,gloss,.18);
    mesh.box(.127,.260,.064,.012,.014,.017,color.silver,gloss,.18);
    for(const [a,y] of [[.98,.262],[1.35,.265],[1.65,.268],[2.0,.264]]) {
      mesh.box(Math.sin(a)*.126,y,Math.cos(a)*.119-.010,.009,.009,.007,color.silver,gloss,a);
    }
    return mesh;
  }

  function makeLeg(side) {
    const thigh=new Mesh(), shin=new Mesh(), boot=new Mesh();
    loft(thigh,[[-.384,.078,.083,.005],[-.314,.103,.108],[-.228,.114,.121,.010],
      [-.113,.119,.126,.012],[.035,.113,.114,-.002]],color.pants,9);
    const pocketX=side*.094;
    thigh.box(pocketX,-.178,.052,.059,.144,.146,color.pocket,fabric,side*.13);
    thigh.box(pocketX+side*.013,-.111,.061,.063,.031,.153,color.fold,fabric,side*.13);
    thigh.box(side*.138,-.124,.069,.008,.015,.017,color.darkMetal,gloss);

    loft(shin,[[-.218,.078,.075,-.010],[-.168,.097,.091,-.003],[-.097,.099,.099],[-.019,.080,.085,.003],
      [.034,.084,.089,.003]],(row,index)=>shade(color.pants,index%3===row%3 ? 1.22 : .91),9);
    loft(shin,[[-.373,.062,.060,-.008],[-.313,.072,.077,-.004],[-.230,.081,.082,-.003],[-.185,.085,.086]],color.leather,9);
    for(const y of [-.205,-.269]) loft(shin,[[y-.010,.087,.09],[y+.009,.087,.09]],color.sole,8);
    for(const y of [-.202,-.264]) {
      shin.box(side*.047,y,.078,.038,.028,.017,color.silver,gloss);
      shin.box(side*.047,y,.088,.024,.014,.007,color.sole,fabric);
    }
    for(let i=0;i<5;i++) {
      const y=-.225-i*.025;
      shin.tube([-.026,y,.083],[.023,y-.016,.084],.004,.004,color.lace,4,fabric);
      shin.tube([.023,y,.083],[-.026,y-.016,.084],.004,.004,color.lace,4,fabric);
    }

    loft(boot,[[-.163,.086,.149,.040],[-.111,.091,.156,.041],[-.093,.082,.145,.038]],color.sole,10);
    loft(boot,[[-.107,.079,.139,.040],[-.074,.078,.140,.038],[-.043,.071,.094,.002],[.038,.059,.060,-.007]],color.leather,10);
    for(const edge of [-1,1]) {
      for(const z of [-.055,-.008,.042,.093,.139]) boot.box(edge*.073,-.153,z,.028,.021,.026,color.tread,fabric);
    }
    const welt=[[-.079,-.103,.018],[-.070,-.100,.120],[-.039,-.102,.165],[.039,-.102,.165],[.070,-.100,.120],[.079,-.103,.018]];
    for(let i=1;i<welt.length;i++) boot.tube(welt[i-1],welt[i],.003,.003,color.lace,3,fabric);
    return {thigh,shin,boot};
  }

  function makeArm(side) {
    const upper=new Mesh(), forearm=new Mesh(), hand=new Mesh();
    loft(upper,[[-.276,.053,.054],[-.200,.062,.066],[-.099,.074,.073],[-.026,.080,.076],[.037,.053,.055]],color.skin,9,flesh);
    loft(upper,[[-.298,.062,.064],[-.248,.080,.078],[-.185,.095,.092],[-.134,.085,.087],[-.091,.082,.079,-.009]],
      (row,index)=>shade(color.coat,index%3===1 ? 1.25+row*.025 : .98),9);
    loft(upper,[[-.153,.093,.097],[-.133,.088,.091]],color.trim,9);
    for(const offset of [-.052,-.023,.008,.039]) {
      const z=Math.sqrt(.095*.095-offset*offset);
      upper.box(offset,-.144,z,.013,.012,.007,color.silver,gloss);
    }
    loft(forearm,[[-.247,.044,.049],[-.203,.053,.055],[-.128,.074,.072],[-.072,.080,.078],[-.013,.071,.071],[.040,.065,.062]],
      (row,index)=>shade(color.coat,index%3===1 ? 1.30-row*.024 : .96),9);
    loft(forearm,[[-.251,.048,.052],[-.224,.051,.055]],color.fold,8);
    if(side===1) {
      loft(forearm,[[-.257,.051,.054],[-.235,.051,.054]],color.sole,8);
      forearm.box(.025,-.247,.053,.052,.055,.015,color.darkMetal,gloss,.23);
      forearm.box(.028,-.247,.063,.036,.042,.012,color.lens,gloss,.23);
    }
    loft(hand,[[-.066,.037,.020,.006],[-.042,.039,.025,.003],[-.019,.034,.027],[.010,.029,.024]],color.skin,8,flesh);
    for (const [index,length] of [.041,.052,.048,.035].entries()) {
      const x=side*(index*.017-.024), start=[x,-.060,.008];
      const knuckle=[x+side*(index-1.5)*.002,-.067-length*.56,.012];
      const tip=[knuckle[0]+side*.002,-.065-length,.023];
      hand.tube(start,knuckle,.0098,.0091,color.skinLight,5,flesh);
      hand.tube(knuckle,tip,.0087,.0069,color.skin,5,flesh);
    }
    hand.tube([-side*.027,-.021,.009],[-side*.044,-.047,.018],.014,.010,color.skin,6,flesh);
    hand.tube([-side*.044,-.047,.018],[-side*.039,-.067,.032],.010,.0075,color.skinLight,5,flesh);
    return {upper,forearm,hand};
  }

  function makeTorch() {
    const mesh=new Mesh();
    mesh.tube([0,0,-.067],[0,0,.063],.022,.025,color.torch,8,gloss);
    mesh.tube([0,0,.049],[0,0,.091],.031,.033,color.sole,8,fabric);
    mesh.tube([0,0,.090],[0,0,.096],.027,.027,color.darkMetal,8,gloss);
    return mesh;
  }

  const parts={torso:makeTorso(),head:makeHead(),cap:makeCap(),torch:makeTorch(),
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

  function drape(mesh,root,hip,pose,outside,steps) {
    const rows=[
      [hip+.154,.193,.144,-.016], [hip+.074,.216,.164,-.020], [hip-.100,.281,.189,-.036],
      [hip-.290,.322,.232,-.083], [hip-.480,.376,.266,-.128], [hip-.665,.441,.305,-.158]
    ];
    const flutter=Math.sin(pose.time*7.1)+Math.sin(pose.time*4.3)*.51;
    const panels=10, folds=[0,.012,-.006,.021,-.011,.012,-.005,.015,-.012,.009,0];
    const grid=rows.map(([y,wide,deep,back],j)=>{
      // Expand the cloth over the swept profile of both legs for each row.
      const low=(rows[j+1]?.[0]??y)-.15, high=(rows[j-1]?.[0]??y)+.15;
      let side=0, rear=0;
      for(const {start,knee,foot} of steps) {
        for(const [a,b,radius] of [[start,knee,.158],[knee,foot,.106],[foot,add(foot,[0,-.12,-.055]),.085]]) {
          const samples=[a,b];
          for(const limit of [low,high]) {
            if(limit>Math.min(a[1],b[1])&&limit<Math.max(a[1],b[1])) samples.push(between(a,b,(limit-a[1])/(b[1]-a[1])));
          }
          for(const [x,height,z] of samples) if(height>=low&&height<=high) {
            side=Math.max(side,Math.abs(x)+radius);
            rear=Math.min(rear,z-radius);
          }
        }
      }
      return Array.from({length:panels+1},(_,i)=>{
        const t=i/panels, hang=j/(rows.length-1);
        const open=.76+hang*.38, angle=open+t*(TAU-2*open);
        const swing=(pose.turn*-.075+Math.sin(pose.phase-.8)*pose.walk*.044+flutter*(outside?.014:.006))*hang**1.45;
        const trail=(pose.run*.18+pose.walk*.040)*hang**1.28;
        const hem=hang**3*(.035*Math.cos(angle)+flutter*.010+pose.run*.062);
        const ripple=folds[i]*hang;
        const lateral=Math.sin(angle), depth=Math.cos(angle);
        const collar=j===0;
        const width=collar?wide:Math.max(wide,side*1.48+Math.abs(swing)+.023);
        const clearance=collar?deep:Math.max(deep,(back-trail-rear+.043)*1.48);
        return point(root,[lateral*(width+ripple)+swing,y+hem,back-trail+depth*((depth<0?clearance:deep)+ripple)]);
      });
    });

    for(let j=1;j<grid.length;j++) {
      for(let i=0;i<panels;i++) {
        const corners=[grid[j][i],grid[j][i+1],grid[j-1][i+1],grid[j-1][i]];
        const outer=shade(color.coat,i%3===1 ? 1.34 : i%2 ? 1.09 : .87);
        mesh.face(corners,outer,fabric);
        const inside=corners.map(([x,y,z])=>[mix(x,root.origin[0],.035),y,mix(z,root.origin[2],.035)]);
        mesh.face(inside.reverse(),color.lining,fabric);
      }
      for(const [edge,near] of [[0,1],[panels,panels-1]]) {
        const start=grid[j-1][edge], end=grid[j][edge];
        const stripA=between(start,grid[j-1][near],.24), stripB=between(end,grid[j][near],.24);
        const offset=direction(root,[edge===0?.003:-.003,0,.007]);
        mesh.face([start,end,stripB,stripA].map(p=>add(p,offset)),color.trim,fabric);
        for(const t of [.22,.52,.81]) {
          const center=add(between(between(start,stripA,.46),between(end,stripB,.46),t),scale(offset,1.4));
          mesh.box(...center,.015,.010,.009,color.silver,gloss);
        }
      }
    }
    const hem=grid.at(-1);
    for(let i=1;i<hem.length;i++) mesh.tube(hem[i-1],hem[i],.004,.004,color.fold,4,fabric,false);
  }

  function legPose(hip,shift,pose) {
    return [-1,1].map((side,i)=>{
      const wave=((pose.phase/TAU+i*.5)%1+1)%1;
      const contact=mix(.63,.35,pose.run);
      const recovery=clamp((wave-contact)/(1-contact));
      const forwardRecovery=Math.pow(recovery,1+.31*pose.run);
      const travel=wave<contact?1-2*wave/contact:-Math.cos(forwardRecovery*Math.PI);
      const lift=Math.sin(recovery*Math.PI);
      const stride=mix(.247,.455,pose.run)*(1-pose.back*1.78)*(1-(pose.critical??0)*.24);
      const stepZ=pose.walk*travel*stride+pose.turn*(1-pose.walk)*side*.064*travel;
      const heelLift=Math.sin(Math.PI*Math.pow(recovery,1-.38*pose.run));
      const heel=heelLift**1.2*(pose.walk*(.081+pose.run*.355)+Math.abs(pose.turn)*(1-pose.walk)*.061);
      const stagger=(pose.stumble??0);
      const target=[side*(.114+.024*pose.run+.055*stagger),.162+heel,side*.025+stepZ-side*.16*stagger];
      const start=[side*.105+shift,hip-.027,0];
      let [knee,foot]=bend(start,target,[side*.035,0,1],.365,.374);
      if(pose.kneel>0) {
        knee=between(knee,[side*.125,.091,.24+pose.fall*.06],pose.kneel);
        foot=between(foot,[side*.14,.115,-.105+pose.fall*.04],pose.kneel);
      }
      const toe=wave<contact?pose.run*(wave/contact)**3*.37:lift*Math.cos(recovery*Math.PI)*(.25+.55*pose.run);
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
    const pipeGrip=[.29-.17*Math.sin(Math.PI*sweep),.13+.34*Math.sin(Math.PI*sweep),.21+.20*Math.sin(sweep*TAU-.95)];
    const pipeFacing=state.yaw+1.16-2.22*sweep;
    const pipeAxis=[Math.sin(pipeFacing)*.69,.64,Math.cos(pipeFacing)*.69];
    for(const [i,side] of [-1,1].entries()) {
      const aim=pose.gun;
      const reach=side===1 ? pose.reach : 0;
      const swing=-Math.sin(pose.phase)*side*pose.walk*(1-pose.back*1.75);
      const push=pose.push, stagger=pose.flinch;
      const shoulder=[side*(.200+(pose.shrug??0)*.021),.448+(pose.shrug??0)*.068,.006];
      const elbowPole=[side*.40,-.73,-.60], gripAnchor=[0,-.076,.016];
      let target=[side*(.250-reach*.086+stagger*.080),-.035+pose.run*(.229+swing*.092)+push*.400+reach*.057,
        .027+swing*(.151+pose.run*.174)+push*.335+reach*.38];
      if(side===-1&&pose.critical>0) target=between(target,[.045,.082,.177],pose.critical);
      const grip=side===1?gunGrip:add(gunGrip,[-.061,-.045,.024]);
      const combatGrip=aim>.001?point(torso,grip):side===1&&pose.pipe>.001?point(torso,pipeGrip):null;
      const sceneGrip=side===1?pose.handTarget:pose.leftHandTarget;
      const handTarget=sceneGrip??combatGrip;
      if(handTarget) {
        const delta=sub(handTarget,torso.origin);
        const contact=[dot(delta,torso.a),dot(delta,torso.b),dot(delta,torso.c)];
        let wrist=contact;
        for(let i=0;i<3;i++) {
          const [elbow,hand]=bend(shoulder,wrist,elbowPole,.263,.245);
          wrist=sub(contact,direction(limb(identity,elbow,hand),gripAnchor));
        }
        target=between(target,wrist,sceneGrip?((side===1?pose.grip:pose.leftGrip)??1):Math.max(aim,side===1?(pose.pipe??0):0));
      }
      if(side===-1&&pose.guard) target=between(target,[.012,.714,.235],pose.guard);
      const [elbow,hand]=bend(shoulder,target,elbowPole,.263,.245);
      const arm=parts.arms[i], upper=limb(torso,shoulder,elbow), lower=limb(torso,elbow,hand);
      attach(mesh,arm.upper,upper);
      attach(mesh,arm.forearm,lower);
      const palm={...lower,origin:point(torso,hand)};
      attach(mesh,arm.hand,palm);
      if(side===1) rightHand=point(palm,gripAnchor);
      else leftHand=point(palm,gripAnchor);
    }
    if(pose.gun>.21&&rightHand) {
      const handle=add(rightHand,direction(root,[0,.037,.086]));
      muzzle=Props.pistol(mesh,...handle,state.yaw+aimYaw*pose.gun,0,mix(.51,aimPitch,pose.gun)-pose.recoil*.24);
    }
    if(pose.pipe>.29&&rightHand) Props.pipe(mesh,rightHand,pipeAxis);
    const mount=point(torso,[-.112,.386,.134]);
    mesh.box(...mount,.074,.108,.040,color.trim,gloss,state.yaw);
    const tracking=pose.aimPoint&&pose.gun>.18 ? sub(pose.aimPoint,mount) : null;
    const pitch=.15+pose.inspect*.26+pose.run*.081;
    const aimedPitch=tracking ? clamp(Math.atan2(-tracking[1],Math.hypot(tracking[0],tracking[2])),-.89,.52) : pitch;
    const torch=joint({...root,origin:mount},[0,0,.048],mix(pitch,aimedPitch,pose.gun),pose.turn*.065);
    attach(mesh,parts.torch,torch);
    const lens=point(torch,[0,0,.098]);
    mesh.face(Array.from({length:8},(_,i)=>{
      const a=i*TAU/8;
      return point(torch,[Math.cos(a)*.024,Math.sin(a)*.024,.098]);
    }),state.light ? [.93,.88,.66] : color.darkMetal,state.light ? 5 : gloss);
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
    pose.phase+=(moving ? distance*TAU/(running ? 1.60 : forward<0 ? .91 : critical ? 1.04 : 1.22) : Math.abs(turn)*dt*7.2);
    if(pose.phase>TAU*1024) pose.phase-=TAU*1024;
    pose.flinch=stumble;
    return moving && Math.floor(previous/Math.PI)!==Math.floor(pose.phase/Math.PI);
  }

  function draw(mesh,state,pose,outside) {
    const first=mesh.data.length;
    const phase=pose.phase, breath=Math.sin(pose.time*2.65);
    const bob=Math.cos(phase*2+.48)*pose.walk*(.011+pose.run*.030);
    const shift=Math.sin(phase)*pose.walk*.013;
    const ease=(start,end)=>{
      const t=clamp(((pose.death??0)-start)/(end-start));
      return t*t*(3-2*t);
    };
    const kneel=ease(.10,.77), fall=ease(.83,1.58);
    if(kneel>0) pose={...pose,kneel,fall,push:.43*fall*(1-.38*fall),guard:.31*fall};
    const hip=.919-kneel*.46-fall*.24+bob+breath*.004-pose.walk*.044-pose.run*.049-pose.push*.039-pose.flinch*.045-pose.inspect*.112;
    const root=joint(identity,[state.x,state.y??0,state.z],0,state.yaw);
    const torso=joint(root,[shift,hip,0],.023+pose.run*.22-pose.back*.063+pose.push*.24-pose.flinch*.23+pose.inspect*.33+(pose.critical??0)*.26+kneel*.12+fall*1.35,
      -Math.sin(phase)*pose.walk*.092+pose.turn*.087,breath*.012+pose.flinch*.175);
    const head=joint(torso,[0,.566,.025],-.038-pose.run*.17+pose.flinch*.20+pose.inspect*.30-(pose.lookUp??0)+fall*.08,
      pose.turn*.21+Math.sin(pose.time*1.25)*.038+pose.look,-pose.flinch*.06);
    const steps=legPose(hip,shift,pose);
    drape(mesh,root,hip,pose,outside,steps);
    legs(mesh,root,steps,pose);
    attach(mesh,parts.torso,torso);
    attach(mesh,parts.head,head);
    attach(mesh,parts.cap,joint(head,[0,-.011,0]));
    const light=arms(mesh,torso,root,state,pose);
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
    return light;
  }

  return {createMotion,motion,draw,isCritical:health=>health<=32};
})();
