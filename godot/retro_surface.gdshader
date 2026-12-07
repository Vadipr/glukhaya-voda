shader_type spatial;
render_mode cull_disabled, diffuse_lambert, specular_disabled;
uniform float room_emission = 1.0;
uniform bool chest_lamp_on = true;

varying vec3 world_position;
varying vec3 object_position;
varying vec3 object_normal;
varying vec3 surface_normal;
varying vec4 surface_color;

float surface_hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453);
}

float surface_noise(vec2 p) {
	vec2 i=floor(p), f=fract(p);
	f=f*f*(3.0-2.0*f);
	return mix(mix(surface_hash(i),surface_hash(i+vec2(1,0)),f.x),
		mix(surface_hash(i+vec2(0,1)),surface_hash(i+vec2(1)),f.x),f.y);
}

void vertex() {
	world_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	object_position = VERTEX;
	object_normal = NORMAL;
	surface_normal = normalize(MODEL_NORMAL_MATRIX * NORMAL);
	surface_color = COLOR;
}

void fragment() {
	float id = floor(surface_color.a * 31.0 + 0.5);
	bool character = (id >= 9.0 && id <= 11.0) || id == 24.0 || id == 26.0;
	bool case_paint = id == 29.0 || id == 30.0;
	vec3 p = character || case_paint ? object_position : world_position;
	vec3 n = normalize(surface_normal);
	vec3 mapping_normal = case_paint ? normalize(object_normal) : n;
	vec2 uv = abs(mapping_normal.y) > .65 ? p.xz : (abs(mapping_normal.x) > .65 ? p.zy : p.xy);
	float fine = surface_hash(floor(uv*37.));
	float broad = surface_noise(uv*2.7);
	float stain = surface_noise(vec2(uv.x*2.5,uv.y*.7));
	float pigment = .69 + fine*.15 + broad*.28;
	vec3 base = surface_color.rgb;
	if (id > .5 && id < 1.5) {
		float cracks = smoothstep(.024, .061, abs(surface_noise(uv*1.1 + broad*.23)-.48));
		pigment *= .85 + cracks*.2;
		base *= .75 + surface_noise(uv*.72)*.45;
	} else if (id > 1.5 && id < 2.5) {
		float tile = min(fract(uv.x*1.15), fract(uv.y*1.15));
		pigment *= mix(.53,1.,smoothstep(.012,.036,tile)) * (.85 + .15*surface_hash(floor(uv*1.15)));
	} else if (id > 2.5 && id < 3.5) {
		float seam = fract(p.y*2.05);
		pigment *= (.68 + stain*.56) * mix(.76,1.,smoothstep(.013,.065,seam));
		base *= .76 + .31*smoothstep(-.4,2.,p.y);
	} else if (id > 3.5 && id < 4.5) {
		float rust = smoothstep(.48,.75,stain + broad*.17);
		base = mix(base,vec3(.31,.15,.082),rust*.64);
		pigment += pow(fract(uv.y*6.),12.)*.10;
	} else if (id > 5.5 && id < 6.5) {
		vec2 weave = abs(fract(vec2(uv.x+uv.y,uv.x-uv.y)*4.2)-.5);
		if (min(weave.x,weave.y) > .065) discard;
	} else if (id > 6.5 && id < 7.5) {
		float ripple = sin(p.z*19. + sin(p.x*1.1 + TIME*.6)*2.1 + TIME*1.9);
		pigment += ripple*.075 + sin(p.z*5.2-p.x*.45 + TIME)*.095;
	} else if (id > 7.5 && id < 8.5) {
		pigment *= mix(.55,1.08,smoothstep(.03,.13,fract(uv.x*6.)));
	} else if (id > 12.5 && id < 14.5) {
		vec2 coarse = floor(uv*43.)/43.;
		float spall = surface_noise(coarse*3.1) + surface_noise(coarse*10.4)*.50 + fine*.12;
		float flake = smoothstep(.72,.79,spall);
		float lip = smoothstep(.68,.75,spall) - smoothstep(.77,.83,spall);
		float runs = surface_noise(vec2(coarse.x*15.3,coarse.y*.78)) * .66 + stain*.34;
		float damp = smoothstep(.46,.79,surface_noise(coarse*1.1) + broad*.24);
		float rust = smoothstep(.56,.76,runs + damp*.14);
		if (id < 13.5) {
			base = mix(base*1.22,vec3(.20,.183,.148),flake*.77);
			base = mix(base,vec3(.38,.178,.095),rust*.79);
			pigment = (.70 + fine*.37 + broad*.24 + lip*.39) * (1.-damp*.57);
		} else {
			vec2 tiling = fract(uv*1.37 + .026*surface_noise(uv*8.9));
			vec2 edge = min(tiling,1.-tiling);
			float joints = smoothstep(.009,.032,min(edge.x,edge.y));
			base = mix(base,vec3(.245,.128,.077),rust*.78);
			pigment = (.58 + fine*.43 + lip*.35) * mix(.26,1.,joints) * (1.-damp*.61);
		}
	}

	if (id == 19.0) {
		pigment *= .6 + .4 * surface_noise(p.xz * 34.);
	} else if (id == 20.0 || id == 21.0) {
		float damp = surface_noise(uv * vec2(1.7, 0.8)) * 0.58 + surface_noise(uv * 6.1) * 0.42;
		float exposed = smoothstep(0.61, 0.73, damp + fine * 0.12);
		vec3 plaster = id == 20.0 ? vec3(0.302, 0.236, 0.157) : vec3(0.346, 0.175, 0.078);
		float drips = surface_noise(uv * vec2(14.0, 0.64))*0.57 + damp*0.56;
		float rust = smoothstep(0.53,0.77,drips);
		float scale_rim = smoothstep(.56,.62,damp)-smoothstep(.65,.71,damp);
		base = mix(base, plaster, max(exposed*.81,rust*.87));
		pigment = (0.54 + fine * 0.19 + broad * 0.24 + scale_rim*.25) * (1.0 - 0.37 * damp);
	} else if (id == 22.0) {
		vec2 tile = fract(uv * 0.96);
		vec2 edge = min(tile, 1.0 - tile);
		float joint = smoothstep(0.006, 0.022, min(edge.x, edge.y));
		pigment = mix(0.42, 0.84 + broad * 0.19 + fine * 0.13, joint);
		pigment *= 0.79 + 0.25 * surface_noise(uv * 2.1);
	} else if (id == 23.0) {
		float pits = surface_noise(uv * 19.0);
		float corrosion = smoothstep(0.39, 0.74, stain * 0.49 + broad * 0.34 + pits * 0.44);
		float scar = smoothstep(0.63, 0.86, surface_noise(uv * vec2(8.0, 67.0)));
		base = mix(base, vec3(0.34, 0.151, 0.067), corrosion * 0.90);
		pigment = (0.62 + broad * 0.16 + fine * 0.20 + scar * 0.18) * (0.77 + pits * 0.23);
	} else if (id == 24.0) {
		vec2 pore_space = uv*36.0;
		pore_space.x += mod(floor(pore_space.y),2.0)*.5;
		vec2 cell = fract(pore_space)-.5;
		float hole = 1.0-smoothstep(.22,.38,length(cell*vec2(1.04,.89)));
		float crust = surface_noise(uv*8.6);
		base = mix(base*1.14,vec3(.078,.050,.028),hole*(.25+.74*smoothstep(.29,.64,crust)));
		pigment *= .66+crust*.40+fine*.21;
	} else if (id == 25.0) {
		vec2 panel = fract(uv * vec2(0.97,1.09));
		vec2 gap = min(panel,1.0-panel);
		float seam = smoothstep(.006,.026,min(gap.x,gap.y));
		float patches = surface_noise(uv*vec2(4.0,2.4))*.58 + surface_noise(uv*12.7)*.37 + fine*.12;
		float rust = smoothstep(.35,.68,patches);
		float buckle = smoothstep(.40,.47,patches)-smoothstep(.49,.54,patches);
		base = mix(base,vec3(.329,.139,.058),rust*.94);
		pigment = mix(.29, .62+fine*.28+buckle*.25, seam);
	} else if (id == 26.0) {
		vec2 pore_space = uv*12.0;
		vec2 pore_id = floor(pore_space);
		vec2 pitted = fract(pore_space)-vec2(.31+surface_hash(pore_id)*.34,.38+surface_hash(pore_id.yx+9.0)*.24);
		float pits = 1.0-smoothstep(.12,.36,length(pitted*vec2(.80,1.15)));
		float crust = surface_noise(uv*19.0);
		base *= 1.13+crust*.38;
		base = mix(base,vec3(.11,.075,.038),pits*smoothstep(.24,.62,surface_hash(pore_id+7.0)));
		pigment *= .69+fine*.24+crust*.24;
	}
	if (case_paint) {
		float scuff = surface_noise(uv*83.0);
		float streaks = surface_noise(uv*vec2(435.0,120.0));
		float worn = smoothstep(.67,.90,scuff*.66+streaks*.34);
		if (id == 29.0) {
			base = mix(base,vec3(.39,.24,.14),worn*.65);
			pigment = .78+broad*.14+fine*.14+streaks*.13;
		} else {
			base = mix(base,vec3(.57,.16,.10),worn*.81);
			pigment = .85+fine*.21;
		}
	}
	ALBEDO = base * pigment;
	ROUGHNESS = 0.94;
	if (id == 22.0) {
		ROUGHNESS = 0.78;
	}
	if (id == 5.0) {
		EMISSION = base * (.76 + pigment * .32) * room_emission;
	} else if (id == 27.0) {
		EMISSION = chest_lamp_on ? base*.34 : vec3(0.0);
	} else if (id == 28.0) {
		EMISSION = base*.42;
	} else if (id == 12.0 || id == 7.0) {
		float waves = sin(uv.x*15.+TIME*4.6+sin(uv.y*5.1-TIME*1.8)*1.8);
		float shine = smoothstep(.62,1.,waves*.64+sin(uv.y*16.+uv.x*5.-TIME*3.9)*.36);
		EMISSION = vec3(.07,.108,.099)*(.29+shine*.62)*room_emission;
	} else if (id == 15.0 || id == 19.0) {
		vec3 eye=normalize(CAMERA_POSITION_WORLD-world_position);
		float wet=pow(abs(dot(n,normalize(eye+vec3(-.43,.79,.43)))),13.);
		EMISSION=vec3(.092,.075,.070)*wet*.60*room_emission;
	} else if (id == 16.0) {
		EMISSION=base*.08*room_emission;
	} else if (character) {
		vec3 eye=normalize(CAMERA_POSITION_WORLD-world_position);
		float side=max(0.,dot(n,normalize(vec3(.62,.54,.56))));
		float rim=pow(1.-abs(dot(n,eye)),2.);
		EMISSION=base*vec3(.18,.19,.22)*(.48+side*.65+rim*.48);
		if (id==11.) {
			float glint=pow(max(0.,dot(n,normalize(eye+vec3(-.43,.79,.43)))),12.);
			EMISSION+=vec3(.27,.29,.30)*glint*(.25+base.g);
		}
		EMISSION *= room_emission;
	}
}
