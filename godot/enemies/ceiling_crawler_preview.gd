extends Node3D

const Station = preload("res://godot/station_game.gd")
const Crawler = preload("res://godot/enemies/station_ceiling_crawler.gd")
const FLOOR_Y := -2.75
# Durations are seconds. Positive distances move toward the camera.
const SHOTS := [
	["wait",.55,0.0], ["crawl",1.65,.23/.54], ["windup",.14,0.0],
	["drop",Station.CEILING_DROP_DURATION,.68], ["land",.47,0.0],
	["walk",1.65,1.08], ["strike",Station.MELEE_DURATION,0.0], ["idle",.42,0.0],
	["strike",Station.MELEE_DURATION,0.0], ["hit",.65,0.0], ["idle",.50,0.0],
	["climb",Station.CEILING_CLIMB_DURATION,0.0], ["rush",.38,.38*Station.CEILING_CHASE_SPEED],
	["death",1.85,0.0],
]

var model := Crawler.new()
var shot := 0
var elapsed := 0.0
var state := {"standing":false,"melee":-1.0,"stun":0.0,"drop":-1.0,"windup":0.0}

func _ready() -> void:
	model.rotation.y = PI
	model.position.z = 1.0
	add_child(model)

func _process(delta: float) -> void:
	while delta>0.000001:
		var duration: float = SHOTS[shot][1]
		var step := minf(delta,duration-elapsed)
		var action: String = SHOTS[shot][0]
		if action=="hit" and elapsed==0:
			model.react_to_hit(duration)
		elapsed += step
		delta -= step
		var travel: float = SHOTS[shot][2]*step/duration
		model.position.z += travel if action=="rush" else -travel
		state.melee = elapsed if action=="strike" else -1.0
		state.windup = duration-elapsed if action=="windup" else 0.0
		state.drop = elapsed if action=="drop" else -1.0
		state.stun = duration-elapsed if action=="hit" else 0.0
		state.climb = elapsed/duration if action=="climb" else -1.0
		if action=="drop":
			model.position.y = FLOOR_Y * pow(elapsed/duration,2)
		elif action=="land":
			state.standing = true
			model.position.y = FLOOR_Y
		elif action=="climb":
			state.standing = false
			model.rotation.y = lerpf(PI,0,smoothstep(0,.7,state.climb))
			model.position.y = lerpf(FLOOR_Y,0,smoothstep(.16,.91,state.climb))
		if action=="death":
			var fall := clampf((elapsed-.49)/.50,0,1)
			model.position.y = FLOOR_Y*fall*fall
			var phase := .27*elapsed/.49 if elapsed<.49 else .27+.38*fall if elapsed<.99 else .65+.35*clampf((elapsed-.99)/.55,0,1)
			model.play_death(phase,elapsed,true)
		else:
			model.sync_pose(state,travel,step,Station.CEILING_DROP_DURATION,Station.MELEE_DURATION,Station.MELEE_CONTACT)
		if elapsed>=duration:
			shot = (shot+1)%SHOTS.size()
			elapsed = 0.0
			if shot==0:
				model.queue_free()
				model = Crawler.new()
				model.rotation.y = PI
				model.position = Vector3(0,0,1.0)
				add_child(model)
				state.standing = false
	var descent := model.position.y/FLOOR_Y
	var focus := Vector3(0,lerpf(-.62,FLOOR_Y+.78,descent),model.position.z-.08)
	$Camera.position = focus + Vector3(2.85,lerpf(-.96,.28,descent),-3.35)
	$Camera.look_at(focus)
