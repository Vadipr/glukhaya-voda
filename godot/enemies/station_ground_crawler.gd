extends Node3D

const MODEL := preload("res://godot/enemies/crawler.tscn")
const Hurtbox := preload("res://godot/enemies/hurtbox.gd")
const Larvae := preload("res://godot/enemies/crawler_larvae.gd")
var art: Node3D = MODEL.instantiate()
var player: AnimationPlayer
var stride := 0.0
var idle_clock := 0.0
var hit_progress := 1.0
var hit_duration := .54
var swinging := false
var blade: StringName = &"slash_left"
var dying := false
var death_start: Array[Transform3D] = []
var death_clip: StringName
var bones: Skeleton3D
var shell_larvae: Node3D
var mask_larvae: Node3D

func _ready() -> void:
	art.rotation.y = PI
	add_child(art)
	bones = art.get_node("Skeleton3D")
	shell_larvae = attach_larvae("Shell",PackedVector3Array([
		Vector3(-.228,.423,-.034),Vector3(-.085,.488,.118),Vector3(.158,.453,.235),
		Vector3(.245,.390,.021),Vector3(.114,.466,-.108)]),Vector3.UP,5)
	mask_larvae = attach_larvae("Mask",PackedVector3Array([
		Vector3(-.076,-.023,-.159),Vector3(.012,.036,-.176),Vector3(.084,-.057,-.159),
		Vector3(-.019,-.120,-.158)]),Vector3.FORWARD,2)
	player = art.get_node("AnimationPlayer")
	player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	pose(&"idle",0)

func attach_larvae(bone_name: String, holes: PackedVector3Array, outward: Vector3, count: int) -> Node3D:
	var socket := BoneAttachment3D.new()
	bones.add_child(socket)
	socket.bone_name = bone_name
	var colony := Larvae.new()
	socket.add_child(colony)
	colony.setup(holes,outward,count)
	return colony

func bone_world(index: int) -> Transform3D:
	return bones.global_transform*bones.get_bone_global_pose(index)

func shot_head() -> Transform3D:
	return Hurtbox.volume(bone_world(1),Vector3(0,-.045,-.113),Vector3(.153,.174,.123))

func shot_body() -> Array[Transform3D]:
	var shell := bone_world(0)
	var volumes: Array[Transform3D] = [Hurtbox.volume(shell,Vector3(0,.204,.043),Vector3(.50,.29,.51))]
	for first in [2,5,8,11]:
		var radius := .140 if first<8 else .112
		var middle := bone_world(first+1).origin
		volumes.append(Hurtbox.limb(bone_world(first).origin,middle,radius))
		volumes.append(Hurtbox.limb(middle,bone_world(first+2).origin,radius*.73))
	return volumes

func shatter_head() -> void:
	bones.get_node("MaskMesh").hide()
	mask_larvae.hide()

func rupture() -> Vector3:
	bones.get_node("DorsalShell").hide()
	shell_larvae.hide()
	mask_larvae.hide()
	return bone_world(0)*Vector3(0,.25,.08)

func pose(clip: StringName,phase: float) -> void:
	if player.assigned_animation!=clip:
		player.play(clip)
	player.seek(clampf(phase,0,1),true)

func encounter_pose(time: float) -> void:
	shell_larvae.crawl(time)
	mask_larvae.crawl(time+.38)
	if time<6.27:
		pose(&"feeding",fposmod(time/1.26,1.0))
	else:
		pose(&"reveal",(time-6.27)/1.50)

func react_to_hit(duration: float) -> void:
	hit_progress = 0.0
	hit_duration = duration

func sync_pose(enemy: Dictionary, travel: float, dt: float, awake: bool, duration: float, contact_time: float) -> void:
	idle_clock += dt
	shell_larvae.crawl(idle_clock)
	mask_larvae.crawl(idle_clock+.38)
	hit_progress = minf(1,hit_progress+dt/hit_duration)
	if not awake:
		pose(&"feeding",fposmod(idle_clock/1.26,1.0))
		return
	if enemy.melee>=0:
		if not swinging:
			blade = &"slash_right" if blade==&"slash_left" else &"slash_left"
		swinging = true
		var contact := player.get_animation(blade).get_marker_time(&"contact")
		var time: float = remap(enemy.melee,0,contact_time,0,contact) if enemy.melee<=contact_time else remap(enemy.melee,contact_time,duration,contact,1)
		pose(blade,time)
		return
	swinging = false
	if hit_progress<1 and enemy.stun>0:
		pose(&"recoil",hit_progress)
	elif travel>.0001 and enemy.stun<=0:
		stride = fposmod(stride+travel/.80,1.0)
		pose(&"skitter",stride)
	else:
		pose(&"idle",fposmod(idle_clock/2.5,1.0))

func collapse(age: float) -> void:
	if not dying:
		for i in bones.get_bone_count():
			death_start.append(bones.get_bone_pose(i))
		dying = true
		death_clip = [&"collapse_back",&"collapse_left",&"collapse_right"].pick_random()
	pose(death_clip,age/1.53)
	if age<.18:
		for i in bones.get_bone_count():
			bones.set_bone_pose(i,death_start[i].interpolate_with(bones.get_bone_pose(i),smoothstep(0,.18,age)))
