shader_type canvas_item;
render_mode unshaded;

uniform sampler2D game_frame : hint_screen_texture, filter_linear, repeat_disable;

float grain(vec2 pixel) {
	vec3 value = fract(vec3(pixel.xyx) * 0.1031);
	value += dot(value,value.yzx+33.33);
	return fract((value.x+value.y)*value.z)-0.5;
}

void fragment() {
	vec3 scene = texture(game_frame,SCREEN_UV).rgb;
	float luma = dot(scene,vec3(.2126,.7152,.0722));
	float texture_grain = grain(floor(FRAGCOORD.xy)+vec2(17.0,43.0)*floor(TIME*24.0));
	COLOR = vec4(clamp(scene+texture_grain*.069*smoothstep(.018,.28,luma),0.0,1.0),1.0);
}
