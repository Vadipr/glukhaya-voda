extends SceneTree
## Rebuild with Godot 4.5: --headless --path . --script res://godot/tools/bake_enemy_models.gd

const OUT := "res://godot/enemies/"
enum { SKIN, IVORY, CLOTH, STEEL, PORES, HIDE, WRAP, SHROUD }
const PALETTE := [
	Color8(139, 111, 92), Color8(194, 179, 147), Color8(113, 103, 78), Color8(150, 151, 148),
	Color8(176, 159, 126), Color8(65, 50, 42), Color8(113, 91, 67), Color8(156, 146, 119)]
var material := StandardMaterial3D.new()
var model_root: Node3D
var chest: Node3D
var surface: SurfaceTool
var container: Node3D
var origin := Vector3.ZERO
var triangles := 0
var errors := false

func _initialize() -> void:
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(OUT))
	make_material()
	# The articulated crawler shares this material and has its own rig builder
	# in bake_ground_crawler.gd.
	for kind in ["listener", "siren"]:
		build(kind)
	quit(1 if errors else 0)

func save_resource(resource: Resource, path: String) -> void:
	var err := ResourceSaver.save(resource, path, ResourceSaver.FLAG_CHANGE_PATH | ResourceSaver.FLAG_COMPRESS)
	if err != OK:
		push_error("Cannot save %s: %s" % [path, error_string(err)])
		errors = true

func make_material() -> void:
	var atlas := Image.create_empty(256, 128, false, Image.FORMAT_RGB8)
	var rng := RandomNumberGenerator.new()
	rng.seed = 1983
	var noise := FastNoiseLite.new()
	noise.seed = 63
	noise.frequency = 0.075
	var pits: Array[Vector3] = []
	for i in 200:
		var radius := rng.randf_range(1.3, 5.2)
		var center := Vector2(rng.randf_range(0, 64), rng.randf_range(0, 64))
		var fits := true
		for pit in pits:
			if center.distance_to(Vector2(pit.x, pit.y)) < radius + pit.z + 0.4:
				fits = false
				break
		if fits:
			pits.append(Vector3(center.x, center.y, radius))
	# The porous masks, woven apron and mineral crust use small swatches of the
	# actual concept painting. The distributed scenes already contain the result.
	var source := Image.new()
	var reference_path := ProjectSettings.globalize_path("res://Враги ГЭС — концепт-арт.png")
	if FileAccess.file_exists(reference_path):
		source.load(reference_path)
	var swatches := {
		IVORY: Rect2i(1170, 15, 252, 157), PORES: Rect2i(556, 399, 145, 94),
		CLOTH: Rect2i(1188, 460, 103, 142), SHROUD: Rect2i(141, 385, 55, 119),
		SKIN: Rect2i(420, 652, 37, 45)}
	for tile in 8:
		var swatch: Image
		if not source.is_empty() and swatches.has(tile):
			swatch = source.get_region(swatches[tile])
			swatch.resize(64,64,Image.INTERPOLATE_LANCZOS)
		for y in 64:
			for x in 64:
				var grain := noise.get_noise_2d(x + 95 * tile, y)
				var pigment := 0.98 + grain * 0.45 + rng.randf_range(-0.09, 0.09)
				match tile:
					SKIN, HIDE:
						pigment += 0.13 * sin(x * 0.74 + sin(y * 0.12) + grain * 3.0)
					CLOTH, SHROUD, WRAP:
						pigment += 0.12 * sin(x * 0.5 + grain * 1.8) - (0.12 if y % 4 == 0 else 0.0)
						if tile == WRAP and (y + floori(x * 0.21)) % 16 < 2:
							pigment *= 0.57
					STEEL:
						pigment += 0.12 * sin(x + sin(y * 0.07)) + 0.22 * float(x > 53)
					PORES, IVORY:
						for pit in pits:
							var d := Vector2(x - pit.x, y - pit.y).length() / pit.z
							if d < 0.8:
								pigment *= 0.20 + d * d * 0.4
								break
							if d < 1.14:
								pigment += 0.20
				var color: Color = PALETTE[tile] * pigment
				if swatch:
					color = swatch.get_pixel(x,y)
				# Five bits per channel and nearest sampling retain broad, readable values.
				color = Color(snappedf(color.r, 1.0/31), snappedf(color.g, 1.0/31), snappedf(color.b, 1.0/31))
				atlas.set_pixel(64 * (tile % 4) + x, 64 * (tile >> 2) + y, color)
	material.albedo_texture = ImageTexture.create_from_image(atlas)
	material.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	material.vertex_color_use_as_albedo = true
	material.cull_mode = BaseMaterial3D.CULL_DISABLED
	material.roughness = 0.95
	material.metallic_specular = 0.15
	save_resource(material, OUT + "mineral_and_canvas.res")
	material = ResourceLoader.load(OUT + "mineral_and_canvas.res", "", ResourceLoader.CACHE_MODE_IGNORE)

func part(parent: Node3D, pivot: Vector3) -> void:
	container = parent
	origin = pivot
	surface = SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	surface.set_material(material)

func finish(label: String) -> void:
	surface.index()
	var piece := MeshInstance3D.new()
	piece.name = label
	piece.mesh = surface.commit()
	container.add_child(piece)
	piece.owner = model_root

func tri(a: Vector3, b: Vector3, c: Vector3, outside: Vector3, tile: int,
		uv_a: Vector2, uv_b: Vector2, uv_c: Vector2, shade := 1.0) -> void:
	var normal := (b - a).cross(c - a)
	if normal.length_squared() < 0.00000000001:
		return
	var flip := normal.dot(outside) > 0
	normal = normal.normalized() * (1 if flip else -1)
	var points := [a, c, b] if flip else [a, b, c]
	var coords := [uv_a, uv_c, uv_b] if flip else [uv_a, uv_b, uv_c]
	for i in 3:
		var pixel := Vector2(tile % 4, tile >> 2) * 64.0 + Vector2(0.5, 0.5) + Vector2(coords[i]) * 63.0
		surface.set_uv(pixel / Vector2(256, 128))
		surface.set_normal(normal)
		surface.set_color(Color(shade, shade, shade))
		surface.add_vertex(Vector3(points[i]) - origin)
	triangles += 1

# Loft hand-shaped elliptical cross-sections along an anatomical centreline.
func loft(points: Array, widths: Array, depths: Array, sides: int, tile: int, rag := 0.0) -> void:
	var rings: Array = []
	for j in points.size():
		var axis: Vector3 = (points[mini(j+1, points.size()-1)] - points[maxi(j-1, 0)]).normalized()
		var reference := Vector3.RIGHT if absf(axis.x) < 0.94 else Vector3.FORWARD
		var right := (reference - axis * reference.dot(axis)).normalized()
		var back := right.cross(axis).normalized()
		var ring := PackedVector3Array()
		for k in sides:
			var angle := TAU * k / sides
			var p: Vector3 = points[j] + right * widths[j] * cos(angle) + back * depths[j] * sin(angle)
			if j == 0:
				p.y -= rag * (0.5 + 0.5 * sin(k * 13.77 + cos(k * 2.8)))
			ring.append(p)
		rings.append(ring)
	for j in range(points.size()-1):
		for k in sides:
			var next := (k+1)%sides
			var a: Vector3 = rings[j][k]
			var b: Vector3 = rings[j][next]
			var c: Vector3 = rings[j+1][next]
			var d: Vector3 = rings[j+1][k]
			var outward: Vector3 = (a+b+c+d)*0.25 - (points[j]+points[j+1])*0.5
			var uv := Vector2(float(k)/sides, float(j)/(points.size()-1))
			var du := Vector2(1.0/sides, 0)
			if tile == PORES:
				uv.x = float(k%4)/4
				du.x = 0.25
			var dv := Vector2(0, 1.0/(points.size()-1))
			tri(a,b,c,outward,tile,uv,uv+du,uv+du+dv)
			tri(a,c,d,outward,tile,uv,uv+du+dv,uv+dv)
	for j: int in [0, rings.size()-1]:
		var out: Vector3 = points[j] - points[1 if j == 0 else j-1]
		for k in range(1, sides-1):
			tri(rings[j][0],rings[j][k],rings[j][k+1],out,tile,Vector2.ZERO,Vector2.RIGHT,Vector2.DOWN)

func oval(rows: Array, sides: int, tile: int, rag := 0.0) -> void:
	var centers := []
	var widths := []
	var depths := []
	for r in rows:
		centers.append(Vector3(r[0],r[1],r[2]))
		widths.append(r[3])
		depths.append(r[4])
	loft(centers,widths,depths,sides,tile,rag)

func blade(base: Vector3, tip: Vector3, side: float) -> void:
	var span := tip-base
	var lateral := Vector3(side,0,0)
	var back := Vector3(0,0,0.023)
	var a := base-lateral*0.030
	var b := base+lateral*0.035
	var edge := base+span*0.53+lateral*0.083
	var spine := base+span*0.52+lateral*0.025
	# A raised ridge catches light from either side even at gameplay resolution.
	for face: int in [-1,1]:
		var ridge := base+span*0.41+lateral*0.031+back*face
		var out := back*face
		var loop := [a,b,edge,tip,spine]
		for i in 5:
			tri(loop[i],loop[(i+1)%5],ridge,out,STEEL,Vector2(0.12,0),Vector2(0.94,1),Vector2(0.52,0.45),0.73 if i==4 else 1.0)

func apron_flap(waist: Vector3, tip: Vector3, width: float, tile: int) -> void:
	var fold := waist.lerp(tip,0.53) + Vector3(width*0.15,0,-0.048)
	var left := waist-Vector3.RIGHT*width
	var right := waist+Vector3.RIGHT*width
	var hem := tip+Vector3(width*0.9,0.14,0.014)
	tri(left,right,fold,Vector3.FORWARD,tile,Vector2.ZERO,Vector2.RIGHT,Vector2(0.47,0.52))
	tri(left,fold,tip,Vector3.FORWARD,tile,Vector2.ZERO,Vector2(0.47,0.52),Vector2.DOWN)
	tri(right,hem,fold,Vector3.FORWARD,tile,Vector2.RIGHT,Vector2.ONE,Vector2(0.47,0.52))
	tri(fold,hem,tip,Vector3.FORWARD,tile,Vector2(0.47,0.52),Vector2.ONE,Vector2.DOWN)

func arm(shoulder: Vector3, elbow: Vector3, wrist: Vector3, tip: Vector3, side: float, bulk: float) -> void:
	loft([shoulder,shoulder.lerp(elbow,0.30),elbow,elbow.lerp(wrist,0.27),wrist],
		[0.09*bulk,0.095*bulk,0.044*bulk,0.069*bulk,0.037*bulk],
		[0.10*bulk,0.085*bulk,0.044*bulk,0.066*bulk,0.033*bulk],7,SKIN)
	loft([elbow.lerp(wrist,0.78),wrist,wrist.lerp(tip,0.055)],[0.051*bulk,0.052*bulk,0.032*bulk],
		[0.047*bulk,0.044*bulk,0.024*bulk],6,WRAP)
	blade(wrist,tip,side)

func leg(hip: Vector3, knee: Vector3, ankle: Vector3, bulk: float) -> void:
	loft([hip,hip.lerp(knee,0.29),knee,knee.lerp(ankle,0.30),knee.lerp(ankle,0.75),ankle],
		[0.11*bulk,0.115*bulk,0.073*bulk,0.080*bulk,0.050*bulk,0.042*bulk],
		[0.115*bulk,0.125*bulk,0.074*bulk,0.093*bulk,0.051*bulk,0.052*bulk],7,SKIN)
	loft([knee.lerp(ankle,0.34),knee.lerp(ankle,0.63)],[0.083*bulk,0.069*bulk],[0.095*bulk,0.071*bulk],7,WRAP)
	var foot := Vector3(ankle.x,0.045,ankle.z-0.063)
	loft([foot+Vector3(0,-0.014,-0.17),foot+Vector3(0,0,-0.065),foot+Vector3(0,0.038,0.08),ankle+Vector3(0,0,0.05)],
		[0.062*bulk,0.087*bulk,0.062*bulk,0.040*bulk],[0.028,0.044,0.067,0.042],7,HIDE)
	for toe in [-1,0,1]:
		var end := foot+Vector3(toe*0.043*bulk,-0.017,-0.201+0.013*abs(toe))
		loft([end,end+Vector3(0,0.005,0.06)],[0.017*bulk,0.024*bulk],[0.016,0.024],5,SKIN)

# The large aperture is modelled. Individual pores are painted into the UV
# island, keeping their irregular sizes readable with a small triangle budget.
func organ(center: Vector3, normal: Vector3, rx: float, ry: float, depth: float, hood: float, sectors: int) -> void:
	var n := normal.normalized()
	var right := Vector3.RIGHT
	var up := right.cross(n).normalized()
	var rings: Array = []
	for j in range(1,4):
		var ring := PackedVector3Array()
		var radius := j/3.0
		for k in sectors:
			var t := TAU*k/sectors + sin(j*1.7+k*19.0)*0.046
			var wobble := 1.0+0.041*sin(k*13.4+j)
			ring.append(center + right*(cos(t)*rx*radius*wobble) + up*(sin(t)*ry*radius*wobble)
				- n*depth*(1.0-radius*radius))
		rings.append(ring)
	var face_uv := func(p: Vector3) -> Vector2:
		var offset := p-center
		return Vector2(0.5 + 0.455*offset.dot(right)/rx, 0.5 - 0.455*offset.dot(up)/ry)
	for j in 3:
		for k in sectors:
			var next := (k+1)%sectors
			var a: Vector3 = center-n*depth if j==0 else rings[j-1][k]
			var b: Vector3 = rings[j][k]
			var c: Vector3 = rings[j][next]
			tri(a,b,c,n,IVORY,face_uv.call(a),face_uv.call(b),face_uv.call(c))
			if j>0:
				var d: Vector3 = rings[j-1][next]
				tri(a,c,d,n,IVORY,face_uv.call(a),face_uv.call(c),face_uv.call(d))
	var rim: PackedVector3Array = rings[2]
	var previous := rim
	for step in 3:
		var scale_r: float = [1.035,0.77,0.18][step]
		var retreat: float = [0.026,hood*0.52,hood][step]
		var ring := PackedVector3Array()
		for p in rim:
			ring.append(center+(p-center)*scale_r-n*retreat)
		for k in sectors:
			var next := (k+1)%sectors
			var outward := (rim[k]+rim[next])*0.5-center + n*(0.2 if step==0 else -0.07)
			var u := float(k)/sectors
			var v := float(k+1)/sectors
			var tile := SHROUD
			tri(previous[k],previous[next],ring[next],outward,tile,Vector2(u,0),Vector2(v,0),Vector2(v,1))
			tri(previous[k],ring[next],ring[k],outward,tile,Vector2(u,0),Vector2(v,1),Vector2(u,1))
		previous=ring
	for k in range(1,sectors-1):
		tri(previous[0],previous[k],previous[k+1],-n,HIDE,Vector2.ZERO,Vector2.RIGHT,Vector2.DOWN)

func build(kind: String) -> void:
	model_root = Node3D.new()
	model_root.name = kind.capitalize()
	chest = Node3D.new()
	chest.name = "UpperBody"
	model_root.add_child(chest)
	chest.owner = model_root
	triangles = 0
	var pivot := Vector3(0,1.04,0)
	chest.position = pivot
	part(model_root,Vector3.ZERO)
	for side: int in [-1,1]:
		var s := float(side)
		if kind=="listener":
			leg(Vector3(s*0.108,1.09,0),Vector3(s*0.136,0.57,-0.045+s*0.04),Vector3(s*0.16,0.12,0.03+s*0.092),0.85)
		else:
			leg(Vector3(s*0.13,1.10,0),Vector3(s*0.20,0.57,-0.04),Vector3(s*0.25,0.115,0.045+s*0.065),1.02)
	finish("Legs")
	part(chest,pivot)
	match kind:
		"listener": listener()
		"siren": siren()
	finish("Body")
	add_idle(kind)
	var packed := PackedScene.new()
	if packed.pack(model_root) == OK:
		save_resource(packed, OUT + kind + ".tscn")
	else:
		errors = true
	print(kind, ": ",triangles," triangles")
	model_root.free()

func listener() -> void:
	oval([[0,1.00,0,.14,.12],[0,1.18,0,.12,.10],[0,1.48,-.028,.19,.15],[0,1.65,-.10,.235,.14],[0,1.74,-.155,.10,.10]],9,SKIN)
	oval([[0,.74,.018,.175,.145],[0,1.07,0,.165,.135],[0,1.22,-.015,.13,.115]],12,SHROUD,.17)
	oval([[0,1.05,0,.169,.138],[0,1.13,0,.164,.135]],9,WRAP)
	apron_flap(Vector3(-.052,1.078,-.135),Vector3(-.115,.55,-.155),.068,SHROUD)
	oval([[0,1.51,-.08,.22,.155],[0,1.66,-.13,.205,.15],[0,1.78,-.18,.108,.12]],9,SHROUD,.055)
	organ(Vector3(.015,1.83,-.33),Vector3(0,-.32,-1),.132,.191,-.040,.29,8)
	for s: float in [-1.0,1.0]:
		arm(Vector3(s*.207,1.62,-.09),Vector3(s*.27,1.20,.005+s*.04),Vector3(s*.30,.82,-.145),Vector3(s*.34,.40,-.23+s*.035),s,.79)

func crawler() -> void:
	oval([[0,.62,.20,.23,.27],[0,.77,.13,.36,.38],[0,.91,.06,.42,.45],[0,1.05,.10,.29,.34]],10,HIDE)
	oval([[0,.80,.095,.46,.49],[0,.95,.12,.50,.53],[0,1.13,.16,.40,.45],[0,1.25,.17,.22,.28],[0,1.29,.17,.10,.13]],12,PORES,.075)
	organ(Vector3(0,.84,-.505),Vector3(0,-.33,-1),.154,.18,-.050,.23,8)
	for s: float in [-1.0,1.0]:
		arm(Vector3(s*.33,.94,-.15),Vector3(s*.535,.70,-.31),Vector3(s*.50,.42,-.57),Vector3(s*.47,.019,-.74),s,1.35)
	# Knotted ridges break up the dome even when viewed in silhouette.
	for i in 4:
		var z := -.12+i*.153
		oval([[0,1.13,z,.096,.095],[.012,1.24+.055*sin(i),z,.084,.085],[.025,1.30+.055*sin(i),z,.042,.044]],6,PORES)

func siren() -> void:
	oval([[0,.99,0,.175,.14],[0,1.23,0,.136,.11],[0,1.41,.006,.178,.14],[0,1.58,.015,.25,.135],[0,1.67,0,.205,.11]],10,SKIN)
	oval([[0,.70,.008,.25,.21],[0,.90,0,.235,.17],[0,1.15,0,.169,.135],[0,1.24,0,.152,.12]],13,CLOTH,.21)
	oval([[.01,1.06,0,.189,.155],[-.006,1.14,0,.18,.146],[.015,1.20,0,.157,.127]],11,WRAP)
	oval([[0,1.48,.006,.274,.158],[0,1.59,0,.264,.14],[0,1.70,0,.11,.09]],10,SHROUD,.09)
	apron_flap(Vector3(.015,1.14,-.146),Vector3(-.15,.50,-.184),.143,CLOTH)
	apron_flap(Vector3(-.14,1.12,-.097),Vector3(-.225,.64,-.14),.061,SHROUD)
	oval([[0,1.58,0,.09,.08],[0,1.72,.056,.104,.09],[0,1.87,.14,.083,.073]],8,HIDE)
	organ(Vector3(0,2.025,-.102),Vector3(0,.53,-1),.335,.29,.204,.31,12)
	for s: float in [-1.0,1.0]:
		arm(Vector3(s*.222,1.57,0),Vector3(s*.315,1.245,.025),Vector3(s*.465,.99,-.115),Vector3(s*.49,.48,-.25),s,.93)

func add_idle(kind: String) -> void:
	var player := AnimationPlayer.new()
	player.name = "AnimationPlayer"
	model_root.add_child(player)
	player.owner = model_root
	var anim := Animation.new()
	anim.length = 3.6 if kind=="siren" else 4.2
	anim.loop_mode = Animation.LOOP_LINEAR
	var track := anim.add_track(Animation.TYPE_ROTATION_3D)
	anim.track_set_path(track,NodePath("UpperBody"))
	for i in 5:
		var phase := sin(TAU*i/4.0)
		var amount := 0.046 if kind=="listener" else 0.021
		anim.rotation_track_insert_key(track,anim.length*i/4.0,Quaternion.from_euler(Vector3(phase*amount,phase*0.015,phase*0.01)))
	var library := AnimationLibrary.new()
	library.add_animation("idle",anim)
	player.add_animation_library("",library)
	player.autoplay = "idle"
