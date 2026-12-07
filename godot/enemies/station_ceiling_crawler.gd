extends Node3D
## The station owns movement and collision. Sample the model on the same clock
## so pausing, a blocked lunge, and a death mid-jump preserve the visible pose.

const MODEL := preload("res://godot/enemies/ceiling_crawler.tscn")
const Hurtbox := preload("res://godot/enemies/hurtbox.gd")
var art: Node3D = MODEL.instantiate()
var player: AnimationPlayer
var joints: Array[Node3D] = []
var death_pose: Array[Transform3D] = []
var settled := false
var idle_time := 0.0
var distance_walked := 0.0
var was_standing := false
var land_time := 1.0
var hit_time := 1.0
var hit_duration := .38
var was_striking := false
var strike_clip: StringName = &"floor_strike_left"

func _ready() -> void:
	art.rotation.y = PI # Model looks down -Z; the station uses +Z for heading.
	add_child(art)
	player = art.get_node("AnimationPlayer")
	player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	for node in art.find_children("*","Node3D",true,false):
		if not node is MeshInstance3D:
			joints.append(node)
	sample_pose("ceiling_idle",0)

func sample_pose(clip: StringName, time: float) -> void:
	if player.assigned_animation != clip:
		player.play(clip)
	player.seek(time,true)

func shot_head() -> Transform3D:
	var mask: Node3D = art.get_node("Body/Mask")
	return Hurtbox.volume(mask.global_transform,Vector3(.021,-.156,-.202),Vector3(.150,.196,.139))

func shot_body() -> Array[Transform3D]:
	var torso: Node3D = art.get_node("Body")
	var volumes: Array[Transform3D] = [
		Hurtbox.volume(torso.global_transform,Vector3(0,-.013,-.19),Vector3(.212,.137,.282)),
		Hurtbox.volume(torso.global_transform,Vector3(0,.022,.28),Vector3(.170,.124,.27))
	]
	for side in ["Left","Right"]:
		var arm: Node3D = torso.get_node(side+"Shoulder")
		var elbow: Node3D = arm.get_node("Forearm")
		var hip: Node3D = torso.get_node(side+"Hip")
		var knee: Node3D = hip.get_node("Knee")
		var foot: Node3D = knee.get_node("Foot")
		volumes.append(Hurtbox.limb(arm.global_position,elbow.global_position,.070))
		volumes.append(Hurtbox.limb(elbow.global_position,elbow.to_global(Vector3(0,-.28,-.05)),.064))
		volumes.append(Hurtbox.limb(hip.global_position,knee.global_position,.091))
		volumes.append(Hurtbox.limb(knee.global_position,foot.global_position,.072))
	return volumes

func shatter_head() -> void:
	art.get_node("Body/Mask/PorcelainHood").hide()

func capture_pose() -> Array[Transform3D]:
	var result: Array[Transform3D] = []
	for joint in joints:
		result.append(joint.transform)
	return result

func blend_from(source: Array[Transform3D], weight: float) -> void:
	for i in joints.size():
		joints[i].transform = source[i].interpolate_with(joints[i].transform,weight)

func play_death(phase: float,age: float,airborne: bool) -> void:
	if settled:
		return
	if death_pose.is_empty():
		death_pose = capture_pose()
	sample_pose(&"ceiling_death" if airborne else &"floor_death",phase)
	if age<.18:
		blend_from(death_pose,smoothstep(0,.18,age))
	settled = phase>=1

func react_to_hit(duration: float) -> void:
	hit_time = 0.0
	hit_duration = duration

func sync_pose(enemy: Dictionary, travel: float, dt: float, drop_duration: float, melee_duration: float, contact_time: float) -> void:
	var torso: Node3D = art.get_node("Body")
	idle_time += dt
	if enemy.standing and not was_standing:
		land_time = 0
		distance_walked = 0
	else:
		land_time = minf(1,land_time+dt/.36)
	if enemy.stun<=0 and enemy.drop<0:
		distance_walked += travel
	was_standing = enemy.standing
	hit_time = minf(1,hit_time+dt/hit_duration)
	if enemy.melee>=0 and not was_striking:
		strike_clip = &"floor_strike" if strike_clip==&"floor_strike_left" else &"floor_strike_left"
	was_striking = enemy.melee>=0
	if enemy.get("climb",-1.0)>=0:
		sample_pose(&"climb",enemy.climb)
	elif enemy.drop>=0 or enemy.windup>0 and not enemy.standing:
		var progress := clampf(enemy.drop/drop_duration,0,1)
		var t := .28+.72*progress if enemy.drop>=0 else .28*clampf(1-enemy.windup/.14,0,1)
		sample_pose("pounce",t)
		# The physics actor already advances along the jump trajectory.
		torso.position = Vector3(0,-.27,.12)
		if progress>.50:
			var airborne := capture_pose()
			sample_pose("floor_idle",0)
			blend_from(airborne,smoothstep(.50,1,progress))
	elif enemy.standing:
		if enemy.melee>=0:
			var contact := player.get_animation(strike_clip).get_marker_time(&"contact")
			var time: float = remap(enemy.melee,0,contact_time,0,contact) if enemy.melee<=contact_time else remap(enemy.melee,contact_time,melee_duration,contact,1)
			sample_pose(strike_clip,clampf(time,0,1))
		elif hit_time<1:
			sample_pose("floor_hit",hit_time)
		elif land_time<1:
			sample_pose("land",land_time)
		elif travel>.0001 and enemy.stun<=0:
			var rush := smoothstep(2.15,3.8,travel/maxf(dt,.001))
			sample_pose("floor_walk",fposmod(distance_walked/lerpf(1.08,1.24,rush),1.0))
			torso.rotate_object_local(Vector3.RIGHT,-.21*rush)
		else:
			sample_pose("floor_idle",fposmod(idle_time,1.0))
	elif travel>.0001:
		var sprint := travel/maxf(dt,.001)>2.0
		var clip := &"ceiling_sprint" if sprint else &"ceiling_crawl"
		var stride := (.23/.54)*(2.8 if sprint else 1.0)
		sample_pose(clip,fposmod(distance_walked/stride,1.0)*player.get_animation(clip).length)
	else:
		sample_pose("ceiling_idle",fposmod(idle_time,player.get_animation("ceiling_idle").length))
	if hit_time<1 and not enemy.standing and enemy.drop<0:
		var kick := smoothstep(0,.13,hit_time)*(1-smoothstep(.16,1,hit_time))
		var mask: Node3D = torso.get_node("Mask")
		mask.rotate_object_local(Vector3.RIGHT,-.30*kick)
		mask.rotate_object_local(Vector3.UP,.24*kick)
