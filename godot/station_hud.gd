extends CanvasLayer

const PAPER := Color("#deceb0")
const DIM := Color("#afa38a")
const NOTE_FONT := preload("res://godot/fonts/BadScript-Regular.ttf")
const NOTE_PAPER := preload("res://godot/note_paper.gdshader")
const INVENTORY_INK := Color("#e0dcca")
const INVENTORY_EDGE := Color("#666355")
const INVENTORY_FOCUS := Color("#d69368")
var game
var root := Control.new()
var modal := Control.new()
var prompt_label := Label.new()
var notice_label := Label.new()
var damage := ColorRect.new()
var death_fade := ColorRect.new()
var cinema_layer := Control.new()
var subtitle := Label.new()
var reticle := AimReticle.new()
var panel: VBoxContainer
var preview: SubViewportContainer
var preview_mesh: MeshInstance3D
var preview_camera: Camera3D
var back_action: Callable
var inspect_center := Vector3.ZERO
var inspect_angle := Vector2.ZERO
var inspect_distance := 1.0
var inspect_zoom := 1.0
var inspect_drag := false
var inventory_selection := ""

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
	root.add_child(reticle)
	reticle.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	reticle.mouse_filter = Control.MOUSE_FILTER_IGNORE
	reticle.hide()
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
	root.add_child(death_fade)
	death_fade.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	death_fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	death_fade.color = Color.TRANSPARENT

func _process(_dt: float) -> void:
	reticle.visible = game.aiming() and game.state.get("weapon","")=="pistol" and not get_tree().paused

class AimReticle extends Control:
	func _draw() -> void:
		var center := size*.5
		for direction in [Vector2.LEFT,Vector2.RIGHT,Vector2.UP,Vector2.DOWN]:
			draw_line(center+direction*4.0,center+direction*9.0,Color("#1a1714"),3.0,true)
			draw_line(center+direction*4.0,center+direction*9.0,Color("#ede4ce"),1.0,true)
		draw_circle(center,1.7,Color("#1a1714"),true,-1.0,true)
		draw_circle(center,.78,Color("#ede4ce"),true,-1.0,true)

func clear_modal() -> void:
	reticle.hide()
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
	text(pane,"WASD или стрелки — движение относительно камеры\nМышь — обзор · Shift — бег\nПравая кнопка мыши — прицел · левая — атака\nE или пробел — взаимодействие\nQ — достать или убрать оружие · R — перезарядить\nF — фонарь · Tab — сумка · M — карта\nEsc — назад или пропуск катсцены",18)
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
	if (code==KEY_ESCAPE or (code==KEY_TAB and game.view_mode=="inventory")) and back_action.is_valid():
		back_action.call()

func _input(event: InputEvent) -> void:
	if not event is InputEventKey or not event.pressed or event.echo:
		return
	if game.view_mode=="inventory" and event.physical_keycode==KEY_TAB:
		get_viewport().set_input_as_handled()
		key(KEY_TAB)
		return
	if not get_tree().paused:
		return
	if event.physical_keycode not in [KEY_E,KEY_SPACE]:
		return
	if game.dialogue_finished.is_valid():
		get_viewport().set_input_as_handled()
		game.finish_dialogue()
	elif game.view_mode in ["pickup","reading"] and back_action.is_valid():
		get_viewport().set_input_as_handled()
		back_action.call()

func dialogue(line: String) -> void:
	if game.view_mode=="scene":
		cinema(line)
		return
	clear_modal()
	modal.show()
	var box := PanelContainer.new()
	modal.add_child(box)
	box.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	box.offset_left = 135
	box.offset_right = -135
	box.offset_top = -126
	box.offset_bottom = -63
	var frame := StyleBoxFlat.new()
	frame.bg_color = Color("#171714ef")
	frame.border_color = Color("#816957")
	frame.set_border_width_all(1)
	box.add_theme_stylebox_override("panel",frame)
	var label := text(box,line,21)
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER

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

func flash() -> void:
	damage.color.a = .52
	create_tween().tween_property(damage,"color:a",0.0,.48)

func cinema(line: String) -> void:
	if not cinema_layer.visible:
		notice_label.text = ""
		clear_modal()
		modal.hide()
		prompt("")

	cinema_layer.show()
	subtitle.text = line

func make_preview(parent: Control, size: Vector2i) -> void:
	preview = SubViewportContainer.new()
	preview.custom_minimum_size = size
	preview.stretch = true
	preview.focus_mode = Control.FOCUS_ALL
	preview.mouse_filter = Control.MOUSE_FILTER_STOP
	preview.gui_input.connect(orbit_input)
	preview.mouse_exited.connect(func(): inspect_drag = false)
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
	inspect_center = bounds.get_center()
	inspect_distance = maxf(bounds.size.length(),.1)*1.58
	inspect_angle = Vector2(.56,.59)
	inspect_zoom = 1.0
	inspect_drag = false
	position_inspection_camera()

func position_inspection_camera() -> void:
	var direction := Vector3(sin(inspect_angle.x)*cos(inspect_angle.y),sin(inspect_angle.y),
		cos(inspect_angle.x)*cos(inspect_angle.y))
	preview_camera.position = inspect_center+direction*inspect_distance*inspect_zoom
	preview_camera.look_at(inspect_center)

func orbit_input(event: InputEvent) -> void:
	if not is_instance_valid(preview_mesh) or not preview_mesh.mesh:
		return
	if event is InputEventMouseButton:
		if event.button_index==MOUSE_BUTTON_LEFT:
			inspect_drag = event.pressed
			if event.pressed: preview.grab_focus()
		elif event.pressed and event.button_index in [MOUSE_BUTTON_WHEEL_UP,MOUSE_BUTTON_WHEEL_DOWN]:
			inspect_zoom = clampf(inspect_zoom*(.89 if event.button_index==MOUSE_BUTTON_WHEEL_UP else 1.12),.76,1.9)
			position_inspection_camera()
		else:
			return
	elif event is InputEventMouseMotion and inspect_drag and event.button_mask&MOUSE_BUTTON_MASK_LEFT:
		inspect_angle -= event.relative*.011
	elif event is InputEventKey and event.pressed:
		var step: Vector2 = {KEY_LEFT:Vector2(-.15,0),KEY_RIGHT:Vector2(.15,0),
			KEY_UP:Vector2(0,.15),KEY_DOWN:Vector2(0,-.15)}.get(event.physical_keycode,Vector2.ZERO)
		if step==Vector2.ZERO: return
		inspect_angle += step
	else:
		return
	inspect_angle.y = clampf(inspect_angle.y,-1.54,1.54)
	position_inspection_camera()
	preview.accept_event()

func pickup(id: String,label: String) -> void:
	var pane := base(label,Color("#12120dde"))
	make_preview(pane,Vector2i(530,295))
	inspect(id)
	back_action = game.resume_play
	button(pane,"Взять",back_action).grab_focus()

func note(title: String,message: String,done: Callable) -> void:
	var pane := base("",Color("#0b0b09fa"))
	notice_label.text = ""
	var sheet := ColorRect.new()
	sheet.custom_minimum_size = Vector2(402,442)
	var finish := ShaderMaterial.new()
	finish.shader = NOTE_PAPER
	sheet.material = finish
	pane.add_child(sheet)
	var ink := HandwrittenNote.new()
	ink.heading = title
	ink.message = message
	sheet.add_child(ink)
	ink.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	back_action = done
	var close := button(pane,"Закрыть",done)
	close.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	close.alignment = HORIZONTAL_ALIGNMENT_CENTER
	close.add_theme_font_size_override("font_size",16)
	close.grab_focus()

class HandwrittenNote extends Control:
	var heading := ""
	var message := ""

	func _draw() -> void:
		var ink := Color("#393b36")
		draw_string(NOTE_FONT,Vector2(39,62),heading,HORIZONTAL_ALIGNMENT_LEFT,-1,24,ink)
		var baseline := 118.0
		var width := size.x-65.0
		for paragraph in message.split("\n"):
			if paragraph.is_empty():
				baseline += 28
				continue
			var line := ""
			for word in paragraph.split(" ",false):
				var candidate := word if line.is_empty() else line+" "+word
				if not line.is_empty() and NOTE_FONT.get_string_size(candidate,HORIZONTAL_ALIGNMENT_LEFT,-1,21).x>width:
					draw_string(NOTE_FONT,Vector2(39,baseline),line,HORIZONTAL_ALIGNMENT_LEFT,-1,21,ink)
					baseline += 28
					line = word
				else:
					line = candidate
			draw_string(NOTE_FONT,Vector2(39,baseline),line,HORIZONTAL_ALIGNMENT_LEFT,-1,21,ink)
			baseline += 28

func inventory_panel(parent: Control, heading: String, width: float, expand := false) -> VBoxContainer:
	var panel_box := PanelContainer.new()
	panel_box.custom_minimum_size.x = width
	panel_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL if expand else Control.SIZE_FILL
	var frame := StyleBoxFlat.new()
	frame.bg_color = Color("#181c1be8")
	frame.border_color = INVENTORY_EDGE
	frame.set_border_width_all(1)
	for side in [SIDE_LEFT,SIDE_RIGHT,SIDE_TOP,SIDE_BOTTOM]:
		frame.set_content_margin(side,13)
	panel_box.add_theme_stylebox_override("panel",frame)
	parent.add_child(panel_box)
	var contents := VBoxContainer.new()
	contents.add_theme_constant_override("separation",8)
	panel_box.add_child(contents)
	if heading!="":
		var title := text(contents,heading,15)
		title.add_theme_color_override("font_color",INVENTORY_FOCUS)
	return contents

func inventory_button(parent: Control, caption: String, action: Callable) -> Button:
	var item := button(parent,caption,action)
	item.add_theme_font_size_override("font_size",16)
	item.add_theme_color_override("font_color",INVENTORY_INK)
	item.add_theme_color_override("font_focus_color",Color("#fff4d7"))
	var focus := StyleBoxFlat.new()
	focus.bg_color = Color("#51362c")
	focus.border_color = INVENTORY_FOCUS
	focus.border_width_bottom = 2
	focus.content_margin_left = 8
	focus.content_margin_right = 8
	item.add_theme_stylebox_override("focus",focus)
	item.custom_minimum_size.y = 31
	return item

func inventory(story := false, source := "") -> void:
	clear_modal()
	modal.show()
	cinema_layer.hide()
	prompt("")
	var surface := InventorySurface.new()
	modal.add_child(surface)
	surface.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	surface.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var pane := VBoxContainer.new()
	modal.add_child(pane)
	pane.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	pane.offset_left = 34
	pane.offset_right = -34
	pane.offset_top = 25
	pane.offset_bottom = -23
	pane.add_theme_constant_override("separation",12)

	var tabs := HBoxContainer.new()
	tabs.add_theme_constant_override("separation",20)
	pane.add_child(tabs)
	var title := text(tabs,"ИНВЕНТАРЬ",24)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	if source.is_empty():
		var gear_tab := inventory_button(tabs,"Снаряжение",inventory.bind(false))
		var story_tab := inventory_button(tabs,"Сюжетные предметы",inventory.bind(true))
		(gear_tab if story else story_tab).modulate = Color("#b9b1a0")
	else:
		text(tabs,"Объединить  /  "+game.item_name(source),18)

	var row := HBoxContainer.new()
	row.size_flags_vertical = Control.SIZE_EXPAND_FILL
	row.add_theme_constant_override("separation",14)
	pane.add_child(row)
	var status_panel := inventory_panel(row,"СОСТОЯНИЕ",174)
	make_preview(status_panel,Vector2i(126,91))
	preview.mouse_filter = Control.MOUSE_FILTER_IGNORE
	preview.focus_mode = Control.FOCUS_NONE
	preview_mesh.mesh = game.meshes["hero_idle_0"]
	preview_camera.position = Vector3(.36,1.67,.88)
	preview_camera.fov = 40
	preview_camera.look_at(Vector3(0,1.49,0))
	var health: int = game.state.health
	var pulse := PulseTrace.new()
	pulse.health = health
	pulse.custom_minimum_size = Vector2(140,32)
	status_panel.add_child(pulse)
	text(status_panel,"Критическое" if health<=32 else "Ранен" if health<=72 else "Стабильно",16)
	status_panel.add_child(HSeparator.new())
	text(status_panel,"В РУКАХ",14).modulate = INVENTORY_FOCUS
	text(status_panel,game.item_name(game.state.weapon) if game.drawn and game.state.weapon!="" else "—",17)
	text(status_panel,"Фонарь  "+("вкл." if game.state.light else "выкл."),15)

	var detail := inventory_panel(row,"",252,true)
	var description_title := text(detail,"",20)
	description_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	make_preview(detail,Vector2i(220,147))
	preview.size_flags_vertical = Control.SIZE_EXPAND_FILL
	var description := text(detail,"",15)
	description.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	description.custom_minimum_size.y = 40
	description.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var actions := inventory_panel(row,"ДЕЙСТВИЯ",176)
	var command_box := VBoxContainer.new()
	actions.add_child(command_box)

	var belt := ScrollContainer.new()
	belt.custom_minimum_size.y = 55
	belt.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	belt.follow_focus = true
	pane.add_child(belt)
	var items := HBoxContainer.new()
	items.add_theme_constant_override("separation",13)
	belt.add_child(items)

	var entries := ["pistol","pipe","flashlight","ammo","med"]
	var story_items := ["plan","radio","batteries","fuse","amplifier","desk_note","engineer_note"]
	var choices: Array = entries+story_items if source!="" else story_items if story else entries
	var select := func(id: String):
		inventory_selection = id
		inspect(id)
		description_title.text = game.item_name(id)
		description.text = inventory_description(id)
		for child in command_box.get_children():
			command_box.remove_child(child)
			child.queue_free()
		if source!="":
			inventory_button(command_box,"Соединить",game.combine_items.bind(source,id))
		else:
			populate_inventory_commands(command_box,id)
		if command_box.get_child_count()==0:
			text(command_box,"—",18)
	var first: Button
	var restore: Button
	for id: String in choices:
		var available: bool = id=="flashlight" or game.state.items.has(id)
		if id=="med":
			available = game.state.meds>0
		elif id=="ammo":
			available = game.state.reserve>0 or game.state.items.has("pistol")
		if not available or id==source or (source!="" and not game.can_combine_items(source,id)):
			continue
		var entry := inventory_button(items,game.item_name(id),func():
			select.call(id)
			for action in command_box.get_children():
				if action is Button and not action.disabled:
					action.grab_focus()
					break)
		entry.focus_entered.connect(select.bind(id))
		entry.mouse_entered.connect(func():
			var focused := get_viewport().gui_get_focus_owner()
			if focused==null or not command_box.is_ancestor_of(focused):
				entry.grab_focus())
		if first==null:
			first = entry
		if id==inventory_selection:
			restore = entry
	if first==null:
		description_title.text = "Здесь пока пусто"
	else:
		(restore if restore else first).grab_focus()
	var bottom := HBoxContainer.new()
	pane.add_child(bottom)
	var keys := text(bottom,"← →  предмет     Enter  выбрать     Esc  назад",14)
	keys.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	keys.modulate = DIM
	back_action = inventory.bind(true) if source!="" else game.resume_play
	var close := inventory_button(bottom,"Отмена" if source!="" else "Закрыть",back_action)
	if first==null:
		close.grab_focus()

func inventory_description(id: String) -> String:
	match id:
		"pistol","ammo": return "В магазине  %d / 10      В запасе  %d"%[game.state.ammo,game.state.reserve]
		"pipe": return "ЛКМ — короткий удар. Удерживайте ЛКМ для удара сверху."
		"radio": return ("Батарейки установлены." if game.state.radio_ready else "Батарейки отсутствуют.")+(" Усилитель подключён." if game.state.amplified else "")
		"med": return "Аптечек  %d"%game.state.meds
		"fuse": return "Запасная пробка для щитка в машинном зале."
		"amplifier": return "Усилитель сигнала для рации."
	return ""

func populate_inventory_commands(parent: Control,id: String) -> void:
	if id in ["pistol","pipe"]:
		var equipped: bool = game.drawn and game.state.weapon==id
		var equip_action: Callable = func():
			if equipped:
				game.drawn = false
				inventory()
			else:
				game.primary_item_action(id)
		inventory_button(parent,"Убрать" if equipped else "Достать",equip_action)
	if id in ["pistol","ammo"]:
		inventory_button(parent,"Перезарядить",game.primary_item_action.bind("ammo")).disabled = not game.can_reload()
	if game.can_combine_items(id,"radio") or game.can_combine_items(id,"amplifier") or game.can_combine_items(id,"batteries"):
		inventory_button(parent,"Объединить",inventory.bind(true,id))
	var action: String = {"med":"Использовать","flashlight":"Выключить" if game.state.light else "Включить",
		"plan":"Открыть план","desk_note":"Читать","engineer_note":"Читать"}.get(id,"")
	if action!="":
		inventory_button(parent,action,game.primary_item_action.bind(id)).disabled = id=="med" and game.state.health>=100

class InventorySurface extends Control:
	func _draw() -> void:
		draw_rect(Rect2(Vector2.ZERO,size),Color("#101413"))
		for i in range(18):
			var top := size.y*float(i)/18.0
			draw_rect(Rect2(0,top,size.x,size.y/18.0+1),Color(.14,.11,.08,.23*float(i)/18.0))
		for y in range(9,int(size.y),5):
			draw_line(Vector2(0,y),Vector2(size.x,y),Color(.55,.53,.44,.038))
		draw_rect(Rect2(Vector2(16,12),size-Vector2(32,24)),Color("#50483b"),false,1)
		draw_line(Vector2(34,68),Vector2(size.x-34,68),Color("#9a5c43"))

func plan(back := false) -> void:
	var pane := base("Подвал · этаж −1" if game.area.begins_with("b1_") else "План станции")
	var paper := StationPlan.new()
	paper.custom_minimum_size = Vector2(600,365)
	paper.game = game
	pane.add_child(paper)
	text(pane,"▲ Вы" if game.area.begins_with("b1_") else "▲ Вы    ○ Важное место    ⊗ Выполнено    ∿ Перекрыто",15)
	back_action = game.inventory.bind(true) if back else game.resume_play
	button(pane,"Назад",back_action).grab_focus()

func result(won: bool) -> void:
	death_fade.color = Color.TRANSPARENT
	if won:
		var pane := base("За шлюзом")
		text(pane,"Дождь заглушает шум станции.")
		button(pane,"Главное меню",game.show_title).grab_focus()
		return
	var pane := base("",Color.BLACK)
	var title := text(pane,"Вы погибли",56)
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_color_override("font_color",Color("#b28a82"))
	pane.add_theme_constant_override("separation",24)
	button(pane,"Начать с контрольной точки",game.restart_checkpoint).grab_focus()
	button(pane,"Выйти в главное меню",game.show_title)


class StationPlan extends Control:
	var game
	func location(x: float,z: float) -> Vector2:
		if game.area.begins_with("b1_"):
			return Vector2((size.x-33*11.4)*.5+(x-94)*11.4,size.y-23-z*11.4)
		return Vector2(size.x*.53-x*5.7,size.y-17-z*5.7)
	func _draw() -> void:
		draw_rect(Rect2(Vector2.ZERO,size),Color("#d6c5a3"))
		draw_rect(Rect2(Vector2(8,8),size-Vector2(16,16)),Color("#80705b"),false,1)
		var font := ThemeDB.fallback_font
		var lower: bool = game.area.begins_with("b1_")
		for id: String in game.layout.rooms:
			if lower!=id.begins_with("b1_"):
				continue
			var room: Dictionary = game.layout.rooms[id]
			var b: Array = room.bounds
			if room.has("outline"):
				var polygon := PackedVector2Array()
				for vertex: Array in room.outline:
					polygon.append(location(vertex[0],vertex[1]))
				draw_colored_polygon(polygon,Color("#a89b80"))
				polygon.append(polygon[0])
				draw_polyline(polygon,Color("#524a3b"),1.0,true)
				var middle := (polygon[0]+polygon[2])*.5
				draw_set_transform(middle,(polygon[3]-polygon[0]).angle())
				draw_string(font,Vector2(-30,4),"Лестница",HORIZONTAL_ALIGNMENT_CENTER,60,11,Color("#312a22"))
				draw_set_transform(Vector2.ZERO,0)
				continue
			var corner := location(b[0] if lower else b[1],b[3])
			var extent := Vector2((b[1]-b[0])*(11.4 if lower else 5.7),(b[3]-b[2])*(11.4 if lower else 5.7))
			draw_rect(Rect2(corner,extent),Color("#a89b80"))
			draw_rect(Rect2(corner,extent),Color("#524a3b"),false,1)
			if id not in ["a","b","c","yard"]:
				var name: String = room.name
				var label_y := 4.0
				var font_size := 12
				if id=="stairs":
					name = "Лестница"
					label_y = -15.0
					font_size = 11
				var width := font.get_string_size(name,HORIZONTAL_ALIGNMENT_LEFT,-1,font_size).x
				draw_string(font,corner+extent*.5+Vector2(-width*.5,label_y),name,HORIZONTAL_ALIGNMENT_LEFT,-1,font_size,Color("#312a22"))
		if lower:
			for gate: Dictionary in game.layout.doors:
				if not String(gate.rooms[0]).begins_with("b1_"):
					continue
				var a: Vector3 = game.gate_point(gate,gate.from,0,0)
				var b: Vector3 = game.gate_point(gate,gate.to,0,0)
				draw_line(location(a.x,a.z),location(b.x,b.z),Color("#a89b80"),3.0)
			draw_player(true)
			return
		var ink := Color("#87332a")
		if game.state.items.has("engineer_note"):
			var b: Array = game.layout.rooms.basement.bounds
			var center := location((b[0]+b[1])*.5,(b[2]+b[3])*.5)
			draw_arc(center,24.0,0,TAU,32,ink,1.8,true)
		for entry: Array in [["batteries",game.state.collected.has("batteries")],["storeFuse",game.state.fuse_ready],["lever",game.state.power]]:
			var p: Vector3 = game.spot(entry[0])
			var center := location(p.x,p.z)
			draw_arc(center,7,0,TAU,24,ink,1.8,true)
			if entry[1]:
				draw_line(center-Vector2(5,5),center+Vector2(5,5),ink,1.6,true)
				draw_line(center-Vector2(5,-5),center+Vector2(5,-5),ink,1.6,true)
		if not game.state.power:
			draw_string(font,location(-11.1,44.1),"∿",HORIZONTAL_ALIGNMENT_LEFT,-1,20,ink)
		draw_player(false)
	func draw_player(lower: bool) -> void:
		var p: Vector3 = game.body.position
		var point := location(p.x,p.z)
		var arrow := PackedVector2Array()
		for offset in [Vector2(0,-8),Vector2(-5,5),Vector2(0,3),Vector2(5,5)]:
			arrow.append(point+offset.rotated(game.yaw if lower else -game.yaw))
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
