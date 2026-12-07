'use strict';

const Station = (() => {
  const {Mesh} = Retro;
  const paint = {
    earth:[.24,.25,.19], asphalt:[.28,.29,.26], curb:[.36,.36,.30], wall:[.39,.40,.34], plaster:[.47,.45,.37],
    black:[.063,.075,.066], metal:[.28,.30,.27], rust:[.31,.203,.133], iron:[.20,.22,.21], ochre:[.46,.38,.22],
    teal:[.24,.32,.28], tiles:[.31,.31,.26], wood:[.35,.28,.20], white:[.61,.58,.46], red:[.59,.23,.15],
    amber:[.96,.52,.24], green:[.48,.76,.53], paper:[.72,.66,.50], pine:[.17,.23,.185], lake:[.19,.25,.25]
  };
  const glyphs = {
    '0':['111','101','101','101','111'], '1':['010','110','010','010','111'], '2':['111','001','111','100','111'],
    '3':['111','001','111','001','111'], '4':['101','101','111','001','001'], '5':['111','100','111','001','111'],
    '6':['111','100','111','101','111'], '7':['111','001','010','010','010'], '8':['111','101','111','101','111'],
    '9':['111','101','111','001','111'], 'С':['111','100','100','100','111'], 'Т':['111','010','010','010','010'],
    'А':['010','101','111','101','101'], 'Н':['101','101','111','101','101'], 'Ц':['101','101','101','111','001'],
    'И':['101','101','111','101','101'], 'Я':['111','101','111','011','101'], 'В':['110','101','110','101','110'],
    'Ы':['10101','10101','11101','10101','11101'], 'Х':['101','101','010','101','101'], 'О':['111','101','101','101','111'],
    'Д':['0110','0101','0101','1111','1001'], ' ':['00','00','00','00','00'],
    'Е':['111','100','110','100','111'],'Р':['110','101','110','100','100'],'К':['101','110','100','110','101'],
    'Л':['011','101','101','101','101'],'Ш':['10101','10101','10101','10101','11111'],'М':['101','111','111','101','101'],
    'З':['110','001','011','001','110'],'П':['111','101','101','101','101'],'Б':['111','100','110','101','110'],
    'У':['101','101','111','001','111'],'Г':['111','100','100','100','100'],'Й':['010','101','111','101','101']
  };

  function sign(mesh, text, x, y, z, size, color, side=1, yaw=0, material=5) {
    const word = [...text].map(letter => glyphs[letter]);
    const width = word.reduce((sum,letter) => sum + letter[0].length + 1,-1);
    let start = -.5*width;
    for (const letter of word) {
      for (let row = 0; row < letter.length; row++) {
        for (let column = 0; column < letter[row].length; column++) {
          if (letter[row][column] === '1') {
            const offset=side*(start+column+.5)*size;
            mesh.box(x-offset*Math.cos(yaw),y+(2-row)*size,z+offset*Math.sin(yaw),size*.92,size*.92,.012,color,material,yaw);
          }
        }
      }
      start += letter[0].length+1;
    }
  }

  let seed = 724391;
  function random() {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function cable(mesh, start, end, sag, radius = .012) {
    let previous = start;
    for (let i = 1; i <= 14; i++) {
      const t = i/14;
      const point = start.map((value,j) => value+(end[j]-value)*t);
      point[1] -= Math.sin(t*Math.PI)*sag;
      mesh.tube(previous,point,radius,radius,paint.black,4,0,false);
      previous = point;
    }
  }

  function pine(mesh, x, z, height) {
    const middle = [x + (random()-.5)*.8, height, z + (random()-.5)*.5];
    mesh.tube([x,-.18,z],middle,height*.026,height*.009,paint.wood,5,4);
    for (let level = 0; level < 6; level++) {
      const y = height*(.24 + level*.113);
      const width = (.24-level*.025)*height*(.84+random()*.23);
      const cx = x + (middle[0]-x)*y/height, cz = z + (random()-.5)*width*.42;
      const tint = paint.pine.map(value => value*(.73 + random()*.44));
      const tip = [cx + (random()-.5)*height*.09, y+height*.24,cz];
      const rim = Array.from({length:7},(_,i) => {
        const angle = i*Math.PI*2/7 + level*.33;
        const radius = width*(.74 + random()*.32);
        return [cx+Math.cos(angle)*radius,y+(random()-.5)*width*.48,cz+Math.sin(angle)*radius];
      });
      for (let i = 0; i < rim.length; i++) mesh.face([rim[(i+1)%rim.length],rim[i],tip],tint,0);
    }
  }

  function fence(mesh,x1,z1,x2,z2) {
    const span = Math.hypot(x2-x1,z2-z1);
    const segments = Math.ceil(span/2.6);
    for (let i = 0; i <= segments; i++) {
      const t = i/segments, x = x1+(x2-x1)*t, z = z1+(z2-z1)*t;
      mesh.box(x,1.04,z,.085,2.18,.085,paint.metal,4);
      mesh.box(x,2.13,z,.127,.055,.127,paint.rust,4);
    }
    mesh.face([[x1,.18,z1],[x2,.18,z2],[x2,2.00,z2],[x1,2.00,z1]],paint.metal,6);
    for (const y of [.22,2.0]) mesh.tube([x1,y,z1],[x2,y,z2],.026,.026,paint.rust,5,4);
  }

  function fixture(mesh,x,y,z,width = .52, lit = false) {
    mesh.box(x,y+.05,z,width+.13,.12,.23,paint.black);
    mesh.box(x,y-.025,z,width,.045,.125,lit ? paint.amber : paint.ochre,lit ? 5 : 4);
  }

  function door(mesh,x,z,width,shut) {
    const height = 2.26;
    for (const side of [-1,1]) mesh.box(x+side*width/2,height/2,z,.135,height,.28,paint.rust,4);
    mesh.box(x,height,z,width+.14,.12,.32,paint.rust,4);
    if (shut) {
      mesh.box(x,height/2,z,width-.12,height-.12,.16,paint.teal,4);
      mesh.box(x,height/2,z-.09,width*.72,height*.84,.025,paint.iron,4);
      mesh.box(x+width*.29,.97,z-.13,.15,.058,.084,paint.ochre,4);
    }
  }

  function exterior() {
    const m = new Mesh();
    m.floor(0,-.18,7,90,90,paint.earth,1);
    m.floor(0,-.015,2.8,8.2,37,paint.asphalt,1);
    m.floor(0,-.005,9.3,13.6,7.8,paint.asphalt,1);
    m.floor(26,-.16,12,34,73,paint.lake,7);
    m.floor(21,-.055,7,25,2.45,paint.wood,8);
    for (const side of [-1,1]) {
      m.box(side*4.18,-.045,1.8,.20,.16,22.0,paint.curb,3);
      m.box(side*6.86,-.04,9.2,.19,.16,7.5,paint.curb,3);
      fence(m,side*7.0,.62,side*7.0,13.0);
      fence(m,side*7.0,.62,side*4.25,.62);
    }
    for (let i = 0; i < 145; i++) {
      const x = (random()-.5)*74, z = -10+random()*77;
      if (Math.abs(x) < 8 && z < 40 || (x > 12 && z < 28)) continue;
      pine(m,x,z,2.8+random()*6.9);
    }
    for (const [x,z,height] of [[-8.5,4.5,8.2],[-9.6,12.8,8.3],[-13.3,11,7.1],[9.3,20,7.8],[5.3,35,8.1],[-13.5,1.2,5.5]]) pine(m,x,z,height);

    for (let i=0;i<70;i++) {
      const x = (random()-.5)*13.2, z = random()*23-8;
      if (Math.abs(x) < 1.3 && z > 9.5) continue;
      const size = .08 + random()*.47;
      m.floor(x,.008,z,size*(1+random()*3),size,[.235,.259,.25],7);
    }
    for (let i=0;i<95;i++) {
      const x = (random()-.5)*19, z = -8+random()*25;
      if (Math.abs(x) < 4.25 || (Math.abs(x) < 7 && z > 5.3)) continue;
      const y = .06+random()*.31;
      m.face([[x,-.02,z],[x+.11,-.02,z+.08],[x+.04,y,z+.04]],paint.ochre);
      m.face([[x+.08,-.02,z],[x+.17,-.02,z-.10],[x+.19,y*.8,z-.08]],paint.earth);
    }
    for (const side of [-1,1]) {
      m.box(side*3.55,2.28,13.1,5.26,4.56,.39,paint.plaster,3);
      m.box(side*5.58,2.28,17.4,.33,4.56,8.62,paint.wall,3);
      m.box(side*3.58,1.03,12.885,5.13,.53,.06,paint.teal,3);
      for (const offset of [-.7,.67]) {
        const x = side*3.6+offset;
        m.box(x,2.36,12.858,1.24,1.18,.085,paint.metal,4);
        m.box(x,2.36,12.802,1.10,1.02,.04,[.11,.145,.131],4);
        m.box(x,2.36,12.765,.045,1.03,.024,paint.rust,4);
        m.box(x,2.38,12.765,1.11,.048,.024,paint.rust,4);
        m.box(x-.28,2.19,12.741,.15,.32,.009,[.16,.19,.15],4,.012);
      }
    }
    m.box(0,3.4,13.1,2.02,2.32,.39,paint.plaster,3);
    m.box(0,4.54,17.18,12.66,.25,8.98,paint.iron,4);
    m.box(0,4.68,12.78,12.64,.18,.18,paint.rust,4);
    m.box(-2.2,3.66,12.81,5.94,.76,.12,paint.iron,4);
    sign(m,'СТАНЦИЯ 07',-2.2,3.66,12.734,.105,[.57,.54,.42]);
    door(m,0,13.12,1.94,false);
    m.box(.91,1.11,12.45,.12,2.22,1.22,paint.teal,4);
    m.box(0,2.84,12.08,2.85,.13,1.8,paint.rust,4);
    fixture(m,0,2.72,12.3,.40);
    m.box(0,.032,12.2,2.55,.064,1.40,paint.curb,2);

    m.box(-7.65,2.96,23.3,2.35,5.92,12.4,paint.wall,3);
    m.box(-7.65,5.91,23.3,2.55,.19,12.6,paint.iron,4);
    m.tube([-6.1,5.9,21.2],[-6.1,9.6,21.2],.29,.21,paint.rust,10,4);
    m.tube([-6.1,9.59,21.2],[-6.1,9.84,21.2],.31,.25,paint.iron,10,4);
    m.tube([-5.3,5.9,22.1],[-5.3,8.25,22.1],.17,.14,paint.rust,8,4);
    for (const [x,z] of [[10.9,-1.7],[-7.63,10.8],[-11.9,22.6]]) {
      m.tube([x,-.08,z],[x+.08,6.8,z],.15,.085,paint.wood,7,4);
      m.box(x,6.35,z,1.68,.112,.13,paint.iron,4);
      for (const a of [-.65,.65]) m.box(x+a,6.48,z,.12,.19,.11,paint.teal,4);
    }
    for (const i of [-.65,.65]) {
      cable(m,[10.9+i,6.55,-1.7],[-7.63+i,6.55,10.8],1.22);
      cable(m,[-7.63+i,6.55,10.8],[-11.9+i,6.55,22.6],.77);
    }
    m.tube([-4.9,0,8.4],[-4.9,4.42,8.4],.073,.04,paint.iron,6,4);
    m.tube([-4.9,4.42,8.4],[-4.27,4.42,8.4],.042,.035,paint.rust,6,4);
    fixture(m,-4.25,4.32,8.4,.30,true);
    for (const [from,to] of [[-6.78,-2.36],[-2.36,-.035],[.035,2.36],[2.36,6.78]]) {
      fence(m,from,.63,to,.63);
    }
    for (const s of [-1,1]) {
      m.box(s*2.35,1.08,.65,.14,2.19,.15,paint.rust,4);
      m.box(s*.065,1.07,.67,.092,2.10,.10,paint.rust,4);
      m.tube([s*2.29,.31,.681],[s*.08,1.91,.681],.031,.031,paint.rust,6,4);
    }
    m.box(0,1.06,.734,.31,.105,.076,paint.ochre,4);
    m.box(.035,.975,.774,.102,.107,.041,paint.metal,4);
    m.box(.67,.58,-1.17,4.34,.72,1.72,[.27,.33,.31],4);
    m.box(.50,1.13,-1.17,2.36,.41,1.57,paint.teal,4);
    m.box(.53,1.16,-.366,2.10,.28,.036,[.106,.151,.148],4);
    m.box(.55,1.29,-1.17,2.41,.133,1.65,paint.metal,4);
    for(const x of [-.88,2.05]) {
      for(const z of [-1.90,-.43]) {
        m.tube([x,.36,z-.10],[x,.36,z+.10],.37,.37,paint.black,12,4);
        m.tube([x,.36,z+.105],[x,.36,z+.116],.18,.18,paint.metal,10,4);
      }
      m.box(x,.63,-.289,.37,.11,.053,x<0?paint.red:paint.white,4);
    }

    m.box(5.15,.53,9.35,1.7,1.06,1.1,paint.teal,4);
    m.box(5.15,1.07,9.35,1.81,.12,1.16,paint.iron,4);
    for (let i=0;i<8;i++) m.box(4.46+i*.19,.43,8.781,.10,.03,.021,paint.black);
    m.box(-3.12,.06,-2.4,.12,.1,3.8,paint.white);
    for (const [x,z] of [[-5.8,11],[4.4,11.6],[5.5,8.75]]) {
      m.tube([x,0,z],[x,.83,z],.31,.31,paint.rust,10,4);
      for (const y of [.15,.67,.82]) m.tube([x,y,z],[x,y+.05,z],.334,.334,paint.iron,10,4);
    }
    return m;
  }

  const shopX=x=>15.85+(x-15.85)*1.24;
  const shopZ=z=>39.30+(z-39.30)*1.43;
  const shopBounds=([x0,x1,z0,z1])=>[shopX(x0),shopX(x1),shopZ(z0),shopZ(z1)];
  const shopPoint=([x,y,z])=>[shopX(x),y,shopZ(z)];

  const rooms = {
    yard:{name:'Подъездная дорога',bounds:[-6.83,6.83,.75,12.76]},
    entry:{name:'Главный вход',bounds:[-4.45,4.45,13.43,21.5]},
    a:{name:'Коридор А',bounds:[-15.85,15.85,21.5,25.25]},
    b:{name:'Коридор Б',bounds:[12.30,15.85,25.25,52.4]},
    c:{name:'Коридор С',bounds:[-15.85,-12.30,25.25,52.4]},
    pump:{name:'Машинный зал',bounds:[.15,12.30,25.25,35.65]},
    dining:{name:'Столовая',bounds:[3.55,12.30,35.65,44.60]},
    store:{name:'Склад',bounds:shopBounds([15.85,21.98,37.10,41.93])},
    pharmacy:{name:'Аптека',bounds:[3.55,12.30,44.60,56.20]},
    stairs:{name:'Лестница в подвал',bounds:[-12.30,-5.58,42.06,46.47]},
    basement:{name:'Подвал',bounds:[-5.58,3.55,41.25,47.26]}
  };
  const steps={start:-11.62,run:.725,rise:.195,count:8,z:44.25};
  const bed=-steps.count*steps.rise;
  const doors = [
    {rooms:['yard','entry'],axis:'z',at:13.43,from:-.96,to:.96},
    {rooms:['entry','a'],axis:'z',at:21.5,from:-1.30,to:1.30},
    {rooms:['a','b'],axis:'z',at:25.25,from:12.30,to:15.85,open:true},
    {rooms:['a','c'],axis:'z',at:25.25,from:-15.85,to:-12.30,open:true},
    {rooms:['b','pump'],axis:'x',at:12.30,from:29.50,to:31.40,marked:true},
    {rooms:['b','dining'],axis:'x',at:12.30,from:38.40,to:40.20,marked:true},
    {rooms:['b','store'],axis:'x',at:15.85,from:38.40,to:40.20,marked:true},
    {rooms:['b','pharmacy'],axis:'x',at:12.30,from:47.27,to:49.07,marked:true},
    {rooms:['c','stairs'],axis:'x',at:-12.30,from:43.02,to:45.50},
    {rooms:['stairs','basement'],axis:'x',at:-5.58,from:42.54,to:45.97,y:bed}
  ];
  const adjacent=Object.fromEntries(Object.keys(rooms).map(key=>[key,
    doors.filter(gate=>gate.rooms.includes(key)).flatMap(gate=>gate.rooms.filter(room=>room!==key))
  ]));
  const spot = {
    desk:{x:-3.12,z:17.16,y:.856}, deskNote:{x:-3.35,z:17.93,y:.862}, journal:{x:-3.73,z:19.79},
    plan:{x:-2.67,y:.865,z:16.87}, pistol:{x:-2.66,y:.901,z:17.32}, radio:{x:-2.65,y:.896,z:17.82},
    batteries:{x:5.52,y:.834,z:54.10},
    amplifier:{x:1.04,y:bed+1.38,z:42.05},
    bloodOutside:{x:13.12,y:.027,z:30.46},
    panel:{x:4.16,z:26.02}, lever:{x:5.30,z:26.05}, engineerNote:{x:5.41,z:34.22,y:.026},
    pumps:[{x:7.49,y:.88,z:30.55},{x:2.05,y:.88,z:29.24}],
    drain:{x:-6.057,y:bed,z:45.35},
    carcass:{x:7.42,z:34.95}, pipe:{x:6.25,y:.049,z:34.56},
    storeFuse:{x:shopX(21.08),z:shopZ(39.75),y:1.08}, storeFuseReach:{x:shopX(20.48),z:shopZ(39.75),y:1.08},
    water:{x:-11.79,z:steps.z}, exit:{x:2.91,z:44.81},
    first:{x:7.64,z:34.21,yaw:-.29,patrol:[[7.64,34.21],[9.65,34.12],[10.23,32.20],[10.23,29.4],[9.91,33.48]]},
    second:{x:-14.30,z:37.42,yaw:3.05,patrol:[[-14.30,37.42],[-14.19,32.35],[-13.55,27.75],[-13.46,39.43],[-14.30,46.94]]},
    ceiling:[
      {x:14.42,z:44.95,yaw:Math.PI,patrol:[[14.42,44.95],[13.88,46.84]]},
      {x:.21,z:44.16,yaw:-Math.PI/2,patrol:[[.21,44.16],[-2.25,44.33]]}
    ]
  };
  const workshop={
    bench:[20.80,21.91,37.61,41.27], locker:[16.28,17.90,37.18,38.00],
    crate:[18.64,19.36,37.20,37.79], desk:[16.60,20.15,41.02,41.90],
    chair:[18.27,19.02,40.31,41.02],
    strip:[21.42,2.38,39.44], deskLight:[17.19,1.43,41.27]
  };
  const medicalBoxes=[
    {id:'pharmacy',area:'pharmacy',x:11.0,y:1.37,z:55.97,reachZ:55.37},
    {id:'hall',area:'c',x:-14.28,y:1.36,z:52.17,reachZ:51.57}
  ];
  const ammoCaches=[
    {id:'entry',area:'entry',group:0,x:3.40,y:1.04,z:19.2,reach:[2.85,19.2]},
    {id:'dining',area:'dining',group:0,x:5.25,y:.82,z:42.35,reach:[6.14,42.35]},
    {id:'pump',area:'pump',group:1,x:1.0,y:.43,z:33.92,reach:[1.71,33.92]},
    {id:'store',area:'store',group:1,x:shopX(20.97),y:.288,z:shopZ(38.95),reach:[shopX(20.44),shopZ(38.95)]},
    {id:'pharmacy',area:'pharmacy',group:2,x:8.61,y:1.112,z:55.53,reach:[8.61,55.10]},
    {id:'hall',area:'c',group:2,x:-15.25,y:.42,z:39.63,reach:[-14.56,39.63]},
    {id:'basement',area:'basement',group:2,x:2.25,y:bed+.40,z:46.58,reach:[2.25,45.92]}
  ];
  const obstacles = [
    [4.23,6.04,8.74,9.96],[-5.08,-4.71,8.22,8.58],[-6.19,-5.43,10.63,11.39],
    [-3.99,-2.45,16.08,18.26],[3.60,4.15,18.16,20.56],
    [6.43,8.56,28.92,32.19],[1.04,3.06,28.0,30.50],[6.83,8.16,34.66,35.38],
    [6.71,6.98,32.13,33.18],
    [3.56,4.23,39.16,40.90],[4.62,5.88,41.76,43.02],[4.33,6.03,36.95,38.05],
    [4.50,5.83,53.79,54.32],[6.9,10.65,55.42,56.15],[3.57,4.08,46.20,48.65],
    [-15.85,-15.10,34.1,35.17],
    ...[workshop.bench,workshop.locker,workshop.crate,workshop.desk,workshop.chair].map(shopBounds),
    [-3.02,-.58,46.16,47.25],[.38,1.56,41.25,42.49]
  ];
  const bounds = Object.values(rooms).map(room=>room.bounds);
  const walking = [[-.93,.93,12.65,13.59],...bounds];

  function edges(key) {
    const [left,right,near,far]=rooms[key].bounds;
    return [
      {axis:'x',at:left,from:near,to:far},{axis:'x',at:right,from:near,to:far},
      {axis:'z',at:near,from:left,to:right},{axis:'z',at:far,from:left,to:right}
    ];
  }

  function parts(key,edge) {
    const openings=doors.filter(d=>d.rooms.includes(key)&&d.axis===edge.axis&&d.at===edge.at).sort((a,b)=>a.from-b.from);
    const segments=[];
    let start=edge.from;
    for(const door of openings) {
      segments.push([start,door.from]);
      start=door.to;
    }
    segments.push([start,edge.to]);
    return {openings,segments:segments.filter(([a,b])=>b-a>.03)};
  }

  const wallCollisions = Object.keys(rooms).filter(key=>key!=='yard').flatMap(key=>edges(key).flatMap(edge=>
    parts(key,edge).segments.map(([a,b])=>edge.axis==='x' ? [edge.at-.095,edge.at+.095,a,b] : [a,b,edge.at-.095,edge.at+.095])));
  const highFixtures = [[3.58,4.19,18.16,20.56],[3.56,4.03,46.24,48.69],
    shopBounds(workshop.locker)];
  const cameraObstacles=[
    [-4.99,-4.81,8.31,8.49,0,4.43], [6.71,6.98,32.13,33.18,0,2.13],
    [4.23,6.04,8.74,9.96,0,1.15], [.82,.99,11.84,13.07,0,2.24],
    [...shopBounds([21.64,21.96,37.55,41.39]),1.05,2.51],[...shopBounds([21.03,21.96,37.48,41.43]),2.46,3.14]
  ];

  function isClear(x,z,radius) {
    for(const [dx,dz] of [[-radius,0],[radius,0],[0,-radius],[0,radius]]) {
      if(!walking.some(([a,b,c,d])=>x+dx>=a && x+dx<=b && z+dz>=c && z+dz<=d)) return false;
    }
    const blocked=([a,b,c,d])=>x>a-radius&&x<b+radius&&z>c-radius&&z<d+radius;
    return !obstacles.some(blocked)&&!wallCollisions.some(blocked);
  }

  function cameraClear(x,y,z,movingGate=null) {
    if(!walking.some(([a,b,c,d])=>x>=a&&x<=b&&z>=c&&z<=d)) return false;
    const radius=.105;
    const inside=([a,b,c,d])=>x>a-radius&&x<b+radius&&z>c-radius&&z<d+radius;
    if(wallCollisions.some(inside)||highFixtures.some(inside)) return false;
    if(cameraObstacles.some(box=>y>box[4]-.11&&y<box[5]+.11&&inside(box))) return false;
    // At shoulder height a door lintel remains a solid part of the shell.
    return !doors.some(gate=>{
      if(gate===movingGate) return false;
      const along=gate.axis==='x'?z:x, across=gate.axis==='x'?x:z;
      const localY=y-(gate.y??0), buffer=localY>=2.12?.16:.085;
      return Math.abs(across-gate.at)<buffer && along>gate.from-.12 && along<gate.to+.12 &&
        (!gate.open||localY>2.08);
    });
  }

  const cinemaSolids=[
    [-3.99,-2.45,16.08,18.26,0,.92],
    [6.43,8.56,28.92,32.19,0,1.66],[1.04,3.06,28,30.50,0,1.66],
    [6.83,8.2,34.60,35.38,0,.39],[3.36,5.51,25.25,25.78,.76,2.09],
    [4.33,6.03,36.95,38.05,0,.96],[4.62,5.88,41.76,43.02,0,.96],
    [4.50,5.83,53.79,54.32,0,.95],[6.91,10.64,55.42,56.15,0,2.47],
    ...[workshop.bench,workshop.desk,workshop.chair].map((bounds,i)=>[...shopBounds(bounds),0,[1.34,1.67,1.17][i]])
  ];

  function cinemaClear(point,door) {
    const [x,y,z]=point;
    const radius=.14;
    if(!cameraClear(x,y,z,door?.gate)||y<heightAt(x,z)+radius||
      (areaAt(x,z)!=='yard'&&y>ceilingAt(x,z)-radius)) return false;
    if(cinemaSolids.some(([a,b,c,d,low,high])=>
      x>a-radius&&x<b+radius&&z>c-radius&&z<d+radius&&y>low-radius&&y<high+radius)) return false;
    if(!door) return true;
    const {gate,opening,sign}=door, localY=y-(gate.y??0);
    const across=gate.axis==='x'?x:z, along=gate.axis==='x'?z:x;
    if(localY>=2.07&&Math.abs(across-gate.at)<.27) return false;
    if(localY<-.14||localY>2.31) return true;
    const turn=opening*sign*1.38;
    const length=gate.to-gate.from;
    const u=(along-gate.from)*Math.cos(turn)+(across-gate.at)*Math.sin(turn);
    const v=(across-gate.at)*Math.cos(turn)-(along-gate.from)*Math.sin(turn);
    return u<-.15||u>length+.15||Math.abs(v)>.22;
  }

  function areaAt(x,z) {
    if(z<13.36) return 'yard';
    if(z<21.5) return 'entry';
    if(z<25.25) return 'a';
    if(x>=12.30) return x>15.85?'store':'b';
    if(x<=-12.30) return 'c';
    if(x< -5.58) return 'stairs';
    if(x<3.55&&z>=41.25&&z<=47.26) return 'basement';
    if(z<35.65) return 'pump';
    return z<44.60?'dining':'pharmacy';
  }

  function heightAt(x,z) {
    const area=areaAt(x,z);
    if(area==='basement') return bed;
    if(area!=='stairs') return 0;
    const level=Math.floor((x-steps.start)/steps.run)+1;
    return -Math.max(0,Math.min(steps.count,level))*steps.rise;
  }

  function flooded(x,z) {
    const area=areaAt(x,z);
    return area==='basement'||area==='stairs'&&x>=steps.start+.06;
  }

  const darkFog=[.114,.132,.122];
  const interiorAtmosphere=[.69,.019,0,.40];
  const makeShot=(area,eye,at,fov,lamp,lampColor,doorLight,atmosphere=interiorAtmosphere,fog=darkFog,outside=0)=>({
    area,name:rooms[area]?.name??'',eye,at,fov,lamp,lampColor,door:doorLight,atmosphere,fog,outside
  });
  const shots={
    title:makeShot('yard',[9.7,2.52,-6.8],[4.6,2.9,12.5],52,[0,2.68,12.24],[.95,.49,.22],[0,1.1,13.23],[.91,.039,0,.87],[.51,.52,.471],1),
    yard:makeShot('yard',[6.9,6.6,-2.5],[-.18,.7,6.2],61,[-4.2,4.30,8.4],[.81,.53,.28],[0,1.2,13],[.90,.050,0,.79],[.47,.49,.441],1),
    entry:makeShot('entry',[4.48,4.90,12.68],[0,.53,17.35],58,[.65,3.10,17.1],[.85,.58,.33],[0,1.3,13.37],[.65,.023,0,.50],[.152,.174,.144]),
    a:makeShot('a',[0,15.45,17.15],[0,.0,23.38],62,[.3,2.42,23.45],[.84,.56,.27],[.0,1.10,21.63]),
    b:makeShot('b',[18.5,13.50,38.95],[13.93,.0,38.9],64,[14.1,2.46,39.1],[.70,.57,.34],[14.5,1.1,25.6]),
    c:makeShot('c',[-18.7,13.55,38.9],[-13.94,.0,38.9],64,[-14,2.5,43.7],[.49,.62,.48],[-14.3,1.1,25.6]),
    pump:makeShot('pump',[14.75,6.40,29.52],[7.20,.37,30.48],60,[8.78,3.22,32.5],[.76,.49,.27],[11.74,1.0,30.44],[.65,.031,0,.47]),
    dining:makeShot('dining',[13.33,5.82,34.80],[8.22,.38,39.65],60,[8.7,3.08,40.6],[.81,.55,.30],[12.15,1.0,39.25]),
    store:makeShot('store',[15.12,4.98,36.94],[19.95,1.27,39.40],60,shopPoint(workshop.strip),[.54,.60,.49],[16.27,1.0,39.23],[.76,.020,0,.50]),
    pharmacy:makeShot('pharmacy',[13.46,5.78,42.54],[8.34,.40,47.88],60,[8.21,3.08,48.3],[.62,.76,.62],[12.17,1.0,48.18]),
    stairs:makeShot('stairs',[-12.17,2.04,43.48],[-8.75,-.53,44.38],59,[-9.34,2.41,44.26],[.61,.62,.44],[-12.17,1.0,44.25]),
    basement:makeShot('basement',[-5.35,.93,43.54],[-.83,-.80,44.32],62,[-2.25,.84,44.82],[.52,.62,.52],[-5.51,-.40,44.31])
  };
  const shotAt=(x,z)=>shots[areaAt(x,z)];

  const plaque={entry:'ВХОД',pump:'МАШИННЫЙ ЗАЛ',
    dining:'СТОЛОВАЯ',store:'СКЛАД',pharmacy:'АПТЕКА',stairs:'ЛЕСТНИЦА',basement:'ПОДВАЛ',yard:'ВЫХОД'};

  function gatePoint(gate,along,across,y) {
    return gate.axis==='x'?[across,y,along]:[along,y,across];
  }

  function gateHit(x,z,nx,nz,reach=0) {
    for(const gate of doors) {
      if(gate.open) continue;
      const axis=gate.axis==='x', a=axis?x:z, b=axis?nx:nz, delta=b-a;
      if(Math.abs(delta)<.00001) continue;
      const sign=Math.sign(delta);
      const distance=(gate.at-a)*sign;
      if(distance<0||distance>Math.abs(delta)+reach) continue;
      const u=Math.min(1,distance/Math.abs(delta));
      const along=(axis?z:x)+u*((axis?nz:nx)-(axis?z:x));
      if(along<gate.from+.24||along>gate.to-.24) continue;
      return {gate,sign,along};
    }
    return null;
  }

  function gateModel(mesh,gate,opening=0,sign=1) {
    if(gate.open) return;
    const across=gate.at, sill=gate.y??0, width=gate.to-gate.from, yaw=gate.axis==='x'?Math.PI/2:0;
    const angle=opening*sign*1.38;
    const acrossPush=Math.sin(angle)*width*.5;
    const along=gate.from+Math.cos(angle)*width*.5;
    const center=gatePoint(gate,along,across+acrossPush,sill+1.10);
    mesh.box(...center,width-.115,2.17,.109,[.247,.199,.158],4,yaw+(gate.axis==='x'?angle:-angle));
    for(const y of [.22,1.12,1.98]) {
      const point=gatePoint(gate,along,across+acrossPush,sill+y);
      mesh.box(...point,width-.20,.093,.122,paint.rust,4,yaw+(gate.axis==='x'?angle:-angle));
    }
    const grip=gate.from+Math.cos(angle)*(width-.26);
    const depth=across+Math.sin(angle)*(width-.26);
    mesh.box(...gatePoint(gate,grip,depth,sill+1.02),.137,.083,.176,paint.ochre,4,yaw);
  }

  function gateSign(mesh,gate,key) {
    const other=gate.rooms.find(room=>room!==key);
    if(!plaque[other]) return;
    const bounds=rooms[key].bounds;
    const towards=gate.axis==='x'?(gate.at===bounds[0]?1:-1):(gate.at===bounds[2]?1:-1);
    const sill=gate.y??0, middle=(gate.from+gate.to)/2;
    const yaw=gate.axis==='x'?Math.PI/2:0;
    const [x,y,z]=gatePoint(gate,middle,gate.at+towards*.156,sill+2.52);
    const text=plaque[other], size=Math.min(.062,1.86/(text.length*3.92));
    mesh.box(x,y,z,Math.max(1.02,text.length*size*4+.19),.38,.074,paint.iron,4,yaw);
    const [tx,ty,tz]=gatePoint(gate,middle,gate.at+towards*.205,sill+2.52);
    sign(mesh,text,tx,ty,tz,size,[.69,.66,.48],-towards,yaw,16);
    if(other==='pharmacy') {
      const [rx,ry,rz]=gatePoint(gate,middle+.75,gate.at+towards*.215,sill+2.52);
      mesh.box(rx,ry,rz,.27,.25,.041,paint.white,4,yaw);
      const [px,py,pz]=gatePoint(gate,middle+.75,gate.at+towards*.244,sill+2.52);
      mesh.box(px,py,pz,.176,.052,.022,paint.red,5,yaw);
      mesh.box(px,py,pz,.054,.184,.023,paint.red,5,yaw);
    } else if(other==='store') {
      for(const d of [-.10,.10]) {
        const [cx,cy,cz]=gatePoint(gate,middle+.65+d,gate.at+towards*.235,sill+2.51);
        mesh.box(cx,cy,cz,.161,.136,.045,paint.ochre,4,yaw);
        mesh.box(cx,cy,cz,.040,.151,.051,paint.iron,4,yaw);
      }
    } else if(other==='pump'||other==='dining'||other==='stairs'||other==='basement') {
      const center=middle+(other==='pump'?.99:.83);
      const icon=(u,v,w,h,tint)=>mesh.box(...gatePoint(gate,center+u,gate.at+towards*.245,sill+2.52+v),w,h,.019,tint,5,yaw);
      mesh.box(...gatePoint(gate,center,gate.at+towards*.214,sill+2.52),.28,.27,.046,paint.black,4,yaw);
      if(other==='pump') {
        const [cx,cy,cz]=gatePoint(gate,center,gate.at+towards*.239,sill+2.52);
        const front=gatePoint(gate,center,gate.at+towards*.259,sill+2.52);
        mesh.tube([cx,cy,cz],front,.086,.086,paint.ochre,8,5);
        for(const [u,v] of [[-.092,0],[.092,0],[0,-.093],[0,.093]]) icon(u,v,.039,.037,paint.ochre);
        icon(0,0,.053,.054,paint.black);
      } else if(other==='dining') {
        for (const u of [-.088,-.057,-.027]) icon(u,.042,.012,.101,paint.white);
        icon(-.057,-.016,.072,.020,paint.white);
        icon(-.057,-.066,.022,.087,paint.white);
        icon(.049,-.047,.022,.121,paint.white);
        icon(.049,.057,.051,.068,paint.white);
      } else {
        for(const [u,v] of [[-.063,.058],[0,.015],[.063,-.028]]) {
          icon(u,v,.073,.018,paint.white);
          icon(u+.029,v-.022,.016,.051,paint.white);
        }
      }
    }
  }

  function roofLevel(key) {
    if(key==='stairs') return bed+4.96;
    if(key==='basement') return bed+3.10;
    return key==='pump'?4.12:3.42;
  }

  function ceilingAt(x,z) {
    return roofLevel(areaAt(x,z))-.02;
  }

  function shell(key,full) {
    const m=new Mesh(), room=rooms[key], [left,right,near,far]=room.bounds;
    const bottom=key==='stairs'||key==='basement' ? bed:0;
    const h=roofLevel(key)-bottom;
    const [ex,,ez]=shots[key].eye;
    for(const edge of edges(key)) {
      const along=edge.axis==='x', eye=along ? ex : ez, start=along?left:near, end=along?right:far;
      const isNear=edge.at===start ? eye<start : eye>end;
      const height=full||!isNear ? h : .31;
      const {openings,segments}=parts(key,edge);
      const put=(u,y,v,w,hh,d,color,material=13)=>m.box(along?v:u,y,along?u:v,along?d:w,hh,along?w:d,color,material);
      for(const [a,b] of segments) {
        put((a+b)/2,bottom+height/2,edge.at,b-a,height,.19,paint.wall);
        if(key==='store'&&height>1) {
          put((a+b)/2,bottom+.62,edge.at,b-a,1.24,.206,[.17,.239,.205],13);
          const side=edge.at===start?1:-1;
          const patina=edge.at+side*.109;
          for(let i=0;i<Math.floor((b-a)*10);i++) {
            const u=a+.08+random()*Math.max(0,b-a-.16);
            const y=bottom+.18+random()*2.58;
            const width=.022+random()*.14, tall=.035+random()*.29;
            const color=y<1.27?(i%3?paint.rust:[.30,.32,.27]):(i%3?[.29,.275,.205]:[.43,.414,.326]);
            const p=(u,y,v)=>along?[v,y,u]:[u,y,v];
            const flake=[p(u,y,patina),p(u+width,y+tall*.12,patina),p(u+width*.73,y+tall,patina),p(u-width*.25,y+tall*.72,patina)];
            m.face((along?-side:side)>0?flake:flake.reverse(),color,13);
          }
        } else {
          put((a+b)/2,bottom+.24,edge.at,b-a,.42,.216,paint.rust,4);
          if(height>1) put((a+b)/2,bottom+.49,edge.at,b-a,.068,.223,paint.iron,4);
        }
      }
      for(const opening of openings) {
        const {from,to}=opening, middle=(from+to)/2;
        const sill=opening.y??0;
        if(full||!isNear) {
          for(const v of [from,to]) put(v,sill+1.10,edge.at,.129,2.20,.27,paint.rust,4);
          put(middle,sill+2.21,edge.at,to-from+.14,.12,.27,paint.rust,4);
          const top=bottom+h, header=sill+2.26;
          if(top>header) put(middle,(top+header)/2,edge.at,to-from,top-header,.18,paint.wall);
          if(sill>bottom) put(middle,(sill+bottom)/2,edge.at,to-from,sill-bottom,.19,paint.wall);
          gateSign(m,opening,key);
        }
        if(opening.marked) {
          put(middle,.029,edge.at,to-from,.055,.32,paint.ochre,4);
          for(const v of [from,to]) put(v,.36,edge.at,.094,.72,.28,paint.rust,4);
        }
      }
    }
    if(full) m.box((left+right)/2,bottom+h+.03,(near+far)/2,right-left+.22,.10,far-near+.22,[.225,.237,.213],13);
    return m;
  }

  function ground(key,m,paintColor=paint.tiles) {
    const [a,b,c,d]=rooms[key].bounds;
    m.floor((a+b)/2,key==='basement'?bed:0,(c+d)/2,b-a+.10,d-c+.10,paintColor,14);
  }

  function entry() {
    const m=new Mesh();
    ground('entry',m);
    fixture(m,.62,3.17,17.1,1.21);
    m.box(-3.26,.77,17.15,1.50,.165,2.25,paint.wood,8);
    for(const z of [16.17,18.14]) m.box(-3.31,.35,z,1.23,.70,.14,paint.iron,4);
    m.box(-3.63,1.007,16.63,.43,.30,.40,paint.iron,4);
    m.box(-3.394,1.04,16.63,.036,.105,.27,paint.black);
    m.box(3.93,1.10,19.36,.52,2.20,2.31,paint.teal,4);
    for(let i=0;i<4;i++) {
      const z=18.50+i*.56;
      m.box(3.65,1.13,z,.039,2.13,.51,paint.metal,4);
      for(const y of [1.71,1.78,1.85]) m.box(3.624,y,z,.018,.024,.30,paint.black);
      m.box(3.62,1.08,z+.13,.066,.09,.04,paint.ochre,4);
    }
    m.box(-4.33,1.53,19.80,.10,.47,.54,paint.iron,4);
    m.box(-4.27,1.58,19.80,.03,.27,.31,paint.ochre,5);
    m.box(-4.25,1.64,19.80,.018,.052,.095,paint.amber,5);
    return m;
  }

  function hallway(key) {
    const m=new Mesh(), [a,b,c,d]=rooms[key].bounds;
    ground(key,m,[.32,.333,.303]);
    if(key==='a') {
      m.floor(0,.01,23.36,b-a,.075,[.47,.40,.25],4);
      for(const offset of [2.28,2.54]) {
        m.tube([-12.0,offset,25.065],[12.05,offset,25.065],.056,.056,paint.rust,7,4);
      }
      for(const x of [-13.37,13.39]) {
        m.floor(x,.024,23.46,.22,.93,paint.ochre,4);
        m.floor(x-.20,.024,23.73,.19,.19,paint.ochre,4);
        m.floor(x+.20,.024,23.73,.19,.19,paint.ochre,4);
      }
      return m;
    }
    const back=key==='b'?b:a, middle=(a+b)/2;
    const farSide=back+(key==='b'?-.10:.10);
    const [opening]=parts(key,{axis:'x',at:back,from:c,to:d}).openings;
    const runs=opening?[[c+.37,opening.from-.15],[opening.to+.15,d-.10]]:[[c+.37,d-.10]];
    for(const y of [2.54,2.72]) {
      for (const [from,to] of runs) {
        m.tube([farSide,y,from],[farSide,y,to],.052,.052,paint.rust,7,4);
      }
    }
    for(const z of [27.6,33.2,39,45.2,51]) {
      m.floor(middle,.013,z-.21,1.23,.049,paint.ochre,4);
    }
    if(key==='b') {
      blood(m,[[12.32,30.43,.17],[12.68,30.43,.21],[13.12,30.46,.46],[13.57,30.53,.29],[13.99,30.44,.095]],spot.bloodOutside);
      for(const [i,z] of [[1,30.46],[2,39.32],[3,48.19]]) {
        m.box(12.41,2.39,z,.070,.26,.61,paint.ochre,4);
        for(let mark=0;mark<i;mark++) m.box(12.46,2.39,z+(mark-(i-1)/2)*.10,.025,.12,.038,paint.black);
      }
    } else {
      m.box(-15.53,.39,34.63,.63,.79,1.01,paint.iron,4);
      m.box(-15.52,.83,34.63,.68,.10,1.08,paint.metal,4);
      m.floor(-14.69,.016,38.25,.61,1.93,paint.teal,7);
    }
    return m;
  }

  function pumpMachine(m,x,z,length) {
    m.box(x,.13,z,2.03,.26,length+.12,paint.iron,4);
    m.tube([x,.88,z-length/2],[x,.88,z+length/2],.70,.70,paint.teal,12,4);
    for(const t of [-.42,-.21,0,.23,.42]) {
      m.tube([x,.88,z+t*length],[x,.88,z+t*length+.079],.75,.75,paint.iron,10,4);
    }
    m.tube([x,.88,z-length/2-.07],[x,.88,z-length/2],.48,.61,paint.rust,10,4);
    m.tube([x,.88,z-length/2-.17],[x,.88,z-length/2-.05],.19,.19,paint.ochre,7,4);
  }

  function blood(m,trail,puddle) {
    const paintBlood=[.305,.080,.067], core=[.214,.041,.039];
    for(let i=1;i<trail.length;i++) {
      const [x,z,r]=trail[i-1],[bx,bz,br]=trail[i];
      const len=Math.hypot(bx-x,bz-z)||1, nx=(bz-z)/len, nz=(x-bx)/len;
      const p=(u,v,w,height)=>[u+nx*w,height,v+nz*w];
      m.face([p(x,z,-r*.44,.027),p(bx,bz,-br*.6,.028),p(bx,bz,br*.42,.028),p(x,z,r*.48,.027)],paintBlood,15);
      m.face([p(x,z,-r*.15,.030),p(bx,bz,-br*.31,.031),p(bx,bz,br*.18,.031),p(x,z,r*.24,.030)],core,15);
      for (let j=0;j<4;j++) {
        const t=random(), w=.025+random()*.09;
        m.floor(x+(bx-x)*t+(random()-.5)*.49,.024,z+(bz-z)*t+(random()-.5)*.51,w,w*.57,paintBlood,15);
      }
    }
    if(puddle) m.face(Array.from({length:11},(_,i)=>{
      const a=i/11*Math.PI*2, r=.45+(i%3)*.10;
      return [puddle.x+Math.cos(a)*r,.033,puddle.z+Math.sin(a)*r*.58];
    }).reverse(),[.319,.072,.062],15);
  }

  function pump() {
    const m=new Mesh();
    ground('pump',m,[.335,.33,.278]);
    m.floor(14.03,-.013,30.45,3.46,10.37,[.192,.21,.172],2);
    m.floor(9.70,.013,30.56,1.13,8.54,paint.iron,8);
    pumpMachine(m,7.49,30.55,2.81);
    pumpMachine(m,2.05,29.24,2.35);
    m.box(6.845,1.01,32.65,.18,2.02,1.05,paint.iron,4);
    for (const z of [32.15,33.15]) m.box(6.845,1.05,z,.26,2.1,.12,paint.rust,4);
    for (const y of [.28,.69,1.09,1.50,1.89]) m.box(6.845,y,32.65,.205,.048,1.08,paint.rust,4);
    for(const x of [3.13,7.25,9.91]) {
      m.tube([x,.04,35.34],[x,3.18,35.34],.145,.145,paint.rust,9,4);
      for(const y of [.35,1.12,2.78]) m.tube([x,y,35.34],[x,y+.12,35.34],.205,.205,paint.metal,8,4);
    }
    m.tube([2.31,3.17,35.34],[12.10,3.17,35.34],.176,.176,paint.rust,9,4);
    fixture(m,8.77,3.32,32.48,1.44);
    fixture(m,4.24,3.40,27.17,.71,false);
    m.box(4.16,1.48,25.43,1.37,1.15,.29,paint.teal,4);
    m.box(4.16,1.48,25.587,1.12,.87,.044,[.31,.284,.22],4);
    m.box(3.43,1.48,25.26,.14,1.15,.47,paint.rust,4,.32);
    m.box(4.16,1.83,25.625,.92,.088,.021,paint.ochre,4);
    for(const x of [3.79,4.16,4.53]) {
      m.tube([x,1.43,25.60],[x,1.43,25.69],.131,.116,paint.iron,10,4);
      m.tube([x,1.43,25.69],[x,1.43,25.719],.082,.082,paint.black,9,0);
    }
    m.box(5.25,1.22,25.42,.49,.83,.31,paint.iron,4);
    m.box(5.25,1.41,25.597,.286,.043,.029,paint.ochre,4);
    for(const x of [3.74,4.18,4.60]) m.tube([x,.08,25.52],[x,.93,25.52],.036,.036,paint.rust,7,4);
    carcass(m);
    blood(m,[[12.30,30.43,.17],[11.62,30.48,.23],[11.14,31.12,.18],[10.81,31.66,.25],
      [10.54,32.27,.20],[10.16,33.18,.32],[9.36,33.76,.32],[8.38,34.25,.25],[7.51,34.80,.39]]);
    return m;
  }

  function carcass(mesh) {
    const {x,z}=spot.carcass, fur=[.29,.226,.166], darkFur=[.153,.125,.095], stain=[.32,.061,.048];
    const p=(a,y,b)=>[x+a,y,z+b];
    const shape=(a,b,w,v,color,s=7,material=9)=>mesh.tube(p(...a),p(...b),w,v,color,s,material);
    mesh.floor(x,.019,z-.03,1.22,.47,[.23,.048,.042],11);
    shape([-.27,.17,.03],[.26,.15,.13],.175,.144,fur);
    shape([.19,.15,.11],[.39,.11,-.03],.129,.085,darkFur);
    shape([.37,.11,-.025],[.59,.078,-.12],.095,.055,fur,6);
    shape([.53,.08,-.095],[.664,.065,-.14],.053,.033,darkFur,6);
    mesh.face([p(.36,.176,-.04),p(.28,.281,.005),p(.42,.181,.065)],darkFur,9);
    mesh.face([p(.42,.155,-.039),p(.505,.126,-.068),p(.46,.129,-.113)],paint.black,11);
    for(const offset of [-.21,.17]) for(const side of [-1,1]) {
      const joint=[offset-.062,.105,.15+side*.19];
      shape([offset,.15,.10],joint,.07,.040,fur,5);
      shape(joint,[offset-.20,.045,.15+side*.29],.040,.033,darkFur,5);
    }
    shape([-.26,.128,.045],[-.50,.071,.165],.060,.032,darkFur,6);
    shape([-.50,.071,.165],[-.66,.054,.107],.032,.009,fur,5);
    mesh.face([p(-.18,.255,-.104),p(.00,.32,-.02),p(.19,.254,-.087),p(.105,.18,-.147),p(-.06,.185,-.15)],stain,11);
  }

  function pumpControls(mesh,installed,lever,change=null) {
    for(const x of [3.79,4.16,4.53]) {
      const burnt=x===4.16&&!installed;
      if(x===4.16&&change==='empty') continue;
      const start=mesh.data.length;
      Props.fuse(mesh,0,0,0,false,burnt);
      for(let i=start;i<mesh.data.length;i+=10){
        const [px,py,pz,nx,ny,nz]=mesh.data.slice(i,i+6);
        mesh.data[i]=x+px;
        mesh.data[i+1]=1.43-pz;
        mesh.data[i+2]=25.69+py;
        mesh.data[i+4]=-nz;
        mesh.data[i+5]=ny;
      }
    }
    const end=[5.25-.18+.36*lever,1.15+.16*(1-Math.abs(lever-.5)*2),25.72];
    mesh.tube([5.25,1.03,25.61],end,.032,.031,paint.rust,7,4);
    mesh.box(...end,.112,.087,.094,[.40,.17,.12],4);
    mesh.box(5.25,1.736,25.597,.165,.173,.068,paint.black,4);
    const color=lever>.9 ? [.27,.85,.39] : installed ? [.96,.20,.10] : [.21,.057,.044];
    mesh.tube([5.25,1.736,25.636],[5.25,1.736,25.655],.059,.061,color,9,5);
  }

  function pumpMotion(mesh,t) {
    for (const [x,z,speed] of [[7.49,28.95,16],[3.88,27.87,19]]) {
      for(let i=0;i<5;i++) {
        const angle=t*speed+i*Math.PI*2/5, c=Math.cos(angle), s=Math.sin(angle), y=.88;
        mesh.tube([x+c*.08,y+s*.08,z],[x+c*.25,y+s*.25,z],.057,.029,paint.metal,5,4);
      }
    }
  }

  function table(m,x,z,w,d) {
    m.box(x,.75,z,w,.12,d,paint.wood,8);
    for(const dx of [-.40,.40]) for(const dz of [-.37,.37]) {
      m.box(x+dx*w,.33,z+dz*d,.09,.67,.092,paint.rust,4);
    }
  }

  function dining() {
    const m=new Mesh();
    ground('dining',m,[.381,.364,.294]);
    table(m,5.18,37.50,1.68,1.09);
    table(m,5.25,42.35,1.25,1.17);
    fixture(m,8.71,3.10,40.61,1.18);
    m.box(3.89,.81,40.0,.62,1.63,1.73,paint.teal,4);
    m.box(4.225,1.12,40.02,.051,.23,.41,paint.iron,4);
    for(const z of [39.91,40.02,40.13]) m.box(4.258,1.12,z,.026,.067,.053,paint.ochre,5);
    m.tube([4.94,.816,37.799],[4.94,.837,37.799],.150,.150,paint.metal,9,4);
    m.box(5.62,.887,37.45,.116,.156,.118,paint.teal,4,.22);
    return m;
  }

  function pharmacy() {
    const m=new Mesh();
    ground('pharmacy',m,[.355,.385,.341]);
    fixture(m,8.21,3.11,48.27,1.24);
    table(m,5.17,54.04,1.29,.50);
    m.box(3.79,1.25,47.47,.43,2.48,2.4,paint.teal,4);
    for(const y of [.49,1.07,1.65,2.22]) {
      m.box(8.76,y,55.80,3.66,.079,.67,paint.rust,4);
      for(const [i,x] of [7.28,8.12,9.12,10].entries()) {
        m.box(x,y+.13,55.81,.21+i*.02,.18,.37, i%2 ? paint.white : paint.teal,4,i*.1);
      }
    }
    for(const x of [6.97,10.52]) m.box(x,1.24,55.81,.091,2.48,.64,paint.iron,4);

    m.box(3.99,1.457,49.18,.042,.51,.68,paint.wood,4);
    m.box(4.019,1.47,49.20,.014,.354,.48,paint.paper,5);
    return m;
  }

  function store() {
    const m=new Mesh();
    ground('store',m,[.14,.122,.102]);
    const first=m.data.length;
    const [left,right,near,far]=[15.85,21.98,37.10,41.93];
    const iron=[.29,.299,.267], steel=[.40,.41,.359], wood=[.25,.188,.132], trim=[.17,.119,.087];
    const boards=[[.32,.237,.16],[.27,.20,.14],[.35,.27,.19],[.24,.185,.135]];
    const furniture=(bounds,y,height,color,material=8)=>{
      const [x0,x1,z0,z1]=bounds;
      m.box((x0+x1)/2,y,(z0+z1)/2,x1-x0,height,z1-z0,color,material);
    };
    for(let i=0,x=left+.13;x<right;x+=.245,i++) {
      const seam=near+1.18+(i%6)*.49;
      const width=Math.min(.235,(right-x)*2);
      m.floor(x,.012,(near+seam)/2,width,seam-near-.014,boards[i%4],8);
      m.floor(x,.012,(far+seam)/2,width,far-seam-.014,boards[(i+2)%4],8);
    }
    m.floor(18.86,.024,39.52,2.06,2.59,[.25,.25,.19],9);
    m.floor(18.86,.027,39.52,1.92,2.43,[.20,.212,.165],9);
    for(const z of [38.24,40.80]) m.floor(18.86,.028,z,2.12,.042,[.34,.29,.19],9);

    // The locker and hanging apron line the left wall.
    furniture(workshop.locker,1.29,2.58,[.24,.315,.274],4);
    m.box(17.09,2.59,37.58,1.67,.065,.86,paint.rust,4);
    for(const x of [16.70,17.48]) {
      m.box(x,1.29,38.017,.736,2.45,.064,[.29,.36,.31],4);
      m.box(x,1.30,38.055,.665,2.35,.026,paint.teal,4);
      for(const height of [.33,2.13]) for(let i=0;i<5;i++) {
        m.box(x,height+i*.055,38.071,.39,.027,.014,paint.black);
        m.box(x,height+i*.055+.019,38.085,.405,.018,.041,iron,4);
      }
      m.box(x+.225,1.25,38.089,.09,.19,.032,paint.iron,4);
      m.box(x+.225,1.25,38.109,.039,.127,.025,paint.black);
      m.box(x,2.46,38.083,.165,.052,.025,paint.ochre,4);
    }
    m.box(18.36,2.15,37.24,1.04,.105,.17,trim,8);
    for(const x of [18.02,18.34,18.66]) {
      m.tube([x,2.10,37.33],[x,2.20,37.42],.018,.016,iron,5,4);
    }
    m.tube([18.07,1.73,37.48],[18.33,2.16,37.41],.023,.020,[.29,.28,.193],6,9);
    m.tube([18.48,1.70,37.52],[18.33,2.16,37.41],.023,.020,[.30,.29,.207],6,9);
    m.face([[18.07,1.73,37.48],[18.48,1.70,37.52],[18.63,.69,37.67],[18.29,.60,37.71],[17.93,.72,37.66]],
      [.35,.338,.216],9);
    m.face([[18.17,1.14,37.59],[18.48,1.11,37.61],[18.53,.88,37.67],[18.14,.91,37.65]],[.27,.252,.161],9);
    furniture(workshop.crate,.25,.50,trim);
    for(const y of [.10,.25,.40]) m.box(19,y,37.80,.74,.092,.03,wood,8);

    // Workbench, lower storage and drawers.
    furniture(workshop.bench,.94,.18,wood);
    m.box(21.33,.84,39.44,1.09,.115,3.55,trim,8);
    for (const x of [20.90,21.79]) for (const z of [37.76,39.98,41.13]) {
      m.box(x,.45,z,.17,.89,.16,wood,8);
    }
    m.box(21.32,.23,38.81,1.02,.105,2.20,wood,8);
    for(const [z,width,height,color] of [[37.98,.49,.30,wood],[38.63,.63,.36,paint.teal],[39.35,.42,.29,iron]]) {
      m.box(21.32,.285+height/2,z,.48,height,width,color,4);
      m.box(21.054,.30+height*.64,z,.053,.081,.090,steel,4);
      m.box(21.045,.30+height*.63,z,.063,.029,.028,paint.black);
    }
    for(const y of [.33,.53,.73]) {
      m.box(21.28,y,40.60,.91,.178,1.04,wood,8);
      m.box(20.807,y,40.60,.043,.154,.98,boards[1],8);
      m.tube([20.77,y,40.49],[20.77,y,40.71],.031,.031,iron,8,4);
    }
    m.floor(21.30,1.033,39.64,.77,1.02,[.24,.38,.31],8);
    m.box(20.995,1.077,38.02,.37,.09,.33,[.18,.27,.28],4);
    m.box(20.99,1.20,38.02,.21,.23,.26,[.22,.35,.37],4);
    for(const x of [20.86,21.14]) {
      m.box(x,1.30,38.02,.14,.08,.37,steel,4);
      m.box(x,1.22,38.02,.16,.105,.29,iron,4);
    }
    m.tube([20.66,1.18,38.02],[21.21,1.18,38.02],.041,.041,steel,8,4);
    m.tube([20.66,1.09,37.90],[20.66,1.27,38.14],.022,.022,iron,6,4);
    for(const [x,z,r] of [[21.46,40.11,.081],[21.57,40.45,.086]]) {
      m.tube([x,1.031,z],[x,1.158,z],r,r*.94,iron,10,4);
      for(let i=0;i<5;i++) m.tube([x+Math.cos(i)*.041,1.12,z+Math.sin(i)*.045],
        [x+Math.cos(i)*.081,1.24+(i%3)*.035,z+Math.sin(i)*.075],.010,.007,steel,5,4);
    }
    m.face([[21.37,1.038,40.63],[21.09,1.04,40.65],[20.77,1.024,40.79],[20.75,.736,40.92],
      [20.74,.81,40.66],[20.77,1.01,40.55]],[.48,.41,.275],9);

    storeToolBoard(m,wood,trim,iron,steel);

    // Writing desk and its lamp form the other side of the aisle.
    furniture(workshop.desk,.82,.16,wood);
    for(const x of [16.72,20.02]) for(const z of [41.09,41.79]) m.box(x,.38,z,.126,.75,.112,trim,8);
    for(const y of [.27,.46,.65]) {
      m.box(17.04,y,41.49,.63,.173,.84,wood,8);
      m.box(17.04,y,41.058,.59,.143,.044,boards[1],8);
      m.tube([16.95,y,41.021],[17.12,y,41.021],.019,.019,iron,7,4);
    }
    furniture(workshop.chair,.46,.105,wood);
    for(const x of [18.31,18.97]) for(const z of [40.38,40.95]) m.box(x,.22,z,.061,.445,.069,trim,8);
    for(const x of [18.31,18.97]) m.tube([x,.32,40.45],[x,1.12,40.20],.043,.032,wood,5,8);
    for(const y of [.78,1.04]) m.box(18.64,y,40.23,.74,.10,.079,wood,8);
    for(const [x,y,z,tint] of [[19.36,.927,41.58,paint.ochre],[19.39,.985,41.55,paint.teal],[19.35,1.045,41.55,trim]]) {
      m.box(x,y,z,.41,.055,.25,tint,8,.10);
    }
    m.box(18.58,.926,41.58,.69,.031,.41,[.32,.18,.118],8,.07);
    m.face([[18.25,.948,41.76],[18.60,.981,41.77],[18.60,.967,41.40],[18.26,.950,41.39]],[.73,.665,.474],16);
    m.face([[18.60,.981,41.77],[18.91,.944,41.76],[18.93,.946,41.39],[18.60,.967,41.40]],[.67,.60,.429],16);
    for(let i=0;i<8;i++) {
      const z=41.421+i*.039;
      m.tube([18.30,.962,z],[18.54,.978,z],.005,.005,trim,4,8);
      m.tube([18.65,.973,z],[18.86,.957,z],.005,.005,trim,4,8);
    }
    Props.memo(m,17.78,.905,41.39,.23,.27);
    for(const [x,y,w] of [[18.49,1.31,.27],[18.84,1.42,.34],[19.29,1.22,.21]]) {
      m.box(x,y,41.812,w,.30,.017,paint.paper,16);
      for(let i=0;i<5;i++) m.box(x,y+.095-i*.039,41.801,w*(i%2?.65:.77),.006,.013,trim,8);
    }
    const [lx,ly,lz]=workshop.deskLight;
    m.tube([lx,.905,lz+.35],[lx,.967,lz+.35],.124,.097,trim,11,4);
    m.tube([lx,.95,lz+.35],[lx,1.64,lz+.23],.021,.020,iron,7,4);
    m.tube([lx,1.64,lz+.23],[lx,ly+.23,lz],.020,.029,iron,7,4);
    m.tube([lx,ly+.20,lz],[lx,ly+.035,lz],.052,.166,[.31,.266,.17],11,4,false);
    m.tube([lx,ly+.037,lz],[lx,ly+.025,lz],.169,.168,iron,11,4,false);
    // Flaked enamel at the locker seams and water stains on the floorboards.
    for(let i=0;i<92;i++) {
      const x=16.33+random()*1.50, y=.10+random()*2.38;
      m.box(x,y,38.078,.015+random()*.071,.012+random()*.124,.008,i%3?paint.rust:paint.iron,13);
    }
    for(let i=0;i<70;i++) {
      const x=16.02+random()*5.65, z=37.23+random()*4.47;
      m.floor(x,.015,z,.018+random()*.095,.05+random()*.23,i%3?[.12,.098,.077]:[.30,.202,.13],13);
    }
    for(let i=first;i<m.data.length;i+=10) {
      m.data[i]=shopX(m.data[i]);
      m.data[i+2]=shopZ(m.data[i+2]);
      const nx=m.data[i+3]/1.24, ny=m.data[i+4], nz=m.data[i+5]/1.43;
      const length=Math.hypot(nx,ny,nz)||1;
      m.data[i+3]=nx/length;
      m.data[i+4]=ny/length;
      m.data[i+5]=nz/length;
    }
    return m;
  }

  function storeToolBoard(m,wood,trim,iron,steel) {
    const pegX=21.77, mid=39.44;
    m.box(21.86,1.72,mid,.13,1.36,3.69,[.35,.274,.172],8);
    for(let row=0;row<10;row++) for(let i=0;i<26;i++) {
      m.box(21.788,1.13+row*.126,37.73+i*.136,.008,.016,.016,[.113,.092,.058],8);
    }
    const point=(y,z,depth=.025)=>[pegX-depth,y,z];
    const bar=(y,z,toY,toZ,r,color)=>m.tube(point(y,z),point(toY,toZ),r,r,color,6,4);
    const jaw=(y,z,r,rotation)=>{
      for(let i=0;i<7;i++) {
        const a=rotation+(i/7*1.35+.82)*Math.PI;
        const b=rotation+((i+1)/7*1.35+.82)*Math.PI;
        const ring=(angle,scale)=>point(y+Math.sin(angle)*r*scale,z+Math.cos(angle)*r*scale,.033);
        m.face([ring(a,1),ring(b,1),ring(b,.55),ring(a,.55)],steel,4);
      }
    };
    for(let i=0;i<6;i++) {
      const z=37.91+i*.202, top=2.21-i*.013, low=1.48+i*.043, radius=.074-i*.004;
      bar(top-.047,z,low+.049,z,.018-i*.001,steel);
      jaw(top,z,radius,0);
      jaw(low,z,radius,Math.PI);
    }
    for(const z of [39.22,39.49]) {
      bar(2.07,z-.052,2.24,z-.034,.023,steel);
      bar(2.07,z+.052,2.24,z+.034,.023,steel);
      m.tube(point(2.06,z,.010),point(2.06,z,.067),.043,.041,iron,8,4);
      bar(2.033,z,1.86,z-.060,.026,paint.red);
      bar(2.033,z,1.86,z+.060,.026,paint.red);
      bar(1.86,z-.060,1.69,z-.082,.025,paint.red);
      bar(1.86,z+.060,1.69,z+.082,.025,paint.red);
    }
    bar(1.63,39.81,2.15,39.81,.035,paint.ochre);
    m.box(21.713,2.17,39.81,.12,.112,.29,steel,4);
    m.box(21.714,2.17,39.962,.121,.121,.066,iron,4);
    m.box(21.721,1.965,40.36,.13,.051,.77,trim,8);
    for(let i=0;i<5;i++) {
      const z=40.05+i*.148;
      bar(2.00,z,2.24-i%2*.035,z,.024,i%2?paint.red:paint.ochre);
      bar(1.98,z,1.77,z,.011,steel);
    }
    m.box(21.717,1.64,40.31,.045,.055,.47,steel,4);
    m.box(21.715,1.45,40.10,.046,.33,.063,steel,4);
    m.face([point(2.14,40.91,.032),point(2.13,41.13,.032),point(1.53,41.02,.037),point(1.56,40.96,.037)],iron,4);
    for(let i=0;i<10;i++) {
      const y=2.10-i*.054, z=40.913+i*.004;
      m.face([point(y,z,.039),point(y-.048,z+.004,.039),point(y-.034,z-.022,.039)],steel,4);
    }
    m.box(21.717,2.20,41.01,.108,.19,.27,wood,8);
    m.box(21.66,2.228,41.01,.022,.059,.127,paint.black);
    m.box(21.49,2.57,mid,.79,.099,3.94,wood,8);
    for(const z of [37.61,39.44,41.27]) {
      m.tube([21.85,2.25,z],[21.15,2.53,z],.035,.037,trim,5,8);
    }
    for(const [z,width,height,color] of [[37.88,.43,.32,trim],[38.55,.63,.46,paint.ochre],
      [39.44,.76,.35,paint.teal],[40.35,.64,.48,paint.ochre],[41.04,.46,.36,wood]]) {
      m.box(21.49,2.621+height/2,z,.53,height,width,color,4);
      m.box(21.49,2.625+height,z,.55,.045,width+.016,trim,8);
      m.box(21.214,2.623+height*.74,z,.029,.047,.145,paint.black);
    }
    const [x,y,z]=workshop.strip;
    m.box(x,y+.052,z,.25,.112,1.73,iron,4);
    m.box(x,y+.009,z,.153,.045,1.54,[.42,.47,.39],4);
  }

  function stairs() {
    const m=new Mesh();
    const {start,run,rise,count,z}=steps;
    m.floor((-12.30+start)/2,0,z,start+12.32,4.40,paint.tiles,2);
    for(let i=0;i<count;i++) {
      const x=start+i*run,y=-(i+1)*rise;
      const length=i===count-1 ? -5.57-x : run+.015;
      if(i<count-1) m.box(x+length/2,y-.085,z,length,.17,4.39,paint.iron,3);
      else {
        const holeZ=45.35, hole=.51, left=holeZ-hole/2, right=holeZ+hole/2, cx=x+length/2;
        const low=z-4.39/2, high=z+4.39/2;
        m.box(cx,y-.085,(low+left)/2,length,.17,left-low,paint.iron,3);
        m.box(cx,y-.085,(right+high)/2,length,.17,high-right,paint.iron,3);
        for(const side of [-1,1]) m.box(cx+side*(length+hole)/4,y-.085,holeZ,(length-hole)/2,.17,hole,paint.iron,3);
        m.box(cx,y-.31,holeZ,hole,.6,hole,paint.black);
        for(const side of [-1,1]) {
          m.box(cx+side*.27,y+.009,holeZ,.058,.031,.61,paint.rust,4);
          m.box(cx,y+.009,holeZ+side*.27,.61,.031,.058,paint.rust,4);
        }
      }
      m.floor(x+.054,y+.005,z,.091,3.75,paint.ochre,4);
      for(const s of [-1,1]) {
        const zz=z+s*1.93;
        if(i%2===0) m.tube([x,y,zz],[x,y+.87,zz],.031,.031,paint.rust,6,4);
      }
    }
    for(const s of [-1,1]) {
      const zz=z+s*1.93;
      m.tube([start-.53,.76,zz],[start,.72,zz],.048,.048,paint.rust,7,4);
      m.tube([start,.72,zz],[start+(count-1)*run,bed+.82,zz],.048,.048,paint.rust,7,4);
      m.tube([start+(count-1)*run,bed+.82,zz],[-5.65,bed+.82,zz],.048,.048,paint.rust,7,4);
    }
    fixture(m,-11.63,2.86,z,.73,false);
    return m;
  }

  function basement() {
    const m=new Mesh();
    ground('basement',m,[.236,.284,.267]);
    for(const z of [42.15,46.35]) {
      m.tube([-5.34,bed+2.01,z],[3.38,bed+2.01,z],.106,.106,paint.rust,8,4);
      m.tube([-3.03,bed+.15,z],[-3.03,bed+2.01,z],.078,.078,paint.metal,7,4);
    }
    for(const x of [-2.46,-1.03]) {
      m.tube([x,bed+.06,46.69],[x,bed+1.02,46.69],.313,.313,paint.teal,10,4);
      for(const y of [.20,.78,1.0]) m.tube([x,bed+y,46.69],[x,bed+y+.04,46.69],.339,.339,paint.metal,10,4);
    }
    m.box(1.05,bed+.64,41.86,1.12,1.28,1.04,paint.iron,4);
    for(let z=42.18;z<46.5;z+=.75) m.floor(.98,bed+.012,z,3.46,.045,paint.teal,4);
    m.box(3.35,bed+1.09,44.82,.21,2.18,1.51,paint.teal,4);
    m.box(3.225,bed+1.08,44.82,.043,2.02,1.27,paint.iron,4);
    m.box(3.19,bed+1.05,45.21,.102,.049,.172,paint.ochre,4);
    m.box(3.24,bed+2.40,44.82,.091,.23,.49,paint.iron,4);
    m.box(3.185,bed+2.40,44.82,.025,.115,.296,paint.green,5);
    return m;
  }

  function water(mesh,drain) {
    if(drain>=.998) return;
    const y=-.30+(bed-.15+.30)*drain;
    const edge=steps.start+Math.max(0,Math.floor(-y/steps.rise))*steps.run;
    if(edge<-5.58) mesh.floor((edge-5.58)/2,y,steps.z,-5.58-edge,4.39,[.09,.169,.155],12);
    if(y>bed) mesh.floor(-1.015,y,44.255,9.13,6.01,[.09,.169,.155],12);
  }

  const lights={
    entry:[[.4,3.11,17.14]],a:[[-11.2,3.13,23.41],[-4.8,3.13,23.41],[4.8,3.13,23.41],[11.2,3.13,23.41]],
    b:[27.65,33.2,39,45.2,51].map(z=>[14.06,3.12,z]),c:[27.65,33.2,39,45.2,51].map(z=>[-14.06,3.12,z]),
    pump:[[5.40,3.32,26.35],[8.77,3.32,32.48]],dining:[[8.7,3.03,40.5]],store:[shopPoint(workshop.strip)],
    pharmacy:[[8.21,3.10,48.2]],stairs:[[-10.93,2.88,44.25],[-7.13,2.88,44.25]],basement:[[-2.81,.94,44.23],[1.87,.94,44.82]]
  };

  function poweredShot(shot,amount) {
    const fixtures=lights[shot.area];
    if(!fixtures) return shot;
    const [x,,z]=shot.at;
    const lamp=fixtures.reduce((best,next)=>Math.hypot(next[0]-x,next[2]-z)<Math.hypot(best[0]-x,best[2]-z)?next:best);
    const [ambient,fog,,spill]=shot.atmosphere;
    const colors=[[.91,.91,.74],[.85,.94,.87]];
    const tint=colors[shot.area==='store'||shot.area==='basement'?1:0];
    const fill=shot.area==='store'?{fillLamp:shopPoint(workshop.deskLight),fillColor:[1.22,.72,.30].map(value=>value*amount)}:{};
    return {...shot,...fill,lamp:lamp.map((value,i)=>value*amount+shot.lamp[i]*(1-amount)),
      lampColor:tint.map((value,i)=>value*amount+shot.lampColor[i]*(1-amount)*(shot.inspection?1:0)),
      atmosphere:[ambient*(.26+.89*amount),fog*.69,0,spill*(.12+.55*amount)],
      fog:shot.fog.map(value=>value*(.32+.68*amount))};
  }

  function build() {
    const props={yard:exterior(),entry:entry(),a:hallway('a'),b:hallway('b'),c:hallway('c'),pump:pump(),dining:dining(),
      store:store(),pharmacy:pharmacy(),stairs:stairs(),basement:basement()};
    for(const cache of ammoCaches) {
      if(!['pump','hall','basement','entry'].includes(cache.id)) continue;
      const {x,y,z}=cache, mesh=props[cache.area];
      const width=cache.id==='entry'?.33:.57, depth=.49;
      mesh.box(x,y-.05,z,width,.09,depth,paint.rust,4);
      for(const side of [-1,1]) mesh.box(x+side*width*.47,y-.12,z,.051,.23,depth,paint.iron,4);
      mesh.box(x,y-.13,z+depth*.45,width,.21,.057,paint.iron,4);
    }
    return Object.fromEntries(Object.keys(props).map(key=>{
      const power=new Mesh();
      if(key==='store') {
        const [x,y,z]=shopPoint(workshop.strip), [lx,ly,lz]=shopPoint(workshop.deskLight);
        power.box(x,y-.020,z,.141,.029,1.52,[.68,.90,.86],5);
        power.tube([lx,ly+.026,lz],[lx,ly+.009,lz],.139,.120,[1,.69,.32],10,5);
      } else if(!['a','b','c'].includes(key)) {
        for(const [x,y,z] of lights[key]??[]) {
          power.box(x,y+.039,z,1.18,.093,.23,paint.iron,4);
          power.box(x,y-.022,z,1.03,.047,.142,[.79,.86,.73],5);
        }
      }
      return [key,{props:props[key],open:key==='yard'?null:shell(key,false),full:key==='yard'?null:shell(key,true),power}];
    }));
  }

  function visible(world,key,cinema=false,follow=false,powered=false) {
    const {props,open,full}=world[key];
    if(follow) return [key,...adjacent[key]].flatMap(room=>{
      const {props,full,power}=world[room];
      return powered?[props,full,power]:[props,full];
    }).filter(Boolean);
    if(key==='yard') return [props];
    const meshes=powered?[props,cinema?full:open,world[key].power]:[props,cinema?full:open];
    if(cinema&&key==='stairs') meshes.push(world.basement.props,world.basement.full,...(powered?[world.basement.power]:[]));
    return meshes;
  }

  return {shots,shotAt,build,visible,poweredShot,isClear,cameraClear,cinemaClear,heightAt,ceilingAt,areaAt,flooded,water,pumpControls,pumpMotion,
    gatePoint,gateHit,gateModel,rooms,doors,adjacent,spot,steps,medicalBoxes,ammoCaches};
})();
