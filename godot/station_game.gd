extends Node3D

const SAVE_PATH = "user://station_save.json"
const MAX_AMMO = 10
const HIT_GAP = 1.12
const AIM_SPEED = .75
const MELEE_DURATION = .72
const MELEE_CONTACT = .38
const ENEMY_RECOVERY = 1.0
const AMBIENT_LOOP_END = 131.80
const ENCOUNTER_LOOP_END = 122.0
const AMBIENT_GAIN = -5.0
const ENCOUNTER_GAIN = -2.0
const Hud = preload("res://godot/station_hud.gd")
const CeilingCrawler = preload("res://godot/enemies/station_ceiling_crawler.gd")
const GroundCrawler = preload("res://godot/enemies/station_ground_crawler.gd")
const CreatureEffects := preload("res://godot/enemies/creature_effects.gd")
const CEILING_DROP_DURATION := .48
const CEILING_CLIMB_DISTANCE := 4.5
const CEILING_CLIMB_DURATION := .90
const CEILING_CHASE_SPEED := 5.6
const CEILING_POUNCE_RANGE := 2.12
const SURFACE = preload("res://godot/retro_surface.gdshader")
const RETRO_FRAME = preload("res://godot/retro_frame.gdshader")
const RUN_STRIDE = 2.96 # Metres per full cycle in hero_model.cjs.
const WALK_STRIDE = 1.30
const BACK_STRIDE = .92
const RUN_FRAMES = 24
const WALK_FRAMES = 12
const AIM_FRAMES = 12
const RELOAD_DURATION = 1.31
const COUGH_DURATION := .83
const RELOAD_GAIT_SAMPLES := 10
const RETREAT_DURATION = 1.5
const REACTION_SPEED = .64
const SHOT_FLINCH = .38
const ENTRY_STUN_RESIST = 1.55
const HERO_LIGHT_LAYER = 1 << 19
const DESK_NOTE = "По непонятным причинам отключения электричества участились. Насос обесточен. В щитке возле рычага перегорела пробка. До замены пробки подвал закрыт."
const ENGINEER_NOTE = "Уже который день не могу выяснить причину перегрузки. Постоянно перегорают пробки. Пробовал вызвать инженеров снизу по рации, но сигнал не доходит. Забыл этот чёртов усилитель в подвале. Почему руководство не купило рации помощнее?\n\nМл. инженер Семён Филиппов"
const SOUNDS = {
	"amp_line":"story/amp-pickup.wav", "radio_call":"story/radio-call.wav",
	"shot": "player/pistol-shot.mp3", "pickup": "player/pickup.mp3",
	"step": "player/hero-step.wav",
	"door": "res://godot/door-open-trimmed.wav", "spark": "environment/powerful-spark-sound.mp3",
	"pump": "environment/diesel-generator.mp3", "water": "environment/Sound_15756.mp3",
	"rummage": "monsters/leonard2.wav", "attack": "monsters/gargle11.wav",
	"hurt": "monsters/hurt6.wav", "death": "monsters/dying3.wav",
	"radio": "radio/walkie-talkie-noise.mp3",
	"ambient": "music/station-ambient.wav", "combat": "music/Industrial horror ambient playlist.mp3",
	"idle": "monsters/breathing3.wav", "crawl": "monsters/gargle9.wav"
}

var layout: Dictionary
var meshes: Dictionary = {}
var material := ShaderMaterial.new()
var scene_shapes := PackedInt32Array()
var world := Node3D.new()
var room_geometry: Dictionary = {}
var pursuit_zones: Dictionary[String,String] = {}
var pursuit_waypoints: Dictionary = {}
var drawn_area := ""
var actors := Node3D.new()
var body := CharacterBody3D.new()
var hero := MeshInstance3D.new()
var camera := Camera3D.new()
var beam := SpotLight3D.new()
var water_node: MeshInstance3D
var basement_water: MeshInstance3D
var radio_belt: MeshInstance3D
var sky_light: DirectionalLight3D
var entry_window_light: SpotLight3D
var pump_audio: AudioStreamPlayer3D
var drain_audio: Node
var control_node: MeshInstance3D
var pump_rotor: MeshInstance3D
var hand_fuse: MeshInstance3D
var panel_sparks: CPUParticles3D
var hud: CanvasLayer
var state: Dictionary = {}
var doors: Array = []
var props: Dictionary = {}
var interactables: Array = []
var monsters: Array = []
var streams: Dictionary = {}
var music: Dictionary = {}
var lamp_nodes: Array = []
var mains_on := false
var blood_traces: Array = []
var view_mode := "title"
var area := "yard"
var camera_area := ""
var nearby: Dictionary = {}
var scene: Dictionary = {}
var yaw := 0.0
var drawn := false
var title_eye := Vector3(6.6,3.8,5.9)
var title_target := Vector3(0,2.4,12.6)
var move_phase := 0.0
var run_weight := 0.0
var gait_weight := 0.0
var travel_speed := 0.0
var stepping_back := false
var active_run_shapes := PackedInt32Array()
var active_reload_shapes := PackedInt32Array()
var rot_clouds: Array[Dictionary] = []
var poison_tick := 0.0
var cough_time := -1.0
var cough_gap := 0.0
var look_yaw := 0.0
var look_pitch := -.10
var camera_pivot := Vector3.ZERO
var camera_arm := 0.0
var shoulder_offset := .52
var camera_probe := SphereShape3D.new()
var travel_velocity := Vector3.ZERO
var step_count := 0
var hurt := 0.0
var hurt_push := Vector3.ZERO
var muzzle_flash: Node3D
var muzzle_light: OmniLight3D
var retch_particles: CPUParticles3D
var dialogue_finished := Callable()
var recoil := 0.0
var reload_time := -1.0
var pipe_attack := "pipe_thrust"
var swing := -1.0
var death_time := 0.0
var checkpoint := {}
var finisher := {}
var detached_head: MeshInstance3D
const FINISHER_CONTACT := .64
const DEATH_POSE_END := 4.4
const DEATH_FADE := 1.15
var score_mix := 0.0
var score_level := 0.0
var noticed := false
var machine_exit_notice := 0.0

func _ready() -> void:
	layout = JSON.parse_string(FileAccess.get_file_as_string("res://godot/generated/station.json"))
	build_pursuit_zones()
	material.shader = SURFACE
	_load_meshes()
	add_child(world)
	add_child(actors)
	_make_environment()
	_make_geometry()
	_make_player()
	_make_combat_effects()
	_load_sounds()
	var frame_layer := CanvasLayer.new()
	frame_layer.layer = 0
	add_child(frame_layer)
	var retro := ColorRect.new()
	retro.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var frame_material := ShaderMaterial.new()
	frame_material.shader = RETRO_FRAME
	retro.material = frame_material
	frame_layer.add_child(retro)
	retro.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hud = Hud.new()
	hud.process_mode = Node.PROCESS_MODE_ALWAYS
	add_child(hud)
	hud.setup(self)
	show_title()

func _load_meshes() -> void:
	var packed: PackedScene = load("res://godot/generated/station.glb")
	var models := packed.instantiate()
	for child in models.get_children():
		if child is MeshInstance3D:
			meshes[String(child.name)] = child.mesh
	models.free()

func v(point: Array) -> Vector3:
	return Vector3(float(point[0]), float(point[1]), float(point[2]))

func spot(id: String) -> Vector3:
	var p: Dictionary = layout.spot[id]
	return Vector3(p.x, p.get("y", 0), p.z)

func model(id: String, parent: Node3D, at := Vector3.ZERO) -> MeshInstance3D:
	var node := MeshInstance3D.new()
	node.mesh = meshes.get(id)
	node.material_override = material
	node.position = at
	parent.add_child(node)
	return node

func set_frame(node: Node3D, id: String) -> void:
	if node is MeshInstance3D and meshes.has(id) and node.mesh != meshes[id]:
		node.mesh = meshes[id]

func _make_environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("#282922")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#b7ad94")
	env.ambient_light_energy = .24
	env.fog_enabled = true
	env.fog_light_color = Color("#292922")
	env.fog_density = .058
	var root := WorldEnvironment.new()
	root.environment = env
	add_child(root)
	sky_light = DirectionalLight3D.new()
	sky_light.rotation_degrees = Vector3(-44, 35, 0)
	sky_light.light_energy = .075
	add_child(sky_light)

func floor_height(x: float, z: float) -> float:
	var room := room_at(x, z)
	if room.begins_with("b1_"):
		var bed := float(layout.lowerBed)
		if room=="b1_entry" and absf(x-104.5)<=1.05 and z>=.27 and z<3.51:
			return bed+1.35*(3.51-z)/3.24
		if room=="b1_stairs":
			var i := clampi(roundi((z-10.85)/.97),0,8)
			if absf(x-(118.0+i*.39))<=1.075 and absf(z-(10.85+i*.97))<=.52:
				return bed-1.35+1.35*clampf((z-10.33)/8.67,0.0,1.0)
			return bed-1.35
		return bed
	if room == "basement":
		return -float(layout.steps.count) * float(layout.steps.rise)
	if room == "stairs":
		var level := (x-stair_ramp_start())/float(layout.steps.run)
		return -clampf(level, 0, float(layout.steps.count)) * float(layout.steps.rise)
	return 0.0

func stair_ramp_start() -> float:
	return float(layout.steps.start)-float(layout.steps.run)*.5

func room_at(x: float, z: float) -> String:
	for id in layout.rooms:
		var b: Array = layout.rooms[id].bounds
		if x >= b[0] and x <= b[1] and z >= b[2] and z <= b[3]:
			return id
	return area

func build_pursuit_zones() -> void:
	for id: String in layout.rooms:
		pursuit_zones[id] = id
	for gate: Dictionary in layout.doors:
		if not gate.get("open",false):
			continue
		var first := pursuit_zones[gate.rooms[0]]
		var second := pursuit_zones[gate.rooms[1]]
		for id in pursuit_zones:
			if pursuit_zones[id]==second:
				pursuit_zones[id] = first
	for gate: Dictionary in layout.doors:
		if not gate.get("open",false):
			continue
		var group := pursuit_zones[gate.rooms[0]]
		var points: Array = pursuit_waypoints.get_or_add(group,[])
		for side in [-.73,.73]:
			var point := gate_point(gate,(gate.from+gate.to)*.5,side,0.0)
			points.append(Vector2(point.x,point.z))
	var workshop: Array = pursuit_waypoints.get_or_add(pursuit_zones["pump"],[])
	for point: Array in layout.workshop.get("chaseWaypoints",[]):
		workshop.append(Vector2(point[0],point[1]))

func pursuit_zone(point: Vector3) -> String:
	return pursuit_zones[room_at(point.x,point.z)]

func box_collider(parent: Node3D, location: Vector3, size: Vector3, name_hint := "") -> StaticBody3D:
	var collider := StaticBody3D.new()
	if not name_hint.is_empty():
		collider.name = name_hint
	parent.add_child(collider)
	collider.position = location
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = size
	shape.shape = box
	collider.add_child(shape)
	return collider

func slab(b: Array, bottom: float, height: float) -> void:
	box_collider(world, Vector3((b[0]+b[1])* .5, bottom+height*.5, (b[2]+b[3])*.5),
		Vector3(b[1]-b[0], height, b[3]-b[2]))

func make_stair_floor(bounds: Array) -> void:
	var start := stair_ramp_start()
	var finish := start+float(layout.steps.count)*float(layout.steps.run)
	var landing := -float(layout.steps.count)*float(layout.steps.rise)
	slab([bounds[0],start,bounds[2],bounds[3]],-.20,.20)
	slab([finish,bounds[1],bounds[2],bounds[3]],landing-.20,.20)
	# Keep the visible treads, with a continuous walking surface through their centres.
	var ramp := StaticBody3D.new()
	ramp.name = "BasementStairRamp"
	world.add_child(ramp)
	var points := PackedVector3Array()
	for z: float in [bounds[2],bounds[3]]:
		points.append(Vector3(start,0,z))
		points.append(Vector3(finish,landing,z))
		points.append(Vector3(start,landing-.20,z))
		points.append(Vector3(finish,landing-.20,z))
	var slope := ConvexPolygonShape3D.new()
	slope.points = points
	var collider := CollisionShape3D.new()
	collider.shape = slope
	ramp.add_child(collider)

func colored_box(parent: Node3D, at: Vector3, size: Vector3, color: Color) -> MeshInstance3D:
	var node := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = size
	var finish := StandardMaterial3D.new()
	finish.albedo_color = color
	finish.roughness = .89
	box.material = finish
	node.mesh = box
	node.position = at
	parent.add_child(node)
	return node

func basement_ramp(low: Vector3, high: Vector3, width: float, base: float) -> void:
	var vertices := PackedVector3Array()
	for center in [low,high]:
		for side in [-.5,.5]:
			var edge: Vector3 = center+Vector3.RIGHT*width*side
			vertices.append(edge)
			vertices.append(Vector3(edge.x,base,edge.z))
	var hull := ConvexPolygonShape3D.new()
	hull.points = vertices
	var shape := CollisionShape3D.new()
	shape.shape = hull
	var solid := StaticBody3D.new()
	world.add_child(solid)
	solid.add_child(shape)

func _make_geometry() -> void:
	for id in layout.rooms:
		var room_node := Node3D.new()
		world.add_child(room_node)
		room_geometry[id] = room_node
		var room_layer := 1 << room_geometry.size()
		room_node.set_meta("light_layer",room_layer)
		for suffix in ["_props", "_full", "_power"]:
			var key: String = id + suffix
			if meshes.has(key):
				var node := model(key, room_node)
				node.layers = room_layer
				if suffix == "_power":
					lamp_nodes.append(node)
		var b: Array = layout.rooms[id].bounds
		match id:
			"stairs": make_stair_floor(b)
			"basement": slab(b, -float(layout.steps.count)*float(layout.steps.rise)-.20,.20)
			_:
				var base := float(layout.lowerBed) if String(id).begins_with("b1_") else 0.0
				slab(b,base-1.55 if id=="b1_stairs" else base-.2,.2)
	var bed := float(layout.lowerBed)
	basement_ramp(Vector3(104.5,bed,3.51),Vector3(104.5,bed+1.35,.27),2.1,bed-.05)
	basement_ramp(Vector3(117.80,bed-1.35,10.33),Vector3(121.35,bed,19.01),2.15,bed-1.40)
	# Continuous pavement beneath the threshold and a collision shell behind the facade.
	slab([-6.83,6.83,.56,13.46],-.19,.18)
	slab([-6.83,-.95,12.70,13.40],0,4.52)
	slab([.95,6.83,12.70,13.40],0,4.52)
	slab([-.97,.97,12.53,13.59],-.21,.21)
	slab([-6.83,6.83,.57,.76],0,2.15)
	slab([-7.10,-6.84,.64,13.0],0,2.1)
	slab([6.84,7.10,.64,13.0],0,2.1)
	for b: Array in layout.walls:
		slab(b, -1.65 if b[0]<3.56 and b[2]>41 else 0.0, 4.7)
	for b: Array in layout.obstacles:
		var room := room_at((b[0]+b[1])*.5,(b[2]+b[3])*.5)
		slab(b, -1.56 if room=="basement" else 0.0, 1.18)
	for wall: Dictionary in layout.slantedWalls:
		box_collider(world,v(wall.at),v(wall.size)).rotation.y = wall.yaw
	for b: Array in layout.supports:
		slab(b,b[4],b[5])
	close_yard_gaps()
	for gate: Dictionary in layout.doors:
		if gate.get("open", false):
			continue
		var width: float = gate.to-gate.from
		var axis: bool = gate.axis=="x"
		var single_leaf: bool = gate.get("marked",false)
		var leaf_count := 1 if single_leaf else 2
		var leaves: Array[Node3D] = []
		for side in leaf_count:
			var hinge := Node3D.new()
			world.add_child(hinge)
			hinge.position = gate_point(gate,gate.from+.022 if side==0 else gate.to-.022,0,.033)
			var leaf := "door_steel_single" if single_leaf else "door_leaf" if side==0 else "door_leaf_mirrored"
			var art := model(leaf,hinge)
			art.rotation.y = -PI*.5 if axis else 0.0
			art.scale.x = (width-.045)/leaf_count/.98
			leaves.append(hinge)
		var size := Vector3(.144,2.14,width-.036) if axis else Vector3(width-.036,2.14,.144)
		var blocker := box_collider(world,gate_point(gate,(gate.from+gate.to)*.5,0,1.08),size)
		doors.append({"gate":gate,"leaves":leaves,"body":blocker})
	water_node = model("basin_surface",room_geometry["stairs"])
	basement_water = model("basin_surface",room_geometry["basement"])
	update_water(-.63,true)
	make_ceiling_lights()
	make_window_light()
	control_node = model("controls",world)
	pump_rotor = model("pump_rotor",room_geometry["pump"],v(layout.workshop.rotor))
	make_panel_sparks()
	sync_machine_door()

func show_room_geometry(id: String) -> void:
	if drawn_area==id:
		return
	drawn_area = id
	update_room_atmosphere()
	var visible_rooms: Array = [id]
	for gate: Dictionary in layout.doors:
		if gate.rooms.has(id):
			for neighbour in gate.rooms:
				if not visible_rooms.has(neighbour):
					visible_rooms.append(neighbour)
	for room in room_geometry:
		room_geometry[room].visible = visible_rooms.has(room) or pursuit_zones[room]==pursuit_zones[id]

func make_panel_sparks() -> void:
	panel_sparks = CPUParticles3D.new()
	panel_sparks.emitting = false
	panel_sparks.one_shot = true
	panel_sparks.amount = 18
	panel_sparks.lifetime = .39
	panel_sparks.explosiveness = .92
	panel_sparks.position = Vector3(4.16,1.43,25.79)
	panel_sparks.direction = Vector3(0,.26,1)
	panel_sparks.spread = 58.0
	panel_sparks.gravity = Vector3(0,-5.7,0)
	panel_sparks.initial_velocity_min = .7
	panel_sparks.initial_velocity_max = 2.8
	var spark := BoxMesh.new()
	spark.size = Vector3(.012,.012,.061)
	var glow := StandardMaterial3D.new()
	glow.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	glow.albedo_color = Color("#ffc36a")
	glow.emission_enabled = true
	glow.emission = Color("#ff8c35")
	spark.material = glow
	panel_sparks.mesh = spark
	world.add_child(panel_sparks)

func sync_machine_door() -> void:
	var opened: bool = not state.get("entered_pump",false) and not state.get("encounter",false)
	for door: Dictionary in doors:
		if door.gate.rooms.has("pump"):
			door_opening(door,.21 if opened else 0.0,-1.0)

func close_yard_gaps() -> void:
	for side in [-1.0,1.0]:
		var position := Vector3(side*6.53,1.04,12.92)
		var parent: Node3D = room_geometry["yard"]
		var size := Vector3(.94,2.08,.14)
		colored_box(parent,position,size,Color("#344137"))
		for offset in [-.45,.45]:
			colored_box(parent,position+Vector3(offset,.04,0),Vector3(.080,2.19,.21),Color("#614b35"))
		for y in [-.90,.73]:
			colored_box(parent,position+Vector3(0,y,-.089),Vector3(.96,.078,.069),Color("#70573d"))
		box_collider(world,position,size,"FenceReturn")

func door_opening(record: Dictionary, amount: float, swing_sign: float) -> void:
	var direction := swing_sign*(1.0 if record.gate.axis=="x" else -1.0)
	for i in record.leaves.size():
		record.leaves[i].rotation.y = amount*direction*(1.0 if i==0 else -1.0)

func is_on_station(point: Vector3) -> bool:
	if absf(point.x)<1.02 and point.z>=12.60 and point.z<=13.58:
		return true
	for room: Dictionary in layout.rooms.values():
		var b: Array = room.bounds
		if point.x>=b[0]-.05 and point.x<=b[1]+.05 and point.z>=b[2]-.10 and point.z<=b[3]+.05:
			return true
	return false

func gate_point(gate: Dictionary, along: float, across: float, height: float) -> Vector3:
	var y: float = gate.get("y",0.0)+height
	return Vector3(gate.at+across,y,along) if gate.axis=="x" else Vector3(along,y,gate.at+across)

func _make_player() -> void:
	camera_probe.radius = .17
	body.collision_layer = 2
	body.collision_mask = 5
	body.floor_snap_length = .30
	body.floor_max_angle = deg_to_rad(52)
	var shape := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.height = 1.68
	capsule.radius = .25
	shape.shape = capsule
	shape.position.y = .84
	body.add_child(shape)
	add_child(body)
	body.add_child(hero)
	hero.material_override = material
	hero.layers = HERO_LIGHT_LAYER
	hand_fuse = model("fuse",body)
	hand_fuse.hide()
	radio_belt = model("belt_radio",body,Vector3(.223,.963,-.035))
	radio_belt.layers = HERO_LIGHT_LAYER
	radio_belt.hide()
	camera.fov = 58
	camera.near = .055
	camera.current = true
	add_child(camera)
	beam.position = Vector3(-.112,1.30,.30)
	beam.basis = Basis.looking_at(Vector3(0,-.16,1),Vector3.UP)
	beam.light_color = Color("#fff0cb")
	beam.light_energy = 7.8
	beam.spot_range = 18
	beam.spot_angle = 40
	beam.spot_angle_attenuation = 1.26
	beam.spot_attenuation = .52
	# A shadow map on the room's double-sided, coplanar trim produces dark stripes.
	# Aim and vision still use the solid walls for occlusion.
	beam.shadow_enabled = false
	beam.light_cull_mask = 0xfffff & ~HERO_LIGHT_LAYER
	body.add_child(beam)

func _make_combat_effects() -> void:
	muzzle_flash = Node3D.new()
	add_child(muzzle_flash)
	var glow := StandardMaterial3D.new()
	glow.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	glow.cull_mode = BaseMaterial3D.CULL_DISABLED
	glow.albedo_color = Color("#ffc967")
	glow.emission_enabled = true
	glow.emission = Color("#ffc967")
	var burst := ImmediateMesh.new()
	burst.surface_begin(Mesh.PRIMITIVE_TRIANGLES,glow)
	for turn in [0.0,PI/3.0,PI*2.0/3.0]:
		for p in [Vector3(-.085,0,.03),Vector3(0,0,.32),Vector3(.085,0,.03),
			Vector3(.085,0,.03),Vector3(0,0,-.08),Vector3(-.085,0,.03)]:
			burst.surface_add_vertex(p.rotated(Vector3.BACK,turn))
	burst.surface_end()
	var flare := MeshInstance3D.new()
	flare.mesh = burst
	muzzle_flash.add_child(flare)
	muzzle_light = OmniLight3D.new()
	muzzle_light.light_color = Color("#ffc377")
	muzzle_light.light_energy = 4.0
	muzzle_light.omni_range = 4.3
	muzzle_flash.add_child(muzzle_light)
	muzzle_flash.hide()
	retch_particles = CPUParticles3D.new()
	retch_particles.emitting = false
	retch_particles.one_shot = true
	retch_particles.amount = 32
	retch_particles.lifetime = .52
	retch_particles.explosiveness = .38
	retch_particles.local_coords = false
	retch_particles.direction = Vector3(0,-.66,1)
	retch_particles.gravity = Vector3(0,-8.6,0)
	retch_particles.spread = 20.0
	retch_particles.initial_velocity_min = .7
	retch_particles.initial_velocity_max = 1.7
	retch_particles.scale_amount_min = .36
	retch_particles.scale_amount_max = 1.0
	var drop := SphereMesh.new()
	drop.radius = .033
	drop.height = .05
	drop.radial_segments = 5
	drop.rings = 2
	var fluid := StandardMaterial3D.new()
	fluid.albedo_color = Color("#8c7843")
	drop.material = fluid
	retch_particles.mesh = drop
	add_child(retch_particles)

func flash_muzzle(high: bool) -> void:
	var local := v(layout.muzzles.high if high else layout.muzzles.level)
	var heading := Vector3(sin(yaw),.34 if high else -.11,cos(yaw))
	muzzle_flash.position = body.position+local.rotated(Vector3.UP,yaw)
	muzzle_flash.basis = Basis.looking_at(heading,Vector3.UP,true)
	muzzle_flash.show()
	var decay := create_tween()
	decay.tween_property(muzzle_flash,"scale",Vector3.ONE*.26,.069).from(Vector3.ONE)
	decay.tween_callback(muzzle_flash.hide)

func _load_sounds() -> void:
	for id in SOUNDS:
		var source: String = SOUNDS[id]
		var path := source if source.begins_with("res://") else "res://assets/audio/" + source
		streams[id] = load(path) if ResourceLoader.exists(path) else null
	for id in ["ambient","combat","radio"]:
		var audio := AudioStreamPlayer.new()
		audio.stream = streams[id]
		audio.volume_db = -60
		add_child(audio)
		music[id] = audio
	if streams.ambient is AudioStreamWAV:
		var ambient: AudioStreamWAV = streams.ambient
		ambient.loop_mode = AudioStreamWAV.LOOP_FORWARD
		ambient.loop_end = roundi(AMBIENT_LOOP_END*ambient.mix_rate)
	if streams.radio is AudioStreamMP3:
		streams.radio.loop = true
	pump_audio = AudioStreamPlayer3D.new()
	if streams.pump is AudioStreamMP3:
		var loop: AudioStreamMP3 = streams.pump.duplicate()
		loop.loop = true
		pump_audio.stream = loop
	pump_audio.position = v(layout.workshop.rotor)
	pump_audio.max_distance = 15.0
	pump_audio.volume_db = -60.0
	add_child(pump_audio)
	var refused := AudioStreamWAV.new()
	refused.resource_name = "Запрет действия"
	refused.format = AudioStreamWAV.FORMAT_16_BITS
	refused.mix_rate = 22050
	var samples := PackedByteArray()
	samples.resize(2*2646)
	for i in 2646:
		var t := float(i)/refused.mix_rate
		var envelope := sin(PI*float(i)/2646.0)
		samples.encode_s16(i*2,roundi(sin(TAU*(330.0*t-480.0*t*t))*envelope*6500.0))
	refused.data = samples
	streams["action_denied"] = refused
	streams["cough"] = make_cough_sound()

func make_cough_sound() -> AudioStreamWAV:
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = 22050
	var rng := RandomNumberGenerator.new()
	rng.seed = 13227
	var samples := PackedByteArray()
	var count := roundi(.65*stream.mix_rate)
	samples.resize(count*2)
	var filtered := 0.0
	for i in count:
		var t := float(i)/stream.mix_rate
		var first := smoothstep(.20,.24,t)*(1.0-smoothstep(.25,.36,t))
		var second := smoothstep(.40,.43,t)*(1.0-smoothstep(.44,.55,t))
		filtered = lerpf(filtered,rng.randf_range(-1.0,1.0),.139)
		var rasp := filtered*.78+sin(TAU*(136.0*t-35.0*t*t))*.13
		samples.encode_s16(i*2,roundi(rasp*(first+second*.69)*21000.0))
	stream.data = samples
	return stream

func play(id: String, at: Variant = null, volume := -6.0, pitch := 1.0) -> Node:
	if streams.get(id)==null:
		return null
	var audio: Node
	if at is Vector3:
		audio = AudioStreamPlayer3D.new()
		audio.position = at
		audio.max_distance = 15
	else:
		audio = AudioStreamPlayer.new()
	audio.stream = streams[id]
	if String(SOUNDS.get(id,"")).begins_with("monsters/"):
		audio.add_to_group("creature_one_shots")
		if at is Vector3:
			audio.set_meta("creature_source",at)
			audio.set_meta("creature_volume",volume)
	audio.volume_db = volume if not audio.has_meta("creature_source") or can_hear_creature(at) else -80.0
	audio.pitch_scale = pitch
	add_child(audio)
	audio.finished.connect(audio.queue_free)
	audio.play()
	return audio

func mix_radio(target: float, dt: float) -> void:
	var audio: AudioStreamPlayer = music.radio
	if not audio.stream:
		return
	var gain := lerpf(db_to_linear(audio.volume_db),db_to_linear(target),1-exp(-dt*(1.46 if target>audio.volume_db else 1.91)))
	audio.volume_db = linear_to_db(maxf(gain,.001))
	if target>-50 and not audio.playing:
		audio.play()
	if target<=-50 and audio.volume_db<-55:
		audio.stop()

func fresh_state() -> Dictionary:
	var stock := {}
	for group in 3:
		var choices: Array = layout.ammo.filter(func(cache): return cache.group==group)
		stock[choices.pick_random().id] = randi_range(4,9)
	return {"health":100,"ammo":0,"reserve":0,"meds":0,"items":{},"collected":{},"stock":stock,
		"weapon":"","light":true,"entered_pump":false,"encounter":false,"first_reaction":false,"fuse_ready":false,"power":false,"radio_ready":false,"amplified":false}

func read_save() -> Dictionary:
	if not FileAccess.file_exists(SAVE_PATH):
		return {}
	var data: Variant = JSON.parse_string(FileAccess.get_file_as_string(SAVE_PATH))
	if data is Dictionary and data.get("state") is Dictionary and data.get("position") is Array and data.position.size()==3:
		return data
	return {}

func show_title() -> void:
	view_mode = "title"
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	var saved := read_save()
	if saved.is_empty():
		title_eye = Vector3(6.6,3.8,5.9)
		title_target = Vector3(0,2.4,12.6)
		show_room_geometry("yard")
	else:
		var point := v(saved.position)
		var room: String = saved.get("room",room_at(point.x,point.z))
		var b: Array = layout.rooms[room].bounds
		var ground := floor_height(point.x,point.z)
		title_eye = Vector3(lerpf(b[0],b[1],.71),ground+2.38,lerpf(b[2],b[3],.22))
		title_target = Vector3(lerpf(b[0],b[1],.34),ground+1.23,lerpf(b[2],b[3],.68))
		show_room_geometry(room)
	set_station_lights(not saved.is_empty() and saved.state.get("power",false))
	scene.clear()
	hud.show_title(not saved.is_empty())

func restart_checkpoint() -> void:
	begin(false,checkpoint.duplicate(true))

func remember_checkpoint() -> void:
	var p := body.position
	checkpoint = {"state":state.duplicate(true),"position":[p.x,p.y,p.z],"yaw":yaw}

func begin(load_saved := false, snapshot := {}) -> void:
	finisher.clear()
	detached_head = null
	hud.death_fade.color = Color.TRANSPARENT
	state = fresh_state()
	body.position = Vector3(.3,.02,2.32)
	yaw = 0.0
	drawn = false
	if load_saved or not snapshot.is_empty():
		var saved := read_save() if load_saved else snapshot
		if not saved.is_empty():
			state.merge(saved.state,true)
			if not saved.state.has("first_reaction"):
				state.first_reaction = state.collected.has("monster_first")
			body.position = v(saved.position)
			yaw = saved.yaw
	state.stock.get_or_add("b1_entry",6)
	state.stock.get_or_add("b1_save",8)
	body.rotation.y = yaw
	body.velocity = Vector3.ZERO
	hurt = 0
	recoil = 0
	reload_time = -1.0
	swing = -1
	score_mix = 0.0
	score_level = 0.0
	for track: AudioStreamPlayer in music.values():
		track.stop()
		track.volume_db = -60.0
	step_count = 0
	move_phase = -.24
	noticed = false
	machine_exit_notice = 0.0
	close_scene()
	state.entered_pump = state.entered_pump or state.encounter or room_at(body.position.x,body.position.z)=="pump"
	_rebuild_actors()
	sync_machine_door()
	camera.position = body.position+Vector3(0,2.5,-3.15).rotated(Vector3.UP,yaw)
	camera.look_at(body.position+Vector3.UP)
	area = room_at(body.position.x,body.position.z)
	camera_area = ""
	sync_flashlight()
	radio_belt.visible = state.items.has("radio")
	look_yaw = yaw
	look_pitch = -.10
	resume_play()
	remember_checkpoint()

func save_game() -> void:
	var file := FileAccess.open(SAVE_PATH,FileAccess.WRITE)
	if file:
		var p := body.position
		file.store_string(JSON.stringify({"state":state,"position":[p.x,p.y,p.z],"yaw":yaw,"room":room_at(p.x,p.z)}))
		remember_checkpoint()
		hud.notice("Запись сохранена.")

func _rebuild_actors() -> void:
	for node in actors.get_children():
		node.queue_free()
	for trace in blood_traces:
		trace.node.queue_free()
	blood_traces.clear()
	rot_clouds.clear()
	cough_time = -1.0
	cough_gap = 0.0
	poison_tick = 0.0
	monsters.clear()
	props.clear()
	interactables.clear()
	for id in ["pistol","radio","batteries","amplifier"]:
		add_prop(id,id,spot(id),id)
	add_prop("pipe","pipe_wall",spot("pipe"),"pipe",spot("pipe")+Vector3.BACK*.51)
	add_prop("plan","wall_plan",Vector3(0,1.52,25.137),"plan",Vector3(0,1.52,24.61))
	add_prop("desk_note","memo",spot("deskNote"),"desk_note")
	add_prop("engineer_note","memo",spot("engineerNote")+Vector3.UP*.016,"engineer_note")
	add_prop("fuse","fuse",spot("storeFuse"),"fuse",spot("storeFuseReach"))
	interactables.append({"id":"journal","position":spot("journal"),"reach":1.17})
	interactables.append({"id":"panel","position":spot("panel"),"reach":1.14})
	interactables.append({"id":"lever","position":spot("lever"),"reach":1.08})
	interactables.append({"id":"water","position":spot("water"),"reach":1.30})
	interactables.append({"id":"exit","position":spot("exit"),"reach":1.14})
	interactables.append({"id":"carcass","position":spot("carcass"),"reach":1.38})
	interactables.append({"id":"b1_down","position":Vector3(-4.75,-1.56,44.2),"reach":1.12})
	interactables.append({"id":"b1_up","position":Vector3(104.5,layout.lowerBed,1.35),"reach":1.18})
	interactables.append({"id":"b1_save_book","position":Vector3(95.5,layout.lowerBed,23.64),"reach":1.0})
	for locker: Array in layout.lockers:
		interactables.append({"id":"empty_locker","position":Vector3(locker[0],0,locker[1]),"reach":.86})
	for box: Dictionary in layout.medical:
		var id: String = "med_" + box.id
		var point := Vector3(box.x,box.y,box.z)
		var box_model := model("medical_open" if state.collected.has(id) else "medical",actors,point)
		box_model.rotation.x = -PI*.5
		props[id] = box_model
		interactables.append({"id":id,"position":Vector3(box.x,box.y,box.reachZ),"reach":1.0})
	for cache: Dictionary in layout.ammo:
		var empty := Vector3(cache.reach[0],0,cache.reach[1])
		interactables.append({"id":"empty_cache","cache":cache.id,"position":empty,"reach":.70})
		if state.stock.has(cache.id):
			var id: String = "ammo_" + cache.id
			var point := Vector3(cache.x,cache.y,cache.z)
			add_prop(id,"ammo",point,id,Vector3(cache.reach[0],point.y,cache.reach[1]))
	if not state.collected.has("monster_b1_ground"):
		spawn_monster("b1_ground",{"x":104.4,"z":18.8,"yaw":PI},false)
	if not state.collected.has("monster_b1_ceiling"):
		spawn_monster("b1_ceiling",{"x":103.6,"z":24.6,"yaw":PI},true)
	if not state.collected.has("monster_first"):
		spawn_monster("first",layout.spot.first,false)
	if state.encounter:
		spawn_later_monsters()
	update_power()
	refresh_props()

func add_prop(id: String, mesh_id: String, point: Vector3, action: String, reach_point := Vector3.INF) -> void:
	props[id] = model(mesh_id,actors,point)
	var target := point if reach_point==Vector3.INF else reach_point
	if id in ["pistol","radio","desk_note","batteries"]:
		target.x += .57
		if id == "batteries":
			target = Vector3(5.52,point.y,53.42)
	interactables.append({"id":action,"position":target,"reach":.98})

func refresh_props() -> void:
	for id in props:
		if id.begins_with("med_"):
			set_frame(props[id],"medical_open" if state.collected.has(id) else "medical")
		else:
			props[id].visible = id=="plan" or id.ends_with("_note") or not state.collected.has(id)

func update_power() -> void:
	update_water(-.63,not state.power)
	set_frame(control_node,"controls_power" if state.power else "controls_ready" if state.fuse_ready else "controls")
	set_station_lights(state.power)

func update_water(height: float, visible: bool) -> void:
	var stairs: Array = layout.rooms.stairs.bounds
	var basement: Array = layout.rooms.basement.bounds
	var edge := maxf(stairs[0],float(layout.steps.start)+floorf(-height/float(layout.steps.rise))*float(layout.steps.run))
	var width := maxf(0.0,float(stairs[1])-edge)
	water_node.position = Vector3(edge+width*.5,height,(stairs[2]+stairs[3])*.5)
	water_node.scale = Vector3(maxf(.01,width),1.0,float(stairs[3])-float(stairs[2])-.12)
	water_node.visible = visible and width>.02
	basement_water.position = Vector3((basement[0]+basement[1])*.5,height,(basement[2]+basement[3])*.5)
	basement_water.scale = Vector3(basement[1]-basement[0]-.09,1.0,basement[3]-basement[2]-.10)
	basement_water.visible = visible

func make_ceiling_lights() -> void:
	for fixture: Dictionary in layout.fixtures:
		var light := OmniLight3D.new()
		light.position = v(fixture.at)
		light.omni_range = 7.2 if fixture.room=="pump" else 6.2
		light.omni_attenuation = .75
		light.light_energy = 1.55 if fixture.room=="pump" else 1.30
		light.light_color = Color("#f0ceaa")
		var room: Node3D = room_geometry[fixture.room]
		light.light_cull_mask = int(room.get_meta("light_layer")) | 1 | HERO_LIGHT_LAYER
		room.add_child(light)
		lamp_nodes.append(light)

func make_window_light() -> void:
	var room: Node3D = room_geometry["entry"]
	var window := SpotLight3D.new()
	window.position = Vector3(-2.70,2.29,13.69)
	window.basis = Basis.looking_at(Vector3(.29,-.48,1),Vector3.UP)
	window.light_color = Color("#b5c8bf")
	window.light_energy = 4.2
	window.spot_range = 10.1
	window.spot_angle = 52.0
	window.spot_angle_attenuation = 1.15
	window.spot_attenuation = .86
	window.light_cull_mask = int(room.get_meta("light_layer")) | 1 | HERO_LIGHT_LAYER
	window.shadow_enabled = true
	room.add_child(window)
	entry_window_light = window

func set_station_lights(powered: bool) -> void:
	if mains_on!=powered:
		mains_on = powered
		update_room_atmosphere()
	for lamp in lamp_nodes:
		lamp.visible = powered

func update_room_atmosphere() -> void:
	var environment := get_world_3d().environment
	var exterior := drawn_area=="yard"
	var window := drawn_area=="entry"
	environment.fog_density = .068 if exterior else .012
	environment.fog_enabled = true
	environment.fog_light_color = Color("#292922") if exterior else Color("#211f1a")
	environment.background_color = Color("#282922") if exterior else Color("#141412")
	environment.ambient_light_color = Color("#b7ad94") if exterior else Color("#a3a89d")
	environment.ambient_light_energy = .24 if exterior else .27 if window else .24 if mains_on else .09
	sky_light.visible = exterior
	entry_window_light.visible = window
	material.set_shader_parameter("room_emission",1.0 if exterior or window else .48 if mains_on else .22)

func action_label(id: String) -> String:
	if id=="plan":
		return "Посмотреть план" if state.items.has("plan") else "Взять копию плана"
	if state.collected.has(id) and not id.ends_with("_note"):
		return ""
	if id.begins_with("ammo_"):
		return "Взять коробку патронов"
	if id.begins_with("med_"):
		return "Открыть ящик с аптечкой"
	match id:
		"panel": return "" if state.fuse_ready else "Осмотреть щиток"
		"lever": return "" if state.power else "Дёрнуть за рычаг"
		"water": return "" if state.power else "Осмотреть затопленную лестницу"
		"exit": return "Открыть аварийный выход" if state.power else ""
		"b1_up": return "Подняться на станцию"
		"b1_down": return "Спуститься на первый этаж подвала" if state.power else ""
		"journal","b1_save_book": return "Сделать запись"
		"desk_note","engineer_note": return "Прочитать записку"
		_: return "Взять "+item_name(id)

func item_name(id: String) -> String:
	return {"plan":"План станции","pistol":"Пистолет","radio":"Рация","pipe":"Стальная труба","batteries":"Батарейки",
		"fuse":"Запасная пробка","amplifier":"Усилитель сигнала","desk_note":"Записка дежурного",
		"engineer_note":"Записка инженера","med":"Аптечка","ammo":"Патроны","flashlight":"Фонарь"}.get(id,id)

func look_for_interaction() -> void:
	nearby.clear()
	var best := INF
	for object: Dictionary in interactables:
		var p: Vector3 = object.position
		if object.id=="empty_cache" and state.stock.has(object.cache) and not state.collected.has("ammo_"+String(object.cache)):
			continue
		if room_at(p.x,p.z)!=area or action_label(object.id).is_empty():
			continue
		var gap := Vector2(body.position.x-p.x,body.position.z-p.z).length()
		if gap<object.reach and gap<best:
			best = gap
			nearby = object.duplicate()

func interact(id: String) -> void:
	if action_label(id).is_empty():
		return
	match id:
		"plan":
			if state.items.has("plan"): show_map()
			else: collect("plan")
		"journal","b1_save_book": save_game()
		"amplifier": start_scene("amp_take")
		"b1_down","b1_up": start_scene(id)
		"water": speak("Подвал затоплен. Может есть способ её убрать?")
		"carcass": speak("Мерзость...")
		"empty_locker","empty_cache": speak(["Пусто.","Ничего полезного.","Тут один мусор."].pick_random())
		"exit":
			view_mode = "won"
			Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
			hud.result(true)
		"panel":
			if state.items.has("fuse"):
				start_scene("fuse")
			else:
				speak("Если я смогу найти замену, то смогу запустить насос.")
		"lever":
			if state.fuse_ready:
				start_scene("power")
			else:
				speak("Сначала нужно заменить пробку.")
		"desk_note","engineer_note":
			state.items[id] = true
			view_mode = "reading"
			Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
			hud.note(item_name(id),DESK_NOTE if id=="desk_note" else ENGINEER_NOTE,resume_play)
			get_tree().paused = true
		_:
			collect(id)

func collect(id: String) -> void:
	state.collected[id] = true
	refresh_props()
	if id.begins_with("ammo_"):
		var amount: int = state.stock[id.trim_prefix("ammo_")]
		state.reserve += amount
		show_pickup("ammo","Патроны")
	elif id.begins_with("med_"):
		state.meds += 1
		show_pickup("medical","Аптечка")
	else:
		state.items[id] = true
		if id=="radio":
			radio_belt.show()
		if id in ["pistol","pipe"] and state.weapon=="":
			state.weapon = id
		if id=="pistol":
			state.ammo = MAX_AMMO
		if not id.ends_with("_note"):
			show_pickup(id,item_name(id))
	play("pickup")

func show_pickup(id: String, label: String) -> void:
	view_mode = "pickup"
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	hud.pickup(id,label)
	get_tree().paused = true

func speak(line: String, after := Callable()) -> void:
	dialogue_finished = after if after.is_valid() else resume_play
	if view_mode!="scene":
		view_mode = "dialogue"
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	hud.dialogue(line)
	get_tree().paused = true

func finish_dialogue() -> void:
	get_tree().paused = false
	var next := dialogue_finished
	dialogue_finished = Callable()
	next.call()

func resume_play() -> void:
	get_tree().paused = false
	view_mode = "playing"
	hud.playing()
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func pause_game() -> void:
	view_mode = "pause"
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	hud.pause_menu()

func inventory(story := false) -> void:
	get_tree().paused = false
	view_mode = "inventory"
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	hud.inventory(story)

func show_map(back_to_inventory := false) -> void:
	if state.items.has("plan"):
		view_mode = "map"
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		hud.plan(back_to_inventory)

func primary_item_action(id: String) -> void:
	match id:
		"flashlight":
			state.light = not state.light
			sync_flashlight()
			inventory()
		"pistol","pipe":
			state.weapon = id
			drawn = true
			inventory()
		"med":
			if state.meds>0 and state.health<100:
				state.meds -= 1
				state.health = mini(100,state.health+46)
				inventory()
		"ammo":
			if can_reload():
				resume_play()
				reload()
		"plan": show_map(true)
		"desk_note","engineer_note":
			view_mode = "reading"
			hud.note(item_name(id),DESK_NOTE if id=="desk_note" else ENGINEER_NOTE,inventory.bind(true))
			get_tree().paused = true

func can_combine_items(source: String, partner: String) -> bool:
	if not state.items.has(source) or not state.items.has(partner) or "radio" not in [source,partner]:
		return false
	var accessory := partner if source=="radio" else source
	return (accessory=="batteries" and not state.radio_ready) or (accessory=="amplifier" and not state.amplified)

func combine_items(source: String, partner: String) -> void:
	if not can_combine_items(source,partner):
		play("action_denied",null,-8.0)
		return
	if "amplifier" in [source,partner]:
		state.items.erase("amplifier")
		state.amplified = true
		get_tree().paused = false
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
		start_scene("radio_message")
		return
	state.items.erase("batteries")
	state.radio_ready = true
	inventory(true)

func _notification(what: int) -> void:
	if what==NOTIFICATION_APPLICATION_FOCUS_IN and view_mode=="playing":
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _input(event: InputEvent) -> void:
	if view_mode!="playing" or get_tree().paused:
		return
	if event is InputEventMouseMotion:
		var motion: Vector2 = event.screen_relative
		if motion.is_zero_approx():
			motion = event.relative
		var sensitivity := .0027 if not aiming() else .0019
		look_yaw = wrapf(look_yaw-motion.x*sensitivity,-PI,PI)
		look_pitch = clampf(look_pitch-motion.y*sensitivity,-.71,.56)
		get_viewport().set_input_as_handled()
	elif event is InputEventMouseButton and event.button_index in [MOUSE_BUTTON_LEFT,MOUSE_BUTTON_RIGHT]:
		if event.pressed:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
			if event.button_index==MOUSE_BUTTON_LEFT:
				combat_action()
		get_viewport().set_input_as_handled()

func combat_action() -> void:
	if hurt>.58 or swing>=0 or reload_time>=0 or cough_time>=0:
		return
	if aiming() and state.weapon=="pistol":
		fire()
	elif state.weapon=="pipe" and (drawn or aiming()):
		pipe_attack = "pipe_thrust"
		swing = 0.0

func _unhandled_key_input(event: InputEvent) -> void:
	if not event is InputEventKey or not event.pressed or event.echo:
		return
	var code: Key = event.physical_keycode
	if view_mode == "scene":
		if code==KEY_ESCAPE:
			finish_scene()
		return
	if view_mode != "playing":
		hud.key(code)
		return
	match code:
		KEY_ESCAPE: pause_game()
		KEY_TAB: inventory()
		KEY_M: show_map()
		KEY_F:
			state.light = not state.light
			sync_flashlight()
		KEY_Q:
			if state.weapon!="" and hurt<=.58 and swing<0 and reload_time<0:
				drawn = not drawn
		KEY_R: reload()
		KEY_SPACE, KEY_E:
			if hurt>.58 or swing>=0 or reload_time>=0:
				return
			if aiming() and code==KEY_SPACE:
				combat_action()
			elif not aiming() and not nearby.is_empty():
				interact(nearby.id)

func aiming() -> bool:
	return view_mode=="playing" and state.weapon!="" and hurt<=.58 and reload_time<0 and cough_time<0 and Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT)

func can_reload() -> bool:
	return state.items.has("pistol") and state.ammo<MAX_AMMO and state.reserve>0 and reload_time<0 and hurt<=.58 and swing<0

func reload() -> void:
	if not can_reload():
		return
	state.weapon = "pistol"
	drawn = true
	reload_time = 0.0

func apply_reload_pose(at: float) -> void:
	set_frame(hero,"hero_reload")
	for index in active_reload_shapes:
		hero.set_blend_shape_value(index,0.0)
	active_reload_shapes.clear()
	var frame := clampf(at/RELOAD_DURATION*10.0,0.0,10.0)
	var first := floori(frame)
	var blend := frame-first
	if first>0:
		active_reload_shapes.append(first-1)
		hero.set_blend_shape_value(first-1,1.0-blend)
	if blend>0.0:
		active_reload_shapes.append(first)
		hero.set_blend_shape_value(first,blend)
	var gait := fposmod(move_phase,TAU)/TAU*RELOAD_GAIT_SAMPLES
	var step := floori(gait)
	for style in 2:
		var weight := gait_weight*(1.0-run_weight if style==0 else run_weight)
		if weight<=0.0:
			continue
		var offset := 10+style*RELOAD_GAIT_SAMPLES
		for i in 2:
			var index := offset+(step+i)%RELOAD_GAIT_SAMPLES
			var fraction := gait-step if i==1 else 1.0-(gait-step)
			hero.set_blend_shape_value(index,weight*fraction)
			active_reload_shapes.append(index)

func advance_reload(dt: float) -> void:
	var before := reload_time
	reload_time += dt
	if before<.91 and reload_time>=.91:
		var quantity := mini(int(state.reserve),MAX_AMMO-int(state.ammo))
		state.reserve -= quantity
		state.ammo += quantity
	if reload_time>=RELOAD_DURATION:
		reload_time = -1.0

func _physics_process(dt: float) -> void:
	_update_audio(dt)
	if view_mode=="title":
		camera.position = title_eye
		camera.look_at(title_target)
		camera.fov = 52.0
		body.visible = false
		return
	body.visible = true
	if view_mode=="scene":
		update_rot_clouds(dt,false)
		advance_scene(dt)
		return
	if view_mode=="dying":
		advance_player_death(dt)
		return
	if view_mode!="playing":
		return
	machine_exit_notice = maxf(0.0,machine_exit_notice-dt)
	if state.power:
		pump_rotor.rotate_x(dt*16.0)

	var aim := aiming()
	var locked := hurt>.58
	var forward := int(Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP)) - int(Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN))
	var lateral := int(Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT)) - int(Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT))
	var move_input := Vector3(lateral,0,forward).limit_length()
	var heading := move_input.rotated(Vector3.UP,look_yaw)
	var restrained := locked or swing>=0
	var run := not restrained and not aim and not heading.is_zero_approx() and Input.is_physical_key_pressed(KEY_SHIFT)
	var critical: bool = state.health<=32
	var locked_target := target_enemy(20.0,false,true) if aim and state.weapon=="pistol" else {}
	if not restrained and (aim or not heading.is_zero_approx()):
		var facing := look_yaw if aim else atan2(heading.x,heading.z)
		if not locked_target.is_empty():
			var target_position: Vector3 = locked_target.node.position
			facing = atan2(target_position.x-body.position.x,target_position.z-body.position.z)
		yaw = lerp_angle(yaw,facing,1-exp(-dt*(18.0 if aim else 13.0)))
	body.rotation.y = yaw
	var speed := (3.36 if run else 1.78)* (AIM_SPEED if aim else 1.0)*(.78 if critical else 1.0)
	if cough_time>=0:
		speed *= .57
	if restrained:
		travel_velocity = Vector3.ZERO
	else:
		travel_velocity = travel_velocity.move_toward(heading*speed,dt*(16.0 if heading.is_zero_approx() else 12.0))
	travel_speed = travel_velocity.length()
	var travel := travel_velocity if not locked else hurt_push*clampf((hurt-.58)/.54,0,1)*1.72
	var position := body.position
	if not restrained and not travel.is_zero_approx() and try_door(position,position+travel*dt):
		return
	var next := position+travel*dt
	if not state.power and next.x>-11.56 and next.x<-5.55 and next.z>42.14 and next.z<46.4:
		if travel.x>0:
			travel.x = 0
	body.velocity.x = travel.x
	body.velocity.z = travel.z
	body.velocity.y -= 16*dt
	if body.is_on_floor():
		body.velocity.y = -.25
	body.move_and_slide()
	if not is_on_station(body.position) or body.position.y<floor_height(body.position.x,body.position.z)-.39:
		body.position = position
		body.velocity = Vector3.ZERO
	area = room_at(body.position.x,body.position.z)
	update_rot_clouds(dt,true)
	if view_mode=="dying":
		return
	if area=="yard" and body.position.z<1.53 and travel.z<-.01 and not noticed:
		noticed = true
		speak("Я только приехал, мне нет смысла уходить так рано...")
		return
	if area=="pump" and can_reveal_crawler():
		follow_camera(dt)
		start_scene("encounter")
		return
	var distance := planar(position,body.position)
	hurt = maxf(hurt-dt,0)
	recoil = maxf(recoil-dt,0)
	if swing>=0:
		var previous := swing
		swing += dt
		if previous<.18 and swing>=.18 and (Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT) or Input.is_physical_key_pressed(KEY_SPACE)):
			pipe_attack = "pipe_overhead"
		var impact := .70 if pipe_attack=="pipe_overhead" else .39
		if previous<impact and swing>=impact:
			strike()
		if swing>=float(layout.scenePoses[pipe_attack][-1]):
			swing = -1
	for monster: Dictionary in monsters:
		update_monster(monster,dt)
		if view_mode=="dying":
			return
	if area=="pump" and state.collected.has("monster_first_pump") and not state.first_reaction:
		var dying_crawler := false
		for enemy: Dictionary in monsters:
			if enemy.id=="first" and enemy.age<1.65:
				dying_crawler = true
				break
		if not dying_crawler:
			start_scene("retch")
			return
	var mode := "idle"
	var frame := 0
	var should_blend_run := run and distance>.001 and travel_speed>1.75 and not critical and not locked
	run_weight = move_toward(run_weight,1.0 if should_blend_run else 0.0,dt*6.8)
	gait_weight = move_toward(gait_weight,1.0 if distance>.004 else 0.0,dt*9.0)
	if travel_speed>.11:
		stepping_back = aim and forward<0
	var previous_step := floori(move_phase/PI)
	var cycle_distance := .84 if aim else BACK_STRIDE if stepping_back else lerpf(WALK_STRIDE,RUN_STRIDE,run_weight)
	if critical and run:
		cycle_distance = 1.49
	if not locked and swing<0:
		move_phase += distance*TAU/cycle_distance
	if floori(move_phase/PI)!=previous_step and body.is_on_floor():
		play_footstep(run_weight>.40)
		if critical:
			step_count -= 1
			if step_count<=0:
				lay_blood()
				step_count = randi_range(3,4)
	if not critical:
		step_count = 3
	if cough_time>=0.0 and not locked and swing<0:
		mode = "cough"
		apply_scene_pose("cough",cough_time)
	elif reload_time>=0.0:
		mode = "reload"
		apply_reload_pose(reload_time)
		advance_reload(dt)
	elif swing>=0:
		mode = "pipe_attack"
		apply_scene_pose(pipe_attack,swing)
	elif aim:
		mode = "pipe" if state.weapon=="pipe" else "aim_high" if look_pitch>.14 or not locked_target.is_empty() and locked_target.lift>.48 else "aim"
		if distance>.001:
			mode += "_step_back" if forward<0 else "_step"
			frame = int(fposmod(move_phase,TAU)/TAU*AIM_FRAMES)
		elif mode!="pipe":
			frame = clampi(4-int(recoil/.32*5),0,4)
	else:
		if distance>.001:
			mode = ("injured_run" if run else "injured") if critical else "walk"
			var frames := 8 if critical else 10
			if drawn and not run and not critical and not locked:
				mode = "pistol_walk" if state.weapon=="pistol" else "pipe_walk"
				frames = 10
			frame = int(fposmod(move_phase,TAU)/TAU*frames)
		elif critical:
			mode = "injured_idle"
		elif drawn and not locked:
			mode = "pistol_low" if state.weapon=="pistol" else "pipe_low"
	if mode not in ["reload","pipe_attack","cough"]:
		active_reload_shapes.clear()
		if gait_weight>0.0 and (not drawn or run) and not critical and not locked and not aim and swing<0:
			apply_gait_pose(move_phase)
		else:
			active_run_shapes.clear()
			set_frame(hero,"hero_%s_%d"%[mode,frame])
	for trace: Dictionary in blood_traces.duplicate():
		trace.life -= dt
		trace.node.scale = Vector3.ONE*clampf(trace.life/.55,0,1)
		if trace.life<=0:
			trace.node.queue_free()
			blood_traces.erase(trace)
	update_belt_radio()
	follow_camera(dt)
	look_for_interaction()

func can_reveal_crawler() -> bool:
	if state.encounter or monsters.is_empty():
		return false
	var p := body.position
	if p.z<33.31 and p.x>6.48:
		return false
	var monster := spot("first")
	if planar(p,monster)>4.1:
		return false
	var direction := Vector2(monster.x-p.x,monster.z-p.z).normalized()
	if direction.dot(Vector2(sin(yaw),cos(yaw)))<.34:
		return false
	return ray(p+Vector3.UP*1.35,monster+Vector3.UP*.66).is_empty()

func apply_gait_pose(phase: float) -> void:
	set_frame(hero,"hero_run_blend")
	for index in active_run_shapes:
		hero.set_blend_shape_value(index,0.0)
	active_run_shapes.clear()
	var cycle := fposmod(phase,TAU)/TAU
	var walk_offset := RUN_FRAMES + (WALK_FRAMES if stepping_back else 0)
	blend_gait_cycle(cycle,RUN_FRAMES,-1,run_weight*gait_weight)
	blend_gait_cycle(cycle,WALK_FRAMES,walk_offset,(1.0-run_weight)*gait_weight)
	hero.set_blend_shape_value(RUN_FRAMES-1,1.0-gait_weight)

func blend_gait_cycle(cycle: float, count: int, offset: int, weight: float) -> void:
	if weight<=0.0:
		return
	var sample := cycle*count
	var first := int(sample)%count
	var fraction := fposmod(sample,1.0)
	for pair in [[first,1.0-fraction],[(first+1)%count,fraction]]:
		var index: int = offset+pair[0]
		if index>=0:
			hero.set_blend_shape_value(index,pair[1]*weight)
			active_run_shapes.append(index)

func play_footstep(running: bool) -> void:
	play("step",null,-8.5 if running else -12.0,randf_range(.95,1.06))

func sync_flashlight() -> void:
	beam.visible = state.light
	material.set_shader_parameter("chest_lamp_on",state.light)

func update_belt_radio(lowering := 0.0) -> void:
	var sway := sin(move_phase)*gait_weight
	radio_belt.position = Vector3(.217+sway*.010,.963-gait_weight*.070-run_weight*.010-lowering,.005)
	radio_belt.rotation.z = sway*.045

func follow_camera(dt: float) -> void:
	show_room_geometry(area)
	var aim := aiming()
	var reset := camera_area.is_empty() or pursuit_zones[camera_area]!=pursuit_zones[area]
	var anchor := body.position+Vector3.UP*(1.49 if aim else 1.41)
	camera_pivot = anchor if reset else camera_pivot.lerp(anchor,1-exp(-dt*17.0))
	# Don't let a delayed pivot stay on the far side of a corner.
	if not ray(anchor,camera_pivot).is_empty():
		camera_pivot = anchor
	shoulder_offset = lerpf(shoulder_offset,.67 if aim else .52,1-exp(-dt*13.0))
	var direction := view_heading()
	var right := direction.cross(Vector3.UP).normalized()
	var offset := right*shoulder_offset-direction*(1.75 if aim else 2.78)+Vector3.UP*.19
	var query := PhysicsShapeQueryParameters3D.new()
	query.shape = camera_probe
	query.transform = Transform3D(Basis.IDENTITY,camera_pivot)
	query.motion = offset
	query.collision_mask = 1
	query.margin = .025
	var fractions := get_world_3d().direct_space_state.cast_motion(query)
	var safe_fraction := maxf(.03,fractions[0]-.018)
	camera_arm = safe_fraction if reset or safe_fraction<camera_arm else lerpf(camera_arm,safe_fraction,1-exp(-dt*7.0))
	camera_area = area
	camera.position = camera_pivot+offset*camera_arm
	camera.look_at(camera.position+direction)
	camera.fov = lerpf(camera.fov,49.0 if aim else 61.0,1-exp(-dt*9.0))
	hero.visible = camera.position.distance_to(anchor)>.43

func view_heading() -> Vector3:
	return Vector3(sin(look_yaw)*cos(look_pitch),sin(look_pitch),cos(look_yaw)*cos(look_pitch))

func ray(from: Vector3, to: Vector3) -> Dictionary:
	var query := PhysicsRayQueryParameters3D.create(from,to,1)
	query.exclude = [body.get_rid()]
	return get_world_3d().direct_space_state.intersect_ray(query)

func planar(a: Vector3,b: Vector3) -> float:
	return Vector2(a.x-b.x,a.z-b.z).length()

func lay_blood() -> void:
	var p := body.position+Vector3.UP*.021
	var blood := colored_box(actors,p,Vector3(.19,.012,.14),Color("#a01c26"))
	blood.rotation.y = randf()*TAU
	blood_traces.append({"node":blood,"life":3.65})

func try_door(from: Vector3,to: Vector3) -> bool:
	for record: Dictionary in doors:
		var gate: Dictionary = record.gate
		var axis: bool = gate.axis=="x"
		var along := from.z if axis else from.x
		var across := from.x if axis else from.z
		var delta := to.x-from.x if axis else to.z-from.z
		var sign_dir := signf(delta)
		var gap: float = (gate.at-across)*sign_dir
		if sign_dir==0 or gap<0 or gap>absf(delta)+.33 or along<gate.from+.25 or along>gate.to-.25:
			continue
		if not state.power and gate.rooms.has("basement"):
			return false
		if gate.rooms.has("stairs") and gate.rooms.has("basement") and sign_dir>0:
			start_scene("b1_down")
			return true
		var entry := gate_point(gate,along,-sign_dir*.49,0)
		var exit := gate_point(gate,along,sign_dir*.66,0)
		if gate.rooms.has("stairs"):
			entry.y = floor_height(entry.x,entry.z)
			exit.y = floor_height(exit.x,exit.z)
		var entering_pump: bool = gate.rooms.has("pump") and room_at(exit.x,exit.z)=="pump"
		if gate.rooms.has("pump") and not entering_pump and not state.collected.has("monster_first"):
			if machine_exit_notice<=0.0:
				hud.notice("Сначала нужно убить тварь." if state.encounter else "Дверь не открывается.")
				machine_exit_notice = 3.6
			return false
		var heading := atan2(exit.x-entry.x,exit.z-entry.z)
		var ajar: bool = entering_pump and not state.entered_pump
		scene = {"id":"door","time":0.0,"record":record,"entry":entry,"exit":exit,
			"sign":sign_dir,"along":along,"yaw":heading,"ajar":ajar}
		view_mode = "scene"
		hud.cinema("")
		return true
	return false

func start_scene(id: String) -> void:
	if id=="power":
		silence_creatures()
	scene = {"id":id,"time":0.0,"played":{},"start":body.position,"eye":camera.position,"yaw":yaw}
	hero.visible = true
	if id=="retch":
		frame_retch_scene()
	view_mode = "scene"
	hud.cinema("")

func frame_retch_scene() -> void:
	var position := body.position
	var carcass := spot("first")
	for enemy: Dictionary in monsters:
		if enemy.id=="first":
			carcass = enemy.node.position
			break
	var preferred := yaw
	if planar(position,carcass)>.06:
		preferred = atan2(carcass.x-position.x,carcass.z-position.z)
	scene.retreat = position
	var bounds: Array = layout.rooms.pump.bounds
	for distance: float in [1.22,.86,.54,.30]:
		for turn: float in [0.0,.40,-.40,.81,-.81,1.22,-1.22,1.53,-1.53]:
			var heading := preferred+turn
			var forward := Vector3(sin(heading),0,cos(heading))
			var end := position-forward*distance
			if end.x<bounds[0]+.31 or end.x>bounds[1]-.31 or end.z<bounds[2]+.31 or end.z>bounds[3]-.31:
				continue
			var shoulder := forward.cross(Vector3.UP)*.23
			var clear := true
			for offset: Vector3 in [Vector3.ZERO,shoulder,-shoulder]:
				if not ray(position+offset+Vector3.UP*.48,end+offset+Vector3.UP*.48).is_empty():
					clear = false
					break
			if clear:
				scene.retreat = end
				scene.reaction_yaw = heading
				break
		if scene.has("reaction_yaw"):
			break
	var angle: float = scene.get("reaction_yaw",yaw)
	position = scene.retreat
	var focus := position+Vector3.UP*.92
	for offset: Vector3 in [Vector3(1.86,1.42,.97),Vector3(-1.86,1.42,.97),
		Vector3(1.00,1.17,1.38),Vector3(-1.00,1.17,1.38),Vector3(0,1.53,1.78),Vector3(0,1.72,-2.14)]:
		var eye := position+offset.rotated(Vector3.UP,angle)
		if ray(focus,eye).is_empty():
			scene.eye = eye
			break

func silence_creatures() -> void:
	for monster: Dictionary in monsters:
		for loop: AudioStreamPlayer3D in [monster.idle_audio,monster.move_audio]:
			loop.stop()
			loop.volume_db = -60.0
	for voice in get_tree().get_nodes_in_group("creature_one_shots"):
		voice.stop()
		voice.queue_free()
	music.radio.stop()
	music.radio.volume_db = -60

func scene_sound(id: String, at: float, point: Variant = null, volume := -6.0) -> void:
	if scene.time>=at and not scene.played.has(id):
		scene.played[id] = true
		play(id,point,volume)

func advance_scene(dt: float) -> void:
	scene.time += dt
	var id: String = scene.id
	if id in ["b1_down","b1_up","amp_take","radio_message"]:
		advance_basement_story(id)
		return
	if id=="retch":
		advance_retch_scene()
		return
	if id=="door":
		var gate: Dictionary = scene.record.gate
		var t: float = scene.time
		show_room_geometry(room_at(scene.entry.x,scene.entry.z))
		door_opening(scene.record,lerpf(.21 if scene.ajar else 0.0,1.32,smoothstep(.15,.72,t)),scene.sign)
		body.position = scene.entry.lerp(scene.exit,smoothstep(.32,1.35,t))
		body.rotation.y = scene.yaw
		var eye := gate_point(gate,scene.along+.44,-scene.sign*1.41,1.60)
		camera.position = eye
		camera.look_at(gate_point(gate,scene.along,0,1.08))
		set_frame(hero,"hero_walk_%d"%(int(t*12.0)%10))
		if t>=.22 and not scene.has("played"):
			scene.played = true
			play("door",body.position)
		if t>=1.40:
			finish_scene()
		return
	var frames: Array = layout.scenes[id]
	var index := mini(frames.size()-1,int(scene.time*12))
	var frame: Dictionary = frames[index]
	show_room_geometry(frame.area)
	var next: Dictionary = frames[mini(index+1,frames.size()-1)]
	var factor := fposmod(scene.time*12,1.0) if frame.cameraKey==next.cameraKey else 0.0
	var first_reveal: bool = id=="encounter" and scene.time<2.26
	var initial_look: Vector3 = scene.start + Vector3(sin(scene.yaw),0,cos(scene.yaw))*1.48 + Vector3.UP*1.21
	camera.position = scene.eye if first_reveal else v(frame.eye).lerp(v(next.eye),factor)
	camera.look_at(initial_look.lerp(spot("first")+Vector3.UP*.68,smoothstep(.22,1.90,scene.time)) if first_reveal else v(frame.at).lerp(v(next.at),factor))
	camera.fov = frame.fov
	body.position = scene.start if id=="encounter" else v(frame.actor).lerp(v(next.actor),factor)
	body.rotation.y = scene.yaw if id=="encounter" else lerp_angle(frame.yaw,next.yaw,factor)
	hero.visible = frame.hero
	if id in ["fuse","power"] and frame.hero:
		apply_scene_pose(id,scene.time)
	else:
		set_frame(hero,"hero_idle_0" if id=="encounter" else "hero_walk_%d"%(int(frame.phase)%10) if frame.walk>.12 else "hero_idle_0")
	hud.cinema(frame.line)
	if id=="encounter" and not monsters.is_empty():
		if monsters[0].node is GroundCrawler:
			monsters[0].node.encounter_pose(scene.time)
		if scene.time>=.12 and not scene.played.has("rummage"):
			scene.played["rummage"] = true
			play("rummage",spot("first"),-31.0)
	if id=="fuse":
		if scene.time>=4.23 and not scene.played.has("spark"):
			panel_sparks.restart()
			panel_sparks.emitting = true
		scene_sound("spark",4.23,Vector3(4.16,1.43,25.79))
		set_frame(control_node,"controls_ready" if frame.installed else "controls_empty" if frame.socket=="empty" else "controls")
		hand_fuse.visible = frame.handFuse!=null and frame.hand!=null
		if hand_fuse.visible:
			set_frame(hand_fuse,"burnt_fuse" if frame.handFuse=="burnt" else "fuse")
			var hand := v(frame.hand)
			if next.handFuse==frame.handFuse and next.hand!=null:
				hand = hand.lerp(v(next.hand),factor)
			hand_fuse.position = hand
			hand_fuse.rotation = Vector3(.23,.18,-.34)
	if id=="power":
		var lever_step: int = clampi(roundi(float(frame.lever)*12.0),0,12)
		set_frame(control_node,"controls_ready" if lever_step==0 else "controls_power" if lever_step==12 else "controls_lever_%d"%lever_step)
		if scene.time>=4.38 and not scene.played.has("water") and frame.drain<1.0:
			scene.played["water"] = true
			drain_audio = play("water",spot("water"))
		if frame.power>.28:
			if not mains_on:
				set_station_lights(true)
			pump_rotor.rotate_x(dt*16.0)
		update_water(lerpf(-.63,-1.62,frame.drain),frame.drain<1.0)
		if not basement_water.visible:
			stop_drain_audio()
	if index==frames.size()-1:
		finish_scene()

func story_hand(id: String, t: float) -> Vector3:
	var times: Array = layout.scenePoses[id]
	var hands: Array = layout.handPoses[id]
	var local := v(hands[-1])
	for i in range(1,times.size()):
		if t<=times[i]:
			local = v(hands[i-1]).lerp(v(hands[i]),inverse_lerp(times[i-1],times[i],t))
			break
	return body.to_global(local)

func advance_basement_story(id: String) -> void:
	var t: float = scene.time
	if id in ["b1_down","b1_up"]:
		var fade := smoothstep(0,.35,t)-smoothstep(.42,.85,t)+smoothstep(3.55,4.0,t)
		hud.death_fade.color = Color(0,0,0,fade)
		if t>=.38:
			show_room_geometry("b1_entry")
			var progress := smoothstep(.44,3.83,t)
			var z := lerpf(.48,4.75,progress if id=="b1_down" else 1.0-progress)
			body.position = Vector3(104.5,floor_height(104.5,z),z)
			body.rotation.y = 0.0 if id=="b1_down" else PI
			stepping_back = false
			run_weight = 0.0
			gait_weight = smoothstep(.44,.8,t)*(1.0-smoothstep(3.50,3.83,t))
			var phase := progress*4.27*TAU/WALK_STRIDE
			apply_gait_pose(phase)
			var step := floori(phase/PI)
			if step>int(scene.get("step",0)):
				play_footstep(false)
				scene.step = step
			camera.position = Vector3(105.75,float(layout.lowerBed)+1.62,7.36)
			camera.look_at(body.position+Vector3.UP*1.03)
			camera.fov = 49
		if t>=4.03:
			finish_scene()
		return
	if id=="amp_take":
		var amp := spot("amplifier")
		var stance := Vector3(amp.x-.07,layout.lowerBed,amp.z-.42)
		body.position = Vector3(scene.start).lerp(stance,smoothstep(0,.58,t))
		body.rotation.y = lerp_angle(scene.yaw,0.0,smoothstep(0,.55,t))
		camera.position = amp+Vector3(1.57,.54,.12)
		camera.look_at(stance+Vector3(.06,1.25,.18))
		camera.fov = 47
		apply_scene_pose(id,t)
		if t>=1.05:
			props.amplifier.position = story_hand(id,t)
			scene_sound("pickup",1.05,null,-12)
		if t>=1.82 and not scene.has("voice"):
			scene.voice = play("amp_line",null,-3)
			hud.cinema("Теперь нужно подключить это к рации.")
		if t>=5.8:
			finish_scene()
		return
	if not scene.has("handheld"):
		radio_belt.hide()
		scene.handheld = model("belt_radio",actors)
		var focus := body.position+Vector3.UP*1.34
		var desired := focus+Vector3(.84,.24,1.68).rotated(Vector3.UP,yaw)
		var hit := ray(focus,desired)
		camera.position = desired if hit.is_empty() else Vector3(hit.position).move_toward(focus,.16)
		camera.look_at(focus)
		camera.fov = 46
	apply_scene_pose(id,t)
	scene.handheld.position = story_hand(id,t)
	scene.handheld.rotation.y = yaw
	if t>=.92 and not scene.has("voice"):
		scene.voice = play("radio_call",null,-1.5)
	var lines := ["Приём… Меня кто-нибудь слышит?", "Спустись ниже, в подвал. Помоги мне, я здесь застрял.",
		"Я уже потерял счёт времени.", "С этими тварями я долго не протяну. Приём…"]
	if t>=.92:
		hud.cinema(lines[0 if t<4.1 else 1 if t<9.5 else 2 if t<12.6 else 3])
	if t>=19.62:
		finish_scene()

func advance_retch_scene() -> void:
	show_room_geometry("pump")
	var elapsed: float = scene.time
	var t := maxf(0.0,elapsed-RETREAT_DURATION)*REACTION_SPEED
	var head := Vector3(0,lerpf(1.24,.63,smoothstep(.35,1.65,t)-smoothstep(3.1,4.52,t)),.26)
	var move := smoothstep(.22,1.27,elapsed)
	var start: Vector3 = scene.start
	body.position = start.lerp(scene.retreat,move)
	body.rotation.y = lerp_angle(scene.yaw,scene.get("reaction_yaw",scene.yaw),smoothstep(.0,.37,elapsed))
	camera.position = scene.eye
	camera.look_at(body.position+head.rotated(Vector3.UP,body.rotation.y))
	camera.fov = 53.0
	if elapsed<RETREAT_DURATION:
		gait_weight = smoothstep(.20,.44,elapsed)*(1.0-smoothstep(1.10,1.46,elapsed))
		stepping_back = true
		run_weight = 0.0
		apply_gait_pose(move*TAU*1.1)
		scene_sound("step",.61,null,-12.0)
		if elapsed>=1.13 and not scene.played.has("second_step"):
			scene.played["second_step"] = true
			play_footstep(false)
	else:
		apply_scene_pose("retch",t)
		update_belt_radio(.43*(smoothstep(.15,1.03,t)-smoothstep(3.21,4.43,t)))
	if t>=2.04 and not scene.played.has("retch"):
		scene.played["retch"] = true
		retch_particles.position = body.position+v(layout.retch.mouth).rotated(Vector3.UP,body.rotation.y)
		retch_particles.rotation.y = body.rotation.y
		retch_particles.restart()
		retch_particles.emitting = true
	var finish: float = layout.retch.finish
	if t>=finish:
		hud.cinema("Что это за тварь такая?")
	if t>=finish+1.35:
		finish_scene()

func apply_scene_pose(id: String, time: float) -> void:
	if hero.mesh!=meshes["scene_actor_"+id]:
		scene_shapes.clear()
	set_frame(hero,"scene_actor_"+id)
	for index in scene_shapes:
		hero.set_blend_shape_value(index,0.0)
	scene_shapes.clear()
	var keys: Array = layout.scenePoses[id]
	var first := 0
	while first+1<keys.size() and time>=float(keys[first+1]):
		first += 1
	var following := mini(first+1,keys.size()-1)
	var fraction := 0.0 if following==first else clampf((time-float(keys[first]))/(float(keys[following])-float(keys[first])),0,1)
	if first>0:
		hero.set_blend_shape_value(first-1,1.0-fraction)
		scene_shapes.append(first-1)
	if following>first:
		hero.set_blend_shape_value(following-1,fraction)
		scene_shapes.append(following-1)

func finish_scene() -> void:
	var id: String = scene.id
	if id in ["b1_down","b1_up"]:
		body.position = Vector3(104.5,layout.lowerBed,4.75) if id=="b1_down" else Vector3(-4.65,-1.56,44.2)
		yaw = 0.0 if id=="b1_down" else PI*.5
	elif id=="amp_take":
		state.items.amplifier = true
		state.collected.amplifier = true
		refresh_props()
		yaw = body.rotation.y
	elif id=="radio_message":
		radio_belt.visible = state.items.has("radio")
	elif id=="door":
		body.position = scene.exit
		yaw = scene.yaw
	elif id=="retch":
		state.first_reaction = true
		yaw = scene.get("reaction_yaw",yaw)
		body.position = scene.retreat
	else:
		var frame: Dictionary = layout.scenes[id][-1]
		body.position = scene.start if id=="encounter" else v(frame.actor)
		yaw = scene.yaw if id=="encounter" else frame.yaw
		match id:
			"encounter":
				state.entered_pump = true
				state.encounter = true
				machine_exit_notice = 0.0
				spawn_later_monsters()
			"fuse":
				state.items.erase("fuse")
				state.fuse_ready = true
			"power": state.power = true
	body.rotation.y = yaw
	body.velocity = Vector3.ZERO
	area = room_at(body.position.x,body.position.z)
	update_power()
	close_scene()
	look_yaw = yaw
	look_pitch = -.10
	camera_area = ""
	resume_play()
	if id in ["retch","fuse","power","amp_take","radio_message","b1_down","b1_up"]:
		remember_checkpoint()
	if area=="pump":
		state.entered_pump = true
		sync_machine_door()

func stop_drain_audio() -> void:
	if is_instance_valid(drain_audio):
		drain_audio.stop()
		drain_audio.queue_free()
	drain_audio = null

func close_scene() -> void:
	hud.death_fade.color = Color.TRANSPARENT
	for key in ["voice","handheld"]:
		if is_instance_valid(scene.get(key)):
			if key=="voice":
				scene[key].stop()
			scene[key].queue_free()
	travel_speed = 0.0
	travel_velocity = Vector3.ZERO
	run_weight = 0.0
	gait_weight = 0.0
	update_belt_radio()
	active_run_shapes.clear()
	active_reload_shapes.clear()
	set_frame(hero,"hero_idle_0")
	if is_instance_valid(retch_particles):
		retch_particles.emitting = false
	stop_drain_audio()
	if is_instance_valid(hand_fuse):
		hand_fuse.hide()
	scene_shapes.clear()
	if scene.get("id","")=="door":
		door_opening(scene.record,0.0,1.0)
	scene.clear()
	hero.visible = true

func spawn_monster(id: String, data: Dictionary, ceiling: bool) -> void:
	var position := Vector3(data.x,floor_height(data.x,data.z),data.z)
	var node: Node3D
	if ceiling:
		position.y = ceiling_mount(position.x,position.z)
		node = CeilingCrawler.new()
	else:
		node = GroundCrawler.new()
	node.position = position
	actors.add_child(node)
	if node is GroundCrawler and id=="first" and not state.encounter:
		node.encounter_pose(0.0)
	node.rotation.y = data.yaw
	node.rotation.z = 0.0
	var collider := StaticBody3D.new()
	collider.collision_layer = 0 if ceiling else 4
	collider.collision_mask = 0
	node.add_child(collider)
	var collision := CollisionShape3D.new()
	var shape := CapsuleShape3D.new()
	shape.radius = .30
	shape.height = .86
	collision.shape = shape
	collision.position.y = .43
	collider.add_child(collision)
	monsters.append({"id":id,"node":node,"collider":collider,"hp":12,"phase":0.0,"stun":0.0,"windup":0.0,
		"melee":-1.0,"cooldown":0.0,"engaged":false,"provoked":0.0,"stun_guard":0.0,
		"shot_flinch":0.0,"shot_push":Vector3.ZERO,
		"ceiling":ceiling,"standing":false,"lift":1.0 if ceiling else 0.0,"climb":-1.0,"drop":-1.0,"hit":false,
		"route":PackedVector3Array(),"route_wait":0.0,
		"patrol":data.get("patrol",[]),"index":1,"pipe_hits":0,"counter":0.0,"age":0.0,
		"idle_audio":make_creature_loop(node,"idle"),"move_audio":make_creature_loop(node,"crawl")})

func make_creature_loop(node: Node3D,id: String) -> AudioStreamPlayer3D:
	var audio := AudioStreamPlayer3D.new()
	if streams[id] is AudioStreamWAV:
		var clip: AudioStreamWAV = streams[id].duplicate()
		clip.loop_mode = AudioStreamWAV.LOOP_FORWARD
		clip.loop_end = roundi(clip.get_length()*clip.mix_rate)
		audio.stream = clip
	audio.max_distance = 15
	audio.volume_db = -60
	node.add_child(audio)
	return audio

func creature_volume(audio: AudioStreamPlayer3D,target: float,dt: float) -> void:
	audio.volume_db = lerpf(audio.volume_db,target,1-exp(-dt*5.2))
	if target>-50 and not audio.playing and audio.stream:
		audio.play()
	elif audio.volume_db<-56 and target<=-50:
		audio.stop()

func spawn_later_monsters() -> void:
	if not state.collected.has("monster_second"):
		spawn_monster("second",layout.spot.second,false)
	for i in layout.spot.ceiling.size():
		if not state.collected.has("monster_ceiling_%d"%i):
			spawn_monster("ceiling_%d"%i,layout.spot.ceiling[i],true)

func update_monster(enemy: Dictionary, dt: float) -> void:
	var node: Node3D = enemy.node
	var previous := node.position
	update_monster_state(enemy,dt)
	if node is CeilingCrawler and enemy.hp>0:
		node.sync_pose(enemy,planar(previous,node.position),dt,CEILING_DROP_DURATION,MELEE_DURATION,MELEE_CONTACT)
	elif node is GroundCrawler and enemy.hp>0:
		node.sync_pose(enemy,planar(previous,node.position),dt,state.encounter,MELEE_DURATION,MELEE_CONTACT)

func update_monster_state(enemy: Dictionary, dt: float) -> void:
	var node: Node3D = enemy.node
	var p := node.position
	var floor := floor_height(p.x,p.z)
	var audible := can_hear_creature(p)
	var sounding: bool = audible and state.encounter and enemy.hp>0 and (not enemy.ceiling or enemy.standing)
	var moving: bool = sounding and planar(p,body.position)>.84 and enemy.stun<=0 and enemy.windup<=0 and enemy.cooldown<=0 and enemy.melee<0
	var stirred: bool = enemy.get("alert",0.0)>0.0 or enemy.ceiling and enemy.standing
	creature_volume(enemy.idle_audio,(-25.0 if stirred else -37.0) if sounding and not moving else -60.0,dt)
	creature_volume(enemy.move_audio,(-19.0 if stirred else -34.0) if moving else -60.0,dt)
	if not audible:
		for voice: AudioStreamPlayer3D in [enemy.idle_audio,enemy.move_audio]:
			voice.volume_db = -60.0
			voice.stop()
	if enemy.hp<=0:
		enemy.age += dt
		animate_enemy_death(enemy,floor)
		return
	if not state.encounter:
		return
	var distance := planar(p,body.position)
	var direct := (body.position-p)
	direct.y = 0
	var heading := direct.normalized()
	var path_moving := false
	enemy.stun_guard = maxf(0.0,enemy.stun_guard-dt)
	enemy.provoked = maxf(0.0,enemy.provoked-dt)
	if enemy.climb>=0:
		enemy.climb = minf(1,enemy.climb+dt/CEILING_CLIMB_DURATION)
		enemy.lift = smoothstep(.16,.91,enemy.climb)
		node.position.y = lerpf(floor,ceiling_mount(p.x,p.z),enemy.lift)
		enemy.stun = maxf(0,enemy.stun-dt)
		enemy.shot_flinch = maxf(0,enemy.shot_flinch-dt)
		if enemy.climb>=1:
			enemy.climb = -1.0
		return
	var visible := enemy_sees_hero(enemy)
	var perched: bool = enemy.ceiling and not enemy.standing and enemy.drop<0
	var corridor_rush: bool = enemy.ceiling and area in ["a","b","c"]
	var same_zone := pursuit_zone(p)==pursuit_zone(body.position)
	enemy.engaged = visible or (same_zone and enemy.engaged)
	enemy.alert = 2.25 if enemy.engaged else 0.0
	enemy.route_wait = maxf(0.0,enemy.route_wait-dt)
	if not enemy.engaged:
		enemy.route.clear()
		enemy.route_wait = 0.0
	if not visible:
		enemy.windup = 0.0
		enemy.counter = 0.0
	enemy.stun = maxf(0,enemy.stun-dt)
	enemy.cooldown = maxf(0,enemy.cooldown-dt)
	if enemy.shot_flinch>0.0 and enemy.drop<0.0:
		var kind := "standing" if enemy.standing else "ceiling" if enemy.ceiling else "floor"
		var remaining: float = enemy.shot_flinch
		var amount := clampf(1.0-remaining/SHOT_FLINCH,0.0,1.0)
		set_frame(node,"crawler_%s_hit_%d"%[kind,mini(9,roundi(amount*9))])
		if kind!="ceiling":
			var push: Vector3 = enemy.shot_push*dt*1.35*pow(1.0-amount,2)
			var next := p+push
			var probe := Vector3(next.x,p.y+.35,next.z)+push.normalized()*.31
			if is_on_station(next) and pursuit_zone(p)==pursuit_zone(next) and ray(p+Vector3.UP*.35,probe).is_empty():
				node.position = next
		enemy.shot_flinch = maxf(0.0,remaining-dt)
		return
	if enemy.melee>=0:
		advance_enemy_melee(enemy,dt)
		return
	if enemy.cooldown>0 and enemy.drop<0:
		set_frame(node,"crawler_standing_0" if enemy.standing else "crawler_floor_0")
		return
	if enemy.counter>0:
		enemy.counter = maxf(0,enemy.counter-dt)
		node.rotation.y = atan2(heading.x,heading.z)
		if enemy.counter==0:
			enemy.melee = 0.0
			play("attack",node.position)
		return
	if enemy.drop>=0:
		enemy.drop += dt
		var amount := clampf(enemy.drop/CEILING_DROP_DURATION,0,1)
		enemy.lift = 1-amount*amount
		if not enemy.hit and amount>.45 and distance<.91 and visible:
			enemy.hit = true
			attack(enemy)
		if amount>=1:
			enemy.drop = -1
			enemy.standing = true
			enemy.cooldown = .23 if corridor_rush else ENEMY_RECOVERY
			enemy.collider.set_deferred("collision_layer",4)
	elif enemy.windup>0:
		enemy.windup = maxf(0,enemy.windup-dt)
		if enemy.windup==0 and enemy.stun==0:
			if perched:
				enemy.drop = 0.0
				play("attack",node.position)
			else:
				enemy.melee = 0.0
				play("attack",node.position)
	elif enemy.stun<=0:
		var range_now := CEILING_POUNCE_RANGE if perched else 1.22
		if enemy.standing and visible and distance>=CEILING_CLIMB_DISTANCE and ceiling_path_clear(p):
			enemy.climb = 0.0
			enemy.standing = false
			enemy.collider.set_deferred("collision_layer",0)
			node.rotation.y = atan2(heading.x,heading.z)
		elif visible and distance<=range_now and enemy.cooldown<=0 and hurt<=0:
			node.rotation.y = atan2(heading.x,heading.z)
			if perched:
				enemy.windup = .14
				enemy.hit = false
			else:
				enemy.melee = 0.0
				play("attack",node.position)
		elif enemy.engaged and (not visible or distance>(CEILING_POUNCE_RANGE if perched else .80)):
			var speed := 3.18 if enemy.id=="first" else 2.47
			if perched:
				speed = CEILING_CHASE_SPEED
			elif enemy.standing:
				speed = (3.85 if corridor_rush else 1.89)+sin(enemy.phase)*.22
			var pursuit := pursuit_heading(enemy,perched)
			var limit := distance-CEILING_POUNCE_RANGE+.01 if perched and visible else INF
			path_moving = walk_monster(enemy,pursuit,minf(dt*speed,limit))
		elif (not enemy.ceiling or perched) and not enemy.patrol.is_empty():
			var target: Array = enemy.patrol[enemy.index]
			var offset := Vector3(float(target[0])-p.x,0,float(target[1])-p.z)
			if offset.length()<.26:
				enemy.index = (enemy.index+1)%enemy.patrol.size()
			else:
				path_moving = walk_monster(enemy,offset.normalized(),dt*(1.55 if perched else .61))
	if enemy.drop>=0 and enemy.shot_flinch<=0.0:
		walk_monster(enemy,heading,dt*3.35)
	enemy.phase += dt*(13.0 if enemy.drop>=0 else 10.4 if path_moving and enemy.engaged else 4.8 if path_moving else 0.0)
	node.position.y = lerpf(floor,ceiling_mount(p.x,p.z),enemy.lift)
	if visible and not perched and enemy.engaged:
		var side := sin(enemy.phase*1.7)*.22 if not enemy.ceiling else 0.0
		node.rotation.y = lerp_angle(node.rotation.y,atan2(heading.x,heading.z)+side,dt*10)
	var kind := "ceiling" if perched else "standing" if enemy.standing else "floor"
	if enemy.shot_flinch>0.0:
		var remaining: float = enemy.shot_flinch
		var amount := clampf(1.0-remaining/SHOT_FLINCH,0.0,1.0)
		set_frame(node,"crawler_%s_hit_%d"%[kind,mini(9,roundi(amount*9))])
		enemy.shot_flinch = maxf(0.0,remaining-dt)
	elif enemy.drop>=0:
		set_frame(node,"crawler_drop_%d"%clampi(roundi(enemy.drop/.48*9.0),0,9))
	else:
		set_frame(node,"crawler_%s_%d"%[kind,int(enemy.phase)%8])

func animate_enemy_death(enemy: Dictionary, floor: float) -> void:
	var node: Node3D = enemy.node
	var age: float = enemy.age
	var falls_from_ceiling: bool = enemy.ceiling and enemy.lift>.001
	var pool_start := .9
	if enemy.ceiling:
		var fall: Dictionary = layout.crawlerFall
		var attached: bool = enemy.lift>=.999 and enemy.climb<0 and enemy.drop<0
		var release := float(fall.release) if attached else 0.0
		var flight := (float(fall.ground)-float(fall.release))*sqrt(enemy.lift)
		var impact := release+flight
		var phase := minf(1,age/1.65)
		pool_start = 1.22
		if falls_from_ceiling:
			var progress := clampf((age-release)/maxf(flight,.001),0,1)
			node.position.y = lerpf(enemy.death_height,floor,progress*progress)
			if age<release:
				phase = .27*age/release
			elif age<impact:
				phase = lerpf(.27,.65,progress)
			else:
				phase = lerpf(.65,1,clampf((age-impact)/.55,0,1))
			pool_start = impact+.24
		node.play_death(phase,age,falls_from_ceiling)
	else:
		node.collapse(age)
	if age>=pool_start and not enemy.has("pool"):
		var offset := Vector3(0,0,.40).rotated(Vector3.UP,node.rotation.y) if falls_from_ceiling else Vector3.ZERO
		var p := Vector3(node.position.x,floor+.015,node.position.z)+offset
		enemy.pool = colored_box(actors,p,Vector3(.66,.016,.43),Color("#160d13"))
	if enemy.has("pool"):
		enemy.pool.scale = Vector3.ONE*clampf((age-pool_start)*1.12,.1,1)

func ceiling_mount(x: float, z: float) -> float:
	return float(layout.roofs[room_at(x,z)])-.012

func ceiling_path_clear(at: Vector3) -> bool:
	var top := ceiling_mount(at.x,at.z)-.10
	for offset: Vector3 in [Vector3.ZERO,Vector3.LEFT*.25,Vector3.RIGHT*.25,Vector3.FORWARD*.25,Vector3.BACK*.25]:
		var foot := at+offset
		if not ray(foot+Vector3.UP*.35,Vector3(foot.x,top,foot.z)).is_empty():
			return false
	return true

func enemy_sees_hero(enemy: Dictionary) -> bool:
	var p: Vector3 = enemy.node.position
	var player := body.position
	if pursuit_zone(p)!=pursuit_zone(player):
		return false
	var perched: bool = enemy.ceiling and not enemy.standing and enemy.drop<0
	var distance := planar(p,player)
	var limit := 16.0 if enemy.ceiling or enemy.provoked>0 else 10.1 if enemy.get("alert",0.0)>0.0 else 6.25
	if distance>limit:
		return false
	var floor := floor_height(p.x,p.z)
	var eye := Vector3(p.x,p.y-.42 if perched else floor+(1.40 if enemy.standing else .82),p.z)
	return ray(eye,player+Vector3.UP*.92).is_empty()

func pursuit_heading(enemy: Dictionary, perched: bool) -> Vector3:
	var at: Vector3 = enemy.node.position
	var goal := body.position
	var target := Vector3(goal.x,at.y,goal.z)
	if chase_segment_clear(at,target,perched):
		enemy.route.clear()
		return (target-at).normalized()
	if enemy.route_wait<=0.0:
		enemy.route = build_chase_path(at,target,perched)
		enemy.route_wait = .28
	var route: PackedVector3Array = enemy.route
	while not route.is_empty() and planar(at,route[0])<.19:
		route.remove_at(0)
	enemy.route = route
	if route.is_empty():
		return (target-at).normalized()
	var next := route[0]
	return Vector3(next.x-at.x,0.0,next.z-at.z).normalized()

func build_chase_path(start: Vector3,target: Vector3,perched: bool) -> PackedVector3Array:
	var graph := AStar3D.new()
	var points: Array[Vector3] = [start,target]
	for waypoint: Vector2 in pursuit_waypoints.get(pursuit_zone(start),[]):
		points.append(Vector3(waypoint.x,start.y,waypoint.y))
	for i in points.size():
		graph.add_point(i,points[i])
		for other in i:
			if chase_segment_clear(points[i],points[other],perched):
				graph.connect_points(i,other)
	var route := graph.get_point_path(0,1)
	if not route.is_empty():
		route.remove_at(0)
	return route

func chase_segment_clear(from: Vector3,to: Vector3,perched: bool) -> bool:
	var y := from.y-.38 if perched else floor_height(from.x,from.z)+.37
	var start := Vector3(from.x,y,from.z)
	var finish := Vector3(to.x,y,to.z)
	var side := (finish-start).normalized().cross(Vector3.UP)*.25
	for offset: Vector3 in [Vector3.ZERO,side,-side]:
		if not ray(start+offset,finish+offset).is_empty():
			return false
	return true

func walk_monster(enemy: Dictionary, heading: Vector3, distance: float) -> bool:
	if heading.is_zero_approx() or distance<=0.0:
		return false
	var node: Node3D = enemy.node
	var p := node.position
	var perched: bool = enemy.ceiling and not enemy.standing and enemy.drop<0
	for turn in [0,.73,-.73]:
		var move := heading.rotated(Vector3.UP,turn)*distance
		var next := p+move
		if not is_on_station(next) or pursuit_zone(next)!=pursuit_zone(p):
			continue
		if planar(next,body.position)<.60 and planar(next,body.position)<planar(p,body.position):
			continue
		if chase_segment_clear(p,next+move.normalized()*.17,perched):
			node.position = next
			node.rotation.y = lerp_angle(node.rotation.y,atan2(move.x,move.z),.14)
			return true
	return false

func advance_enemy_melee(enemy: Dictionary,dt: float) -> void:
	var previous: float = enemy.melee
	enemy.melee += dt
	var node: Node3D = enemy.node
	var kind := "standing" if enemy.standing else "floor"
	set_frame(node,"crawler_%s_attack_%d"%[kind,clampi(int(enemy.melee/MELEE_DURATION*10),0,10)])
	if previous<MELEE_CONTACT and enemy.melee>=MELEE_CONTACT:
		var offset := body.position-node.position
		var forward := Vector3(sin(node.rotation.y),0,cos(node.rotation.y))
		var aligned := forward.dot(Vector3(offset.x,0,offset.z).normalized())>.45
		if aligned and planar(node.position,body.position)<1.50 and enemy_sees_hero(enemy):
			attack(enemy,false)
	if enemy.melee>=MELEE_DURATION:
		enemy.melee = -1.0
		enemy.cooldown = ENEMY_RECOVERY

func attack(enemy: Dictionary,recover := true) -> void:
	if recover:
		enemy.cooldown = ENEMY_RECOVERY
	if hurt>0 or view_mode!="playing":
		return
	if recover:
		play("attack",enemy.node.position)
	hurt = HIT_GAP
	reload_time = -1.0
	hurt_push = body.position-enemy.node.position
	hurt_push.y = 0.0
	hurt_push = hurt_push.normalized()
	state.health = maxi(0,state.health-23)
	swing = -1
	hud.flash()
	if state.health==0:
		start_player_death(enemy if enemy.ceiling else {})

func start_player_death(attacker: Dictionary) -> void:
	state.health = 0
	view_mode = "dying"
	death_time = 0.0
	body.velocity = Vector3.ZERO
	swing = -1
	reload_time = -1
	hud.playing()
	radio_belt.hide()
	hero.visible = true
	scene_shapes.clear()
	finisher = {}
	if not attacker.is_empty():
		var delta: Vector3 = attacker.node.position-body.position
		var facing := atan2(delta.x,delta.z)
		finisher = {"node":attacker.node,"yaw":facing,"start_yaw":body.rotation.y,"start":attacker.node.position}
		finisher.initial_pose = attacker.node.capture_pose()
		finisher.floor_y = floor_height(attacker.node.position.x,attacker.node.position.z)
		attacker.node.rotation.y = facing+PI
		play("attack",attacker.node.position)
	var pivot := body.position+Vector3.UP*.82
	var heading: float = finisher.get("yaw",body.rotation.y)
	for angle: float in [1.32,-1.32,2.1,-2.1,PI,0.0]:
		var eye := pivot+Vector3(0,.66,2.85).rotated(Vector3.UP,heading+angle)
		if ray(pivot,eye).is_empty():
			camera.position = eye
			break
	camera.look_at(pivot)
	camera.fov = 58

func advance_player_death(dt: float) -> void:
	death_time += dt
	var age := death_time
	var clip := "death"
	if not finisher.is_empty():
		var monster: Node3D = finisher.node
		body.rotation.y = lerp_angle(finisher.start_yaw,finisher.yaw,smoothstep(0,.35,age))
		monster.sample_pose(&"floor_strike_finisher",clampf(age/(2*FINISHER_CONTACT),0,1))
		if age<.30:
			monster.blend_from(finisher.initial_pose,smoothstep(0,.30,age))
		var lunge := smoothstep(.18,FINISHER_CONTACT,age)*(1.0-smoothstep(.70,1.22,age))
		var toward: Vector3 = body.position-finisher.start
		toward.y = 0
		monster.position = Vector3(finisher.start)+toward.normalized()*maxf(0,toward.length()-.74)*lunge
		monster.position.y = lerpf(finisher.start.y,finisher.floor_y,smoothstep(0,.48,age))+.23*lunge
		if age<FINISHER_CONTACT:
			set_frame(hero,"hero_idle_0")
			return
		age -= FINISHER_CONTACT
		clip = "death_cut"
		var side := Vector3.RIGHT.rotated(Vector3.UP,body.rotation.y)
		var origin := body.position+Vector3.UP*1.50
		if not is_instance_valid(detached_head):
			detached_head = model("hero_detached_head",actors,origin)
			var hit := ray(origin,origin+side*.62)
			finisher.travel = maxf(0,origin.distance_to(hit.position)-.12) if not hit.is_empty() else .62
		detached_head.position = origin+side*float(finisher.travel)*smoothstep(0,.84,age)
		detached_head.position.y = maxf(body.position.y+.16,origin.y+.6*age-4.9*age*age)
		detached_head.rotation = Vector3(.3,body.rotation.y,2.0)*Vector3(minf(1,age/.8),1,minf(1,age/.8))
	apply_scene_pose(clip,age)
	hud.death_fade.color = Color(0,0,0,smoothstep(DEATH_POSE_END,DEATH_POSE_END+DEATH_FADE,age))
	if age>=DEATH_POSE_END+DEATH_FADE:
		view_mode = "lost"
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		hud.result(false)

func target_enemy(max_range := INF, melee := false, screen_aim := false) -> Dictionary:
	if screen_aim:
		return aimed_hit(max_range).get("enemy",{})
	var selected: Dictionary = {}
	var best := max_range * max_range
	var eye := body.position+Vector3.UP*1.22
	for enemy: Dictionary in monsters:
		if enemy.hp<=0 or (not state.encounter and enemy.id=="first"):
			continue
		var p: Vector3 = enemy.node.position
		var point := p+Vector3.UP*(.79 if enemy.standing else -.38 if enemy.lift>.48 else .45)
		if melee:
			var forward := Vector2(sin(yaw),cos(yaw))
			if forward.dot(Vector2(p.x-body.position.x,p.z-body.position.z).normalized())<.35:
				continue
		var distance := eye.distance_squared_to(point) if not melee else pow(planar(body.position,p),2)
		if distance>max_range*max_range or (melee and enemy.lift>.30):
			continue
		if distance>=best:
			continue
		if not ray(eye,point).is_empty():
			continue
		best = distance
		selected = enemy
	return selected

func aimed_hit(max_range: float) -> Dictionary:
	var center := get_viewport().get_visible_rect().get_center()
	var start := camera.project_ray_origin(center)
	var finish := start+camera.project_ray_normal(center)*max_range
	var obstruction := ray(start,finish)
	if not obstruction.is_empty():
		finish = obstruction.position
	var nearest := start.distance_squared_to(finish)
	var hit := {}
	var origin := body.position+Vector3.UP*1.22
	for enemy: Dictionary in monsters:
		if enemy.hp<=0 or (not state.encounter and enemy.id=="first"):
			continue
		var node: Node3D = enemy.node
		var volumes: Array[Transform3D] = [node.shot_head()]
		volumes.append_array(node.shot_body())
		for index in volumes.size():
			var world_box := volumes[index]
			var local_box := world_box.affine_inverse()
			var local_hit := Geometry3D.segment_intersects_sphere(local_box*start,local_box*finish,Vector3.ZERO,1.0)
			if local_hit.is_empty():
				continue
			var contact: Vector3 = world_box*local_hit[0]
			var distance := start.distance_squared_to(contact)
			if distance<nearest and ray(origin,contact).is_empty():
				nearest = distance
				hit = {"enemy":enemy,"contact":contact,"headshot":index==0}
	return hit

func fire() -> void:
	if recoil>0 or state.ammo<=0 or reload_time>=0.0:
		return
	state.ammo -= 1
	recoil = .32
	play("shot",body.position)
	var hit := aimed_hit(20.0) if aiming() else {}
	var enemy: Dictionary = hit.get("enemy",{}) if aiming() else target_enemy(20.0)
	var high := look_pitch>.14
	if not enemy.is_empty():
		var point: Vector3 = enemy.node.position
		yaw = atan2(point.x-body.position.x,point.z-body.position.z)
		body.rotation.y = yaw
		high = enemy.lift>.48
		var headshot: bool = hit.get("headshot",false)
		damage(enemy,6 if headshot else 3,false,headshot,hit.get("contact",Vector3.INF))
	flash_muzzle(high)

func strike() -> void:
	var enemy := target_enemy(1.63,true)
	if enemy.is_empty():
		return
	damage(enemy,3 if pipe_attack=="pipe_overhead" else 2,true)
	enemy.pipe_hits += 1
	if enemy.hp>0 and enemy.stun_guard<=0.0 and enemy.pipe_hits%3==0:
		enemy.stun = 0.0
		enemy.counter = .56

func damage(enemy: Dictionary, amount: int, melee := false, headshot := false, contact := Vector3.INF) -> void:
	if enemy.hp<=0 or view_mode!="playing":
		return
	if not enemy.engaged and enemy.provoked<=0.0 and enemy.melee<0 and enemy.windup<=0.0 and enemy.drop<0:
		enemy.stun_guard = ENTRY_STUN_RESIST
		enemy.stun = 0.0
		enemy.shot_flinch = 0.0
	enemy.hp -= amount
	enemy.alert = 3.0
	enemy.provoked = 3.2
	enemy.engaged = true
	if enemy.stun_guard<=0.0:
		enemy.windup = 0.0
		enemy.melee = -1.0
		enemy.stun = .54 if amount==2 else .81
		if enemy.hp>0:
			enemy.node.react_to_hit(enemy.stun)
	if enemy.hp<=0:
		enemy.death_height = enemy.node.position.y
		play("death",enemy.node.position)
		if headshot:
			var head: Transform3D = enemy.node.shot_head()
			enemy.node.shatter_head()
			CreatureEffects.spray(actors,head.origin,Color("#653b31"),22)
	elif not melee:
		if enemy.stun_guard<=0.0:
			var away: Vector3 = enemy.node.position-body.position
			away.y = 0.0
			enemy.shot_push = away.normalized()
			enemy.shot_flinch = SHOT_FLINCH
			enemy.counter = 0.0
			if enemy.drop>=0:
				enemy.hit = true
		play("hurt",enemy.node.position)
	var drop_at: Vector3 = contact if contact!=Vector3.INF else enemy.node.position+Vector3.UP*.52
	for i in 7:
		var particle := colored_box(actors,drop_at,Vector3.ONE*.033,Color("#160e17"))
		var tween := create_tween().set_parallel(true)
		var spread := Vector3(randf_range(-.31,.31),randf_range(-.28,.13),randf_range(-.31,.31))
		tween.tween_property(particle,"position",drop_at+spread,.25)
		tween.tween_property(particle,"scale",Vector3.ZERO,.32)
		tween.chain().tween_callback(particle.queue_free)
	if enemy.hp<=0:
		enemy.collider.set_deferred("collision_layer",0)
		state.collected["monster_"+enemy.id] = true
		var p: Vector3 = enemy.node.position
		if not enemy.ceiling:
			var rupture: Vector3 = enemy.node.rupture()
			CreatureEffects.spray(actors,rupture,Color("#625448"),12)
			CreatureEffects.spray(actors,rupture,Color.WHITE,36,true)
			var source := Vector3(p.x,floor_height(p.x,p.z)+.55,p.z)
			rot_clouds.append({"node":CreatureEffects.cloud(actors,source),"age":0.0})
		if enemy.id=="first" and room_at(p.x,p.z)=="pump":
			state.collected["monster_first_pump"] = true

func update_rot_clouds(dt: float, can_hurt: bool) -> void:
	var exposed := false
	for index in range(rot_clouds.size()-1,-1,-1):
		var cloud: Dictionary = rot_clouds[index]
		cloud.age += dt
		if cloud.age>=CreatureEffects.CLOUD_TIME:
			cloud.node.queue_free()
			rot_clouds.remove_at(index)
			continue
		if not can_hurt:
			continue
		var source: Vector3 = cloud.node.position
		var radius := CreatureEffects.CLOUD_RADIUS*smoothstep(0.0,.62,cloud.age)
		var throat := body.position+Vector3.UP*1.0
		if planar(source,body.position)<radius and absf(source.y-throat.y)<1.50 and ray(source,throat).is_empty():
			exposed = true
	if not can_hurt:
		return
	cough_gap = maxf(0.0,cough_gap-dt)
	if cough_time>=0:
		cough_time += dt
		if cough_time>=COUGH_DURATION:
			cough_time = -1.0
	if not exposed:
		poison_tick = 0.0
		return
	if cough_gap<=0.0 and swing<0 and hurt<=.58:
		cough_time = 0.0
		cough_gap = 1.25
		play("cough",null,-21.0,randf_range(.94,1.05))
	poison_tick += dt
	if poison_tick>=.45:
		poison_tick -= .45
		state.health = maxi(0,state.health-4)
		if state.health==0:
			start_player_death({})

func _update_audio(dt: float) -> void:
	update_local_audio(dt)
	var live := view_mode in ["playing","pause","map","inventory","pickup","reading"]
	var score_active: bool = live or (view_mode=="scene" and scene.get("id","")=="door")
	var fighting := false
	if score_active and state.encounter:
		var player_room := pursuit_zone(body.position)
		for enemy: Dictionary in monsters:
			if enemy.hp<=0 or not enemy.engaged:
				continue
			var p: Vector3 = enemy.node.position
			if pursuit_zone(p)==player_room and planar(p,body.position)<10.1:
				fighting = true
				break
	update_score(dt,score_active,fighting)
	var hiss := 0.0
	if live and state.radio_ready:
		for enemy: Dictionary in monsters:
			if enemy.hp>0 and not enemy.ceiling and can_hear_creature(enemy.node.position):
				hiss = maxf(hiss, 1-planar(enemy.node.position,body.position)/(12.0 if state.amplified else 8.5))
	var level := lerpf(-60,-14,hiss) if hiss>.10 else -60.0
	if scene.get("id","")=="radio_message":
		level = -29.0 if scene.time>.9 else -18.0
	mix_radio(level,dt)

func can_hear_creature(source: Vector3) -> bool:
	var player := body.position
	var room := room_at(source.x,source.z)
	if room_at(player.x,player.z)==room:
		return true
	var top := float(layout.roofs[room])
	var height := source.y-.43 if source.y>top-.62 else source.y+.66
	return ray(player+Vector3.UP*.94,Vector3(source.x,height,source.z)).is_empty()

func update_local_audio(dt: float) -> void:
	for voice in get_tree().get_nodes_in_group("creature_one_shots"):
		if voice.has_meta("creature_source"):
			voice.volume_db = voice.get_meta("creature_volume") if can_hear_creature(voice.get_meta("creature_source")) else -80.0
	var inside := view_mode!="title" and drawn_area=="pump" and room_at(body.position.x,body.position.z)=="pump"
	var starting: bool = scene.get("id","")=="power" and scene.time>=1.22 and drawn_area=="pump"
	if pump_audio.stream and (starting or (inside and state.get("power",false))):
		pump_audio.volume_db = move_toward(pump_audio.volume_db,-21.0,dt*160.0)
		if not pump_audio.playing:
			pump_audio.play()
	else:
		pump_audio.volume_db = -60.0
		if pump_audio.playing:
			pump_audio.stop()

func update_score(dt: float, active: bool, fighting: bool) -> void:
	score_level = move_toward(score_level,1.0 if active else 0.0,dt/.70)
	if active:
		score_mix = move_toward(score_mix,1.0 if fighting else 0.0,dt/(1.1 if fighting else 1.65))
	var angle := score_mix*PI*.5
	var ambient: AudioStreamPlayer = music.ambient
	var encounter: AudioStreamPlayer = music.combat
	ambient.volume_db = linear_to_db(maxf(.001,score_level*cos(angle)*db_to_linear(AMBIENT_GAIN)))
	encounter.volume_db = linear_to_db(maxf(.001,score_level*sin(angle)*db_to_linear(ENCOUNTER_GAIN)))
	if score_level>0.0:
		if ambient.stream and not ambient.playing:
			ambient.play()
		if score_mix>0.0 and encounter.stream and not encounter.playing:
			encounter.play()
	else:
		ambient.stop()
	if score_mix==0.0 or score_level==0.0:
		encounter.stop()
	elif encounter.get_playback_position()>=ENCOUNTER_LOOP_END:
		encounter.seek(0.0)
