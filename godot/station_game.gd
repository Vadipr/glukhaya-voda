extends Node3D

const SAVE_PATH = "user://station_save.json"
const MAX_AMMO = 10
const HIT_GAP = 1.12
const Hud = preload("res://godot/station_hud.gd")
const SURFACE = preload("res://godot/retro_surface.gdshader")
const DESK_NOTE = "По непонятным причинам отключения электричества участились. Насос обесточен. В щитке возле рычага перегорела пробка. До замены пробки подвал закрыт."
const ENGINEER_NOTE = "Уже который день не могу выяснить причину перегрузки. Постоянно перегорают пробки. Пробовал вызвать инженеров снизу по рации, но сигнал не доходит. Забыл этот чёртов усилитель в подвале. Почему руководство не купило рации помощнее?\n\nМл. инженер Семён Филиппов"
const SOUNDS = {
	"shot": "player/pistol-shot.mp3", "pickup": "player/pickup.mp3", "step": "player/hero-step.wav",
	"door": "environment/door-open.mp3", "spark": "environment/powerful-spark-sound.mp3",
	"pump": "environment/diesel-generator.mp3", "water": "environment/Sound_15756.mp3",
	"rummage": "monsters/leonard2.wav", "attack": "monsters/gargle11.wav",
	"hurt": "monsters/hurt6.wav", "death": "monsters/dying3.wav",
	"radio": "radio/walkie-talkie-noise.mp3", "radio_test": "radio/radio-test.wav",
	"ambient": "music/station-ambient.wav", "combat": "music/Industrial horror ambient playlist.mp3",
	"idle": "monsters/breathing3.wav", "crawl": "monsters/gargle9.wav"
}

var layout: Dictionary
var meshes: Dictionary = {}
var material := ShaderMaterial.new()
var world := Node3D.new()
var room_geometry: Dictionary = {}
var drawn_area := ""
var actors := Node3D.new()
var body := CharacterBody3D.new()
var hero := MeshInstance3D.new()
var camera := Camera3D.new()
var beam := SpotLight3D.new()
var water_node: MeshInstance3D
var control_node: MeshInstance3D
var hud: CanvasLayer
var state: Dictionary = {}
var doors: Array = []
var props: Dictionary = {}
var interactables: Array = []
var monsters: Array = []
var streams: Dictionary = {}
var music: Dictionary = {}
var lamp_nodes: Array = []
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
var step_count := 0
var hurt := 0.0
var hurt_yaw := 0.0
var recoil := 0.0
var swing := -1.0
var death_time := 0.0
var combat := 0.0
var noticed := false
var mouse_aim := false

func _ready() -> void:
	layout = JSON.parse_string(FileAccess.get_file_as_string("res://godot/generated/station.json"))
	material.shader = SURFACE
	_load_meshes()
	add_child(world)
	add_child(actors)
	_make_environment()
	_make_geometry()
	_make_player()
	_load_sounds()
	hud = Hud.new()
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

func set_frame(node: MeshInstance3D, id: String) -> void:
	if meshes.has(id) and node.mesh != meshes[id]:
		node.mesh = meshes[id]

func _make_environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("#404438")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#b6c8ae")
	env.ambient_light_energy = .31
	env.fog_enabled = true
	env.fog_light_color = Color("#4c5344")
	env.fog_density = .058
	var root := WorldEnvironment.new()
	root.environment = env
	add_child(root)
	var sky := DirectionalLight3D.new()
	sky.rotation_degrees = Vector3(-44, 35, 0)
	sky.light_energy = .14
	add_child(sky)

func floor_height(x: float, z: float) -> float:
	var room := room_at(x, z)
	if room == "basement":
		return -float(layout.steps.count) * float(layout.steps.rise)
	if room == "stairs":
		var level := floorf((x - float(layout.steps.start)) / float(layout.steps.run)) + 1
		return -clampf(level, 0, float(layout.steps.count)) * float(layout.steps.rise)
	return 0.0

func room_at(x: float, z: float) -> String:
	for id in layout.rooms:
		var b: Array = layout.rooms[id].bounds
		if x >= b[0] and x <= b[1] and z >= b[2] and z <= b[3]:
			return id
	return area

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

func _make_geometry() -> void:
	for id in layout.rooms:
		var room_node := Node3D.new()
		world.add_child(room_node)
		room_geometry[id] = room_node
		for suffix in ["_props", "_full", "_power"]:
			var key: String = id + suffix
			if meshes.has(key):
				var node := model(key, room_node)
				if suffix == "_power":
					lamp_nodes.append(node)
		var b: Array = layout.rooms[id].bounds
		match id:
			"stairs":
				var start: float = layout.steps.start
				var run: float = layout.steps.run
				var rise: float = layout.steps.rise
				var count: int = layout.steps.count
				slab([b[0], start, b[2], b[3]], -.2, .2)
				for i in count:
					slab([start+i*run, start+(i+1)*run, b[2], b[3]], -(i+1)*rise-.22, .22)
				if start+count*run < b[1]:
					slab([start+count*run,b[1],b[2],b[3]], -count*rise-.22,.22)
			"basement": slab(b, -1.76, .2)
			_: slab(b, -.2, .2)
	slab([-.97,.97,12.65,13.55],-.2,.2)
	slab([-6.83,6.83,.57,.76],0,2.15)
	slab([-7.10,-6.84,.64,13.0],0,2.1)
	slab([6.84,7.10,.64,13.0],0,2.1)
	for b: Array in layout.walls:
		slab(b, -1.65 if b[0]<3.56 and b[2]>41 else 0.0, 4.7)
	for b: Array in layout.obstacles:
		var room := room_at((b[0]+b[1])*.5,(b[2]+b[3])*.5)
		slab(b, -1.56 if room=="basement" else 0.0, 1.18)
	for gate: Dictionary in layout.doors:
		if gate.get("open", false):
			continue
		var width: float = gate.to-gate.from
		var pivot := Node3D.new()
		world.add_child(pivot)
		pivot.position = gate_point(gate, gate.from, 0, 0)
		var axis: bool = gate.axis=="x"
		var pos := Vector3(0,1.08,width*.5) if axis else Vector3(width*.5,1.08,0)
		var size := Vector3(.105,2.14,width-.1) if axis else Vector3(width-.1,2.14,.105)
		colored_box(pivot,pos,size,Color("#4f3d2e"))
		for y in [.28,1.10,1.94]:
			var bar := Vector3(.15,.077,size.z) if axis else Vector3(size.x,.077,.15)
			colored_box(pivot,Vector3(pos.x,y,pos.z),bar,Color("#794b33"))
		var blocker := box_collider(world,gate_point(gate,(gate.from+gate.to)*.5,0,1.08),size)
		doors.append({"gate":gate,"pivot":pivot,"body":blocker})
	water_node = colored_box(world, Vector3(-5.84,-.63,44.30),Vector3(17.65,.025,4.0),Color("#213b37"))
	control_node = model("controls",world)

func show_room_geometry(id: String) -> void:
	if drawn_area==id:
		return
	drawn_area = id
	var visible_rooms: Array = [id]
	for gate: Dictionary in layout.doors:
		if gate.rooms.has(id):
			for neighbour in gate.rooms:
				if not visible_rooms.has(neighbour):
					visible_rooms.append(neighbour)
	for room in room_geometry:
		room_geometry[room].visible = visible_rooms.has(room)

func gate_point(gate: Dictionary, along: float, across: float, height: float) -> Vector3:
	var y: float = gate.get("y",0.0)+height
	return Vector3(gate.at+across,y,along) if gate.axis=="x" else Vector3(along,y,gate.at+across)

func _make_player() -> void:
	body.collision_layer = 2
	body.collision_mask = 1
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
	camera.fov = 58
	camera.near = .055
	camera.current = true
	add_child(camera)
	beam.position = Vector3(-.10,1.26,.14)
	beam.rotation_degrees.y = 180
	beam.light_color = Color("#f0e2b9")
	beam.light_energy = 2.45
	beam.spot_range = 14
	beam.spot_angle = 33
	beam.shadow_enabled = true
	body.add_child(beam)

func _load_sounds() -> void:
	for id in SOUNDS:
		var path: String = "res://assets/audio/" + SOUNDS[id]
		streams[id] = load(path) if ResourceLoader.exists(path) else null
	for id in ["ambient","combat","radio"]:
		var audio := AudioStreamPlayer.new()
		audio.stream = streams[id]
		audio.volume_db = -60
		add_child(audio)
		music[id] = audio
	if streams.radio is AudioStreamMP3:
		streams.radio.loop = true

func play(id: String, at: Variant = null, volume := -6.0) -> void:
	if streams.get(id)==null:
		return
	var audio: Node
	if at is Vector3:
		audio = AudioStreamPlayer3D.new()
		audio.position = at
		audio.max_distance = 15
	else:
		audio = AudioStreamPlayer.new()
	audio.stream = streams[id]
	audio.volume_db = volume
	add_child(audio)
	audio.finished.connect(audio.queue_free)
	audio.play()

func mix_audio(id: String, target: float, dt: float, start := 0.0, stop := INF) -> void:
	var audio: AudioStreamPlayer = music[id]
	if not audio.stream:
		return
	var gain := lerpf(db_to_linear(audio.volume_db),db_to_linear(target),1-exp(-dt*(1.46 if target>audio.volume_db else 1.91)))
	audio.volume_db = linear_to_db(maxf(gain,.001))
	if target>-50 and not audio.playing:
		audio.play(start)
	if audio.playing and audio.get_playback_position()>=stop:
		audio.seek(start)
	if target<=-50 and audio.volume_db<-55:
		audio.stop()

func fresh_state() -> Dictionary:
	var stock := {}
	for group in 3:
		var choices: Array = layout.ammo.filter(func(cache): return cache.group==group)
		stock[choices.pick_random().id] = randi_range(4,9)
	return {"health":100,"ammo":0,"reserve":0,"meds":0,"items":{},"collected":{},"stock":stock,
		"weapon":"","light":true,"blood":false,"encounter":false,"fuse_ready":false,"power":false,"radio_ready":false}

func read_save() -> Dictionary:
	if not FileAccess.file_exists(SAVE_PATH):
		return {}
	var data: Variant = JSON.parse_string(FileAccess.get_file_as_string(SAVE_PATH))
	if data is Dictionary and data.get("state") is Dictionary and data.get("position") is Array and data.position.size()==3:
		return data
	return {}

func show_title() -> void:
	view_mode = "title"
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
		if world.has_node("PowerLights"):
			world.get_node("PowerLights").visible = saved.state.get("power",false)
	scene.clear()
	hud.show_title(not saved.is_empty())

func begin(load_saved := false) -> void:
	state = fresh_state()
	body.position = Vector3(.3,.02,2.32)
	yaw = 0.0
	drawn = false
	if load_saved:
		var saved := read_save()
		if not saved.is_empty():
			state.merge(saved.state,true)
			body.position = v(saved.position)
			yaw = saved.yaw
	body.rotation.y = yaw
	body.velocity = Vector3.ZERO
	hurt = 0
	recoil = 0
	swing = -1
	combat = 0
	step_count = 0
	noticed = false
	close_scene()
	_rebuild_actors()
	camera.position = body.position+Vector3(0,2.5,-3.15).rotated(Vector3.UP,yaw)
	camera.look_at(body.position+Vector3.UP)
	area = room_at(body.position.x,body.position.z)
	camera_area = ""
	view_mode = "playing"
	hud.playing()
	hud.notice("Станция впереди. Нужно найти вход.")

func save_game() -> void:
	var file := FileAccess.open(SAVE_PATH,FileAccess.WRITE)
	if file:
		var p := body.position
		file.store_string(JSON.stringify({"state":state,"position":[p.x,p.y,p.z],"yaw":yaw,"room":room_at(p.x,p.z)}))
		hud.notice("Запись сохранена.")

func _rebuild_actors() -> void:
	for node in actors.get_children():
		node.queue_free()
	for trace in blood_traces:
		trace.node.queue_free()
	blood_traces.clear()
	monsters.clear()
	props.clear()
	interactables.clear()
	for id in ["plan","pistol","radio","batteries","pipe","amplifier"]:
		add_prop(id,id,spot(id),id)
	add_prop("desk_note","memo",spot("deskNote"),"desk_note")
	add_prop("engineer_note","memo",spot("engineerNote")+Vector3.UP*.016,"engineer_note")
	add_prop("fuse","fuse",spot("storeFuse"),"fuse",spot("storeFuseReach"))
	interactables.append({"id":"journal","position":spot("journal"),"reach":1.17})
	interactables.append({"id":"panel","position":spot("panel"),"reach":1.14})
	interactables.append({"id":"lever","position":spot("lever"),"reach":1.08})
	interactables.append({"id":"water","position":spot("water"),"reach":1.30})
	interactables.append({"id":"exit","position":spot("exit"),"reach":1.14})
	for box: Dictionary in layout.medical:
		var id: String = "med_" + box.id
		var point := Vector3(box.x,box.y,box.z)
		props[id] = model("medical_open" if state.collected.has(id) else "medical",actors,point)
		interactables.append({"id":id,"position":Vector3(box.x,box.y,box.reachZ),"reach":1.0})
	for cache: Dictionary in layout.ammo:
		if state.stock.has(cache.id):
			var id: String = "ammo_" + cache.id
			var point := Vector3(cache.x,cache.y,cache.z)
			add_prop(id,"ammo",point,id,Vector3(cache.reach[0],point.y,cache.reach[1]))
	if not state.collected.has("monster_first"):
		spawn_monster("first",layout.spot.first,false)
	if state.encounter:
		spawn_later_monsters()
	update_power()
	refresh_props()

func add_prop(id: String, mesh_id: String, point: Vector3, action: String, reach_point := Vector3.INF) -> void:
	props[id] = model(mesh_id,actors,point)
	var target := point if reach_point==Vector3.INF else reach_point
	if id in ["plan","pistol","radio","desk_note","batteries"]:
		target.x += .57
		if id == "batteries":
			target = Vector3(5.52,point.y,53.42)
	interactables.append({"id":action,"position":target,"reach":.98})

func refresh_props() -> void:
	for id in props:
		if id.begins_with("med_"):
			set_frame(props[id],"medical_open" if state.collected.has(id) else "medical")
		else:
			props[id].visible = not state.collected.has(id)

func update_power() -> void:
	water_node.visible = not state.power
	water_node.position.y = -.63
	set_frame(control_node,"controls_power" if state.power else "controls_ready" if state.fuse_ready else "controls")
	for lamp in lamp_nodes:
		lamp.visible = state.power
	if not world.has_node("PowerLights"):
		var container := Node3D.new()
		container.name = "PowerLights"
		world.add_child(container)
		for id in ["entry","a","b","c","pump","dining","store","pharmacy","stairs","basement"]:
			var b: Array = layout.rooms[id].bounds
			var light := OmniLight3D.new()
			light.position = Vector3((b[0]+b[1])*.5,2.68 if id!="basement" else .85,(b[2]+b[3])*.5)
			light.omni_range = 9
			light.light_energy = 1.06
			light.light_color = Color("#d9d3a9")
			container.add_child(light)
	world.get_node("PowerLights").visible = state.power

func action_label(id: String) -> String:
	if state.collected.has(id):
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
		"journal": return "Сделать запись"
		"desk_note","engineer_note": return "Прочитать записку"
		_: return "Взять "+item_name(id)

func item_name(id: String) -> String:
	return {"plan":"План станции","pistol":"Пистолет","radio":"Рация","pipe":"Стальная труба","batteries":"Батарейки",
		"fuse":"Запасная пробка","amplifier":"Усилитель сигнала","desk_note":"Записка дежурного",
		"engineer_note":"Записка инженера","med":"Аптечка","ammo":"Патроны"}.get(id,id)

func look_for_interaction() -> void:
	nearby.clear()
	var best := INF
	for object: Dictionary in interactables:
		var p: Vector3 = object.position
		if room_at(p.x,p.z)!=area or action_label(object.id).is_empty():
			continue
		var gap := Vector2(body.position.x-p.x,body.position.z-p.z).length()
		if gap<object.reach and gap<best:
			best = gap
			nearby = object.duplicate()
	hud.prompt("" if aiming() or hurt>.58 or nearby.is_empty() else "Пробел  "+action_label(nearby.id))

func interact(id: String) -> void:
	if action_label(id).is_empty():
		return
	match id:
		"journal": save_game()
		"water": hud.notice("Подвал затоплен. Может есть способ её убрать?")
		"exit":
			view_mode = "won"
			hud.result(true)
		"panel":
			if state.items.has("fuse"):
				start_scene("fuse")
			else:
				hud.notice("Если я смогу найти замену, то смогу запустить насос.")
		"lever":
			if state.fuse_ready:
				start_scene("power")
			else:
				hud.notice("Сначала нужно заменить пробку.")
		"desk_note","engineer_note":
			view_mode = "reading"
			hud.note(item_name(id),DESK_NOTE if id=="desk_note" else ENGINEER_NOTE,func(): collect(id); resume_play())
		_:
			collect(id)

func collect(id: String) -> void:
	state.collected[id] = true
	refresh_props()
	if id.begins_with("ammo_"):
		var amount: int = state.stock[id.trim_prefix("ammo_")]
		state.reserve += amount
		show_pickup("ammo","Патроны × %d" % amount)
	elif id.begins_with("med_"):
		state.meds += 1
		show_pickup("medical","Аптечка")
	else:
		state.items[id] = true
		if id in ["pistol","pipe"] and state.weapon=="":
			state.weapon = id
		if id=="pistol":
			state.ammo = MAX_AMMO
		if not id.ends_with("_note"):
			show_pickup(id,item_name(id),"С ними рация может заработать" if id=="batteries" else "")
	play("pickup")

func show_pickup(id: String, label: String, description := "") -> void:
	view_mode = "pickup"
	hud.pickup(id,label,description)

func resume_play() -> void:
	view_mode = "playing"
	hud.playing()

func pause_game() -> void:
	view_mode = "pause"
	hud.pause_menu()

func inventory(story := false) -> void:
	view_mode = "inventory"
	hud.inventory(story)

func show_map(back_to_inventory := false) -> void:
	if state.items.has("plan"):
		view_mode = "map"
		hud.plan(back_to_inventory)

func primary_item_action(id: String) -> void:
	match id:
		"pistol","pipe":
			state.weapon = id
			inventory()
		"med":
			if state.meds>0 and state.health<100:
				state.meds -= 1
				state.health = mini(100,state.health+46)
				inventory()
		"ammo":
			reload()
			inventory()
		"plan": show_map(true)
		"radio","batteries":
			if state.items.has("radio") and state.items.has("batteries") and not state.radio_ready:
				state.items.erase("batteries")
				state.radio_ready = true
				play("radio_test")
				inventory()
		"desk_note","engineer_note":
			view_mode = "reading"
			hud.note(item_name(id),DESK_NOTE if id=="desk_note" else ENGINEER_NOTE,inventory)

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
		KEY_F: state.light = not state.light
		KEY_Q:
			if state.weapon!="" and hurt<=.58 and swing<0:
				drawn = not drawn
		KEY_R: reload()
		KEY_SPACE, KEY_E:
			if hurt>.58 or swing>=0:
				return
			if aiming() and code==KEY_SPACE:
				if state.weapon=="pistol":
					fire()
				else:
					swing = 0.0
			elif not aiming() and not nearby.is_empty():
				interact(nearby.id)

func aiming() -> bool:
	return view_mode=="playing" and drawn and state.weapon!="" and hurt<=.58 and Input.is_physical_key_pressed(KEY_SHIFT)

func reload() -> void:
	if not state.items.has("pistol"):
		return
	var quantity := mini(int(state.reserve),MAX_AMMO-int(state.ammo))
	state.reserve -= quantity
	state.ammo += quantity

func _physics_process(dt: float) -> void:
	if view_mode=="title":
		camera.position = title_eye
		camera.look_at(title_target)
		camera.fov = 52.0
		body.visible = false
		for id in music:
			mix_audio(id,-60.0,dt)
		return
	body.visible = true
	if view_mode=="scene":
		advance_scene(dt)
		return
	if view_mode=="dying":
		death_time += dt
		set_frame(hero,"hero_death_%d"%mini(11,int(death_time/2.15*12)))
		follow_camera(dt)
		if death_time>=2.15:
			view_mode = "lost"
			hud.result(false)
		return
	_update_audio(dt)
	if view_mode!="playing":
		return

	var aim := aiming()
	var locked := hurt>.58
	var forward := int(Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP)) - int(Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN))
	var turn := int(Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT)) - int(Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT))
	if locked or swing>=0:
		forward = 0
		turn = 0
	var run := forward>0 and not drawn and Input.is_physical_key_pressed(KEY_SHIFT)
	var critical: bool = state.health<=32
	yaw = lerp_angle(yaw,hurt_yaw,1-exp(-dt*12.0)) if locked else yaw+turn*dt*(1.9 if run else 2.26)
	body.rotation.y = yaw
	var heading := Vector3(sin(yaw),0,cos(yaw))
	var speed := (3.66 if run else .74 if aim else 2.12 if forward>0 else 1.19)*forward
	if critical:
		speed *= .78
	var travel := heading*speed if not locked else -heading*clampf((hurt-.58)/.54,0,1)*1.72
	var position := body.position
	if not locked and forward!=0 and try_door(position,position+travel*dt):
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
	if area=="stairs" and state.power:
		var step_height := floor_height(next.x,next.z)
		if step_height>position.y and step_height-position.y<.3:
			body.position.y = step_height+.025
	body.move_and_slide()
	if body.position.y<-4.0:
		body.position = position
		body.velocity = Vector3.ZERO
	area = room_at(body.position.x,body.position.z)
	if area=="yard" and body.position.z<1.53 and travel.z<-.01 and not noticed:
		noticed = true
		hud.notice("Я только приехал, мне нет смысла уходить так рано...")
	if area=="b" and not state.blood and not state.encounter and planar(body.position,spot("bloodOutside"))<1.46:
		start_scene("blood")
		return
	if area=="pump" and not state.encounter:
		start_scene("encounter")
		return
	var distance := planar(position,body.position)
	hurt = maxf(hurt-dt,0)
	recoil = maxf(recoil-dt,0)
	combat = maxf(combat-dt,0)
	if swing>=0:
		var previous := swing
		swing += dt
		if previous<.24 and swing>=.24:
			strike()
		if swing>.62:
			swing = -1
	for monster: Dictionary in monsters:
		update_monster(monster,dt)
		if view_mode=="dying":
			return
	var mode := "idle"
	var frame := 0
	if swing>=0 or aim and state.weapon=="pipe":
		mode = "pipe"
		frame = clampi(int(swing/.62*8),0,7)
	elif aim:
		mode = "aim"
		frame = clampi(4-int(recoil/.32*5),0,4)
	else:
		var prev := int(move_phase/PI)
		move_phase += distance*TAU/(1.60 if run else 1.22)
		if int(move_phase/PI)!=prev:
			play("step",null,-14)
			if critical:
				step_count -= 1
				if step_count<=0:
					lay_blood()
					step_count = randi_range(3,4)
		if not critical:
			step_count = 3
		if distance>.001:
			mode = "injured" if critical else "run" if run else "walk"
			var frames := 8 if critical else 20 if run else 10
			if drawn and not critical and not locked:
				mode = "pistol_walk" if state.weapon=="pistol" else "pipe_walk"
				frames = 10
			frame = int(fposmod(move_phase,TAU)/TAU*frames)
		elif critical:
			mode = "injured"
		elif drawn and not locked:
			mode = "pistol_low" if state.weapon=="pistol" else "pipe_low"
	set_frame(hero,"hero_%s_%d"%[mode,frame])
	for trace: Dictionary in blood_traces.duplicate():
		trace.life -= dt
		trace.node.scale = Vector3.ONE*clampf(trace.life/.55,0,1)
		if trace.life<=0:
			trace.node.queue_free()
			blood_traces.erase(trace)
	beam.visible = state.light
	follow_camera(dt)
	look_for_interaction()
	hud.aim(aim and state.weapon=="pistol")

func follow_camera(dt: float) -> void:
	show_room_geometry(area)
	var position := body.position
	var anchor := position+Vector3(0,1.55,0)
	var bounds: Array = layout.rooms[area].bounds
	var offset := Vector3(.26,2.20 if area=="yard" else 2.44,-3.55).rotated(Vector3.UP,yaw)
	var desired := position+offset
	desired.x = clampf(desired.x,bounds[0]+.37,bounds[1]-.37)
	desired.z = clampf(desired.z,bounds[2]+.38,bounds[3]-.38)
	if area=="yard":
		desired.z = maxf(desired.z,1.04)
	var collision := ray(anchor,desired)
	if not collision.is_empty():
		desired = collision.position+(anchor-collision.position).normalized()*.22
	var next := desired if camera_area!=area else camera.position.lerp(desired,1-exp(-dt*12))
	camera_area = area
	next.x = clampf(next.x,bounds[0]+.28,bounds[1]-.28)
	next.z = clampf(next.z,bounds[2]+.28,bounds[3]-.28)
	var crossing := ray(anchor,next)
	if not crossing.is_empty():
		next = desired
	camera.position = next
	var target := position+Vector3(0,1.14,0)+Vector3(sin(yaw),0,cos(yaw))*(1.55 if area=="yard" else .62)
	if not camera.position.is_equal_approx(target):
		camera.look_at(target)
	camera.fov = move_toward(camera.fov,64.0 if area=="yard" else 58.0,dt*40)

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
		if gate.rooms.has("pump") and not state.blood and not state.encounter:
			start_scene("blood")
			return true
		var entry := gate_point(gate,along,-sign_dir*.49,0)
		var exit := gate_point(gate,along,sign_dir*.66,0)
		scene = {"id":"door","time":0.0,"record":record,"entry":entry,"exit":exit,
			"sign":sign_dir,"along":along,"yaw":atan2(exit.x-entry.x,exit.z-entry.z)}
		view_mode = "scene"
		hud.cinema("")
		return true
	return false

func start_scene(id: String) -> void:
	scene = {"id":id,"time":0.0,"played":{},"start":body.position}
	view_mode = "scene"
	hud.cinema("")

func scene_sound(id: String, at: float, point: Variant = null) -> void:
	if scene.time>=at and not scene.played.has(id):
		scene.played[id] = true
		play(id,point)

func advance_scene(dt: float) -> void:
	scene.time += dt
	var id: String = scene.id
	if id=="door":
		var gate: Dictionary = scene.record.gate
		var t: float = scene.time
		show_room_geometry(room_at(scene.entry.x,scene.entry.z))
		scene.record.pivot.rotation.y = scene.sign*1.38*smoothstep(.15,.72,t)*(1.0 if gate.axis=="x" else -1.0)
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
	camera.position = v(frame.eye) if id=="encounter" else v(frame.eye).lerp(v(next.eye),factor)
	camera.look_at(v(frame.at) if id=="encounter" else v(frame.at).lerp(v(next.at),factor))
	camera.fov = frame.fov
	body.position = v(frame.actor).lerp(v(next.actor),factor)
	body.rotation.y = frame.yaw
	hero.visible = frame.hero
	set_frame(hero,"hero_walk_%d"%(int(frame.phase)%10) if frame.walk>.12 else "hero_idle_0")
	hud.cinema(frame.line)
	if id=="encounter" and not monsters.is_empty():
		var pose := "crawler_reveal_%d"%clampi(int((scene.time-6.27)*10),0,15) if scene.time>=6.27 else "crawler_rummage_%d"%(index%8)
		set_frame(monsters[0].node,pose)
		if scene.time>=.12 and not scene.played.has("rummage"):
			scene.played["rummage"] = true
			play("rummage",spot("first"),-31.0)
	if id=="fuse":
		scene_sound("spark",4.23,spot("panel"))
		if scene.time>=3.74:
			set_frame(control_node,"controls_ready")
	if id=="power":
		scene_sound("pump",1.22,spot("lever"))
		scene_sound("water",4.38,spot("water"))
		if frame.power>.28:
			world.get_node("PowerLights").visible = true
			for lamp in lamp_nodes:
				lamp.visible = true
			set_frame(control_node,"controls_power")
		water_node.position.y = lerpf(-.63,-1.62,frame.drain)
	if index==frames.size()-1:
		finish_scene()

func finish_scene() -> void:
	var id: String = scene.id
	if id=="door":
		body.position = scene.exit
		yaw = scene.yaw
	else:
		var frame: Dictionary = layout.scenes[id][-1]
		body.position = v(frame.actor)
		yaw = frame.yaw
		match id:
			"blood": state.blood = true
			"encounter":
				state.encounter = true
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
	camera.position = body.position+Vector3(0,2.45,-2.4).rotated(Vector3.UP,yaw)
	resume_play()
	if id=="door" and area=="pump" and not state.encounter:
		start_scene("encounter")

func close_scene() -> void:
	if scene.get("id","")=="door":
		scene.record.pivot.rotation.y = 0
	scene.clear()
	hero.visible = true

func spawn_monster(id: String, data: Dictionary, ceiling: bool) -> void:
	var position := Vector3(data.x,floor_height(data.x,data.z),data.z)
	if ceiling:
		position.y += 2.73
	var mesh_id := "crawler_ceiling_0" if ceiling else "crawler_rummage_0" if id=="first" and not state.encounter else "crawler_floor_0"
	var node := model(mesh_id,actors,position)
	node.rotation.y = data.yaw
	node.rotation.z = PI if ceiling else 0.0
	monsters.append({"id":id,"node":node,"hp":12,"phase":0.0,"stun":0.0,"windup":0.0,"cooldown":0.0,
		"ceiling":ceiling,"standing":false,"lift":1.0 if ceiling else 0.0,"drop":-1.0,"hit":false,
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
	var node: MeshInstance3D = enemy.node
	var p := node.position
	var floor := floor_height(p.x,p.z)
	var sounding: bool = state.encounter and enemy.hp>0 and (not enemy.ceiling or enemy.standing)
	var moving: bool = sounding and planar(p,body.position)>.84 and enemy.stun<=0 and enemy.windup<=0
	var stirred: bool = enemy.get("alert",0.0)>0.0 or enemy.ceiling and enemy.standing
	creature_volume(enemy.idle_audio,(-25.0 if stirred else -37.0) if sounding and not moving else -60.0,dt)
	creature_volume(enemy.move_audio,(-19.0 if stirred else -34.0) if moving else -60.0,dt)
	if enemy.hp<=0:
		enemy.age += dt
		node.position.y = lerpf(floor+enemy.lift*2.7,floor,smoothstep(.22,.91,enemy.age))
		node.rotation.z = PI*enemy.lift*(1-smoothstep(.22,.91,enemy.age))
		var death_kind := "ceiling" if enemy.lift>.20 else "floor"
		set_frame(node,"crawler_%s_death_%d"%[death_kind,mini(15,int(enemy.age*8))])
		if enemy.age>1.0 and not enemy.has("pool"):
			enemy.pool = colored_box(actors,Vector3(p.x,floor+.015,p.z),Vector3(.66,.016,.43),Color("#160d13"))
		if enemy.has("pool"):
			enemy.pool.scale = Vector3.ONE*clampf((enemy.age-.9)*.92,.1,1)
		return
	if not state.encounter:
		return
	var distance := planar(p,body.position)
	var direct := (body.position-p)
	direct.y = 0
	var heading := direct.normalized()
	var path_moving := false
	var visible := distance<7.8 and ray(Vector3(p.x,floor+.87,p.z),body.position+Vector3.UP*.87).is_empty()
	enemy.stun = maxf(0,enemy.stun-dt)
	enemy.cooldown = maxf(0,enemy.cooldown-dt)
	if enemy.counter>0:
		enemy.counter = maxf(0,enemy.counter-dt)
		node.rotation.y = atan2(heading.x,heading.z)
		if enemy.counter==0 and distance<1.53 and visible:
			attack(enemy)
		return
	var perched: bool = enemy.ceiling and not enemy.standing and enemy.drop<0
	var alert: float = maxf(0,float(enemy.get("alert",0.0))-dt)
	if visible and distance<(2.12 if perched else 4.1):
		alert = 2.25
	enemy.alert = alert
	if enemy.drop>=0:
		enemy.drop += dt
		var amount := clampf(enemy.drop/.48,0,1)
		enemy.lift = 1-amount*amount
		if not enemy.hit and amount>.45 and distance<.91 and visible:
			enemy.hit = true
			attack(enemy)
		if amount>=1:
			enemy.drop = -1
			enemy.standing = true
			enemy.cooldown = maxf(enemy.cooldown,.80)
	elif enemy.windup>0:
		enemy.windup = maxf(0,enemy.windup-dt)
		if enemy.windup==0 and enemy.stun==0:
			if perched:
				enemy.drop = 0.0
				combat = 2.8
				play("attack",node.position)
			elif visible and distance<1.53:
				attack(enemy)
	elif enemy.stun<=0:
		var range_now := 2.12 if perched else 1.22
		if visible and distance<range_now and enemy.cooldown<=0 and hurt<=0:
			enemy.windup = .14 if perched else .34
			combat = 3.0
		elif not perched and alert>0 and visible and distance>.80:
			var speed := 3.18 if enemy.id=="first" else 2.47
			if enemy.standing:
				speed = 1.89+sin(enemy.phase)*.38
			walk_monster(enemy,heading,dt*speed)
			path_moving = true
		elif not enemy.ceiling and not enemy.patrol.is_empty():
			var target: Array = enemy.patrol[enemy.index]
			var offset := Vector3(float(target[0])-p.x,0,float(target[1])-p.z)
			if offset.length()<.26:
				enemy.index = (enemy.index+1)%enemy.patrol.size()
			else:
				walk_monster(enemy,offset.normalized(),dt*.61)
				path_moving = true
	if enemy.drop>=0:
		walk_monster(enemy,heading,dt*3.35)
	enemy.phase += dt*(13.0 if enemy.drop>=0 else 10.4 if path_moving and alert>0 else 4.8 if path_moving else 0.0)
	node.position.y = floor+enemy.lift*2.73
	node.rotation.z = PI*enemy.lift
	if visible and not perched and alert>0:
		var side := sin(enemy.phase*1.7)*.22 if not enemy.ceiling else 0.0
		node.rotation.y = lerp_angle(node.rotation.y,atan2(heading.x,heading.z)+side,dt*10)
	var kind := "ceiling" if perched else "standing" if enemy.standing else "floor"
	set_frame(node,"crawler_%s_%d"%[kind,int(enemy.phase)%8])

func walk_monster(enemy: Dictionary, heading: Vector3, distance: float) -> void:
	var node: MeshInstance3D = enemy.node
	var p := node.position
	var floor := floor_height(p.x,p.z)
	for turn in [0,.73,-.73]:
		var move := heading.rotated(Vector3.UP,turn)*distance
		var next := p+move
		if not state.power and room_at(next.x,next.z)=="basement":
			continue
		if ray(Vector3(p.x,floor+.34,p.z),Vector3(next.x,floor+.34,next.z)+move.normalized()*.20).is_empty():
			node.position = next
			node.rotation.y = lerp_angle(node.rotation.y,atan2(move.x,move.z),.14)
			return

func attack(enemy: Dictionary) -> void:
	enemy.cooldown = 1.64
	if hurt>0 or view_mode!="playing":
		return
	play("attack",enemy.node.position)
	hurt = HIT_GAP
	hurt_yaw = atan2(enemy.node.position.x-body.position.x,enemy.node.position.z-body.position.z)
	state.health = maxi(0,state.health-23)
	swing = -1
	combat = 2.9
	hud.flash()
	if state.health==0:
		view_mode = "dying"
		death_time = 0.0
		hud.playing()

func target_enemy(max_range: float, cone: float, from_mouse := false) -> Dictionary:
	var selected: Dictionary = {}
	var best := INF
	var eye := body.position+Vector3.UP*1.22
	var heading := Vector3(sin(yaw),0,cos(yaw))
	var mouse := get_viewport().get_mouse_position()
	for enemy: Dictionary in monsters:
		if enemy.hp<=0:
			continue
		var p: Vector3 = enemy.node.position
		var point := p+Vector3.UP*(.79 if enemy.standing else .45)
		var distance := planar(body.position,p)
		var delta := Vector3(p.x-body.position.x,0,p.z-body.position.z)
		if distance>max_range or distance<.001 or (not from_mouse and heading.dot(delta.normalized())<cos(cone)):
			continue
		if not ray(eye,point).is_empty():
			continue
		if max_range<2 and enemy.lift>.30:
			continue
		var priority := distance+(1.0-heading.dot(delta.normalized()))*2.0
		if from_mouse:
			if camera.is_position_behind(point):
				continue
			priority = camera.unproject_position(point).distance_to(mouse)
			if priority>65:
				continue
		if priority<best:
			best = priority
			selected = enemy
	return selected

func fire() -> void:
	if recoil>0 or state.ammo<=0:
		return
	state.ammo -= 1
	recoil = .32
	play("shot",body.position)
	var enemy := target_enemy(9.2,.61,mouse_aim)
	if not enemy.is_empty():
		damage(enemy,3)

func strike() -> void:
	var enemy := target_enemy(1.63,.88)
	if enemy.is_empty():
		return
	damage(enemy,2)
	enemy.pipe_hits += 1
	if enemy.hp>0 and enemy.pipe_hits%3==0:
		enemy.stun = 0.0
		enemy.counter = .56

func damage(enemy: Dictionary, amount: int) -> void:
	enemy.hp -= amount
	enemy.alert = 3.0
	enemy.windup = 0.0
	enemy.stun = .54 if amount==2 else .81
	combat = 3.1
	play("death" if enemy.hp<=0 else "hurt",enemy.node.position)
	var drop_at: Vector3 = enemy.node.position+Vector3.UP*.52
	for i in 7:
		var particle := colored_box(actors,drop_at,Vector3.ONE*.033,Color("#160e17"))
		var tween := create_tween().set_parallel(true)
		var spread := Vector3(randf_range(-.31,.31),randf_range(-.28,.13),randf_range(-.31,.31))
		tween.tween_property(particle,"position",drop_at+spread,.25)
		tween.tween_property(particle,"scale",Vector3.ZERO,.32)
		tween.chain().tween_callback(particle.queue_free)
	if enemy.hp<=0:
		state.collected["monster_"+enemy.id] = true

func _update_audio(dt: float) -> void:
	var proximity := 0.0
	if state.encounter:
		for enemy: Dictionary in monsters:
			if enemy.hp<=0 or enemy.ceiling and not enemy.standing and enemy.drop<0:
				continue
			proximity = maxf(proximity,1-planar(enemy.node.position,body.position)/8.5)
	var live := view_mode in ["playing","pause","map","inventory","pickup","reading"]
	mix_audio("ambient",-13.0 if live and proximity<.28 and combat<=0 else -60.0,dt,0.0,135.80)
	mix_audio("combat",-9.5 if live and combat>0 else -60.0,dt,0.0,122.0)
	var hiss := 0.0
	if live and state.radio_ready:
		for enemy: Dictionary in monsters:
			if enemy.hp>0 and not enemy.ceiling:
				hiss = maxf(hiss, 1-planar(enemy.node.position,body.position)/(12.0 if state.items.has("amplifier") else 8.5))
	mix_audio("radio",lerpf(-60,-14,hiss) if hiss>.10 else -60.0,dt)
