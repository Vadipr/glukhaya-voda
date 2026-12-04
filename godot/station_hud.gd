extends CanvasLayer

const PAPER := Color("#deceb0")
const DIM := Color("#afa38a")
var game
var root := Control.new()
var modal := Control.new()
var prompt_label := Label.new()
var notice_label := Label.new()
var damage := ColorRect.new()
var crosshair := Label.new()
var cinema_layer := Control.new()
var subtitle := Label.new()
var panel: VBoxContainer
var list: VBoxContainer
var preview: SubViewportContainer
var preview_mesh: MeshInstance3D
var preview_camera: Camera3D
var back_action: Callable
var radio_open := false

func setup(owner_game) -> void:
	game = owner_game
	add_child(root)
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for node in [modal,cinema_layer,damage]:
		root.add_child(node)
		node.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		node.mouse_filter = Control.MOUSE_FILTER_IGNORE
	damage.color = Color(.48,.04,.04,0)
	root.add_child(prompt_label)
	prompt_label.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM)
	prompt_label.position.y -= 73
	prompt_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	prompt_label.add_theme_color_override("font_color",PAPER)
	prompt_label.add_theme_color_override("font_outline_color",Color("#111009"))
	prompt_label.add_theme_constant_override("outline_size",6)
	root.add_child(notice_label)
	notice_label.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	notice_label.offset_top = -126
	notice_label.offset_bottom = -96
	notice_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	notice_label.add_theme_constant_override("outline_size",7)
	root.add_child(crosshair)
	crosshair.text = "+"
	crosshair.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	crosshair.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for side in [0,1]:
		var bar := ColorRect.new()
		bar.color = Color.BLACK
		cinema_layer.add_child(bar)
		bar.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE if side==0 else Control.PRESET_BOTTOM_WIDE)
		if side==0:
			bar.offset_bottom = 58
		else:
			bar.offset_top = -58
	cinema_layer.add_child(subtitle)
	subtitle.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	subtitle.offset_top = -118
	subtitle.offset_bottom = -64
	subtitle.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	subtitle.add_theme_font_size_override("font_size",24)
	subtitle.add_theme_constant_override("outline_size",7)
	cinema_layer.hide()
	damage.move_to_front()
	modal.move_to_front()

func clear_modal() -> void:
	for child in modal.get_children():
		modal.remove_child(child)
		child.queue_free()
	back_action = Callable()

func backdrop(color: Color) -> void:
	var fill := ColorRect.new()
	fill.color = color
	modal.add_child(fill)
	fill.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)

func base(heading: String, background := Color("#151711ed")) -> VBoxContainer:
	clear_modal()
	modal.show()
	cinema_layer.hide()
	prompt("")
	aim(false)
	backdrop(background)
	var center := CenterContainer.new()
	modal.add_child(center)
	center.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var body := VBoxContainer.new()
	body.custom_minimum_size.x = 390
	body.add_theme_constant_override("separation",10)
	center.add_child(body)
	if heading!="":
		text(body,heading,33)
	return body

func text(parent: Control, content: String, font_size := 19) -> Label:
	var label := Label.new()
	label.text = content
	label.add_theme_font_size_override("font_size",font_size)
	label.add_theme_color_override("font_color",PAPER)
	parent.add_child(label)
	return label

func button(parent: Control, label: String, action: Callable) -> Button:
	var item := Button.new()
	item.text = label
	item.flat = true
	item.alignment = HORIZONTAL_ALIGNMENT_LEFT
	item.add_theme_font_size_override("font_size",21)
	item.add_theme_color_override("font_color",PAPER)
	item.add_theme_color_override("font_focus_color",Color("#ffbc84"))
	parent.add_child(item)
	item.pressed.connect(action)
	return item

func show_title(has_save: bool) -> void:
	clear_modal()
	modal.show()
	cinema_layer.hide()
	prompt("")
	aim(false)
	notice_label.text = ""
	backdrop(Color("#0c0b0876"))
	var menu := VBoxContainer.new()
	menu.position = Vector2(98,132)
	menu.custom_minimum_size.x = 380
	menu.add_theme_constant_override("separation",9)
	modal.add_child(menu)
	text(menu,"ГЛУХАЯ ВОДА",50)
	var first := button(menu,"Новая игра",func(): game.begin())
	var load_button := button(menu,"Загрузить",func(): game.begin(true))
	load_button.disabled = not has_save
	button(menu,"Управление",func(): controls(true))
	button(menu,"Выход",func(): get_tree().quit())
	first.grab_focus()

func controls(from_title := false) -> void:
	var pane := base("Управление")
	text(pane,"W / S или ↑ / ↓ — вперёд и назад\nA / D или ← / → — поворот\nShift — бег с убранным оружием или прицеливание\nПробел — действие, выстрел или удар\nQ — достать или убрать оружие · R — перезарядить\nF — фонарь · Tab — сумка · M — карта\nEsc — назад или пропуск катсцены",18)
	button(pane,"Прицел: "+("мышь" if game.mouse_aim else "автонаведение"),func(): game.mouse_aim=not game.mouse_aim; controls(from_title))
	back_action = game.show_title if from_title else game.pause_game
	button(pane,"Назад",back_action).grab_focus()

func pause_menu() -> void:
	var pane := base("")
	button(pane,"Продолжить",game.resume_play).grab_focus()
	button(pane,"Управление",controls)
	button(pane,"Главное меню",game.show_title)
	back_action = game.resume_play

func playing() -> void:
	clear_modal()
	modal.hide()
	cinema_layer.hide()

func key(code: int) -> void:
	if code==KEY_ESCAPE and back_action.is_valid():
		back_action.call()

func prompt(line: String) -> void:
	prompt_label.text = line
	prompt_label.reset_size()
	prompt_label.position.x = (get_viewport().get_visible_rect().size.x-prompt_label.size.x)*.5

func notice(line: String) -> void:
	notice_label.text = line
	notice_label.modulate.a = 1.0
	var tween := create_tween()
	tween.tween_interval(3.0)
	tween.tween_property(notice_label,"modulate:a",0.0,.6)

func aim(active: bool) -> void:
	crosshair.visible = active
	if active:
		var point := get_viewport().get_visible_rect().size*.5
		if game.mouse_aim:
			point = get_viewport().get_mouse_position()
		crosshair.position = point-crosshair.size*.5

func flash() -> void:
	damage.color.a = .52
	create_tween().tween_property(damage,"color:a",0.0,.48)

func cinema(line: String) -> void:
	if not cinema_layer.visible:
		notice_label.text = ""
		clear_modal()
		modal.hide()
		prompt("")
		aim(false)
	cinema_layer.show()
	subtitle.text = line

func make_preview(parent: Control, size: Vector2i) -> void:
	preview = SubViewportContainer.new()
	preview.custom_minimum_size = size
	preview.stretch = true
	parent.add_child(preview)
	var viewport := SubViewport.new()
	viewport.size = size
	viewport.own_world_3d = true
	viewport.transparent_bg = true
	preview.add_child(viewport)
	var display_root := Node3D.new()
	viewport.add_child(display_root)
	preview_mesh = MeshInstance3D.new()
	preview_mesh.material_override = game.material
	display_root.add_child(preview_mesh)
	var lamp := DirectionalLight3D.new()
	lamp.rotation_degrees = Vector3(-48,-24,0)
	lamp.light_energy = 1.65
	display_root.add_child(lamp)
	var fill := DirectionalLight3D.new()
	fill.rotation_degrees = Vector3(-25,150,0)
	fill.light_energy = .66
	display_root.add_child(fill)
	preview_camera = Camera3D.new()
	preview_camera.fov = 34
	preview_camera.current = true
	display_root.add_child(preview_camera)

func inspect(id: String) -> void:
	var key: String = {"desk_note":"memo","engineer_note":"memo","med":"medical"}.get(id,id)
	preview_mesh.mesh = game.meshes.get(key)
	if not preview_mesh.mesh:
		return
	var bounds := preview_mesh.get_aabb()
	var center := bounds.get_center()
	var distance := maxf(bounds.size.length(),.1)*1.58
	var direction := Vector3(.66,.83,1).normalized() if key!="radio_open" else Vector3(.33,.19,-1).normalized()
	preview_camera.position = center+direction*distance
	preview_camera.look_at(center)

func pickup(id: String,label: String,description: String) -> void:
	var pane := base(label,Color("#12120dde"))
	make_preview(pane,Vector2i(530,295))
	inspect(id)
	if description!="":
		text(pane,description,18)
	back_action = game.resume_play
	button(pane,"Продолжить",back_action).grab_focus()

func note(title: String,message: String,done: Callable) -> void:
	var pane := base(title)
	pane.custom_minimum_size.x = 590
	var body := text(pane,message)
	body.custom_minimum_size.x = 590
	body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	back_action = done
	button(pane,"Продолжить",done).grab_focus()

func inventory(story := false) -> void:
	var pane := base("Сумка")
	var health: int = game.state.health
	var status := "Критическое" if health<=32 else "Ранен" if health<=72 else "Стабильно"
	text(pane,"%s  ·  Фонарь %s"%[status,"вкл." if game.state.light else "выкл."],17)
	var pulse := PulseTrace.new()
	pulse.health = health
	pulse.custom_minimum_size = Vector2(220,46)
	pane.add_child(pulse)
	var tabs := HBoxContainer.new()
	pane.add_child(tabs)
	button(tabs,"Снаряжение",func(): inventory(false))
	button(tabs,"Сюжет",func(): inventory(true))
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation",20)
	pane.add_child(row)
	list = VBoxContainer.new()
	list.custom_minimum_size.x = 208
	row.add_child(list)
	var detail := VBoxContainer.new()
	row.add_child(detail)
	make_preview(detail,Vector2i(340,210))
	var description := text(detail,"",15)
	var command := button(detail,"",func(): pass)
	var cover := button(detail,"Снять крышку",func(): pass)
	command.hide()
	cover.hide()
	var gear := ["pistol","pipe","ammo","med"]
	var story_items := ["plan","radio","batteries","fuse","amplifier","desk_note","engineer_note"]
	var pick := func(id: String):
		radio_open = false
		inspect(id)
		for signal_link in command.pressed.get_connections():
			command.pressed.disconnect(signal_link.callable)
		for signal_link in cover.pressed.get_connections():
			cover.pressed.disconnect(signal_link.callable)
		description.text = ""
		match id:
			"pistol","ammo": description.text = "В магазине %d из 10. В запасе %d."%[game.state.ammo,game.state.reserve]
			"radio": description.text = "Батарейки установлены." if game.state.radio_ready else "Батарейки отсутствуют."
			"med": description.text = "Восстанавливает до 46 единиц здоровья."
		var action: String = {"pistol":"Выбрать","pipe":"Выбрать","ammo":"Перезарядить","med":"Использовать",
			"plan":"Открыть план","radio":"Вставить батарейки","batteries":"Соединить с рацией",
			"desk_note":"Читать","engineer_note":"Читать"}.get(id,"")
		if id in ["radio","batteries"] and (game.state.radio_ready or not game.state.items.has("batteries") or not game.state.items.has("radio")):
			action = ""
		command.text = action
		command.visible = action!=""
		command.pressed.connect(func(): game.primary_item_action(id))
		cover.visible = id=="radio"
		cover.text = "Снять крышку"
		cover.pressed.connect(func():
			radio_open = not radio_open
			cover.text = "Закрыть крышку" if radio_open else "Снять крышку"
			inspect("radio_open" if radio_open else "radio"))
	var first := ""
	for id: String in story_items if story else gear:
		var available: bool = game.state.items.has(id)
		if id=="med":
			available = game.state.meds>0
		if id=="ammo":
			available = game.state.reserve>0 or game.state.items.has("pistol")
		if not available:
			continue
		if first=="":
			first = id
		button(list,game.item_name(id),pick.bind(id))
	if first!="":
		pick.call(first)
	else:
		text(list,"Здесь пока пусто.",16)
	back_action = game.resume_play
	button(pane,"Закрыть",back_action)

func plan(back := false) -> void:
	var pane := base("План станции")
	var paper := StationPlan.new()
	paper.custom_minimum_size = Vector2(600,365)
	paper.game = game
	pane.add_child(paper)
	text(pane,"▲ Вы    ○ Важное место    ⊗ Выполнено    ∿ Перекрыто",15)
	back_action = game.inventory.bind(true) if back else game.resume_play
	button(pane,"Назад",back_action).grab_focus()

func result(won: bool) -> void:
	var pane := base("За шлюзом" if won else "Сигнал оборвался")
	text(pane,"Дождь заглушает шум станции." if won else "В темноте слышно только воду.")
	if not won:
		button(pane,"Начать заново",func(): game.begin()).grab_focus()
	button(pane,"Главное меню",game.show_title)

class StationPlan extends Control:
	var game
	func location(x: float,z: float) -> Vector2:
		return Vector2(size.x*.53-x*5.7,size.y-17-z*5.7)
	func _draw() -> void:
		draw_rect(Rect2(Vector2.ZERO,size),Color("#d6c5a3"))
		draw_rect(Rect2(Vector2(8,8),size-Vector2(16,16)),Color("#80705b"),false,1)
		var font := ThemeDB.fallback_font
		for id in game.layout.rooms:
			var room: Dictionary = game.layout.rooms[id]
			var b: Array = room.bounds
			var corner := location(b[1],b[3])
			var extent := Vector2((b[1]-b[0])*5.7,(b[3]-b[2])*5.7)
			draw_rect(Rect2(corner,extent),Color("#a89b80"))
			draw_rect(Rect2(corner,extent),Color("#524a3b"),false,1)
			if id not in ["a","b","c","yard"]:
				var name: String = room.name
				if id=="stairs": name = "Лестница"
				var width := font.get_string_size(name,HORIZONTAL_ALIGNMENT_LEFT,-1,12).x
				draw_string(font,corner+extent*.5+Vector2(-width*.5,4),name,HORIZONTAL_ALIGNMENT_LEFT,-1,12,Color("#312a22"))
		var ink := Color("#87332a")
		for entry: Array in [["batteries",game.state.collected.has("batteries")],["storeFuse",game.state.fuse_ready],["lever",game.state.power]]:
			var p: Vector3 = game.spot(entry[0])
			var center := location(p.x,p.z)
			draw_arc(center,7,0,TAU,24,ink,1.8,true)
			if entry[1]:
				draw_line(center-Vector2(5,5),center+Vector2(5,5),ink,1.6,true)
				draw_line(center-Vector2(5,-5),center+Vector2(5,-5),ink,1.6,true)
		if not game.state.power:
			draw_string(font,location(-11.1,44.1),"∿",HORIZONTAL_ALIGNMENT_LEFT,-1,20,ink)
		var p: Vector3 = game.body.position
		var point := location(p.x,p.z)
		var arrow := PackedVector2Array()
		for offset in [Vector2(0,-8),Vector2(-5,5),Vector2(0,3),Vector2(5,5)]:
			arrow.append(point+offset.rotated(-game.yaw))
		draw_colored_polygon(arrow,Color("#2b5b4b"))

class PulseTrace extends Control:
	var health := 100
	var time := 0.0
	func _process(dt: float) -> void:
		time += dt
		queue_redraw()
	func _draw() -> void:
		draw_rect(Rect2(Vector2.ZERO,size),Color("#151a14"))
		for i in range(0,int(size.x),17):
			draw_line(Vector2(i,0),Vector2(i,size.y),Color("#26372b"))
		for i in range(0,int(size.y),11):
			draw_line(Vector2(0,i),Vector2(size.x,i),Color("#26372b"))
		var color := Color("#d46c54") if health<=32 else Color("#bcaa70") if health<=72 else Color("#86bb86")
		var points := PackedVector2Array()
		var frequency := lerpf(2.35,1.10,health/100.0)
		for i in range(0,int(size.x)+1,2):
			var t := fposmod((time+i/150.0)*frequency,1.0)
			var beat := .11*exp(-pow((t-.18)/.047,2))-.25*exp(-pow((t-.37)/.018,2))
			beat += .85*exp(-pow((t-.421)/.026,2))-.27*exp(-pow((t-.47)/.025,2))+.20*exp(-pow((t-.66)/.085,2))
			points.append(Vector2(i,size.y*.55-beat*size.y*.45))
		draw_polyline(points,color,1.7,true)
