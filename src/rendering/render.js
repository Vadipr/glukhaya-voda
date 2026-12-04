'use strict';

const Retro = (() => {
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const minus = (a, b) => a.map((value, i) => value - b[i]);
  const unit = vector => {
    const length = Math.hypot(...vector) || 1;
    return vector.map(value => value / length);
  };
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const noLight=[0,0,0];

  function view(shot) {
    const forward=unit(minus(shot.at,shot.eye)), right=unit(cross(forward,[0,1,0]));
    return {forward,right,up:cross(right,forward),scale:1/Math.tan(shot.fov*Math.PI/360)};
  }

  function project(shot,point,aspect) {
    const {forward,right,up,scale}=view(shot);
    const offset=minus(point,shot.eye), depth=dot(offset,forward);
    if(depth<=.075) return null;
    return [(.5+dot(offset,right)*scale/(2*aspect*depth)),(.5-dot(offset,up)*scale/(2*depth))];
  }

  function ray(shot,[x,y],aspect) {
    const {forward,right,up,scale}=view(shot);
    return unit(forward.map((value,i)=>value+right[i]*(x-.5)*2*aspect/scale-up[i]*(y-.5)*2/scale));
  }

  class Mesh {
    constructor() { this.data = []; }

    face(points, color, material = 0) {
      const normal = unit(cross(minus(points[1], points[0]), minus(points[2], points[0])));
      for (let i = 1; i < points.length - 1; i++) {
        for (const point of [points[0], points[i], points[i + 1]]) {
          this.data.push(...point, ...normal, ...color, material);
        }
      }
    }

    box(x, y, z, width, height, depth, color, material = 0, yaw = 0) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const w = width / 2, h = height / 2, d = depth / 2;
      const v = [[-w,-h,-d],[w,-h,-d],[w,h,-d],[-w,h,-d],[-w,-h,d],[w,-h,d],[w,h,d],[-w,h,d]]
        .map(([a,b,k]) => [x + a*c + k*s, y + b, z - a*s + k*c]);
      for (const side of [[3,2,1,0],[4,5,6,7],[0,4,7,3],[2,6,5,1],[3,7,6,2],[0,1,5,4]]) {
        this.face(side.map(index => v[index]), color, material);
      }
    }

    floor(x, y, z, width, depth, color, material) {
      const a = x - width / 2, b = x + width / 2, c = z - depth / 2, d = z + depth / 2;
      this.face([[a,y,c], [a,y,d], [b,y,d], [b,y,c]], color, material);
    }

    tube(a, b, radiusA, radiusB, color, sides = 8, material = 0, capped = true) {
      const axis = unit(minus(b, a));
      const u = unit(cross(axis, Math.abs(axis[1]) > .8 ? [1,0,0] : [0,1,0]));
      const v = cross(axis, u);
      const ring = (center, radius) => Array.from({length: sides}, (_, i) => {
        const angle = i * Math.PI * 2 / sides;
        return center.map((value, j) => value + radius * (u[j] * Math.cos(angle) + v[j] * Math.sin(angle)));
      });
      const lower = ring(a, radiusA), upper = ring(b, radiusB);
      for (let i = 0; i < sides; i++) {
        const next = (i + 1) % sides;
        this.face([lower[i], lower[next], upper[next], upper[i]], color, material);
      }
      if (capped) {
        this.face([...lower].reverse(), color, material);
        if (radiusB) this.face(upper, color, material);
      }
    }
  }

  const vertex = `
    attribute vec3 aPosition, aNormal, aColor;
    attribute float aMaterial;
    uniform vec3 uEye, uRight, uUp, uForward;
    uniform vec2 uScale, uSize;
    varying vec3 vWorld, vNormal, vColor;
    varying float vMaterial, vDepth;
    void main() {
      vec3 offset = aPosition - uEye;
      vec3 view = vec3(dot(offset, uRight), dot(offset, uUp), dot(offset, uForward));
      vec2 xy = view.xy * uScale;
      if (view.z > .25) {
        vec2 pixel = xy / view.z * uSize;
        xy = mix(pixel, floor(pixel * 1.65 + .5) / 1.65, .48) / uSize * view.z;
      }
      gl_Position = vec4(xy, view.z * 1.002 - .152, view.z);
      vDepth = view.z;
      vWorld = aPosition;
      vNormal = aNormal;
      vColor = aColor;
      vMaterial = aMaterial;
    }`;

  const fragment = `
    precision highp float;
    uniform vec3 uEye, uFog, uPlayer, uCreature, uBeam, uFlashOrigin, uLamp, uLampColor, uDoor, uFillLamp, uFillColor;
    uniform vec4 uAtmosphere;
    uniform float uTime, uFlash, uOutside, uPower;
    varying vec3 vWorld, vNormal, vColor;
    varying float vMaterial, vDepth;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main() {
      vec3 n = normalize(vNormal);
      vec2 uv = abs(n.y) > .65 ? vWorld.xz : (abs(n.x) > .65 ? vWorld.zy : vWorld.xy);
      float fine = hash(floor(uv*37.));
      float broad = noise(uv*2.7);
      float stain = noise(vec2(uv.x*2.5,uv.y*.7));
      float texture = .69 + fine*.15 + broad*.28;
      vec3 base = vColor;
      if (vMaterial > .5 && vMaterial < 1.5) {
        float cracks = smoothstep(.024, .061, abs(noise(uv*1.1 + broad*.23)-.48));
        texture *= .85 + cracks*.2;
        base *= .75 + noise(uv*.72)*.45;
      } else if (vMaterial > 1.5 && vMaterial < 2.5) {
        float tile = min(fract(uv.x*1.15), fract(uv.y*1.15));
        texture *= mix(.53,1.,smoothstep(.012,.036,tile)) * (.85 + .15*hash(floor(uv*1.15)));
      } else if (vMaterial > 2.5 && vMaterial < 3.5) {
        float seam = fract(vWorld.y*2.05);
        texture *= (.68 + stain*.56) * mix(.76,1.,smoothstep(.013,.065,seam));
        base *= .76 + .31*smoothstep(-.4,2.,vWorld.y);
      } else if (vMaterial > 3.5 && vMaterial < 4.5) {
        float rust = smoothstep(.48,.75,stain + broad*.17);
        base = mix(base,vec3(.31,.15,.082),rust*.64);
        texture += pow(fract(uv.y*6.),12.)*.10;
      } else if (vMaterial > 5.5 && vMaterial < 6.5) {
        vec2 weave = abs(fract(vec2(uv.x+uv.y,uv.x-uv.y)*4.2)-.5);
        if (min(weave.x,weave.y) > .065) discard;
      } else if (vMaterial > 6.5 && vMaterial < 7.5) {
        float ripple = sin(vWorld.z*19. + sin(vWorld.x*1.1 + uTime*.6)*2.1 + uTime*1.9);
        texture += ripple*.075 + sin(vWorld.z*5.2-vWorld.x*.45 + uTime)*.095;
      } else if (vMaterial > 7.5 && vMaterial < 8.5) {
        texture *= mix(.55,1.08,smoothstep(.03,.13,fract(uv.x*6.)));
      } else if (vMaterial > 12.5 && vMaterial < 14.5) {
        vec2 coarse = floor(uv*43.)/43.;
        float spall = noise(coarse*3.1) + noise(coarse*10.4)*.50 + fine*.12;
        float flake = smoothstep(.72,.79,spall);
        float lip = smoothstep(.68,.75,spall) - smoothstep(.77,.83,spall);
        float runs = noise(vec2(coarse.x*15.3,coarse.y*.78)) * .66 + stain*.34;
        float damp = smoothstep(.46,.79,noise(coarse*1.1) + broad*.24);
        float rust = smoothstep(.56,.76,runs + damp*.14);
        if (vMaterial < 13.5) {
          base = mix(base*1.22,vec3(.20,.183,.148),flake*.77);
          base = mix(base,vec3(.38,.178,.095),rust*.79);
          texture = (.70 + fine*.37 + broad*.24 + lip*.39) * (1.-damp*.57);
        } else {
          vec2 tiling = fract(uv*1.37 + .026*noise(uv*8.9));
          vec2 edge = min(tiling,1.-tiling);
          float joints = smoothstep(.009,.032,min(edge.x,edge.y));
          base = mix(base,vec3(.245,.128,.077),rust*.78);
          texture = (.58 + fine*.43 + lip*.35) * mix(.26,1.,joints) * (1.-damp*.61);
        }
      }

      float shade = .61 + .39 * max(0., dot(n, normalize(vec3(-.6,.9,-.35))));
      vec3 lighting = vec3(uAtmosphere.x) * shade;
      vec3 lampVector = uLamp - vWorld;
      float lampDistance = length(lampVector);
      lighting += uLampColor * (.37 + .63*abs(dot(n,normalize(lampVector)))) / (1. + lampDistance*lampDistance*.19);
      vec3 fill = uFillLamp - vWorld;
      float fillDistance = max(length(fill),.001);
      lighting += uFillColor * (.25 + .75 * abs(dot(n, fill / fillDistance))) / (1. + fillDistance*fillDistance*2.7);
      vec3 fromTorch = vWorld - uFlashOrigin;
      float fDistance = max(length(fromTorch),.001);
      vec3 lightRay = fromTorch / fDistance;
      float cone = smoothstep(.77,.944,dot(lightRay,uBeam));
      float beam = uFlash * cone * (.45+.55*abs(dot(n,lightRay))) / (1.+fDistance*fDistance*.073);
      lighting += beam * vec3(1.65,1.54,1.26);
      float doorway = length(uDoor - vWorld);
      lighting += vec3(.64,.74,.72) * uAtmosphere.w / (1. + doorway*doorway*.62);
      if (uPower > .5) {
        float lampPool = length(vec2((vWorld.x-7.7)*.84, vWorld.z-30.5));
        lighting += vec3(.36,.31,.16) / (1.+lampPool*lampPool*.15);
      }
      if (n.y > .7 && vWorld.y < .13) {
        vec2 p = vWorld.xz-uPlayer.xz, c = vWorld.xz-uCreature.xz;
        lighting *= (1.-.52*exp(-dot(p,p)*4.6))*(1.-.48*exp(-dot(c,c)*3.2));
      }
      vec3 color = base * texture * lighting;
      if (vMaterial > 4.5 && vMaterial < 5.5) color = base * (.76 + texture*.32);
      if (vMaterial > 6.5 && vMaterial < 7.5) color += vec3(.062,.066,.059) * noise(vec2(vWorld.x*2.6,vWorld.z*9. + uTime));
      if (vMaterial > 11.5 && vMaterial < 12.5) {
        float waves = sin(uv.x*15.+uTime*4.6+sin(uv.y*5.1-uTime*1.8)*1.8);
        float crossRipples = sin(uv.y*16.+uv.x*5.-uTime*3.9);
        float shine = smoothstep(.62,1.,waves*.64+crossRipples*.36);
        vec3 viewWater=normalize(uEye-vWorld);
        float skim=pow(1.-abs(viewWater.y),2.);
        color += vec3(.07,.108,.099)*(.29+skim*.55+shine*.62);
      } else if (vMaterial > 15.5) {
        color += base * .08;
      } else if (vMaterial > 14.5) {
        vec3 gloss = normalize(normalize(uEye-vWorld) + normalize(lampVector));
        float wet = pow(abs(dot(n,gloss)),13.);
        color += vec3(.092,.075,.070) * (wet*.60 + beam*.20);
      } else if (vMaterial > 8.5 && vMaterial < 11.5) {
        vec3 view = normalize(uEye-vWorld);
        float side = max(0.,dot(n,normalize(vec3(.62,.54,.56))));
        float rim = pow(1.-abs(dot(n,view)),2.0);
        color += base*vec3(.18,.19,.22)*(.48+side*.65+rim*.48);
        if (vMaterial > 10.5) {
          float glint = pow(max(0.,dot(n,normalize(view+vec3(-.43,.79,.43)))),12.);
          color += vec3(.27,.29,.30) * glint * (.25+base.g);
        }
      }

      float fogNoise = noise(vWorld.xz*.19 + vec2(uTime*.049,-uTime*.019));
      float fog = 1. - exp(-max(vDepth-.65,0.) * uAtmosphere.y * (.83+fogNoise*.33));
      fog += uOutside * (.088 + .108 * fogNoise) * exp(-max(vWorld.y,.0)*.62) * min(vDepth*.11,1.);
      color = mix(color, uFog * (.83 + .2*fogNoise), clamp(fog,0.,.985));
      float grain = hash(gl_FragCoord.xy + floor(uTime*18.)*7.31) - .5;
      color += grain*.028;
      gl_FragColor = vec4(clamp(floor(color*56. + grain*.4 + .5)/56.,0.,1.),1.);
    }`;

  const skyVertex = `
    attribute vec2 aPoint;
    varying vec2 vUV;
    void main() { vUV = aPoint*.5 + .5; gl_Position = vec4(aPoint,0.,1.); }`;

  const skyFragment = `
    precision highp float;
    uniform vec3 uFog;
    uniform float uTime, uOutside;
    varying vec2 vUV;
    float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p) {
      vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main() {
      vec2 uv=vUV;
      float clouds=noise(vec2(uv.x*7.+uTime*.012,uv.y*11.))*.66 + noise(uv*vec2(21.,34.))*.34;
      vec3 sky=mix(uFog*1.22,uFog*.75,smoothstep(.30,.99,uv.y));
      sky += (clouds-.5)*.11;
      sky += vec3(.13,.105,.061)*exp(-length((uv-vec2(.73,.55))*vec2(3.1,5.0)));
      sky += (hash(gl_FragCoord.xy+floor(uTime*16.))-.5)*.024;
      gl_FragColor=vec4(mix(uFog*.55,sky,uOutside),1.);
    }`;

  const rainFragment = `
    precision highp float;
    uniform float uTime;
    varying vec2 vUV;
    float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    void main() {
      vec2 uv = vec2(vUV.x+vUV.y*.10,vUV.y);
      vec2 p = uv*vec2(193.,35.);
      float speed = .69 + hash(vec2(floor(p.x),28.))*.72;
      p.y += uTime*21.*speed;
      vec2 f = fract(p), id = floor(p);
      float drop = step(.989,hash(id)) * step(.68,f.y) * smoothstep(.4,.99,f.y) * (1.-smoothstep(.09,.31,abs(f.x-.5)));
      gl_FragColor = vec4(.73,.74,.68,drop*.46);
    }`;

  class Renderer {
    constructor(canvas,{transparent=false}={}) {
      this.canvas = canvas;
      this.transparent=transparent;
      this.gl = canvas.getContext('webgl', {alpha:transparent, antialias:false, powerPreference:'low-power'});
      if (!this.gl) throw new Error('Для запуска нужен браузер с поддержкой WebGL.');
      const gl = this.gl;
      this.world = this.program(vertex,fragment,
        'uEye uRight uUp uForward uScale uSize uFog uPlayer uCreature uBeam uFlashOrigin uLamp uLampColor uDoor uFillLamp uFillColor uAtmosphere uTime uFlash uOutside uPower',
        'aPosition aNormal aColor aMaterial');
      this.sky = this.program(skyVertex,skyFragment,'uFog uTime uOutside','aPoint');
      this.rain = this.program(skyVertex,rainFragment,'uTime','aPoint');
      this.screen = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,this.screen);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1, 3,-1, -1,3]),gl.STATIC_DRAW);
      this.dynamic = gl.createBuffer();
      this.static = new WeakMap();
    }

    program(vs, fs, uniforms, attributes) {
      const gl = this.gl;
      const compile = (type, source) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader,source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
        return shader;
      };
      const program = gl.createProgram();
      const vertexShader = compile(gl.VERTEX_SHADER,vs), fragmentShader = compile(gl.FRAGMENT_SHADER,fs);
      gl.attachShader(program,vertexShader);
      gl.attachShader(program,fragmentShader);
      gl.linkProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      return {
        program,
        uniforms: Object.fromEntries(uniforms.split(' ').map(name => [name,gl.getUniformLocation(program,name)])),
        attributes: attributes.split(' ').map(name => gl.getAttribLocation(program,name))
      };
    }

    fullscreen(program, setup) {
      const gl = this.gl;
      gl.useProgram(program.program);
      setup(program.uniforms);
      gl.bindBuffer(gl.ARRAY_BUFFER,this.screen);
      gl.enableVertexAttribArray(program.attributes[0]);
      gl.vertexAttribPointer(program.attributes[0],2,gl.FLOAT,false,0,0);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.disableVertexAttribArray(program.attributes[0]);
    }

    drawMesh(mesh, dynamic = false) {
      if (!mesh.data.length) return;
      const gl = this.gl;
      let buffer = dynamic ? this.dynamic : this.static.get(mesh);
      if (dynamic || !buffer) {
        buffer ||= gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh.data),dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
        if (!dynamic) this.static.set(mesh,buffer);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      this.world.attributes.forEach((location,i) => {
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location,i === 3 ? 1 : 3,gl.FLOAT,false,40,i*12);
      });
      gl.drawArrays(gl.TRIANGLES,0,mesh.data.length/10);
    }

    render(shot, meshes, actors, frame) {
      const gl = this.gl, {width,height} = this.canvas;
      const {eye, fog, outside, atmosphere, lamp, lampColor, door, fillLamp=noLight, fillColor=noLight} = shot;
      const {time, player, creature, beam, flashOrigin, flash, power} = frame;
      gl.viewport(0,0,width,height);
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(true);
      if(this.transparent) {
        gl.clearColor(0,0,0,0);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      } else {
        gl.clear(gl.DEPTH_BUFFER_BIT);
        this.fullscreen(this.sky,u => {
          gl.uniform3fv(u.uFog,fog);
          gl.uniform1f(u.uOutside,outside);
          gl.uniform1f(u.uTime,time);
        });
      }

      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(this.world.program);
      const u = this.world.uniforms;
      const {forward,right,up,scale}=view(shot);
      gl.uniform2f(u.uScale,scale*height/width,scale);
      gl.uniform2f(u.uSize,width,height);
      for (const [location,value] of [[u.uEye,eye],[u.uForward,forward],[u.uRight,right],[u.uUp,up],[u.uFog,fog],
        [u.uPlayer,player],[u.uCreature,creature],[u.uBeam,beam],[u.uFlashOrigin,flashOrigin],[u.uLamp,lamp],[u.uLampColor,lampColor],
        [u.uDoor,door],[u.uFillLamp,fillLamp],[u.uFillColor,fillColor]]) {
        gl.uniform3fv(location,value);
      }
      gl.uniform4fv(u.uAtmosphere,atmosphere);
      gl.uniform1f(u.uTime,time);
      gl.uniform1f(u.uOutside,outside);
      gl.uniform1f(u.uFlash,flash);
      gl.uniform1f(u.uPower,power);
      for (const mesh of meshes) this.drawMesh(mesh);
      this.drawMesh(actors,true);
      for (const location of this.world.attributes) gl.disableVertexAttribArray(location);

      if (outside) {
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
        this.fullscreen(this.rain,u => gl.uniform1f(u.uTime,time));
        gl.disable(gl.BLEND);
      }
    }
  }

  return {Mesh,Renderer,project,ray};
})();
