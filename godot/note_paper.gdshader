shader_type canvas_item;

float grain(vec2 p) {
	return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);
}

float mottling(vec2 p) {
	vec2 i=floor(p), f=fract(p);
	f=f*f*(3.0-2.0*f);
	return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),
		mix(grain(i+vec2(0,1)),grain(i+vec2(1)),f.x),f.y);
}

void fragment() {
	vec2 size=vec2(402.,442.);
	vec2 p=UV*size;
	float edge=min(min(p.x,size.x-p.x),min(p.y,size.y-p.y));
	float pulp=mottling(p*.065)*.55+mottling(p*.21)*.45;
	float wear=(1.-smoothstep(1.,23.,edge))*(.18+pulp*.62);
	float stain=smoothstep(.57,.89,mottling(p*.014)+wear*.27);
	vec3 paper=mix(vec3(.942,.923,.852),vec3(.65,.55,.375),wear*.65+stain*.21);
	paper+=(pulp-.5)*.064+(grain(floor(p))-.5)*.034;
	float fold=abs(p.y-(size.y*.57+p.x*.027));
	paper-=.043*(1.-smoothstep(.0,1.9,fold));
	// Each rule sits just below a handwritten baseline.
	float line=abs(mod(p.y-94.+14.,28.)-14.);
	paper=mix(paper,vec3(.43,.50,.53),(1.-smoothstep(.28,.92,line))*.35);
	float margin=1.-smoothstep(.35,1.05,abs(p.x-28.));
	paper=mix(paper,vec3(.62,.31,.29),margin*.29);
	float ragged=.65+1.55*grain(floor(p*.45));
	COLOR=vec4(paper,smoothstep(ragged,ragged+.72,edge));
}
