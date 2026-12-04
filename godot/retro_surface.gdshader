shader_type spatial;
render_mode cull_disabled, diffuse_lambert, specular_disabled;

varying vec3 world_position;
varying vec4 surface_color;

float grain(vec3 p) {
	return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}

void vertex() {
	world_position = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	surface_color = COLOR;
}

void fragment() {
	float speck = grain(floor(world_position * 82.0));
	float large = grain(floor(world_position * 8.0));
	float streak = grain(floor(world_position * vec3(36.0, 3.0, 36.0)));
	float material_id = floor(surface_color.a * 31.0 + 0.5);
	vec3 base = surface_color.rgb * (0.73 + speck * 0.31 + large * 0.14);
	if (material_id == 13.0 || material_id == 4.0) {
		base = mix(base, base * vec3(1.34, 0.75, 0.51), step(0.61, streak) * 0.65);
	}
	ALBEDO = base;
	ROUGHNESS = 0.94;
	if (material_id == 5.0) {
		EMISSION = base * 0.37;
	}
}
